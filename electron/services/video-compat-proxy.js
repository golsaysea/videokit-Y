const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile, execFileSync, spawnSync } = require('child_process');
const { fileURLToPath } = require('url');
const { classifyVideoColorProfile } = require('./reels-hdr-preview');

const VIDEO_EXTS = new Set(['.mp4', '.mov', '.m4v', '.mkv', '.webm', '.avi', '.ts', '.mts', '.m2ts', '.3gp', '.flv', '.wmv']);
const AUDIO_ONLY_EXTS = new Set(['.wav', '.mp3', '.m4a', '.aac', '.flac', '.ogg', '.opus', '.wma', '.aiff', '.aif', '.amr']);
const UNDECODABLE_AUDIO_CODECS = new Set(['apple_apac', 'apac']);

const STANDARD_BT709_ENCODER_ARGS = Object.freeze([
    '-pix_fmt', 'yuv420p',
    '-color_range', 'tv',
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
]);

const _audioProbeCache = new Map();
const _libplaceboCache = new Map();
const _inflightCompatPreviews = new Map();

function _setBoundedCache(map, key, value, maxSize = 400) {
    if (map.has(key)) map.delete(key);
    map.set(key, value);
    while (map.size > maxSize) {
        const oldest = map.keys().next().value;
        map.delete(oldest);
    }
}

function resolveMediaFilePath(rawPath) {
    if (!rawPath || typeof rawPath !== 'string') return '';
    let value = rawPath.trim();
    if (!value) return '';
    if (/^(?:local-media|file):\/\//i.test(value)) {
        const cleanUrl = value.split('?')[0].split('#')[0];
        try {
            value = fileURLToPath(cleanUrl.replace(/^local-media:/i, 'file:'));
        } catch (_) {
            value = cleanUrl.replace(/^(?:local-media|file):\/\/+/i, '');
            try { value = decodeURIComponent(value); } catch (_) {}
            if (process.platform === 'win32' && value.startsWith('/') && /^[a-zA-Z]:/.test(value.slice(1))) {
                value = value.slice(1);
            }
        }
    }
    return path.resolve(value);
}

function _getCommandPath(cmdName, overridePath) {
    if (overridePath) return overridePath;
    try {
        return require('./ffmpeg').resolveCommand(cmdName);
    } catch (_) {
        return cmdName;
    }
}

function _canUseLibplacebo(ffmpegPath) {
    const key = String(ffmpegPath || 'ffmpeg');
    if (_libplaceboCache.has(key)) return _libplaceboCache.get(key);
    try {
        const res = spawnSync(key, [
            '-v', 'error',
            '-f', 'lavfi', '-i', 'color=c=black:s=16x16:r=1:d=1,format=yuv420p',
            '-vf', 'libplacebo=format=yuv420p:colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv',
            '-frames:v', '1',
            '-f', 'null', '-',
        ], { timeout: 10000, windowsHide: true });
        const ok = Boolean(res && res.status === 0);
        _libplaceboCache.set(key, ok);
        return ok;
    } catch (_) {
        _libplaceboCache.set(key, false);
        return false;
    }
}

function probeDecodableAudioStream(rawPath, opts = {}) {
    const empty = { hasDecodableAudio: false, hasUnsupportedAudio: false, audioOrdinal: -1, streamSelector: 'a', duration: 0, codecName: '' };
    const resolved = resolveMediaFilePath(rawPath);
    if (!resolved) return empty;
    const ext = path.extname(resolved).toLowerCase();
    if (AUDIO_ONLY_EXTS.has(ext) && ext === '.wav') {
        return { hasDecodableAudio: true, hasUnsupportedAudio: false, audioOrdinal: 0, streamSelector: 'a:0', duration: 0, codecName: 'pcm_s16le' };
    }
    try {
        if (!fs.existsSync(resolved)) return empty;
        const stat = fs.statSync(resolved);
        if (!stat.isFile()) return empty;
        const cacheKey = `${resolved}|${stat.size}|${stat.mtimeMs}`;
        if (!opts.probeData && _audioProbeCache.has(cacheKey)) return _audioProbeCache.get(cacheKey);

        let parsed;
        if (opts.probeData) {
            parsed = opts.probeData;
        } else {
            const ffprobe = _getCommandPath('ffprobe', opts.ffprobePath);
            const rawJson = execFileSync(ffprobe, [
                '-v', 'error',
                '-select_streams', 'a',
                '-show_entries', 'stream=index,codec_type,codec_name,channels,duration:format=duration',
                '-of', 'json',
                resolved,
            ], { timeout: 10000, windowsHide: true }).toString().trim();
            parsed = JSON.parse(rawJson || '{}');
        }
        const audioStreams = (parsed.streams || []).filter(s => s && s.codec_type === 'audio');
        if (audioStreams.length === 0) {
            _setBoundedCache(_audioProbeCache, cacheKey, empty);
            return empty;
        }

        const isDecodable = (s) => {
            const codec = String(s.codec_name || '').trim().toLowerCase();
            return Boolean(codec) && !UNDECODABLE_AUDIO_CODECS.has(codec);
        };
        const unsupported = audioStreams.some(s => !isDecodable(s));
        const chosen = audioStreams.find(s => String(s.codec_name || '').trim().toLowerCase() === 'aac')
            || audioStreams.find(isDecodable)
            || null;

        if (!chosen) {
            const onlyUnsupported = { ...empty, hasUnsupportedAudio: unsupported };
            _setBoundedCache(_audioProbeCache, cacheKey, onlyUnsupported);
            return onlyUnsupported;
        }

        const ordinal = audioStreams.indexOf(chosen);
        const streamDur = parseFloat(chosen.duration);
        const formatDur = parseFloat(parsed?.format?.duration);
        const candidates = [streamDur, formatDur].filter(d => Number.isFinite(d) && d > 0);
        const result = {
            hasDecodableAudio: true,
            hasUnsupportedAudio: unsupported,
            audioOrdinal: ordinal,
            streamSelector: `a:${ordinal}`,
            duration: candidates.length > 0 ? Math.min(...candidates) : 0,
            codecName: String(chosen.codec_name || '').trim().toLowerCase(),
        };
        _setBoundedCache(_audioProbeCache, cacheKey, result);
        return result;
    } catch (_) {
        return empty;
    }
}

function getAudioStreamFilterSelector(rawPath, inputIdx = 0, opts = {}) {
    const info = probeDecodableAudioStream(rawPath, opts);
    return `${inputIdx}:${info.hasDecodableAudio ? info.streamSelector : 'a'}`;
}

function probePrimaryVideoStream(rawPath, opts = {}) {
    const resolved = resolveMediaFilePath(rawPath);
    if (!resolved || !fs.existsSync(resolved)) return null;
    try {
        const ffprobe = _getCommandPath('ffprobe', opts.ffprobePath);
        const rawJson = execFileSync(ffprobe, [
            '-v', 'error',
            '-select_streams', 'v:0',
            '-show_entries', 'stream=index,codec_name,profile,width,height,color_transfer,color_primaries,color_space,color_range,pix_fmt,bits_per_raw_sample:stream_side_data',
            '-of', 'json',
            resolved,
        ], { timeout: 15000, windowsHide: true }).toString().trim();
        return JSON.parse(rawJson || '{}')?.streams?.[0] || null;
    } catch (_) {
        return null;
    }
}

function buildSdrBt709VideoFilter(colorProfile = {}, opts = {}) {
    const useLibplacebo = opts.useLibplacebo !== undefined
        ? Boolean(opts.useLibplacebo)
        : _canUseLibplacebo(_getCommandPath('ffmpeg', opts.ffmpegPath));
    const maxEdge = Number(opts.maxEdge) > 0 ? Math.round(Number(opts.maxEdge)) : 0;
    const targetFps = Number(opts.fps) > 0 ? Number(opts.fps) : 0;

    const cleanMeta = 'sidedata=mode=delete:type=MASTERING_DISPLAY_METADATA,sidedata=mode=delete:type=CONTENT_LIGHT_LEVEL,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv';
    const prefix = [];
    if (targetFps > 0) prefix.push(`fps=${targetFps}`);
    if (maxEdge > 0) {
        prefix.push(`scale=w='min(iw,${maxEdge})':h='min(ih,${maxEdge})':force_original_aspect_ratio=decrease:force_divisible_by=2`);
    } else {
        prefix.push('scale=trunc(iw/2)*2:trunc(ih/2)*2');
    }

    if (colorProfile && colorProfile.needsConversion) {
        if (!(colorProfile.hasIncompleteMetadata && !colorProfile.isHdr) && useLibplacebo) {
            const tonemap = colorProfile.isHdr ? ':tonemapping=bt.2390:apply_dolbyvision=true' : '';
            return [
                ...prefix,
                `libplacebo=format=yuv420p:colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv${tonemap}:gamut_mode=perceptual`,
                'format=yuv420p',
                cleanMeta,
            ].join(',');
        }
        if (colorProfile.isHdr) {
            return [
                ...prefix,
                'zscale=t=linear:npl=100,format=gbrpf32le,tonemap=tonemap=hable:desat=0,zscale=t=bt709:p=bt709:m=bt709:r=tv',
                'format=yuv420p',
                cleanMeta,
            ].join(',');
        }
    }

    return [
        ...prefix,
        'scale=out_color_matrix=bt709:out_range=tv',
        'format=yuv420p',
        cleanMeta,
    ].join(',');
}

function buildCompatMp4TranscodeArgs(rawPath, outputPath, opts = {}) {
    const resolved = resolveMediaFilePath(rawPath);
    const stream = opts.videoStream || probePrimaryVideoStream(resolved, opts);
    const colorProfile = opts.colorProfile || classifyVideoColorProfile(stream);
    const audioInfo = opts.audioInfo || probeDecodableAudioStream(resolved, opts);
    const previewMode = Boolean(opts.previewMode);

    const crf = opts.crf !== undefined ? String(opts.crf) : (previewMode ? '20' : '18');
    const preset = opts.preset || (previewMode ? 'ultrafast' : 'medium');
    const audioBitrate = opts.audioBitrate || (previewMode ? '128k' : '192k');

    const vf = buildSdrBt709VideoFilter(colorProfile, {
        ffmpegPath: opts.ffmpegPath,
        useLibplacebo: opts.useLibplacebo,
        maxEdge: previewMode ? (opts.maxEdge || 1280) : (opts.maxEdge || 0),
        fps: previewMode ? (opts.fps || 30) : (opts.fps || 0),
    });

    const args = [
        '-y',
        ...(opts.quiet ? ['-v', 'error'] : []),
        '-fflags', '+genpts',
        '-i', resolved,
        '-map', '0:v:0',
        ...(audioInfo.hasDecodableAudio ? ['-map', `0:${audioInfo.streamSelector}`] : ['-an']),
        '-vf', vf,
        '-c:v', 'libx264',
        '-crf', crf,
        '-preset', preset,
        ...STANDARD_BT709_ENCODER_ARGS,
        ...(audioInfo.hasDecodableAudio ? ['-c:a', 'aac', '-b:a', audioBitrate] : []),
        '-movflags', '+faststart',
        '-avoid_negative_ts', 'make_zero',
        outputPath,
    ];

    return { args, colorProfile, audioInfo, resolvedPath: resolved };
}

function _getCompatCacheDir(customDir) {
    if (customDir) return customDir;
    const settings = require('./settings');
    return path.join(settings.getSecureTmpDir(), 'videokit_compat_preview');
}

function _pruneCompatCache(cacheDir, maxFiles = 30) {
    try {
        const entries = fs.readdirSync(cacheDir)
            .filter(name => /^compat_[a-f0-9]+\.mp4$/i.test(name))
            .map(name => {
                const full = path.join(cacheDir, name);
                try {
                    const st = fs.statSync(full);
                    return { full, mtimeMs: st.mtimeMs };
                } catch (_) {
                    return null;
                }
            })
            .filter(Boolean)
            .sort((a, b) => b.mtimeMs - a.mtimeMs);
        for (const stale of entries.slice(maxFiles)) {
            try { fs.unlinkSync(stale.full); } catch (_) {}
        }
    } catch (_) {}
}

async function prepareCompatibleVideoPreview(rawPath, opts = {}) {
    const resolved = resolveMediaFilePath(rawPath);
    if (!resolved) {
        return { ok: false, errorCode: 'EMPTY_PATH', reason: '视频路径为空' };
    }
    if (!fs.existsSync(resolved)) {
        return { ok: false, errorCode: 'NOT_FOUND', reason: `视频文件不存在: ${path.basename(resolved)}`, sourcePath: resolved };
    }
    const stat = fs.statSync(resolved);
    if (stat.isDirectory()) {
        return { ok: false, errorCode: 'IS_DIRECTORY', reason: '所选路径是文件夹而非视频文件，请选择具体视频或使用多视频模式', sourcePath: resolved };
    }
    const ext = path.extname(resolved).toLowerCase();
    if (!VIDEO_EXTS.has(ext)) {
        return { ok: false, errorCode: 'UNSUPPORTED_TYPE', reason: `不支持的视频扩展名: ${ext || '(无扩展名)'}`, sourcePath: resolved };
    }

    const maxEdge = opts.maxEdge || 1280;
    const fps = opts.fps || 30;
    const hash = crypto.createHash('sha256')
        .update(`${resolved}|${stat.size}|${stat.mtimeMs}|${fps}|${maxEdge}|compat-v1`)
        .digest('hex')
        .slice(0, 24);
    const cacheDir = _getCompatCacheDir(opts.cacheDir);
    fs.mkdirSync(cacheDir, { recursive: true });
    const proxyPath = path.join(cacheDir, `compat_${hash}.mp4`);

    try {
        if (fs.existsSync(proxyPath) && fs.statSync(proxyPath).size > 0) {
            return { ok: true, cached: true, proxyPath, sourcePath: resolved };
        }
    } catch (_) {}

    if (_inflightCompatPreviews.has(hash)) {
        return _inflightCompatPreviews.get(hash);
    }

    const work = (async () => {
        const tmpPath = path.join(cacheDir, `compat_${hash}.${process.pid}.tmp.mp4`);
        const ffmpeg = _getCommandPath('ffmpeg', opts.ffmpegPath);
        const { args, colorProfile, audioInfo } = buildCompatMp4TranscodeArgs(resolved, tmpPath, {
            ...opts,
            ffmpegPath: ffmpeg,
            previewMode: true,
            quiet: true,
            maxEdge,
            fps,
        });

        await new Promise((resolve, reject) => {
            execFile(ffmpeg, args, { timeout: 300000, maxBuffer: 1024 * 1024 * 8, windowsHide: true }, (err, _stdout, stderr) => {
                if (err) {
                    const tail = String(stderr || err.message || '').trim().slice(-400);
                    return reject(new Error(tail || err.message));
                }
                resolve();
            });
        });

        if (!fs.existsSync(tmpPath) || fs.statSync(tmpPath).size <= 0) {
            throw new Error('兼容预览生成结果为空');
        }
        try {
            if (fs.existsSync(proxyPath)) fs.unlinkSync(proxyPath);
        } catch (_) {}
        fs.renameSync(tmpPath, proxyPath);
        _pruneCompatCache(cacheDir);
        return {
            ok: true,
            cached: false,
            proxyPath,
            sourcePath: resolved,
            colorReason: colorProfile?.reason || 'sdr-default',
            repairedAudio: Boolean(audioInfo?.hasUnsupportedAudio),
        };
    })().catch((err) => {
        try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (_) {}
        return {
            ok: false,
            errorCode: 'TRANSCODE_FAILED',
            reason: err.message || '兼容预览转码失败',
            sourcePath: resolved,
        };
    }).finally(() => {
        _inflightCompatPreviews.delete(hash);
    });

    _inflightCompatPreviews.set(hash, work);
    return work;
}

module.exports = {
    VIDEO_EXTS,
    STANDARD_BT709_ENCODER_ARGS,
    resolveMediaFilePath,
    probeDecodableAudioStream,
    getAudioStreamFilterSelector,
    probePrimaryVideoStream,
    buildSdrBt709VideoFilter,
    buildCompatMp4TranscodeArgs,
    prepareCompatibleVideoPreview,
};
