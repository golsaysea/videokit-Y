'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');

test('P0 fix: reels-overlay-panel.js never calls undefined _esc() and batch-reels isolates every panel init', () => {
    const ropSrc = fs.readFileSync(path.join(ROOT, 'src', 'reels-overlay-panel.js'), 'utf8');
    // No bare _esc(...) calls left in local/cloud sticker renderers (excluding class method definition `_esc(str) {`)
    const ropNoComments = ropSrc.replace(/\/\/[^\n]*/g, '');
    const bareEscCalls = ropNoComments.match(/(?<![\w.])_esc\s*\((?!\s*str\s*\)\s*\{)/g) || [];
    assert.equal(bareEscCalls.length, 0, `Found ${bareEscCalls.length} bare _esc() calls in reels-overlay-panel.js`);
    assert.ok(ropSrc.includes('const _esc = _escDecorHtml;'), 'Safe local _esc alias must also exist as defense-in-depth');
    assert.ok(ropSrc.includes('_escDecorHtml(ch.id)') && ropSrc.includes('_escDecorHtml(item.id)'), 'Sticker local & cloud library renderers must use _escDecorHtml');

    // Panel initialization isolation in batch-reels.js
    const batchSrc = fs.readFileSync(path.join(ROOT, 'src', 'batch-reels.js'), 'utf8');
    assert.ok(batchSrc.includes('const _safeInitPanel ='), 'batch-reels.js must isolate panel initialization via _safeInitPanel');
    assert.ok(batchSrc.includes("_safeInitPanel('ReelsStickerPanel'"), 'ReelsStickerPanel must be wrapped in _safeInitPanel');
    assert.ok(batchSrc.includes("_safeInitPanel('ReelsIntroPanel'"), 'ReelsIntroPanel must be wrapped in _safeInitPanel');
    assert.ok(batchSrc.includes("_safeInitPanel('ReelsHookPanel'"), 'ReelsHookPanel must be wrapped in _safeInitPanel');
});

test('Official VIP internal password gate: salted SHA-256 verification, tamper resistance, Cloudflare Hub auto-unlock, and zero secret leaks', async () => {
    const vip = require(path.join(ROOT, 'electron', 'services', 'vip-license.js'));
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-vip-test-'));
    const testSecret = 'Test_Secret_Code_#2026!\\"`';
    const testHash = vip.computeSaltedVipHash(testSecret);

    // Mock local Cloudflare Worker returning salted vip_access_hash (never plaintext)
    let workerMode = 'valid_hash';
    const srv = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        if (workerMode === 'valid_hash') {
            res.end(JSON.stringify({ ok: true, vip_access_hash: testHash, hook_folders: [] }));
        } else {
            res.end(JSON.stringify({ ok: true, hook_folders: [] }));
        }
    });

    try {
        vip.setCustomDataDir(tmpDir);
        assert.match(vip.OFFICIAL_VIP_HASH, /^[0-9a-f]{64}$/, 'Official VIP hash must be 64-char SHA-256 hex');

        // 1. Initially locked
        assert.equal(vip.getLicenseStatus({ expectedHashOverride: testHash }).unlocked, false);

        // 2. Tampering vip_license.json with unlocked:true but fake hash is rejected
        fs.writeFileSync(vip.getLicensePath(), JSON.stringify({ unlocked: true, codeHash: 'deadbeef' }), 'utf8');
        assert.equal(vip.getLicenseStatus({ expectedHashOverride: testHash }).unlocked, false, 'Tampered license without matching hash must stay locked');

        // 3. Wrong password rejected
        const bad = vip.unlockWithCode('wrong_password', { expectedHashOverride: testHash });
        assert.equal(bad.ok, false);
        assert.equal(bad.unlocked, false);

        // 4. Correct password unlocks and stores hash only (never plaintext on disk)
        const okCode = vip.unlockWithCode(`\n${testSecret}\r\n`, { expectedHashOverride: testHash });
        assert.equal(okCode.ok, true);
        assert.equal(okCode.unlocked, true);
        assert.equal(okCode.mode, 'internal_code');
        const rawStored = fs.readFileSync(vip.getLicensePath(), 'utf8');
        assert.ok(!rawStored.includes(testSecret), 'Disk license file must NEVER contain plaintext password');

        // 5. Re-lock works
        const locked = vip.lockLicense();
        assert.equal(locked.unlocked, false);

        // 6. Cloudflare Hub auto-unlock flow (rejects Worker without matching VIP code, unlocks when hash matches)
        await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
        const port = srv.address().port;
        const hubUrl = `http://127.0.0.1:${port}/`;

        workerMode = 'missing_vip';
        const failCloud = await vip.unlockWithCloudflareHub({
            url: hubUrl,
            expectedHashOverride: testHash,
            allowLoopbackForTest: true,
            skipCloudHubSync: true,
        });
        assert.equal(failCloud.ok, false);
        assert.equal(failCloud.unlocked, false);

        workerMode = 'valid_hash';
        const okCloud = await vip.unlockWithCloudflareHub({
            url: hubUrl,
            expectedHashOverride: testHash,
            allowLoopbackForTest: true,
            skipCloudHubSync: true,
        });
        assert.equal(okCloud.ok, true);
        assert.equal(okCloud.unlocked, true);
        assert.equal(okCloud.mode, 'cloudflare_vip');
        assert.equal(okCloud.hubUrl, hubUrl);

        // 7. Security blocklists protect vip_license.json & Worker scripts strip plaintext vip_access_code
        const mainSrc = fs.readFileSync(path.join(ROOT, 'electron', 'main.js'), 'utf8');
        const webSrc = fs.readFileSync(path.join(ROOT, 'bin', 'videokit-web-server.cjs'), 'utf8');
        const simpleWorkerSrc = fs.readFileSync(path.join(ROOT, 'scripts', 'cloudflare-hub-simple-worker.js'), 'utf8');
        const fullWorkerSrc = fs.readFileSync(path.join(ROOT, 'scripts', 'cloudflare-hub-worker.js'), 'utf8');
        assert.ok(mainSrc.includes("'vip_license.json'"), 'local-media:// must block vip_license.json');
        assert.ok(webSrc.includes("'vip_license.json'"), 'web server must block vip_license.json');
        assert.ok(simpleWorkerSrc.includes('delete safeOut.vip_access_code;') && simpleWorkerSrc.includes('vip_access_hash'), 'Simple Cloudflare Worker must hash VIP code and never echo plaintext');
        assert.ok(fullWorkerSrc.includes('delete safeOut.vip_access_code;') && fullWorkerSrc.includes('vip_access_hash'), 'Full Cloudflare Worker must hash VIP code and never echo plaintext');
    } finally {
        try { srv.close(); } catch (_) {}
        vip.setCustomDataDir('');
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test('Google Drive cloud hook library supports .thumbs pairing, lightweight thumbnail prefetch, and large-file retry', async () => {
    const hvlSrc = fs.readFileSync(path.join(ROOT, 'electron', 'services', 'hook-video-library.js'), 'utf8');
    const hvl = require(path.join(ROOT, 'electron', 'services', 'hook-video-library.js'));
    const panelSrc = fs.readFileSync(path.join(ROOT, 'src', 'reels-hook-panel.js'), 'utf8');
    const routerSrc = fs.readFileSync(path.join(ROOT, 'electron', 'apiRouter.js'), 'utf8');

    assert.ok(hvlSrc.includes("'.thumbs'") && hvlSrc.includes('thumbDownloadUrl'), 'Google Drive folder walker must pair sibling .thumbs/*.jpg');
    assert.ok(hvlSrc.includes('drive.google.com/thumbnail?id='), 'Google Drive fallback thumbnail URL must be attached for instant preview');
    assert.ok(hvlSrc.includes('name="uuid"') && hvlSrc.includes('attempt <= 3'), 'downloadCloudHookVideo must handle large-file uuid confirm + 3 retries');
    assert.equal(typeof hvl.prefetchCloudHookThumbnails, 'function');
    assert.ok(routerSrc.includes("case 'hook-library/prefetch-thumbs':"));
    assert.ok(panelSrc.includes('hook-library/prefetch-thumbs') && panelSrc.includes('⚡ 秒下并套用'));

    // Real local HTTP test of prefetchCloudHookThumbnails
    const tmpCache = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-hvl-thumb-'));
    const fakeJpg = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(1024, 0x42)]);
    const srv = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'image/jpeg' });
        res.end(fakeJpg);
    });
    try {
        await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
        const port = srv.address().port;
        const res = await hvl.prefetchCloudHookThumbnails([
            { id: 'gd_1', name: 'hook_01.mp4', series: '01_2027跨年萌宠与红雀', thumbDownloadUrl: `http://127.0.0.1:${port}/t1.jpg` },
            { id: 'gd_2', name: 'hook_02.mp4', series: '06_人物变身与热舞开场', thumbDownloadUrl: `http://127.0.0.1:${port}/t2.jpg` },
        ], { customCacheDir: tmpCache });
        assert.equal(res.ok, true);
        assert.equal(res.downloaded, 2);
        assert.ok(fs.existsSync(res.thumbMap.gd_1));
        assert.ok(fs.existsSync(res.thumbMap.gd_2));
    } finally {
        try { srv.close(); } catch (_) {}
        fs.rmSync(tmpCache, { recursive: true, force: true });
    }
});

test('Dual Frosted Glass themes (aurora-glass & porcelain-glass) and anti-stutter smoothness layer are wired cleanly', () => {
    const appSrc = fs.readFileSync(path.join(ROOT, 'src', 'app.js'), 'utf8');
    const cssSrc = fs.readFileSync(path.join(ROOT, 'src', 'studio', 'starry-theme.css'), 'utf8');
    const btSrc = fs.readFileSync(path.join(ROOT, 'src', 'reels-batch-table.js'), 'utf8');
    const htmlSrc = fs.readFileSync(path.join(ROOT, 'src', 'index.html'), 'utf8');

    assert.ok(appSrc.includes("'aurora-glass':") && appSrc.includes('💎 磨砂 · 极光深海玻璃'));
    assert.ok(appSrc.includes("'porcelain-glass':") && appSrc.includes('🫧 磨砂 · 冰川白瓷玻璃'));
    assert.ok(appSrc.includes("themeId === 'porcelain-glass'") && appSrc.includes("'theme-frosted-glass'"));

    assert.ok(cssSrc.includes('body.theme-aurora-glass') && cssSrc.includes('body.theme-porcelain-glass'));
    assert.ok(cssSrc.includes('backdrop-filter: blur(13px) saturate(160%)'));
    assert.ok(cssSrc.includes('content-visibility: hidden;') && cssSrc.includes('content-visibility: auto;'));
    assert.ok(cssSrc.includes('body.theme-frosted-glass canvas,') && cssSrc.includes('backdrop-filter: none !important;'), 'Video/canvas preview stage must stay free of blur overhead');

    assert.ok(btSrc.includes('_scheduleDeferredCloseWork'), 'Batch table close must hide immediately and defer heavy autosave');
    assert.ok(htmlSrc.includes('<script src="vip-gate.js"></script>') && htmlSrc.includes('id="reels-vip-status-btn"'));
});
