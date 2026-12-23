'use strict';

/**
 * VideoKit Official VIP / Internal Access Code Service (`electron/services/vip-license.js`)
 *
 * Security design:
 *  - Never stores plaintext internal code in source code or on disk.
 *  - Verifies via constant-time salted SHA-256 digest (`OFFICIAL_VIP_SALT:code`).
 *  - Supports two unlock paths:
 *      1) Cloudflare Hub VIP Auto-Unlock: fetches the owner's Cloudflare Worker config;
 *         when the Worker carries the matching `vip_access_hash` or `vip_access_code`,
 *         automatically unlocks VIP AND syncs Cloud Hub (API keys, daily projects & Google Drive hook folders).
 *      2) Direct Internal Code Unlock: user enters the official internal password manually.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const axios = require('axios');
const sharedProfile = require('./sharedProfile');

const LICENSE_FILENAME = 'vip_license.json';
const OFFICIAL_VIP_SALT = 'vk_vip_official_2026_v1';
const OFFICIAL_VIP_HASH = '37ef07ca8a0d968444818b78f88ee811559f546aa58d040b3ebfbcd8a9a4f701';

let _customDataDir = '';

function setCustomDataDir(dir) {
    _customDataDir = dir ? path.resolve(dir) : '';
}

function getDataDir() {
    if (_customDataDir) {
        try { fs.mkdirSync(_customDataDir, { recursive: true }); } catch (_) {}
        return _customDataDir;
    }
    const dir = process.env.VIDEOKIT_DATA_DIR
        || sharedProfile.getPrimarySharedProfileDir()
        || path.join(os.homedir(), '.videokit');
    try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {}
    return dir;
}

function getLicensePath() {
    return path.join(getDataDir(), LICENSE_FILENAME);
}

function computeSaltedVipHash(rawCode) {
    // Strip only accidental leading/trailing line breaks from copy/paste; keep all interior chars exact.
    const clean = String(rawCode == null ? '' : rawCode).replace(/^[\r\n]+|[\r\n]+$/g, '');
    if (!clean) return '';
    return crypto.createHash('sha256').update(`${OFFICIAL_VIP_SALT}:${clean}`, 'utf8').digest('hex');
}

function constantTimeHexEqual(a, b) {
    const sA = String(a || '').trim().toLowerCase();
    const sB = String(b || '').trim().toLowerCase();
    if (!sA || !sB || sA.length !== sB.length) return false;
    try {
        return crypto.timingSafeEqual(Buffer.from(sA, 'utf8'), Buffer.from(sB, 'utf8'));
    } catch (_) {
        return false;
    }
}

function verifyInternalCode(rawCode, expectedHashOverride = '') {
    const expected = String(expectedHashOverride || OFFICIAL_VIP_HASH).trim().toLowerCase();
    if (!expected) return false;
    const rawTrimLines = String(rawCode == null ? '' : rawCode).replace(/^[\r\n]+|[\r\n]+$/g, '');
    if (!rawTrimLines) return false;
    const computed = computeSaltedVipHash(rawTrimLines);
    if (constantTimeHexEqual(computed, expected)) return true;
    // Also tolerate accidental single leading/trailing space around the pasted password
    const trimmed = rawTrimLines.trim();
    if (trimmed !== rawTrimLines && trimmed.length > 0) {
        if (constantTimeHexEqual(computeSaltedVipHash(trimmed), expected)) return true;
    }
    return false;
}

function verifySaltedHash(candidateHash, expectedHashOverride = '') {
    const expected = String(expectedHashOverride || OFFICIAL_VIP_HASH).trim().toLowerCase();
    return constantTimeHexEqual(candidateHash, expected);
}

function _readStoredLicense() {
    try {
        const p = getLicensePath();
        if (!fs.existsSync(p)) return null;
        const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (!parsed || typeof parsed !== 'object') return null;
        return parsed;
    } catch (_) {
        return null;
    }
}

function _writeStoredLicense(record) {
    const p = getLicensePath();
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(record, null, 2), 'utf8');
    return record;
}

function _getSavedCloudHubPreview() {
    try {
        const cloudHub = require('./cloud-hub');
        const cfg = typeof cloudHub.loadCloudHubSettings === 'function'
            ? cloudHub.loadCloudHubSettings()
            : {};
        return {
            hubUrl: String(cfg?.hub_url || cfg?.url || '').trim(),
            hasToken: Boolean(cfg?.access_token),
        };
    } catch (_) {
        return { hubUrl: '', hasToken: false };
    }
}

function getLicenseStatus(options = {}) {
    const expected = String(options.expectedHashOverride || OFFICIAL_VIP_HASH).trim().toLowerCase();
    const rec = _readStoredLicense();
    const hubInfo = _getSavedCloudHubPreview();
    const valid = Boolean(
        rec
        && rec.unlocked === true
        && constantTimeHexEqual(rec.codeHash, expected)
    );
    if (!valid) {
        return {
            ok: true,
            unlocked: false,
            mode: 'locked',
            label: '未授权（需输入官方内部密码或 Cloudflare VIP 链接）',
            hubUrl: hubInfo.hubUrl,
            hasSavedCloudHub: Boolean(hubInfo.hubUrl),
            unlockedAt: '',
        };
    }
    return {
        ok: true,
        unlocked: true,
        mode: rec.mode || 'internal_code',
        label: rec.mode === 'cloudflare_vip' ? '👑 Cloudflare 官方 VIP' : '🔑 内部授权 VIP',
        hubUrl: rec.hubUrl || hubInfo.hubUrl || '',
        hasSavedCloudHub: Boolean(rec.hubUrl || hubInfo.hubUrl),
        unlockedAt: rec.unlockedAt || '',
        fingerprint: String(rec.codeHash || '').slice(0, 10),
    };
}

function unlockWithCode(rawCode, options = {}) {
    const expected = String(options.expectedHashOverride || OFFICIAL_VIP_HASH).trim().toLowerCase();
    if (!verifyInternalCode(rawCode, expected)) {
        return {
            ok: false,
            unlocked: false,
            reason: '内部授权密码不正确，请核对是否完整复制（注意首尾符号与大小写），或直接使用官方 Cloudflare 中控链接自动解锁。',
        };
    }
    const record = _writeStoredLicense({
        version: 1,
        unlocked: true,
        mode: 'internal_code',
        codeHash: expected,
        unlockedAt: new Date().toISOString(),
    });
    try {
        const hookVault = require('./hook-vault');
        if (typeof hookVault.noteVerifiedRawVipCode === 'function') {
            hookVault.noteVerifiedRawVipCode(rawCode);
        }
    } catch (_) {}
    return {
        ok: true,
        ...getLicenseStatus(options),
        message: '✅ 内部授权验证通过，已解锁 VideoKit 全部功能！',
        recordAt: record.unlockedAt,
    };
}

/**
 * Verify a Cloudflare Hub URL (and optional HUB_TOKEN), auto-unlock VIP when the Worker
 * carries the matching official internal password (`vip_access_hash` or `vip_access_code`),
 * and automatically persist + sync Cloud Hub settings (API keys + Google Drive projects & hook folders).
 */
async function unlockWithCloudflareHub(options = {}) {
    const expected = String(options.expectedHashOverride || OFFICIAL_VIP_HASH).trim().toLowerCase();
    const rawUrl = String(options.url || '').trim();
    const accessToken = String(options.accessToken || options.token || '').trim();
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
        return { ok: false, unlocked: false, reason: '请填写有效的 Cloudflare 中控网址（以 https:// 开头）' };
    }

    // Reuse cloud-hub's SSRF guard when available
    let cloudHub = null;
    try {
        cloudHub = require('./cloud-hub');
        if (typeof cloudHub.assertSafeRemoteUrl === 'function' && !options.allowLoopbackForTest) {
            cloudHub.assertSafeRemoteUrl(rawUrl);
        }
    } catch (err) {
        return { ok: false, unlocked: false, reason: `无效或不安全的中控地址：${err?.message || err}` };
    }

    const reqUrl = (() => {
        try {
            const u = new URL(rawUrl);
            if (!u.searchParams.has('format')) u.searchParams.set('format', 'json');
            return u.toString();
        } catch (_) {
            return rawUrl;
        }
    })();

    let headers = {
        Accept: 'application/json',
        'User-Agent': 'VideoKit-VIP-Client/1.0',
    };
    try {
        const runtimeSeal = require('./runtime-seal');
        headers = runtimeSeal.applyOfficialClientHeaders(headers, accessToken);
    } catch (_) {
        if (accessToken) {
            headers['X-Hub-Token'] = accessToken;
            headers.Authorization = `Bearer ${accessToken}`;
        }
    }

    let payload = null;
    try {
        const resp = await axios.get(reqUrl, {
            headers,
            timeout: 15000,
            validateStatus: () => true,
        });
        if (resp.status === 401 || resp.status === 403) {
            return { ok: false, unlocked: false, reason: 'Cloudflare 中控访问密钥 (HUB_TOKEN) 不正确或未填写' };
        }
        if (resp.status >= 400) {
            return { ok: false, unlocked: false, reason: `连接 Cloudflare 中控失败 (HTTP ${resp.status})` };
        }
        payload = typeof resp.data === 'string' ? JSON.parse(resp.data) : resp.data;
    } catch (err) {
        return { ok: false, unlocked: false, reason: `无法连接 Cloudflare 中控：${err?.message || err}` };
    }

    if (!payload || typeof payload !== 'object') {
        return { ok: false, unlocked: false, reason: 'Cloudflare 中控返回数据格式无效（非 JSON）' };
    }

    const remoteHash = String(payload.vip_access_hash || payload.vipHash || '').trim();
    const remoteCode = String(payload.vip_access_code || payload.vipCode || payload.internal_password || '').trim();
    const matched = (remoteHash && verifySaltedHash(remoteHash, expected))
        || (remoteCode && verifyInternalCode(remoteCode, expected));

    if (!matched) {
        return {
            ok: false,
            unlocked: false,
            reason: '该 Cloudflare 中控尚未配置匹配的官方 VIP 内部授权码（请在 Worker 的 HUB_CONFIG.vip_access_code 或环境变量 VIP_ACCESS_CODE 中填入官方内部密码并部署）。',
        };
    }

    _writeStoredLicense({
        version: 1,
        unlocked: true,
        mode: 'cloudflare_vip',
        hubUrl: rawUrl,
        codeHash: expected,
        unlockedAt: new Date().toISOString(),
    });

    // Automatically bind Cloud Hub & sync keys/projects/hook_folders so VIP members get one-click setup
    let syncSummary = null;
    if (cloudHub && !options.skipCloudHubSync) {
        try {
            if (typeof cloudHub.saveCloudHubSettings === 'function') {
                cloudHub.saveCloudHubSettings({
                    hub_url: rawUrl,
                    ...(accessToken ? { access_token: accessToken } : {}),
                });
            }
            if (typeof cloudHub.syncFromCloudHub === 'function') {
                syncSummary = await cloudHub.syncFromCloudHub({ hub_url: rawUrl, access_token: accessToken }).catch(() => null);
            }
        } catch (_) {}
    }

    return {
        ok: true,
        ...getLicenseStatus(options),
        hubUrl: rawUrl,
        syncSummary,
        message: '👑 已通过 Cloudflare 官方中控自动验证并解锁 VIP（云端 API Key、每日工程与钩子视频库已联动）！',
    };
}

/**
 * Silent auto-unlock check using already-saved Cloud Hub settings (for existing team members upgrading).
 */
async function tryAutoUnlockFromSavedHub(options = {}) {
    const cur = getLicenseStatus(options);
    if (cur.unlocked) return cur;
    try {
        const cloudHub = require('./cloud-hub');
        const cfg = typeof cloudHub.loadCloudHubSettings === 'function'
            ? cloudHub.loadCloudHubSettings()
            : {};
        const savedHubUrl = String(cfg?.hub_url || cfg?.url || '').trim();
        if (savedHubUrl && /^https?:\/\//i.test(savedHubUrl)) {
            const res = await unlockWithCloudflareHub({
                url: savedHubUrl,
                accessToken: cfg.access_token || '',
                skipCloudHubSync: true,
                ...options,
            });
            if (res.ok && res.unlocked) return res;
        }
    } catch (_) {}
    return cur;
}

function lockLicense() {
    try {
        const p = getLicensePath();
        if (fs.existsSync(p)) fs.unlinkSync(p);
    } catch (_) {}
    try {
        const hookVault = require('./hook-vault');
        if (typeof hookVault.clearCachedVaultKey === 'function') {
            hookVault.clearCachedVaultKey();
        }
    } catch (_) {}
    return getLicenseStatus();
}

module.exports = {
    LICENSE_FILENAME,
    OFFICIAL_VIP_SALT,
    OFFICIAL_VIP_HASH,
    setCustomDataDir,
    getDataDir,
    getLicensePath,
    computeSaltedVipHash,
    verifyInternalCode,
    verifySaltedHash,
    getLicenseStatus,
    unlockWithCode,
    unlockWithCloudflareHub,
    tryAutoUnlockFromSavedHub,
    lockLicense,
};
