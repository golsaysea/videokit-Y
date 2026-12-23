'use strict';

/**
 * Dual-Envelope AES-256-GCM Encrypted Hook Vault Packager (`scripts/build-encrypted-hook-vault.cjs`)
 *
 * Reads local processed hook videos + thumbnails from `~/.videokit/hook-videos`,
 * encrypts every video into an opaque `.vkh` AES-256-GCM blob, packs the full catalog + all
 * cover thumbnails into one ~5.5MB encrypted `vault-catalog.vkh`, and wraps the random 256-bit
 * Master Vault Key (MVK) into two independent key slots in `vault-header.json`:
 *   - Slot 1 (`vip_code`):       derived via scrypt from Official VIP Internal Password
 *   - Slot 2 (`cloudflare_vip`): derived via scrypt from Official Sealed Client Secret + OFFICIAL_VIP_HASH
 *
 * ZERO plaintext passwords, filenames, thumbnails, or video bytes are ever written to git or
 * leaked in public release asset names.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const zlib = require('zlib');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const vipLicense = require(path.join(ROOT, 'electron', 'services', 'vip-license.js'));

const MAGIC_CATALOG = Buffer.from('VKC1', 'ascii');
const MAGIC_VIDEO = Buffer.from('VKV1', 'ascii');
const VIDEO_EXTS = new Set(['.mp4', '.mov', '.mkv', '.webm', '.m4v']);
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };

function findFfmpegTools() {
    const winBin = path.join(ROOT, 'vendor', 'windows', 'ffmpeg', 'bin');
    const ffmpeg = fs.existsSync(path.join(winBin, 'ffmpeg.exe')) ? path.join(winBin, 'ffmpeg.exe') : 'ffmpeg';
    const ffprobe = fs.existsSync(path.join(winBin, 'ffprobe.exe')) ? path.join(winBin, 'ffprobe.exe') : 'ffprobe';
    return { ffmpeg, ffprobe };
}

function sha256File(filePath) {
    const h = crypto.createHash('sha256');
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.allocUnsafe(1024 * 1024);
    try {
        let bytesRead;
        while ((bytesRead = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
            h.update(buf.subarray(0, bytesRead));
        }
    } finally {
        fs.closeSync(fd);
    }
    return h.digest('hex');
}

function probeDurationSec(ffprobePath, videoPath) {
    try {
        const out = execFileSync(ffprobePath, [
            '-v', 'error',
            '-show_entries', 'format=duration',
            '-of', 'default=noprint_wrappers=1:nokey=1',
            videoPath,
        ], { encoding: 'utf8', timeout: 15000, windowsHide: true }).trim();
        const val = parseFloat(out);
        return Number.isFinite(val) && val > 0 ? Math.round(val * 10) / 10 : 0;
    } catch (_) {
        return 0;
    }
}

function ensureThumbJpg(ffmpegPath, videoPath, durationSec) {
    const dir = path.dirname(videoPath);
    const stem = path.basename(videoPath, path.extname(videoPath));
    const candidates = [
        path.join(dir, '.thumbs', `${stem}.jpg`),
        path.join(dir, '.thumbs', `${stem}.webp`),
        path.join(dir, '.thumbs', `${stem}.png`),
    ];
    for (const c of candidates) {
        try {
            if (fs.existsSync(c) && fs.statSync(c).size > 512) return c;
        } catch (_) {}
    }
    const outThumb = path.join(dir, '.thumbs', `${stem}.jpg`);
    fs.mkdirSync(path.dirname(outThumb), { recursive: true });
    const seekSec = durationSec > 1.2 ? Math.max(0.25, Math.min(durationSec - 0.2, durationSec * 0.65)) : 0.25;
    execFileSync(ffmpegPath, [
        '-y', '-hide_banner', '-loglevel', 'error',
        '-ss', seekSec.toFixed(2),
        '-i', videoPath,
        '-frames:v', '1',
        '-vf', 'scale=270:480:flags=lanczos:force_original_aspect_ratio=increase,crop=270:480',
        '-q:v', '4',
        outThumb,
    ], { timeout: 30000, windowsHide: true });
    return outThumb;
}

function wrapKeySlot(mvkBuf, passphrase) {
    const salt = crypto.randomBytes(16);
    const iv = crypto.randomBytes(12);
    const kek = crypto.scryptSync(Buffer.from(String(passphrase), 'utf8'), salt, 32, SCRYPT_PARAMS);
    const cipher = crypto.createCipheriv('aes-256-gcm', kek, iv);
    const enc = Buffer.concat([cipher.update(mvkBuf), cipher.final()]);
    const tag = cipher.getAuthTag();
    return {
        kdf: 'scrypt',
        N: SCRYPT_PARAMS.N,
        r: SCRYPT_PARAMS.r,
        p: SCRYPT_PARAMS.p,
        salt: salt.toString('base64'),
        iv: iv.toString('base64'),
        tag: tag.toString('base64'),
        wrapped: enc.toString('base64'),
    };
}

function unwrapKeySlot(slot, passphrase) {
    const salt = Buffer.from(slot.salt, 'base64');
    const iv = Buffer.from(slot.iv, 'base64');
    const tag = Buffer.from(slot.tag, 'base64');
    const wrapped = Buffer.from(slot.wrapped, 'base64');
    const kek = crypto.scryptSync(Buffer.from(String(passphrase), 'utf8'), salt, 32, {
        N: slot.N || SCRYPT_PARAMS.N,
        r: slot.r || SCRYPT_PARAMS.r,
        p: slot.p || SCRYPT_PARAMS.p,
    });
    const decipher = crypto.createDecipheriv('aes-256-gcm', kek, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(wrapped), decipher.final()]);
}

function encryptBufferContainer(magicBuf, mvkBuf, plainBuf) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', mvkBuf, iv);
    const enc = Buffer.concat([cipher.update(plainBuf), cipher.final()]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([magicBuf, iv, tag, enc]);
}

function decryptBufferContainer(expectedMagicBuf, mvkBuf, containerBuf) {
    if (!containerBuf || containerBuf.length < 33) throw new Error('Container too small');
    if (!containerBuf.subarray(0, 4).equals(expectedMagicBuf)) throw new Error('Invalid container magic');
    const iv = containerBuf.subarray(4, 16);
    const tag = containerBuf.subarray(16, 32);
    const enc = containerBuf.subarray(32);
    const decipher = crypto.createDecipheriv('aes-256-gcm', mvkBuf, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]);
}

function encryptFileContainer(magicBuf, mvkBuf, srcPath, dstPath) {
    const plain = fs.readFileSync(srcPath);
    const container = encryptBufferContainer(magicBuf, mvkBuf, plain);
    fs.writeFileSync(dstPath, container);
    return container.length;
}

function collectLocalHooks(sourceDir) {
    const found = [];
    const walk = (dir, relParts) => {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        entries.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true, sensitivity: 'base' }));
        for (const ent of entries) {
            if (!ent || ent.name.startsWith('.')) continue;
            const full = path.join(dir, ent.name);
            if (ent.isDirectory()) {
                walk(full, [...relParts, ent.name]);
            } else if (ent.isFile()) {
                const ext = path.extname(ent.name).toLowerCase();
                if (!VIDEO_EXTS.has(ext)) continue;
                // Merge `云端钩子/<series>` and `<series>` into clean unified series name
                const cleanParts = relParts.filter(seg => seg !== '云端钩子');
                const series = cleanParts.length > 0 ? cleanParts[0] : '精选钩子';
                found.push({
                    absPath: full,
                    series,
                    name: ent.name,
                    displayName: ent.name.replace(/\.[^.]+$/, ''),
                    sizeBytes: fs.statSync(full).size,
                });
            }
        }
    };
    walk(sourceDir, []);

    // Deduplicate by exact SHA-256 hash so no duplicate MP4 is ever uploaded
    const deduped = [];
    const seenSha = new Set();
    const seenSeriesName = new Set();
    for (const item of found) {
        const sha = sha256File(item.absPath);
        if (seenSha.has(sha)) continue;
        seenSha.add(sha);
        // Ensure unique (series, name)
        let finalName = item.name;
        let key = `${item.series.toLowerCase()}/${finalName.toLowerCase()}`;
        if (seenSeriesName.has(key)) {
            const ext = path.extname(finalName);
            const stem = path.basename(finalName, ext);
            finalName = `${stem}_${sha.slice(0, 6)}${ext}`;
            key = `${item.series.toLowerCase()}/${finalName.toLowerCase()}`;
        }
        seenSeriesName.add(key);
        deduped.push({
            ...item,
            name: finalName,
            displayName: finalName.replace(/\.[^.]+$/, ''),
            sha256: sha,
        });
    }
    deduped.sort((a, b) => {
        const sc = a.series.localeCompare(b.series, 'zh-CN', { numeric: true, sensitivity: 'base' });
        if (sc !== 0) return sc;
        return a.name.localeCompare(b.name, 'zh-CN', { numeric: true, sensitivity: 'base' });
    });
    return deduped;
}

function buildVault({
    sourceDir = path.join(os.homedir(), '.videokit', 'hook-videos'),
    outDir = path.join(os.tmpdir(), `vk-hook-vault-build-${Date.now()}`),
    vipCode = process.env.VAULT_VIP_CODE || '',
    cloudClientKey = process.env.VAULT_CLOUD_CLIENT_KEY || '',
    releaseTag = 'assets-hooks-v1',
    skipVipHashCheck = false,
} = {}) {
    const cleanVipCode = String(vipCode || '').replace(/^[\r\n]+|[\r\n]+$/g, '');
    const cleanCloudKey = String(cloudClientKey || '').trim();
    if (!cleanVipCode) throw new Error('Missing VAULT_VIP_CODE');
    if (!cleanCloudKey) throw new Error('Missing VAULT_CLOUD_CLIENT_KEY');

    const vipHash = vipLicense.computeSaltedVipHash(cleanVipCode);
    if (!skipVipHashCheck && vipHash !== vipLicense.OFFICIAL_VIP_HASH) {
        throw new Error(`VAULT_VIP_CODE hash mismatch! Expected ${vipLicense.OFFICIAL_VIP_HASH.slice(0, 12)}, got ${vipHash.slice(0, 12)}`);
    }

    fs.mkdirSync(outDir, { recursive: true });
    const { ffmpeg, ffprobe } = findFfmpegTools();
    const hooks = collectLocalHooks(sourceDir);
    if (!hooks.length) throw new Error(`No hook videos found in ${sourceDir}`);

    const mvk = crypto.randomBytes(32);
    const catalogItems = [];
    const seriesCounts = {};
    let totalPlainBytes = 0;

    for (let i = 0; i < hooks.length; i++) {
        const hk = hooks[i];
        const durationSec = probeDurationSec(ffprobe, hk.absPath);
        if (!durationSec || durationSec <= 0.1 || hk.sizeBytes < 16384 || /vk-hook-lib-|_userdata/i.test(hk.name)) {
            console.warn(`[HookVault] Skip corrupt/test artifact: ${hk.absPath} (size=${hk.sizeBytes}, dur=${durationSec})`);
            continue;
        }
        const idxStr = String(catalogItems.length + 1).padStart(3, '0');
        const assetName = `hk_${idxStr}_${hk.sha256.slice(0, 10)}.vkh`;
        const assetPath = path.join(outDir, assetName);

        const thumbPath = ensureThumbJpg(ffmpeg, hk.absPath, durationSec);
        const thumbB64 = fs.readFileSync(thumbPath).toString('base64');
        const encSize = encryptFileContainer(MAGIC_VIDEO, mvk, hk.absPath, assetPath);

        totalPlainBytes += hk.sizeBytes;
        seriesCounts[hk.series] = (seriesCounts[hk.series] || 0) + 1;
        catalogItems.push({
            id: `vk_vault_${idxStr}_${hk.sha256.slice(0, 8)}`,
            assetName,
            series: hk.series,
            name: hk.name,
            displayName: hk.displayName,
            sizeBytes: hk.sizeBytes,
            encSizeBytes: encSize,
            durationSec,
            sha256: hk.sha256,
            thumbB64,
        });
    }

    const catalogPayload = {
        version: 1,
        tag: releaseTag,
        generatedAt: new Date().toISOString(),
        totalCount: catalogItems.length,
        totalBytes: totalPlainBytes,
        seriesList: Object.keys(seriesCounts),
        seriesCounts,
        items: catalogItems,
    };
    const gzCatalog = zlib.gzipSync(Buffer.from(JSON.stringify(catalogPayload), 'utf8'), { level: 9 });
    const encCatalog = encryptBufferContainer(MAGIC_CATALOG, mvk, gzCatalog);
    const catalogAsset = 'vault-catalog.vkh';
    const catalogPath = path.join(outDir, catalogAsset);
    fs.writeFileSync(catalogPath, encCatalog);
    const catalogSha256 = crypto.createHash('sha256').update(encCatalog).digest('hex');

    const header = {
        version: 1,
        tag: releaseTag,
        generatedAt: catalogPayload.generatedAt,
        totalCount: catalogItems.length,
        seriesCount: Object.keys(seriesCounts).length,
        totalBytes: totalPlainBytes,
        catalogAsset,
        catalogSizeBytes: encCatalog.length,
        catalogSha256,
        slots: {
            vip_code: wrapKeySlot(mvk, cleanVipCode),
            cloudflare_vip: wrapKeySlot(mvk, `${cleanCloudKey}:${vipHash}`),
        },
    };
    const headerPath = path.join(outDir, 'vault-header.json');
    fs.writeFileSync(headerPath, JSON.stringify(header, null, 2), 'utf8');

    // Cryptographic self-verification BEFORE returning
    const unwrapped1 = unwrapKeySlot(header.slots.vip_code, cleanVipCode);
    const unwrapped2 = unwrapKeySlot(header.slots.cloudflare_vip, `${cleanCloudKey}:${vipHash}`);
    if (!unwrapped1.equals(mvk) || !unwrapped2.equals(mvk)) {
        throw new Error('Self-verify failed: unwrapped MVK mismatch!');
    }
    let wrongRejected = false;
    try {
        unwrapKeySlot(header.slots.vip_code, 'wrong-password-123');
    } catch (_) {
        wrongRejected = true;
    }
    if (!wrongRejected) throw new Error('Self-verify failed: wrong password was not rejected!');

    const decCatalog = JSON.parse(zlib.gunzipSync(decryptBufferContainer(MAGIC_CATALOG, unwrapped1, fs.readFileSync(catalogPath))).toString('utf8'));
    if (decCatalog.items.length !== catalogItems.length) {
        throw new Error('Self-verify failed: catalog item count mismatch!');
    }
    const sampleDec = decryptBufferContainer(MAGIC_VIDEO, unwrapped2, fs.readFileSync(path.join(outDir, catalogItems[0].assetName)));
    const sampleSha = crypto.createHash('sha256').update(sampleDec).digest('hex');
    if (sampleSha !== catalogItems[0].sha256) {
        throw new Error('Self-verify failed: sample decrypted video SHA-256 mismatch!');
    }

    return {
        outDir,
        headerPath,
        catalogPath,
        totalCount: catalogItems.length,
        seriesCounts,
        totalPlainBytes,
        catalogSizeBytes: encCatalog.length,
    };
}

if (require.main === module) {
    const outArgIdx = process.argv.indexOf('--out');
    const outDir = (outArgIdx >= 0 && process.argv[outArgIdx + 1])
        ? path.resolve(process.argv[outArgIdx + 1])
        : path.join(os.tmpdir(), 'vk-hook-vault-staging');
    const res = buildVault({ outDir });
    console.log('VAULT_BUILT=' + JSON.stringify({
        outDir: res.outDir,
        totalCount: res.totalCount,
        seriesCounts: res.seriesCounts,
        totalPlainMB: +(res.totalPlainBytes / 1024 / 1024).toFixed(1),
        catalogMB: +(res.catalogSizeBytes / 1024 / 1024).toFixed(2),
    }));
}

module.exports = {
    MAGIC_CATALOG,
    MAGIC_VIDEO,
    SCRYPT_PARAMS,
    wrapKeySlot,
    unwrapKeySlot,
    encryptBufferContainer,
    decryptBufferContainer,
    buildVault,
};
