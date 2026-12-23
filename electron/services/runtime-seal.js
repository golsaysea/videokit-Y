'use strict';

/**
 * Runtime Sealed Client Secret Reader (`electron/services/runtime-seal.js`)
 *
 * Recovers the build-time sealed official VideoKit client handshake token (injected during
 * official release builds via GitHub Actions secret `VIDEOKIT_CLOUD_CLIENT_KEY`).
 * Never exposes the secret to renderer/preload or third-party hosts.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SEAL_FILE_PATH = path.join(__dirname, '..', 'generated', 'runtime-seal.json');

let _cachedSecret = null;
let _overrideSecret = null;

function unsealBlob(blob) {
    if (!blob || typeof blob !== 'object' || !blob.p || !blob.m || !blob.h) return '';
    try {
        const pad = Buffer.from(String(blob.p), 'base64');
        const masked = Buffer.from(String(blob.m), 'base64');
        if (!pad.length || !masked.length) return '';
        const plain = Buffer.alloc(masked.length);
        for (let i = 0; i < masked.length; i++) {
            plain[i] = masked[i] ^ pad[i % pad.length] ^ ((i * 73 + 19) & 0xff);
        }
        const digest = crypto.createHash('sha256').update(plain).digest('hex');
        if (digest !== String(blob.h).toLowerCase()) return '';
        return plain.toString('utf8').trim();
    } catch (_) {
        return '';
    }
}

function setTestClientSecretOverride(val) {
    _overrideSecret = val === null ? null : String(val || '');
    _cachedSecret = null;
}

function getOfficialCloudClientSecret() {
    if (_overrideSecret !== null) return _overrideSecret;
    if (_cachedSecret !== null) return _cachedSecret;
    const envVal = String(process.env.VIDEOKIT_CLOUD_CLIENT_KEY || '').trim();
    if (envVal) {
        _cachedSecret = envVal;
        return _cachedSecret;
    }
    try {
        if (fs.existsSync(SEAL_FILE_PATH)) {
            const parsed = JSON.parse(fs.readFileSync(SEAL_FILE_PATH, 'utf8'));
            if (parsed && parsed.sealed && parsed.cloudClient) {
                const recovered = unsealBlob(parsed.cloudClient);
                if (recovered) {
                    _cachedSecret = recovered;
                    return _cachedSecret;
                }
            }
        }
    } catch (_) {}
    _cachedSecret = '';
    return '';
}

function hasOfficialCloudClientSecret() {
    return Boolean(getOfficialCloudClientSecret());
}

/**
 * Applies official client handshake headers to Cloudflare Hub / private Hub requests.
 * - Always sends `X-VideoKit-Client` when official build secret is available.
 * - Uses explicit user token for `X-Hub-Token` / `Authorization` when provided, otherwise falls
 *   back to the official client secret so protected Cloudflare Workers work automatically.
 */
function applyOfficialClientHeaders(headers = {}, explicitToken = '') {
    const out = { ...(headers || {}) };
    const cleanExplicit = String(explicitToken || '').trim();
    const officialSecret = getOfficialCloudClientSecret();
    if (officialSecret) {
        out['X-VideoKit-Client'] = officialSecret;
    }
    const effectiveToken = cleanExplicit || officialSecret;
    if (effectiveToken) {
        if (!out['X-Hub-Token']) out['X-Hub-Token'] = effectiveToken;
        if (!out['Authorization']) out['Authorization'] = `Bearer ${effectiveToken}`;
    }
    return out;
}

module.exports = {
    SEAL_FILE_PATH,
    unsealBlob,
    setTestClientSecretOverride,
    getOfficialCloudClientSecret,
    hasOfficialCloudClientSecret,
    applyOfficialClientHeaders,
};
