'use strict';

/**
 * VideoKit Official AES-256-GCM Encrypted Cloud Hook Vault (`electron/services/hook-vault.js`)
 *
 * Provides zero-config, password-protected cloud sync for the official 152-video 1080p hook pack
 * hosted on GitHub Releases (`assets-hooks-v1`):
 *  - Without valid VIP authorization, only aggregate metadata (`totalCount`, `seriesCount`) is shown;
 *    zero filenames, thumbnails, or MP4 bytes can be decrypted.
 *  - With VIP authorization (either Official VIP Internal Password OR Official Cloudflare VIP Hub),
 *    unwraps the 256-bit Master Vault Key (MVK) via AES-256-GCM key slots, downloads & decrypts
 *    `vault-catalog.vkh` (~5.5 MB) to populate ALL 152 cover thumbnails in ~2 seconds, and supports
 *    instant 1-click download+decrypt per video or concurrent batch sync with breakpoint resume.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const axios = require('axios');
const vipLicense = require('./vip-license');
const runtimeSeal = require('./runtime-seal');
const hookLib = require('./hook-video-library');

const DEFAULT_VAULT_TAG = 'assets-hooks-v1';
const DEFAULT_VAULT_BASE_URL = `https://github.com/golsaysea/videokit-Y/releases/download/${DEFAULT_VAULT_TAG}`;
const MAGIC_CATALOG = Buffer.from('VKC1', 'ascii');
const MAGIC_VIDEO = Buffer.from('VKV1', 'ascii');
const HEADER_CACHE_TTL_MS = 6 * 3600 * 1000;
const HTTP_HEADERS = {
    'User-Agent': 'VideoKit-HookVault/4.9.3',
    Accept: '*/*',
};

let _memMvk = null;
let _memCatalog = null;
let _memHeader = null;
let _pendingRawVipCode = '';

let _syncProgress = {
    running: false,
    cancelled: false,
    done: false,
    series: '',
    total: 0,
    completed: 0,
    downloaded: 0,
    skipped: 0,
    failed: 0,
    currentName: '',
    error: '',
    startedAt: 0,
};

function getVaultMetaDir(customCacheDir = '') {
    const cacheDir = customCacheDir ? path.resolve(customCacheDir) : hookLib.getHookCacheDir();
    const dir = path.join(cacheDir, '.vault');
    try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {}
    return dir;
}

function getSafeStorage() {
    try { return require('electron').safeStorage; } catch (_) { return null; }
}

function _getProtectedMvkPath(customCacheDir = '') {
    return path.join(getVaultMetaDir(customCacheDir), 'mvk.sealed');
}

function _saveProtectedMvk(mvkBuf, customCacheDir = '') {
    if (!Buffer.isBuffer(mvkBuf) || mvkBuf.length !== 32) return;
    _memMvk = Buffer.from(mvkBuf);
    try {
        const ss = getSafeStorage();
        if (ss && typeof ss.isEncryptionAvailable === 'function' && ss.isEncryptionAvailable()) {
            const enc = ss.encryptString(mvkBuf.toString('base64'));
            fs.writeFileSync(_getProtectedMvkPath(customCacheDir), enc.toString('base64'), 'utf8');
        }
    } catch (_) {}
}

function _loadProtectedMvk(customCacheDir = '') {
    if (Buffer.isBuffer(_memMvk) && _memMvk.length === 32) return _memMvk;
    try {
        const p = _getProtectedMvkPath(customCacheDir);
        if (!fs.existsSync(p)) return null;
        const ss = getSafeStorage();
        if (ss && typeof ss.isEncryptionAvailable === 'function' && ss.isEncryptionAvailable()) {
            const b64 = ss.decryptString(Buffer.from(fs.readFileSync(p, 'utf8').trim(), 'base64'));
            const buf = Buffer.from(b64, 'base64');
            if (buf.length === 32) {
                _memMvk = buf;
                return _memMvk;
            }
        }
    } catch (_) {}
    return null;
}

function clearCachedVaultKey(customCacheDir = '') {
    _memMvk = null;
    _memCatalog = null;
    _pendingRawVipCode = '';
    try {
        const p = _getProtectedMvkPath(customCacheDir);
        if (fs.existsSync(p)) fs.unlinkSync(p);
    } catch (_) {}
}

function noteVerifiedRawVipCode(rawCode) {
    const clean = String(rawCode == null ? '' : rawCode).replace(/^[\r\n]+|[\r\n]+$/g, '');
    if (clean) {
        _pendingRawVipCode = clean;
        // Eagerly unwrap MVK if header is already cached on disk
        if (_memHeader?.slots?.vip_code) {
            try {
                const mvk = unwrapKeySlot(_memHeader.slots.vip_code, clean);
                _saveProtectedMvk(mvk);
            } catch (_) {}
        }
    }
}

function unwrapKeySlot(slot, passphrase) {
    if (!slot || !passphrase) throw new Error('Missing key slot or passphrase');
    const salt = Buffer.from(String(slot.salt), 'base64');
    const iv = Buffer.from(String(slot.iv), 'base64');
    const tag = Buffer.from(String(slot.tag), 'base64');
    const wrapped = Buffer.from(String(slot.wrapped), 'base64');
    const kek = crypto.scryptSync(Buffer.from(String(passphrase), 'utf8'), salt, 32, {
        N: Number(slot.N) || 16384,
        r: Number(slot.r) || 8,
        p: Number(slot.p) || 1,
    });
    const decipher = crypto.createDecipheriv('aes-256-gcm', kek, iv);
    decipher.setAuthTag(tag);
    const out = Buffer.concat([decipher.update(wrapped), decipher.final()]);
    if (out.length !== 32) throw new Error('Invalid unwrapped MVK length');
    return out;
}

function decryptBufferContainer(expectedMagicBuf, mvkBuf, containerBuf) {
    if (!Buffer.isBuffer(containerBuf) || containerBuf.length < 33) {
        throw new Error('加密数据包体积异常或已损坏');
    }
    if (!containerBuf.subarray(0, 4).equals(expectedMagicBuf)) {
        throw new Error('加密数据包格式标识不匹配');
    }
    const iv = containerBuf.subarray(4, 16);
    const tag = containerBuf.subarray(16, 32);
    const enc = containerBuf.subarray(32);
    const decipher = crypto.createDecipheriv('aes-256-gcm', mvkBuf, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]);
}

function decryptEncryptedVideoFile(mvkBuf, encFilePath, outPlainPath, expectedSha256 = '') {
    const buf = fs.readFileSync(encFilePath);
    const plain = decryptBufferContainer(MAGIC_VIDEO, mvkBuf, buf);
    if (expectedSha256) {
        const actual = crypto.createHash('sha256').update(plain).digest('hex');
        if (actual !== String(expectedSha256).toLowerCase()) {
            throw new Error('解密后文件校验不一致，请重新下载');
        }
    }
    const partPath = `${outPlainPath}.dec_${Date.now()}`;
    fs.mkdirSync(path.dirname(outPlainPath), { recursive: true });
    fs.writeFileSync(partPath, plain);
    if (fs.existsSync(outPlainPath)) fs.unlinkSync(outPlainPath);
    fs.renameSync(partPath, outPlainPath);
    return plain.length;
}

async function _downloadToBuffer(url, timeoutMs = 45000) {
    let lastErr = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            const resp = await axios.get(url, {
                headers: HTTP_HEADERS,
                responseType: 'arraybuffer',
                maxRedirects: 8,
                timeout: timeoutMs,
                validateStatus: () => true,
            });
            if (resp.status >= 200 && resp.status < 300 && resp.data) {
                return Buffer.from(resp.data);
            }
            lastErr = new Error(`HTTP ${resp.status}`);
        } catch (err) {
            lastErr = err;
        }
        if (attempt < 3) await new Promise(r => setTimeout(r, 700 * attempt));
    }
    throw lastErr || new Error('下载失败');
}

async function _downloadToFile(url, destPath, timeoutMs = 120000) {
    let lastErr = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
        const tmpPath = `${destPath}.dl_${Date.now()}_${attempt}`;
        try {
            const resp = await axios.get(url, {
                headers: HTTP_HEADERS,
                responseType: 'stream',
                maxRedirects: 8,
                timeout: timeoutMs,
                validateStatus: () => true,
            });
            if (resp.status < 200 || resp.status >= 300) {
                lastErr = new Error(`HTTP ${resp.status}`);
                continue;
            }
            fs.mkdirSync(path.dirname(destPath), { recursive: true });
            await new Promise((resolve, reject) => {
                const ws = fs.createWriteStream(tmpPath);
                resp.data.on('error', reject);
                ws.on('error', reject);
                ws.on('finish', resolve);
                resp.data.pipe(ws);
            });
            if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
            fs.renameSync(tmpPath, destPath);
            return destPath;
        } catch (err) {
            try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (_) {}
            lastErr = err;
            if (attempt < 3) await new Promise(r => setTimeout(r, 900 * attempt));
        }
    }
    throw lastErr || new Error('下载失败');
}

async function fetchVaultHeader(options = {}) {
    const baseUrl = String(options.baseUrl || DEFAULT_VAULT_BASE_URL).replace(/\/+$/, '');
    const customCacheDir = options.customCacheDir || '';
    const metaDir = getVaultMetaDir(customCacheDir);
    const localHeaderPath = path.join(metaDir, 'vault-header.json');

    if (!options.forceRefresh && _memHeader && !options.baseUrl) {
        return _memHeader;
    }
    if (!options.forceRefresh && fs.existsSync(localHeaderPath)) {
        try {
            const st = fs.statSync(localHeaderPath);
            if (Date.now() - st.mtimeMs < HEADER_CACHE_TTL_MS) {
                const parsed = JSON.parse(fs.readFileSync(localHeaderPath, 'utf8'));
                if (parsed && parsed.slots && parsed.catalogAsset) {
                    if (!options.baseUrl) _memHeader = parsed;
                    return parsed;
                }
            }
        } catch (_) {}
    }

    try {
        const buf = await _downloadToBuffer(`${baseUrl}/vault-header.json`, 20000);
        const parsed = JSON.parse(buf.toString('utf8'));
        if (!parsed || !parsed.slots || !parsed.catalogAsset) {
            throw new Error('云端钩子库清单格式无效');
        }
        try {
            fs.writeFileSync(localHeaderPath, JSON.stringify(parsed, null, 2), 'utf8');
        } catch (_) {}
        if (!options.baseUrl) _memHeader = parsed;
        return parsed;
    } catch (err) {
        // Offline fallback to cached header on disk
        if (fs.existsSync(localHeaderPath)) {
            try {
                const parsed = JSON.parse(fs.readFileSync(localHeaderPath, 'utf8'));
                if (parsed && parsed.slots) return parsed;
            } catch (_) {}
        }
        throw err;
    }
}

function _resolveVaultMvk(header, options = {}) {
    const customCacheDir = options.customCacheDir || '';
    const status = vipLicense.getLicenseStatus({ expectedHashOverride: options.expectedHashOverride });
    if (!status.unlocked && !options.rawVipCode) {
        return null;
    }

    // 1. Direct VIP password unwrap (works even without sealed runtime file)
    const candidateCode = String(options.rawVipCode || _pendingRawVipCode || '').replace(/^[\r\n]+|[\r\n]+$/g, '');
    if (candidateCode && header?.slots?.vip_code) {
        try {
            const mvk = unwrapKeySlot(header.slots.vip_code, candidateCode);
            _saveProtectedMvk(mvk, customCacheDir);
            return mvk;
        } catch (_) {}
    }

    // 2. Previously unwrapped OS-DPAPI-protected MVK (only honored when VIP status is valid!)
    if (status.unlocked) {
        const cached = _loadProtectedMvk(customCacheDir);
        if (cached) return cached;
    }

    // 3. Official build sealed client secret + verified VIP status (covers Cloudflare VIP & already-verified VIP installs)
    if (status.unlocked && header?.slots?.cloudflare_vip) {
        const clientSecret = String(options.cloudClientSecret || runtimeSeal.getOfficialCloudClientSecret() || '').trim();
        const vipHash = String(options.expectedHashOverride || vipLicense.OFFICIAL_VIP_HASH).trim().toLowerCase();
        if (clientSecret && vipHash) {
            try {
                const mvk = unwrapKeySlot(header.slots.cloudflare_vip, `${clientSecret}:${vipHash}`);
                _saveProtectedMvk(mvk, customCacheDir);
                return mvk;
            } catch (_) {}
        }
    }

    return null;
}

function _findExistingLocalHookFile(cacheDir, series, fileName) {
    const cleanSeries = String(series || '默认系列').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim() || '默认系列';
    const safeName = hookLib.sanitizeHookFileName(fileName);
    const candidates = [
        path.resolve(cacheDir, cleanSeries, safeName),
        path.resolve(cacheDir, '云端钩子', cleanSeries, safeName),
        path.resolve(cacheDir, cleanSeries, fileName),
        path.resolve(cacheDir, '云端钩子', cleanSeries, fileName),
    ];
    for (const cand of candidates) {
        try {
            const st = fs.statSync(cand);
            if (st.isFile() && st.size > 4096) return { path: cand, sizeBytes: st.size };
        } catch (_) {}
    }
    return null;
}

function _resolveVaultTargetPath(cacheDir, series, fileName) {
    const cleanSeries = String(series || '默认系列').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim() || '默认系列';
    const safeName = hookLib.sanitizeHookFileName(fileName);
    const targetDir = path.resolve(cacheDir, cleanSeries);
    const relDir = path.relative(path.resolve(cacheDir), targetDir);
    if (!relDir || relDir.startsWith('..') || path.isAbsolute(relDir)) {
        throw new Error('非法钩子系列目录名');
    }
    const targetPath = path.resolve(targetDir, safeName);
    const relFile = path.relative(targetDir, targetPath);
    if (!relFile || relFile.startsWith('..') || path.isAbsolute(relFile)) {
        throw new Error('非法钩子文件名');
    }
    return { targetDir, targetPath, safeName, cleanSeries };
}

function _materializeVaultThumbnails(catalogItems, cacheDir) {
    const thumbMap = new Map();
    for (const it of (catalogItems || [])) {
        if (!it) continue;
        try {
            const { targetDir, safeName } = _resolveVaultTargetPath(cacheDir, it.series, it.name);
            const stem = path.basename(safeName, path.extname(safeName));
            const thumbPath = path.join(targetDir, '.thumbs', `${stem}.jpg`);
            if (!fs.existsSync(thumbPath) || fs.statSync(thumbPath).size < 512) {
                if (it.thumbB64) {
                    fs.mkdirSync(path.dirname(thumbPath), { recursive: true });
                    fs.writeFileSync(thumbPath, Buffer.from(it.thumbB64, 'base64'));
                }
            }
            if (fs.existsSync(thumbPath)) {
                thumbMap.set(it.id, thumbPath);
            }
        } catch (_) {}
    }
    return thumbMap;
}

function _annotateVaultItems(catalogItems, cacheDir, thumbMap = null) {
    return (catalogItems || []).map((it) => {
        const existing = _findExistingLocalHookFile(cacheDir, it.series, it.name);
        const { targetDir, safeName } = _resolveVaultTargetPath(cacheDir, it.series, it.name);
        const stem = path.basename(safeName, path.extname(safeName));
        const expectedThumb = (thumbMap && thumbMap.get(it.id)) || path.join(targetDir, '.thumbs', `${stem}.jpg`);
        const thumbPath = (expectedThumb && fs.existsSync(expectedThumb)) ? expectedThumb : '';
        return {
            id: it.id,
            assetName: it.assetName,
            series: it.series,
            name: it.name,
            displayName: it.displayName || String(it.name || '').replace(/\.[^.]+$/, ''),
            sizeBytes: Number(it.sizeBytes) || 0,
            durationSec: Number(it.durationSec) || 0,
            sha256: it.sha256 || '',
            source: 'vault',
            cached: Boolean(existing),
            localPath: existing ? existing.path : '',
            thumbPath,
        };
    });
}

async function getVaultCatalog(options = {}) {
    const baseUrl = String(options.baseUrl || DEFAULT_VAULT_BASE_URL).replace(/\/+$/, '');
    const customCacheDir = options.customCacheDir || '';
    const cacheDir = customCacheDir ? path.resolve(customCacheDir) : hookLib.getHookCacheDir();
    const vipStatus = vipLicense.getLicenseStatus({ expectedHashOverride: options.expectedHashOverride });

    let header = null;
    try {
        header = await fetchVaultHeader({ baseUrl, customCacheDir, forceRefresh: Boolean(options.forceRefresh) });
    } catch (err) {
        return {
            ok: false,
            unlocked: Boolean(vipStatus.unlocked),
            reason: `连接官方云端钩子库失败: ${err?.message || err}`,
            totalCount: 151,
            seriesCount: 6,
            items: [],
            seriesList: [],
        };
    }

    if (!vipStatus.unlocked && !options.rawVipCode) {
        return {
            ok: true,
            unlocked: false,
            locked: true,
            tag: header.tag || DEFAULT_VAULT_TAG,
            totalCount: Number(header.totalCount) || 151,
            seriesCount: Number(header.seriesCount) || 6,
            totalBytes: Number(header.totalBytes) || 0,
            cachedCount: 0,
            items: [],
            seriesList: [],
            message: '🔒 官方云端精选钩子库已加密保护，输入 VIP 官方密码或连接官方 Cloudflare 中控即可一键解锁。',
        };
    }

    const mvk = _resolveVaultMvk(header, options);
    if (!mvk) {
        return {
            ok: true,
            unlocked: false,
            locked: true,
            needsPasswordReenter: true,
            tag: header.tag || DEFAULT_VAULT_TAG,
            totalCount: Number(header.totalCount) || 151,
            seriesCount: Number(header.seriesCount) || 6,
            totalBytes: Number(header.totalBytes) || 0,
            cachedCount: 0,
            items: [],
            seriesList: [],
            message: '🔑 请重新输入一次官方 VIP 密码以激活本机加密钩子解密密钥。',
        };
    }

    const metaDir = getVaultMetaDir(customCacheDir);
    const localCatalogPath = path.join(metaDir, 'vault-catalog.vkh');
    let catalogObj = (!options.forceRefresh && !options.baseUrl && _memCatalog && _memCatalog._sha256 === header.catalogSha256)
        ? _memCatalog
        : null;

    if (!catalogObj) {
        let needDownload = true;
        if (!options.forceRefresh && fs.existsSync(localCatalogPath)) {
            try {
                const diskBuf = fs.readFileSync(localCatalogPath);
                const diskSha = crypto.createHash('sha256').update(diskBuf).digest('hex');
                if (!header.catalogSha256 || diskSha === header.catalogSha256) {
                    needDownload = false;
                }
            } catch (_) {}
        }
        if (needDownload) {
            const encBuf = await _downloadToBuffer(`${baseUrl}/${encodeURIComponent(header.catalogAsset || 'vault-catalog.vkh')}`, 60000);
            if (header.catalogSha256) {
                const dlSha = crypto.createHash('sha256').update(encBuf).digest('hex');
                if (dlSha !== header.catalogSha256) {
                    throw new Error('云端钩子目录校验失败，请重试');
                }
            }
            fs.writeFileSync(localCatalogPath, encBuf);
        }

        const encCatalogBuf = fs.readFileSync(localCatalogPath);
        const gzPlain = decryptBufferContainer(MAGIC_CATALOG, mvk, encCatalogBuf);
        const parsed = JSON.parse(zlib.gunzipSync(gzPlain).toString('utf8'));
        parsed._sha256 = header.catalogSha256 || '';
        catalogObj = parsed;
        if (!options.baseUrl) _memCatalog = catalogObj;
    }

    const thumbMap = _materializeVaultThumbnails(catalogObj.items, cacheDir);
    const annotated = _annotateVaultItems(catalogObj.items, cacheDir, thumbMap);
    const cachedCount = annotated.filter(it => it.cached).length;
    const seriesList = Array.from(new Set(annotated.map(it => it.series)));

    return {
        ok: true,
        unlocked: true,
        locked: false,
        tag: header.tag || DEFAULT_VAULT_TAG,
        totalCount: annotated.length,
        cachedCount,
        seriesCount: seriesList.length,
        totalBytes: Number(header.totalBytes) || 0,
        seriesList,
        items: annotated,
        syncProgress: getVaultSyncProgress(),
    };
}

async function downloadVaultHook(itemOrId, options = {}) {
    const baseUrl = String(options.baseUrl || DEFAULT_VAULT_BASE_URL).replace(/\/+$/, '');
    const customCacheDir = options.customCacheDir || '';
    const cacheDir = customCacheDir ? path.resolve(customCacheDir) : hookLib.getHookCacheDir();

    const cat = await getVaultCatalog({ ...options, baseUrl, customCacheDir });
    if (!cat.ok || !cat.unlocked) {
        return { ok: false, locked: Boolean(cat.locked), reason: cat.reason || cat.message || '请先输入 VIP 官方密码解锁钩子库' };
    }
    const targetId = typeof itemOrId === 'string' ? itemOrId : (itemOrId?.id || itemOrId?.assetName || '');
    const targetAsset = typeof itemOrId === 'object' ? (itemOrId?.assetName || '') : '';
    const found = cat.items.find(it => (targetId && it.id === targetId) || (targetAsset && it.assetName === targetAsset));
    if (!found) {
        return { ok: false, reason: '未在官方加密钩子库中找到该视频条目' };
    }

    if (!options.force && found.cached && found.localPath && fs.existsSync(found.localPath)) {
        return {
            ok: true,
            skipped: true,
            localPath: found.localPath,
            item: hookLib.buildHookEntry(found.localPath, found.series, 'cloud', cacheDir),
        };
    }

    const header = await fetchVaultHeader({ baseUrl, customCacheDir });
    const mvk = _resolveVaultMvk(header, options);
    if (!mvk) {
        return { ok: false, locked: true, reason: '解密密钥不可用，请重新验证 VIP 官方密码' };
    }

    const { targetPath } = _resolveVaultTargetPath(cacheDir, found.series, found.name);
    const metaDir = getVaultMetaDir(customCacheDir);
    const encTmpPath = path.join(metaDir, `${found.assetName}.tmp_${Date.now()}`);
    try {
        await _downloadToFile(`${baseUrl}/${encodeURIComponent(found.assetName)}`, encTmpPath, 120000);
        decryptEncryptedVideoFile(mvk, encTmpPath, targetPath, found.sha256);
    } finally {
        try { if (fs.existsSync(encTmpPath)) fs.unlinkSync(encTmpPath); } catch (_) {}
    }

    try { await hookLib.ensureHookThumbnail(targetPath, cacheDir); } catch (_) {}
    return {
        ok: true,
        skipped: false,
        localPath: targetPath,
        item: hookLib.buildHookEntry(targetPath, found.series, 'cloud', cacheDir),
    };
}

function getVaultSyncProgress() {
    return { ..._syncProgress };
}

function cancelVaultSync() {
    if (_syncProgress.running) {
        _syncProgress.cancelled = true;
    }
    return getVaultSyncProgress();
}

async function syncVaultHooks(options = {}) {
    if (_syncProgress.running) {
        return { ok: true, alreadyRunning: true, progress: getVaultSyncProgress() };
    }
    const baseUrl = String(options.baseUrl || DEFAULT_VAULT_BASE_URL).replace(/\/+$/, '');
    const customCacheDir = options.customCacheDir || '';
    const filterSeries = String(options.series || '').trim();
    const concurrency = Math.max(1, Math.min(6, Number(options.concurrency) || 4));

    const cat = await getVaultCatalog({ ...options, baseUrl, customCacheDir });
    if (!cat.ok || !cat.unlocked) {
        return { ok: false, locked: Boolean(cat.locked), reason: cat.reason || cat.message || '请先输入 VIP 密码解锁钩子库' };
    }

    let targets = cat.items;
    if (filterSeries && filterSeries !== '__ALL__') {
        targets = targets.filter(it => it.series === filterSeries);
    }
    if (options.limit && Number(options.limit) > 0) {
        targets = targets.slice(0, Number(options.limit));
    }

    _syncProgress = {
        running: true,
        cancelled: false,
        done: false,
        series: filterSeries || '全部系列',
        total: targets.length,
        completed: 0,
        downloaded: 0,
        skipped: 0,
        failed: 0,
        currentName: '',
        error: '',
        startedAt: Date.now(),
    };

    const runWork = async () => {
        let cursor = 0;
        const worker = async () => {
            while (cursor < targets.length && !_syncProgress.cancelled) {
                const it = targets[cursor++];
                if (!it) continue;
                _syncProgress.currentName = it.displayName || it.name;
                try {
                    const r = await downloadVaultHook(it, { ...options, baseUrl, customCacheDir });
                    if (r.ok) {
                        if (r.skipped) _syncProgress.skipped++;
                        else _syncProgress.downloaded++;
                    } else {
                        _syncProgress.failed++;
                        _syncProgress.error = r.reason || _syncProgress.error;
                    }
                } catch (err) {
                    _syncProgress.failed++;
                    _syncProgress.error = err?.message || String(err);
                }
                _syncProgress.completed++;
            }
        };
        try {
            await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, targets.length)) }, () => worker()));
        } finally {
            _syncProgress.running = false;
            _syncProgress.done = true;
            _syncProgress.currentName = '';
        }
        return getVaultSyncProgress();
    };

    if (options.background) {
        runWork().catch(() => {});
        return { ok: true, started: true, progress: getVaultSyncProgress() };
    }
    const finalProg = await runWork();
    return { ok: true, progress: finalProg };
}

module.exports = {
    DEFAULT_VAULT_TAG,
    DEFAULT_VAULT_BASE_URL,
    MAGIC_CATALOG,
    MAGIC_VIDEO,
    unwrapKeySlot,
    decryptBufferContainer,
    decryptEncryptedVideoFile,
    noteVerifiedRawVipCode,
    clearCachedVaultKey,
    fetchVaultHeader,
    getVaultCatalog,
    downloadVaultHook,
    syncVaultHooks,
    getVaultSyncProgress,
    cancelVaultSync,
};
