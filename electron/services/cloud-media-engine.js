'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const sharedProfile = require('./sharedProfile');
const cloudAssetLibrary = require('./cloud-asset-library');

const DEFAULT_MAX_CACHE_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB LRU cache
const MIN_CACHE_BYTES = 256 * 1024 * 1024; // 256 MB
const MAX_CACHE_BYTES = 100 * 1024 * 1024 * 1024; // 100 GB

const VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.mkv', '.avi', '.m4v', '.flv', '.3gp', '.wmv', '.ts', '.mts', '.m2ts']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.m4a', '.aac', '.flac', '.ogg', '.opus', '.wma', '.aiff', '.aif']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.avif', '.tiff', '.tif']);
const SUBTITLE_EXTS = new Set(['.srt', '.vtt', '.ass', '.txt', '.json']);
const ALL_ALLOWED_EXTS = new Set([...VIDEO_EXTS, ...AUDIO_EXTS, ...IMAGE_EXTS, ...SUBTITLE_EXTS]);

const CONTENT_TYPE_TO_EXT = {
    'video/mp4': '.mp4',
    'video/quicktime': '.mov',
    'video/webm': '.webm',
    'video/x-matroska': '.mkv',
    'video/x-msvideo': '.avi',
    'video/x-m4v': '.m4v',
    'audio/mpeg': '.mp3',
    'audio/mp3': '.mp3',
    'audio/wav': '.wav',
    'audio/x-wav': '.wav',
    'audio/mp4': '.m4a',
    'audio/x-m4a': '.m4a',
    'audio/aac': '.aac',
    'audio/flac': '.flac',
    'audio/ogg': '.ogg',
    'audio/opus': '.opus',
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/webp': '.webp',
    'image/gif': '.gif',
    'image/bmp': '.bmp',
    'image/avif': '.avif',
    'text/vtt': '.vtt',
    'application/x-subrip': '.srt',
    'text/plain': '.txt',
    'application/json': '.json',
};

const EXT_TO_MIME = {
    '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mkv': 'video/x-matroska',
    '.avi': 'video/x-msvideo', '.m4v': 'video/mp4', '.flv': 'video/x-flv', '.3gp': 'video/3gpp',
    '.wmv': 'video/x-ms-wmv', '.ts': 'video/mp2t', '.mts': 'video/mp2t', '.m2ts': 'video/mp2t',
    '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac',
    '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.wma': 'audio/x-ms-wma',
    '.aiff': 'audio/aiff', '.aif': 'audio/aiff',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
    '.gif': 'image/gif', '.bmp': 'image/bmp', '.avif': 'image/avif', '.tiff': 'image/tiff', '.tif': 'image/tiff',
    '.srt': 'application/x-subrip', '.vtt': 'text/vtt', '.ass': 'text/plain; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8', '.json': 'application/json',
};

const _inflightDownloads = new Map();
const _pinnedCachePaths = new Map(); // normalizedPath -> pinCount

function _resolveDataDir(dataDir) {
    if (dataDir && typeof dataDir === 'string') return path.resolve(dataDir);
    try {
        const primary = sharedProfile.getPrimarySharedProfileDir?.();
        if (primary) return primary;
    } catch (_) {}
    return path.join(os.homedir(), '.videokit');
}

function getCloudMediaCacheDir(dataDir) {
    const dir = path.join(_resolveDataDir(dataDir), 'cloud-media-stream-cache');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
}

function getCloudMediaSettingsPath(dataDir) {
    return path.join(_resolveDataDir(dataDir), 'cloud_media_settings.json');
}

function getCloudMediaCatalogPath(dataDir) {
    return path.join(_resolveDataDir(dataDir), 'cloud-media-catalog.json');
}

function getCloudMediaSettings(dataDir) {
    const defaults = {
        maxCacheBytes: DEFAULT_MAX_CACHE_BYTES,
        autoCleanAfterExport: true,
        prefetchAhead: 2,
    };
    try {
        const p = getCloudMediaSettingsPath(dataDir);
        if (!fs.existsSync(p)) return defaults;
        const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
        return {
            maxCacheBytes: Math.max(MIN_CACHE_BYTES, Math.min(MAX_CACHE_BYTES, Number(parsed.maxCacheBytes) || DEFAULT_MAX_CACHE_BYTES)),
            autoCleanAfterExport: parsed.autoCleanAfterExport !== false,
            prefetchAhead: Math.max(0, Math.min(5, Number.isFinite(Number(parsed.prefetchAhead)) ? Number(parsed.prefetchAhead) : 2)),
        };
    } catch (_) {
        return defaults;
    }
}

function saveCloudMediaSettings(patch = {}, dataDir) {
    const cur = getCloudMediaSettings(dataDir);
    const next = {
        maxCacheBytes: patch.maxCacheBytes !== undefined
            ? Math.max(MIN_CACHE_BYTES, Math.min(MAX_CACHE_BYTES, Number(patch.maxCacheBytes) || DEFAULT_MAX_CACHE_BYTES))
            : cur.maxCacheBytes,
        autoCleanAfterExport: patch.autoCleanAfterExport !== undefined
            ? Boolean(patch.autoCleanAfterExport)
            : cur.autoCleanAfterExport,
        prefetchAhead: patch.prefetchAhead !== undefined
            ? Math.max(0, Math.min(5, Math.round(Number(patch.prefetchAhead) || 0)))
            : cur.prefetchAhead,
    };
    const p = getCloudMediaSettingsPath(dataDir);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const tmp = `${p}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf8');
    fs.renameSync(tmp, p);
    return next;
}

function sanitizeFileName(rawName, fallback = 'cloud_media.mp4') {
    const base = path.basename(String(rawName || '').trim() || fallback)
        .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
        .replace(/\s+/g, ' ')
        .trim();
    if (!base || base === '.' || base === '..') return fallback;
    return base.slice(0, 140);
}

function classifyMediaKind(extOrName = '', contentType = '') {
    const ext = String(extOrName || '').startsWith('.')
        ? String(extOrName).toLowerCase()
        : path.extname(String(extOrName || '')).toLowerCase();
    if (VIDEO_EXTS.has(ext)) return 'video';
    if (AUDIO_EXTS.has(ext)) return 'audio';
    if (IMAGE_EXTS.has(ext)) return 'image';
    if (SUBTITLE_EXTS.has(ext)) return 'subtitle';
    const ct = String(contentType || '').toLowerCase();
    if (ct.startsWith('video/')) return 'video';
    if (ct.startsWith('audio/')) return 'audio';
    if (ct.startsWith('image/')) return 'image';
    if (ct.startsWith('text/')) return 'subtitle';
    return 'video';
}

function isPrivateOrLocalHost(hostname) {
    const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (!h) return true;
    if (h === 'localhost' || h === '0.0.0.0' || h === '::1' || h === '::' || h.endsWith('.local') || h.endsWith('.internal')) {
        return true;
    }
    // IPv4 checks
    const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
    if (ipv4) {
        const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
        if (a === 10 || a === 127 || a === 0) return true;
        if (a === 169 && b === 254) return true;
        if (a === 172 && b >= 16 && b <= 31) return true;
        if (a === 192 && b === 168) return true;
        if (a === 100 && b >= 64 && b <= 127) return true;
    }
    // IPv6 private/link-local
    if (h.includes(':')) {
        if (/^(fc|fd|fe8|fe9|fea|feb)/i.test(h)) return true;
        if (h.startsWith('::ffff:')) return isPrivateOrLocalHost(h.slice(7));
    }
    return false;
}

function isSafeRemoteMediaUrl(rawUrl, options = {}) {
    if (!rawUrl || typeof rawUrl !== 'string') return false;
    try {
        const u = new URL(rawUrl.trim());
        if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
        if (u.username || u.password) return false;
        if (!options.allowLoopback && isPrivateOrLocalHost(u.hostname)) return false;
        return true;
    } catch (_) {
        return false;
    }
}

function extractDriveFileIdFromUrl(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    // gdrive://<id> or gdrive://<id>/<name>
    const gdScheme = /^gdrive:\/\/([a-zA-Z0-9_-]{10,})(?:\/(.*))?$/i.exec(s);
    if (gdScheme) return gdScheme[1];
    // cloud-media://gdrive/<id>/<name>
    const cmScheme = /^cloud-media:\/\/gdrive\/([a-zA-Z0-9_-]{10,})(?:\/([^?#]*))?/i.exec(s);
    if (cmScheme) return cmScheme[1];
    // Standard Google Drive file URLs
    const parsed = cloudAssetLibrary.parseGoogleDriveUrl(s);
    if (parsed && (parsed.kind === 'gdrive_file' || parsed.kind === 'file') && parsed.id) return parsed.id;
    // drive.usercontent.google.com/download?id=...
    if (/drive\.usercontent\.google\.com/i.test(s)) {
        try {
            const u = new URL(s);
            const id = u.searchParams.get('id');
            if (id && /^[a-zA-Z0-9_-]{10,}$/.test(id)) return id;
        } catch (_) {}
    }
    return '';
}

function parseCloudMediaRef(rawValue, options = {}) {
    if (!rawValue || typeof rawValue !== 'string') return null;
    const raw = rawValue.trim();
    if (!raw) return null;

    // 1. gdrive://<id>[/<name>]
    const gdMatch = /^gdrive:\/\/([a-zA-Z0-9_-]{10,})(?:\/([^?#]+))?/i.exec(raw);
    if (gdMatch) {
        const driveFileId = gdMatch[1];
        const decodedName = gdMatch[2] ? sanitizeFileName(decodeURIComponent(gdMatch[2]), '') : '';
        const ext = path.extname(decodedName).toLowerCase();
        const safeExt = ALL_ALLOWED_EXTS.has(ext) ? ext : '';
        const fileName = decodedName || `${driveFileId}${safeExt || '.mp4'}`;
        return {
            kind: 'gdrive',
            ref: raw,
            driveFileId,
            directUrl: `https://drive.usercontent.google.com/download?id=${encodeURIComponent(driveFileId)}&export=download&confirm=t`,
            sourceUrl: `https://drive.google.com/file/d/${driveFileId}/view`,
            fileName,
            ext: safeExt,
            mediaKind: classifyMediaKind(fileName),
            cacheKey: `gd_${driveFileId}`,
            canonicalRef: decodedName ? `gdrive://${driveFileId}/${encodeURIComponent(decodedName)}` : `gdrive://${driveFileId}`,
            streamUrl: decodedName
                ? `cloud-media://gdrive/${driveFileId}/${encodeURIComponent(decodedName)}`
                : `cloud-media://gdrive/${driveFileId}`,
            thumbUrl: `https://lh3.googleusercontent.com/d/${driveFileId}=w480`,
        };
    }

    // 2. cloud-media://gdrive/<id>[/<name>] or cloud-media://url?src=...
    if (/^cloud-media:\/\//i.test(raw)) {
        try {
            const u = new URL(raw);
            if (u.hostname.toLowerCase() === 'gdrive') {
                const segs = u.pathname.replace(/^\/+/, '').split('/').filter(Boolean);
                const driveFileId = segs[0] || '';
                if (!/^[a-zA-Z0-9_-]{10,}$/.test(driveFileId)) return null;
                const decodedName = segs[1] ? sanitizeFileName(decodeURIComponent(segs[1]), '') : '';
                return parseCloudMediaRef(decodedName ? `gdrive://${driveFileId}/${decodedName}` : `gdrive://${driveFileId}`, options);
            }
            if (u.hostname.toLowerCase() === 'url') {
                const src = u.searchParams.get('src') || '';
                const hintName = u.searchParams.get('name') || '';
                if (!isSafeRemoteMediaUrl(src, options)) return null;
                return _buildHttpRef(src, hintName, raw);
            }
        } catch (_) {
            return null;
        }
    }

    // 3. Google Drive file URL
    const driveId = extractDriveFileIdFromUrl(raw);
    if (driveId) {
        const hintName = options.fileName ? sanitizeFileName(options.fileName, '') : '';
        return parseCloudMediaRef(hintName ? `gdrive://${driveId}/${hintName}` : `gdrive://${driveId}`, options);
    }

    // 4. Direct HTTP/HTTPS URL (R2, S3, CDN, Worker) — ignore Google Drive folder URLs!
    if (/^https?:\/\//i.test(raw)) {
        const gdParsed = cloudAssetLibrary.parseGoogleDriveUrl(raw);
        if (gdParsed && (gdParsed.kind === 'gdrive_folder' || gdParsed.kind === 'folder')) return null; // folder is a source, not a single media file
        if (!isSafeRemoteMediaUrl(raw, options)) return null;
        return _buildHttpRef(raw, options.fileName || '', raw);
    }

    return null;
}

function _buildHttpRef(srcUrl, hintName = '', originalRef = '') {
    let urlBaseName = '';
    try {
        const u = new URL(srcUrl);
        urlBaseName = decodeURIComponent(path.basename(u.pathname || ''));
    } catch (_) {}
    const fileName = sanitizeFileName(hintName || urlBaseName || 'remote_media.mp4');
    const ext = path.extname(fileName).toLowerCase();
    const safeExt = ALL_ALLOWED_EXTS.has(ext) ? ext : '';
    const hash = crypto.createHash('sha1').update(srcUrl).digest('hex').slice(0, 18);
    const streamParams = new URLSearchParams({ src: srcUrl });
    if (fileName) streamParams.set('name', fileName);
    return {
        kind: 'http',
        ref: originalRef || srcUrl,
        driveFileId: '',
        directUrl: srcUrl,
        sourceUrl: srcUrl,
        fileName,
        ext: safeExt,
        mediaKind: classifyMediaKind(fileName),
        cacheKey: `url_${hash}`,
        canonicalRef: srcUrl,
        streamUrl: `cloud-media://url?${streamParams.toString()}`,
        thumbUrl: IMAGE_EXTS.has(safeExt) ? `cloud-media://url?${streamParams.toString()}` : '',
    };
}

function isCloudMediaRef(value, options = {}) {
    return Boolean(parseCloudMediaRef(value, options));
}

function toCloudStreamUrl(rawValue, options = {}) {
    const parsed = parseCloudMediaRef(rawValue, options);
    return parsed ? parsed.streamUrl : '';
}

function _normPinKey(p) {
    return path.resolve(String(p || '')).toLowerCase();
}

function pinCloudMediaCachePath(localPath) {
    if (!localPath) return;
    const key = _normPinKey(localPath);
    _pinnedCachePaths.set(key, (_pinnedCachePaths.get(key) || 0) + 1);
}

function unpinCloudMediaCachePath(localPath) {
    if (!localPath) return;
    const key = _normPinKey(localPath);
    const cur = (_pinnedCachePaths.get(key) || 0) - 1;
    if (cur <= 0) _pinnedCachePaths.delete(key);
    else _pinnedCachePaths.set(key, cur);
}

function isCloudMediaCachePathPinned(localPath) {
    return (_pinnedCachePaths.get(_normPinKey(localPath)) || 0) > 0;
}

function findCachedCloudMedia(parsedRef, dataDir) {
    if (!parsedRef || !parsedRef.cacheKey) return null;
    const cacheDir = getCloudMediaCacheDir(dataDir);
    const prefix = `${parsedRef.cacheKey}__`;
    try {
        const files = fs.readdirSync(cacheDir);
        for (const f of files) {
            if (f.endsWith('.part') || f.endsWith('.tmp')) continue;
            if (f === parsedRef.cacheKey || f.startsWith(prefix)) {
                const full = path.join(cacheDir, f);
                try {
                    const st = fs.statSync(full);
                    if (st.isFile() && st.size > 0) {
                        // Touch mtime for LRU ordering
                        const now = new Date();
                        try { fs.utimesSync(full, now, now); } catch (_) {}
                        const ext = path.extname(f).toLowerCase();
                        return {
                            localPath: full,
                            fileName: f.startsWith(prefix) ? f.slice(prefix.length) : f,
                            ext,
                            size: st.size,
                        };
                    }
                } catch (_) {}
            }
        }
    } catch (_) {}

    // Fallback: also check permanent cloud-asset-library cache for Google Drive IDs so we never redownload!
    if (parsedRef.driveFileId) {
        try {
            const existing = cloudAssetLibrary.findExistingCachedFileByDriveId?.(parsedRef.driveFileId, dataDir);
            if (existing && fs.existsSync(existing)) {
                const st = fs.statSync(existing);
                if (st.isFile() && st.size > 0) {
                    return {
                        localPath: existing,
                        fileName: path.basename(existing),
                        ext: path.extname(existing).toLowerCase(),
                        size: st.size,
                        fromPermanentLibrary: true,
                    };
                }
            }
        } catch (_) {}
    }
    return null;
}

function getCloudMediaCacheStats(dataDir) {
    const cacheDir = getCloudMediaCacheDir(dataDir);
    const settings = getCloudMediaSettings(dataDir);
    let fileCount = 0;
    let totalBytes = 0;
    const entries = [];
    try {
        for (const f of fs.readdirSync(cacheDir)) {
            if (f.endsWith('.part') || f.endsWith('.tmp')) continue;
            const full = path.join(cacheDir, f);
            try {
                const st = fs.statSync(full);
                if (st.isFile()) {
                    fileCount++;
                    totalBytes += st.size;
                    entries.push({ path: full, name: f, size: st.size, mtimeMs: st.mtimeMs });
                }
            } catch (_) {}
        }
    } catch (_) {}
    return {
        ok: true,
        dir: cacheDir,
        fileCount,
        totalBytes,
        maxCacheBytes: settings.maxCacheBytes,
        autoCleanAfterExport: settings.autoCleanAfterExport,
        prefetchAhead: settings.prefetchAhead,
        pinnedCount: _pinnedCachePaths.size,
        entries,
    };
}

function pruneCloudMediaCache(opts = {}) {
    const dataDir = opts.dataDir;
    const settings = getCloudMediaSettings(dataDir);
    const maxBytes = opts.forceClearAll ? 0 : Math.max(0, Number(opts.maxCacheBytes ?? settings.maxCacheBytes));
    const stats = getCloudMediaCacheStats(dataDir);
    let totalBytes = stats.totalBytes;
    let removedCount = 0;
    let freedBytes = 0;

    if (totalBytes <= maxBytes && !opts.forceClearAll) {
        return { ok: true, removedCount: 0, freedBytes: 0, remainingBytes: totalBytes, remainingFiles: stats.fileCount };
    }

    // Oldest mtime first (LRU eviction)
    const sorted = stats.entries.slice().sort((a, b) => a.mtimeMs - b.mtimeMs);
    for (const entry of sorted) {
        if (!opts.forceClearAll && totalBytes <= maxBytes) break;
        if (isCloudMediaCachePathPinned(entry.path)) continue;
        try {
            fs.unlinkSync(entry.path);
            totalBytes -= entry.size;
            freedBytes += entry.size;
            removedCount++;
        } catch (_) {}
    }

    return {
        ok: true,
        removedCount,
        freedBytes,
        remainingBytes: Math.max(0, totalBytes),
        remainingFiles: Math.max(0, stats.fileCount - removedCount),
    };
}

function releaseCloudMediaCacheFiles(paths = [], opts = {}) {
    const cacheDir = path.resolve(getCloudMediaCacheDir(opts.dataDir));
    const cachePrefix = cacheDir.toLowerCase() + path.sep;
    let removedCount = 0;
    let freedBytes = 0;
    const unique = [...new Set((Array.isArray(paths) ? paths : []).filter(Boolean))];
    for (const p of unique) {
        const resolved = path.resolve(String(p));
        // Safety guard: NEVER delete any file outside cloud-media-stream-cache!
        if (!resolved.toLowerCase().startsWith(cachePrefix)) continue;
        if (opts.unpin) unpinCloudMediaCachePath(resolved);
        if (!opts.force && isCloudMediaCachePathPinned(resolved)) continue;
        try {
            if (fs.existsSync(resolved)) {
                const st = fs.statSync(resolved);
                fs.unlinkSync(resolved);
                removedCount++;
                freedBytes += st.size || 0;
            }
        } catch (_) {}
    }
    return { ok: true, removedCount, freedBytes };
}

function _parseFilenameFromContentDisposition(headerVal) {
    const h = String(headerVal || '');
    if (!h) return '';
    const utf8Match = /filename\*\s*=\s*(?:UTF-8''|utf-8'')([^;\r\n]+)/i.exec(h);
    if (utf8Match && utf8Match[1]) {
        try { return sanitizeFileName(decodeURIComponent(utf8Match[1].replace(/^["']|["']$/g, '')), ''); } catch (_) {}
    }
    const plainMatch = /filename\s*=\s*"?([^";\r\n]+)"?/i.exec(h);
    if (plainMatch && plainMatch[1]) {
        return sanitizeFileName(plainMatch[1].trim(), '');
    }
    return '';
}

function _detectExtFromContentType(contentType) {
    const ct = String(contentType || '').split(';')[0].trim().toLowerCase();
    return CONTENT_TYPE_TO_EXT[ct] || '';
}

async function _streamFetchBodyToFile(res, outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    if (res.body && typeof res.body.getReader === 'function') {
        await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(outPath));
        return;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(outPath, buf);
}

async function ensureCloudMediaCached(rawRef, opts = {}) {
    const parsed = typeof rawRef === 'object' && rawRef && rawRef.cacheKey
        ? rawRef
        : parseCloudMediaRef(rawRef, opts);
    if (!parsed) {
        return { ok: false, errorCode: 'INVALID_CLOUD_REF', reason: '无法识别的云端素材链接，或链接指向受限的内网地址' };
    }

    const dataDir = opts.dataDir;
    if (!opts.forceRedownload) {
        const hit = findCachedCloudMedia(parsed, dataDir);
        if (hit) {
            if (opts.pin) pinCloudMediaCachePath(hit.localPath);
            return {
                ok: true,
                cached: true,
                localPath: hit.localPath,
                fileName: hit.fileName,
                ext: hit.ext,
                mediaKind: classifyMediaKind(hit.ext),
                size: hit.size,
                ref: parsed.canonicalRef,
                streamUrl: parsed.streamUrl,
            };
        }
    }

    const inflightKey = `${_resolveDataDir(dataDir)}|${parsed.cacheKey}`;
    if (_inflightDownloads.has(inflightKey)) {
        const res = await _inflightDownloads.get(inflightKey);
        if (res && res.ok && opts.pin && res.localPath) pinCloudMediaCachePath(res.localPath);
        return res;
    }

    const fetchFn = opts.fetchFn || globalThis.fetch;
    const cacheDir = getCloudMediaCacheDir(dataDir);
    const maxRetries = Number.isFinite(Number(opts.retries)) ? Math.max(0, Number(opts.retries)) : 2;

    const job = (async () => {
        let lastErr = null;
        for (let attempt = 0; attempt <= maxRetries; attempt++) {
            const tmpPath = path.join(cacheDir, `${parsed.cacheKey}.${process.pid}.${Date.now()}.${attempt}.part`);
            try {
                let res = await fetchFn(parsed.directUrl, {
                    redirect: 'follow',
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
                    },
                });

                if (res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504) {
                    throw Object.assign(new Error(`云端暂忙 HTTP ${res.status}`), { retryable: true });
                }
                if (!res.ok) {
                    throw new Error(`云端下载失败 HTTP ${res.status}`);
                }

                let ctype = String(res.headers?.get?.('content-type') || '').toLowerCase();
                if (parsed.kind === 'gdrive' && ctype.includes('text/html')) {
                    const html = await res.text();
                    if (/accounts\.google\.com/i.test(res.url || '') || /ServiceLogin/i.test(html)) {
                        throw new Error('该 Google Drive 文件需要访问权限，请设为「知道链接的任何人可查看」');
                    }
                    if (/quota exceeded|too many users have viewed or downloaded/i.test(html)) {
                        throw Object.assign(new Error('该 Google Drive 文件触发单日下载配额限流，请稍后重试或转存副本/R2'), { retryable: false });
                    }
                    const uuidMatch = /name="uuid"\s+value="([^"]+)"/i.exec(html);
                    const confirmMatch = /name="confirm"\s+value="([^"]+)"/i.exec(html);
                    const confirmVal = confirmMatch ? confirmMatch[1] : 't';
                    const retryUrl = uuidMatch
                        ? `https://drive.usercontent.google.com/download?id=${encodeURIComponent(parsed.driveFileId)}&export=download&confirm=${encodeURIComponent(confirmVal)}&uuid=${encodeURIComponent(uuidMatch[1])}`
                        : `https://drive.google.com/uc?export=download&confirm=${encodeURIComponent(confirmVal)}&id=${encodeURIComponent(parsed.driveFileId)}`;
                    res = await fetchFn(retryUrl, {
                        redirect: 'follow',
                        headers: {
                            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
                        },
                    });
                    if (!res.ok) throw new Error(`Google Drive 二次确认下载失败 HTTP ${res.status}`);
                    ctype = String(res.headers?.get?.('content-type') || '').toLowerCase();
                    if (ctype.includes('text/html')) {
                        throw new Error('Google Drive 返回了网页而非媒体文件（可能限流或无权限）');
                    }
                }

                // Resolve best filename & extension from Content-Disposition + Content-Type + hint
                const dispName = _parseFilenameFromContentDisposition(res.headers?.get?.('content-disposition'));
                const ctExt = _detectExtFromContentType(ctype);
                let finalName = sanitizeFileName(dispName || parsed.fileName || `${parsed.cacheKey}${ctExt || '.mp4'}`);
                let ext = path.extname(finalName).toLowerCase();
                if (!ALL_ALLOWED_EXTS.has(ext)) {
                    ext = ALL_ALLOWED_EXTS.has(ctExt) ? ctExt : (parsed.ext || '.mp4');
                    finalName = `${path.basename(finalName, path.extname(finalName))}${ext}`;
                }

                await _streamFetchBodyToFile(res, tmpPath);
                const st = fs.statSync(tmpPath);
                if (!st.isFile() || st.size <= 0) {
                    throw new Error('下载得到空文件');
                }

                const targetPath = path.join(cacheDir, `${parsed.cacheKey}__${finalName}`);
                try { if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath); } catch (_) {}
                fs.renameSync(tmpPath, targetPath);

                if (opts.pin) pinCloudMediaCachePath(targetPath);
                // Enforce LRU cap asynchronously after download completes
                try { pruneCloudMediaCache({ dataDir }); } catch (_) {}

                return {
                    ok: true,
                    cached: false,
                    localPath: targetPath,
                    fileName: finalName,
                    ext,
                    mediaKind: classifyMediaKind(ext, ctype),
                    size: st.size,
                    ref: parsed.canonicalRef,
                    streamUrl: parsed.streamUrl,
                };
            } catch (err) {
                lastErr = err;
                try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (_) {}
                if (!err?.retryable || attempt >= maxRetries) break;
                await new Promise(r => setTimeout(r, 600 * (attempt + 1)));
            }
        }
        return {
            ok: false,
            errorCode: 'CLOUD_DOWNLOAD_FAILED',
            reason: lastErr?.message || String(lastErr || '云端素材下载失败'),
            ref: parsed.canonicalRef,
        };
    })();

    _inflightDownloads.set(inflightKey, job);
    try {
        return await job;
    } finally {
        _inflightDownloads.delete(inflightKey);
    }
}

/**
 * Extract every cloud media reference from a Batch Reels task object.
 */
function collectTaskCloudMediaRefs(task, options = {}) {
    if (!task || typeof task !== 'object') return [];
    const found = [];
    const seen = new Set();
    const pushRef = (val, field) => {
        if (typeof val !== 'string' || !val.trim()) return;
        const parsed = parseCloudMediaRef(val, options);
        if (!parsed) return;
        const key = `${parsed.cacheKey}|${val.trim()}`;
        if (seen.has(key)) return;
        seen.add(key);
        found.push({ field, raw: val.trim(), parsed });
    };

    const topFields = [
        'bgPath', 'bg_path', 'videoPath', 'bgVideoPath',
        'audioPath', 'audio_path', 'voicePath',
        'bgmPath', 'bgm_path',
        'hookPath', 'hookVideoPath', 'hook_path',
        'contentVideoPath',
    ];
    for (const f of topFields) pushRef(task[f], f);

    if (task.cover && typeof task.cover === 'object') {
        pushRef(task.cover.imagePath, 'cover.imagePath');
        pushRef(task.cover.bgPath, 'cover.bgPath');
    }
    if (task.ambientAudio && typeof task.ambientAudio === 'object') {
        pushRef(task.ambientAudio.fsPath, 'ambientAudio.fsPath');
    }
    if (Array.isArray(task.bgClipPool)) {
        task.bgClipPool.forEach((c, idx) => {
            if (typeof c === 'string') pushRef(c, `bgClipPool[${idx}]`);
            else if (c && typeof c === 'object') pushRef(c.path || c.src || c.url, `bgClipPool[${idx}].path`);
        });
    }
    if (Array.isArray(task.overlays)) {
        task.overlays.forEach((ov, idx) => {
            if (!ov || typeof ov !== 'object') return;
            pushRef(ov.src, `overlays[${idx}].src`);
            pushRef(ov.imagePath, `overlays[${idx}].imagePath`);
            pushRef(ov.videoPath, `overlays[${idx}].videoPath`);
            pushRef(ov.mediaPath, `overlays[${idx}].mediaPath`);
        });
    }
    if (Array.isArray(task.insertAudioClips)) {
        task.insertAudioClips.forEach((c, idx) => {
            if (c && typeof c === 'object') {
                pushRef(c.path || c.audioPath, `insertAudioClips[${idx}].path`);
            }
        });
    }
    if (Array.isArray(task.watermarks)) {
        task.watermarks.forEach((w, idx) => {
            if (w && typeof w === 'object') pushRef(w.imagePath || w.src, `watermarks[${idx}].imagePath`);
        });
    }
    return found;
}

/**
 * Shallow/targeted clone of task replacing all cloud refs with cached local file paths
 * (leaves the original project task object 100% untouched so project JSON stays pure-cloud!).
 */
async function materializeTaskCloudMedia(task, opts = {}) {
    if (!task || typeof task !== 'object') {
        return { ok: true, task, materializedPaths: [], cloudRefMap: {}, errors: [] };
    }
    const refs = collectTaskCloudMediaRefs(task, opts);
    if (refs.length === 0) {
        return { ok: true, task, materializedPaths: [], cloudRefMap: {}, errors: [] };
    }

    const cloudRefMap = {};
    const materializedPaths = [];
    const errors = [];
    const concurrency = Math.max(1, Math.min(4, Number(opts.concurrency) || 3));
    let cursor = 0;

    async function worker() {
        while (cursor < refs.length) {
            const item = refs[cursor++];
            const res = await ensureCloudMediaCached(item.parsed, {
                dataDir: opts.dataDir,
                fetchFn: opts.fetchFn,
                pin: Boolean(opts.pin),
                allowLoopback: Boolean(opts.allowLoopback),
            });
            if (res.ok && res.localPath) {
                cloudRefMap[item.raw] = res.localPath;
                if (!materializedPaths.includes(res.localPath)) {
                    materializedPaths.push(res.localPath);
                }
            } else {
                errors.push({ field: item.field, ref: item.raw, reason: res.reason || '下载失败' });
            }
        }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, refs.length) }, () => worker()));

    const swap = (val) => (typeof val === 'string' && cloudRefMap[val.trim()]) ? cloudRefMap[val.trim()] : val;
    const cloned = { ...task };
    for (const f of ['bgPath', 'bg_path', 'videoPath', 'bgVideoPath', 'audioPath', 'audio_path', 'voicePath', 'bgmPath', 'bgm_path', 'hookPath', 'hookVideoPath', 'hook_path', 'contentVideoPath']) {
        if (cloned[f]) cloned[f] = swap(cloned[f]);
    }
    if (cloned.cover && typeof cloned.cover === 'object') {
        cloned.cover = { ...cloned.cover, imagePath: swap(cloned.cover.imagePath), bgPath: swap(cloned.cover.bgPath) };
    }
    if (cloned.ambientAudio && typeof cloned.ambientAudio === 'object') {
        cloned.ambientAudio = { ...cloned.ambientAudio, fsPath: swap(cloned.ambientAudio.fsPath) };
    }
    if (Array.isArray(cloned.bgClipPool)) {
        cloned.bgClipPool = cloned.bgClipPool.map(c => {
            if (typeof c === 'string') return swap(c);
            if (c && typeof c === 'object') {
                return { ...c, path: swap(c.path), src: swap(c.src), url: swap(c.url) };
            }
            return c;
        });
    }
    if (Array.isArray(cloned.overlays)) {
        cloned.overlays = cloned.overlays.map(ov => {
            if (!ov || typeof ov !== 'object') return ov;
            return {
                ...ov,
                src: swap(ov.src),
                imagePath: swap(ov.imagePath),
                videoPath: swap(ov.videoPath),
                mediaPath: swap(ov.mediaPath),
            };
        });
    }
    if (Array.isArray(cloned.insertAudioClips)) {
        cloned.insertAudioClips = cloned.insertAudioClips.map(c => (c && typeof c === 'object')
            ? { ...c, path: swap(c.path), audioPath: swap(c.audioPath) }
            : c);
    }
    if (Array.isArray(cloned.watermarks)) {
        cloned.watermarks = cloned.watermarks.map(w => (w && typeof w === 'object')
            ? { ...w, imagePath: swap(w.imagePath), src: swap(w.src) }
            : w);
    }

    return {
        ok: errors.length === 0,
        task: cloned,
        materializedPaths,
        cloudRefMap,
        errors,
    };
}

async function prefetchTasksCloudMedia(tasks = [], opts = {}) {
    const list = Array.isArray(tasks) ? tasks : [];
    const allRefs = [];
    const seenKeys = new Set();
    for (const t of list) {
        for (const item of collectTaskCloudMediaRefs(t, opts)) {
            if (seenKeys.has(item.parsed.cacheKey)) continue;
            seenKeys.add(item.parsed.cacheKey);
            allRefs.push(item);
        }
    }
    if (allRefs.length === 0) return { ok: true, prefetched: 0, errors: [] };

    let prefetched = 0;
    const errors = [];
    const concurrency = Math.max(1, Math.min(3, Number(opts.concurrency) || 2));
    let cursor = 0;

    async function worker() {
        while (cursor < allRefs.length) {
            const item = allRefs[cursor++];
            const res = await ensureCloudMediaCached(item.parsed, {
                dataDir: opts.dataDir,
                fetchFn: opts.fetchFn,
                pin: false,
                allowLoopback: Boolean(opts.allowLoopback),
            });
            if (res.ok) prefetched++;
            else errors.push({ ref: item.raw, reason: res.reason });
        }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, allRefs.length) }, () => worker()));
    return { ok: errors.length === 0, prefetched, total: allRefs.length, errors };
}

// ── Multi-format Cloud Link Manifest Parser (JSON / CSV / TSV / TXT) ──

function _splitCsvLine(line, sep = ',') {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
            else inQuotes = !inQuotes;
        } else if (ch === sep && !inQuotes) {
            out.push(cur.trim());
            cur = '';
        } else {
            cur += ch;
        }
    }
    out.push(cur.trim());
    return out;
}

function parseCloudLinksManifestText(rawText, options = {}) {
    const text = String(rawText || '').replace(/^\uFEFF/, '').trim();
    if (!text) return [];
    const defaultCategory = String(options.defaultCategory || '云端素材').trim() || '云端素材';
    const entries = [];

    // 1. Try JSON first
    if (text.startsWith('[') || text.startsWith('{')) {
        try {
            const parsed = JSON.parse(text);
            const arr = Array.isArray(parsed)
                ? parsed
                : (Array.isArray(parsed.items) ? parsed.items
                    : (Array.isArray(parsed.links) ? parsed.links
                        : (Array.isArray(parsed.materials) ? parsed.materials : [])));
            for (const row of arr) {
                if (typeof row === 'string') {
                    const u = row.trim();
                    if (u) entries.push({ url: u, name: '', category: defaultCategory, mediaKind: '' });
                } else if (row && typeof row === 'object') {
                    const u = String(row.url || row.link || row.sourceUrl || row.canonicalRef || row.driveUrl || row.src || '').trim();
                    if (!u) continue;
                    entries.push({
                        url: u,
                        name: String(row.name || row.title || row.fileName || '').trim(),
                        category: String(row.category || row.folder || row.series || row.tag || defaultCategory).trim() || defaultCategory,
                        mediaKind: String(row.mediaKind || row.type || row.kind || '').trim().toLowerCase(),
                    });
                }
            }
            if (entries.length > 0) return entries;
        } catch (_) {
            // Fall through to CSV / plain text
        }
    }

    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#') && !l.startsWith('//'));
    if (lines.length === 0) return [];

    // 2. Check if CSV/TSV with header row
    const firstSep = lines[0].includes('\t') ? '\t' : (lines[0].includes(',') ? ',' : '');
    if (firstSep) {
        const headerCols = _splitCsvLine(lines[0], firstSep).map(c => c.toLowerCase().replace(/\s+/g, '_'));
        const urlColIdx = headerCols.findIndex(c => /^(url|link|drive_url|cloud_url|href|src|链接|云端链接|地址)$/.test(c));
        if (urlColIdx >= 0) {
            const nameColIdx = headerCols.findIndex(c => /^(name|title|filename|file_name|名称|文件名|标题)$/.test(c));
            const catColIdx = headerCols.findIndex(c => /^(category|folder|series|tag|group|分类|文件夹|系列)$/.test(c));
            const kindColIdx = headerCols.findIndex(c => /^(type|kind|mediakind|media_kind|类型)$/.test(c));
            for (let i = 1; i < lines.length; i++) {
                const cols = _splitCsvLine(lines[i], firstSep);
                const u = String(cols[urlColIdx] || '').trim();
                if (!u) continue;
                entries.push({
                    url: u,
                    name: nameColIdx >= 0 ? String(cols[nameColIdx] || '').trim() : '',
                    category: (catColIdx >= 0 && cols[catColIdx]) ? String(cols[catColIdx]).trim() : defaultCategory,
                    mediaKind: kindColIdx >= 0 ? String(cols[kindColIdx] || '').trim().toLowerCase() : '',
                });
            }
            return entries;
        }
    }

    // 3. Plain text: bare URLs, `name | url`, `category | name | url`, or inline URLs
    for (const line of lines) {
        if (line.includes('|')) {
            const parts = line.split('|').map(s => s.trim()).filter(Boolean);
            const urlPartIdx = parts.findIndex(p => /^(?:https?:\/\/|gdrive:\/\/|cloud-media:\/\/)/i.test(p));
            if (urlPartIdx >= 0) {
                const u = parts[urlPartIdx];
                const others = parts.filter((_, idx) => idx !== urlPartIdx);
                entries.push({
                    url: u,
                    name: others.length >= 2 ? others[1] : (others[0] || ''),
                    category: others.length >= 2 ? others[0] : defaultCategory,
                    mediaKind: '',
                });
                continue;
            }
        }
        // Extract any http(s):// or gdrive:// URLs on the line
        const urlMatches = line.match(/(?:https?:\/\/|gdrive:\/\/|cloud-media:\/\/)[^\s"'<>]+/gi) || [];
        for (const u of urlMatches) {
            const cleanedUrl = u.replace(/[,;)]+$/, '');
            const prefix = line.slice(0, line.indexOf(u)).replace(/[:：,\t-]+$/, '').trim();
            entries.push({
                url: cleanedUrl,
                name: prefix && !/^https?:/i.test(prefix) ? prefix : '',
                category: defaultCategory,
                mediaKind: '',
            });
        }
    }
    return entries;
}

function _readCatalog(dataDir) {
    try {
        const p = getCloudMediaCatalogPath(dataDir);
        if (!fs.existsSync(p)) return { version: 1, updatedAt: 0, items: [] };
        const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
        return {
            version: 1,
            updatedAt: Number(parsed.updatedAt) || 0,
            items: Array.isArray(parsed.items) ? parsed.items : [],
        };
    } catch (_) {
        return { version: 1, updatedAt: 0, items: [] };
    }
}

function _writeCatalog(catalog, dataDir) {
    const p = getCloudMediaCatalogPath(dataDir);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const payload = { version: 1, updatedAt: Date.now(), items: Array.isArray(catalog.items) ? catalog.items : [] };
    const tmp = `${p}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, p);
    return payload;
}

function listCloudMaterials(filter = {}, dataDir) {
    const catalog = _readCatalog(dataDir);
    const q = String(filter.query || filter.q || '').trim().toLowerCase();
    const kind = String(filter.mediaKind || filter.type || '').trim().toLowerCase();
    const cat = String(filter.category || '').trim();
    const categories = new Set();

    const decorated = catalog.items.map(item => {
        if (item.category) categories.add(item.category);
        const parsed = parseCloudMediaRef(item.canonicalRef || item.sourceUrl, { allowLoopback: Boolean(filter.allowLoopback) });
        const hit = parsed ? findCachedCloudMedia(parsed, dataDir) : null;
        return {
            ...item,
            cached: Boolean(hit),
            cachedSize: hit ? hit.size : 0,
            cachedPath: hit ? hit.localPath : '',
        };
    }).filter(item => {
        if (kind && kind !== 'all' && item.mediaKind !== kind) return false;
        if (cat && cat !== 'all' && item.category !== cat) return false;
        if (q) {
            const hay = `${item.name || ''} ${item.category || ''} ${item.sourceUrl || ''} ${item.canonicalRef || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });

    return {
        ok: true,
        total: catalog.items.length,
        filteredCount: decorated.length,
        categories: [...categories].sort(),
        items: decorated,
        cacheStats: getCloudMediaCacheStats(dataDir),
    };
}

async function importCloudMaterials(input = {}, opts = {}) {
    const dataDir = opts.dataDir || input.dataDir;
    const defaultCategory = String(input.category || opts.defaultCategory || '云端素材').trim() || '云端素材';
    const rawEntries = [];

    if (typeof input === 'string') {
        if (fs.existsSync(input) && fs.statSync(input).isFile()) {
            rawEntries.push(...parseCloudLinksManifestText(fs.readFileSync(input, 'utf8'), { defaultCategory }));
        } else {
            rawEntries.push(...parseCloudLinksManifestText(input, { defaultCategory }));
        }
    } else if (Array.isArray(input)) {
        for (const row of input) {
            if (typeof row === 'string') rawEntries.push({ url: row.trim(), name: '', category: defaultCategory, mediaKind: '' });
            else if (row && typeof row === 'object' && row.url) rawEntries.push({ ...row, category: row.category || defaultCategory });
        }
    } else if (input && typeof input === 'object') {
        if (input.filePath && fs.existsSync(input.filePath)) {
            rawEntries.push(...parseCloudLinksManifestText(fs.readFileSync(input.filePath, 'utf8'), { defaultCategory }));
        }
        if (input.text) {
            rawEntries.push(...parseCloudLinksManifestText(input.text, { defaultCategory }));
        }
        if (input.url) {
            rawEntries.push({ url: String(input.url).trim(), name: String(input.name || '').trim(), category: defaultCategory, mediaKind: String(input.mediaKind || '').trim() });
        }
        if (Array.isArray(input.urls)) {
            for (const u of input.urls) {
                if (typeof u === 'string' && u.trim()) rawEntries.push({ url: u.trim(), name: '', category: defaultCategory, mediaKind: '' });
            }
        }
        if (Array.isArray(input.items)) {
            for (const it of input.items) {
                if (it && typeof it === 'object' && (it.url || it.canonicalRef)) {
                    rawEntries.push({
                        url: String(it.url || it.canonicalRef).trim(),
                        name: String(it.name || '').trim(),
                        category: String(it.category || defaultCategory).trim(),
                        mediaKind: String(it.mediaKind || it.type || '').trim(),
                    });
                }
            }
        }
    }

    const catalog = _readCatalog(dataDir);
    const byKey = new Map(catalog.items.map(it => [it.cacheKey, it]));
    let addedCount = 0;
    let updatedCount = 0;
    let folderScannedCount = 0;
    const errors = [];
    const importedItems = [];

    for (const entry of rawEntries) {
        const rawUrl = String(entry.url || '').trim();
        if (!rawUrl) continue;

        // Check if it is a Google Drive Folder -> recursively scan without downloading files!
        const gdInfo = cloudAssetLibrary.parseGoogleDriveUrl(rawUrl);
        if (gdInfo && (gdInfo.kind === 'gdrive_folder' || gdInfo.kind === 'folder') && gdInfo.id) {
            try {
                const scanRes = await cloudAssetLibrary.scanGoogleDriveFolder(gdInfo.id, {
                    maxDepth: Number(opts.maxDepth) || 3,
                    fetchText: opts.fetchText,
                    rootTitle: entry.name || entry.category || '',
                });
                folderScannedCount++;
                const folderItems = Array.isArray(scanRes?.items) ? scanRes.items : [];
                for (const fi of folderItems) {
                    const parsed = parseCloudMediaRef(`gdrive://${fi.driveFileId}/${encodeURIComponent(fi.name || `${fi.driveFileId}.mp4`)}`, opts);
                    if (!parsed) continue;
                    const rec = {
                        id: parsed.cacheKey,
                        cacheKey: parsed.cacheKey,
                        kind: parsed.kind,
                        driveFileId: parsed.driveFileId,
                        name: fi.name || parsed.fileName,
                        ext: fi.ext || parsed.ext,
                        mediaKind: fi.mediaKind || parsed.mediaKind,
                        category: fi.category || entry.category || scanRes.title || defaultCategory,
                        canonicalRef: parsed.canonicalRef,
                        sourceUrl: parsed.sourceUrl,
                        streamUrl: parsed.streamUrl,
                        thumbUrl: fi.thumbUrl || parsed.thumbUrl,
                        addedAt: Date.now(),
                    };
                    if (byKey.has(rec.cacheKey)) updatedCount++;
                    else addedCount++;
                    byKey.set(rec.cacheKey, rec);
                    importedItems.push(rec);
                }
            } catch (err) {
                errors.push({ url: rawUrl, reason: err?.message || String(err) });
            }
            continue;
        }

        // Single Google Drive file or direct HTTP/HTTPS URL
        const parsed = parseCloudMediaRef(rawUrl, { fileName: entry.name, allowLoopback: Boolean(opts.allowLoopback) });
        if (!parsed) {
            errors.push({ url: rawUrl, reason: '无效或不受支持的云端链接' });
            continue;
        }
        const rec = {
            id: parsed.cacheKey,
            cacheKey: parsed.cacheKey,
            kind: parsed.kind,
            driveFileId: parsed.driveFileId,
            name: entry.name || parsed.fileName,
            ext: parsed.ext,
            mediaKind: entry.mediaKind || parsed.mediaKind,
            category: entry.category || defaultCategory,
            canonicalRef: parsed.canonicalRef,
            sourceUrl: parsed.sourceUrl,
            streamUrl: parsed.streamUrl,
            thumbUrl: parsed.thumbUrl,
            addedAt: Date.now(),
        };
        if (byKey.has(rec.cacheKey)) updatedCount++;
        else addedCount++;
        byKey.set(rec.cacheKey, rec);
        importedItems.push(rec);
    }

    const saved = _writeCatalog({ items: [...byKey.values()] }, dataDir);
    return {
        ok: importedItems.length > 0 || errors.length === 0,
        addedCount,
        updatedCount,
        folderScannedCount,
        total: saved.items.length,
        importedItems,
        errors,
    };
}

function removeCloudMaterials(opts = {}, dataDir) {
    const catalog = _readCatalog(dataDir);
    const idSet = new Set(Array.isArray(opts.ids) ? opts.ids : (opts.id ? [opts.id] : []));
    const cat = String(opts.category || '').trim();
    const clearAll = Boolean(opts.clearAll);
    const next = clearAll
        ? []
        : catalog.items.filter(it => {
            if (idSet.size > 0 && (idSet.has(it.id) || idSet.has(it.cacheKey))) return false;
            if (cat && it.category === cat) return false;
            return true;
        });
    const removed = catalog.items.length - next.length;
    _writeCatalog({ items: next }, dataDir);
    return { ok: true, removed, total: next.length };
}

function _normalizeMatchStem(str) {
    return path.basename(String(str || ''), path.extname(String(str || '')))
        .toLowerCase()
        .replace(/[\s_\-()（）【】[\]]+/g, '');
}

/**
 * Assign cloud materials onto tasks (pure lightweight cloud refs, ZERO local download!).
 */
function matchCloudMaterialsToTasks(tasks = [], catalogItems = [], options = {}) {
    const list = Array.isArray(tasks) ? tasks : [];
    const mediaFilter = String(options.mediaKind || '').toLowerCase();
    const categoryFilter = String(options.category || '').trim();
    const pool = (Array.isArray(catalogItems) ? catalogItems : []).filter(it => {
        if (!it || !(it.canonicalRef || it.sourceUrl)) return false;
        if (mediaFilter && mediaFilter !== 'all' && it.mediaKind !== mediaFilter) return false;
        if (categoryFilter && categoryFilter !== 'all' && it.category !== categoryFilter) return false;
        return true;
    });
    if (list.length === 0 || pool.length === 0) {
        return { ok: false, matchedCount: 0, reason: pool.length === 0 ? '没有可匹配的云端素材' : '没有可匹配的任务' };
    }

    const mode = String(options.mode || 'sequential').toLowerCase(); // 'by-name' | 'sequential' | 'random'
    const targetField = String(options.targetField || 'bgPath');
    const byStem = new Map();
    for (const item of pool) {
        const stem = _normalizeMatchStem(item.name || item.fileName || '');
        if (stem && !byStem.has(stem)) byStem.set(stem, item);
    }

    let seed = Number(options.seed) || 1337;
    const nextRand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 0x100000000;
    };

    let matchedCount = 0;
    const assignments = [];

    list.forEach((task, idx) => {
        if (!task || typeof task !== 'object') return;
        let chosen = null;
        if (mode === 'by-name') {
            const taskStem = _normalizeMatchStem(task.baseName || task.fileName || task.id || '');
            chosen = byStem.get(taskStem) || null;
            if (!chosen && taskStem) {
                chosen = pool.find(it => {
                    const s = _normalizeMatchStem(it.name || '');
                    return s && (s.includes(taskStem) || taskStem.includes(s));
                }) || null;
            }
            if (!chosen && options.fallbackSequential) {
                chosen = pool[idx % pool.length];
            }
        } else if (mode === 'random') {
            chosen = pool[Math.floor(nextRand() * pool.length)];
        } else {
            chosen = pool[idx % pool.length];
        }

        if (!chosen) return;
        const ref = chosen.canonicalRef || chosen.sourceUrl;
        if (targetField === 'bgClipPool') {
            if (!Array.isArray(task.bgClipPool)) task.bgClipPool = [];
            if (!task.bgClipPool.includes(ref)) task.bgClipPool.push(ref);
            task.bgMode = 'multi';
        } else {
            task[targetField] = ref;
            if (targetField === 'bgPath') {
                task.bgName = chosen.name || path.basename(ref);
            }
        }
        matchedCount++;
        assignments.push({ taskIndex: idx, taskId: task.id || '', targetField, ref, materialName: chosen.name });
    });

    return { ok: true, matchedCount, totalTasks: list.length, assignments };
}

module.exports = {
    DEFAULT_MAX_CACHE_BYTES,
    VIDEO_EXTS,
    AUDIO_EXTS,
    IMAGE_EXTS,
    SUBTITLE_EXTS,
    ALL_ALLOWED_EXTS,
    EXT_TO_MIME,
    getCloudMediaCacheDir,
    getCloudMediaSettings,
    saveCloudMediaSettings,
    sanitizeFileName,
    classifyMediaKind,
    isPrivateOrLocalHost,
    isSafeRemoteMediaUrl,
    extractDriveFileIdFromUrl,
    parseCloudMediaRef,
    isCloudMediaRef,
    toCloudStreamUrl,
    pinCloudMediaCachePath,
    unpinCloudMediaCachePath,
    isCloudMediaCachePathPinned,
    findCachedCloudMedia,
    getCloudMediaCacheStats,
    pruneCloudMediaCache,
    releaseCloudMediaCacheFiles,
    ensureCloudMediaCached,
    collectTaskCloudMediaRefs,
    materializeTaskCloudMedia,
    prefetchTasksCloudMedia,
    parseCloudLinksManifestText,
    listCloudMaterials,
    importCloudMaterials,
    removeCloudMaterials,
    matchCloudMaterialsToTasks,
};
