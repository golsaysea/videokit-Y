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

test('v4.9.2 non-blocking VIP signature checkbox, mandatory local+cloud videokit-Y copyright lock & full attribution notices', () => {
    const vm = require('node:vm');
    const vipGateSrc = fs.readFileSync(path.join(ROOT, 'src', 'vip-gate.js'), 'utf8');
    const batchSrc = fs.readFileSync(path.join(ROOT, 'src', 'batch-reels.js'), 'utf8');
    const htmlSrc = fs.readFileSync(path.join(ROOT, 'src', 'index.html'), 'utf8');
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const copyrightDocPath = path.join(ROOT, 'docs', 'COPYRIGHT_AND_ATTRIBUTION.md');

    // 1. vip-gate.js must NEVER pop up on boot and must default to password-input tab when VIP checkbox is clicked
    assert.ok(!vipGateSrc.includes('_renderGateModal(st, { dismissible: false })'), 'Startup must never render a blocking VIP modal');
    assert.ok(vipGateSrc.includes('function requestVipSignatureToggle('), 'vip-gate.js must expose requestVipSignatureToggle');
    assert.ok(vipGateSrc.includes("defaultTab: 'code'") && vipGateSrc.includes('forcePasswordTab: true'), 'Clicking VIP checkbox unverified must prompt password tab directly');
    assert.ok(vipGateSrc.includes('window.reelsOnVipSignatureCheckboxChange ='), 'Watermark checkbox handler must be wired');

    // 2. batch-reels.js mandatory local `videokit-Y` copyright signature enforcement when VIP checkbox is unchecked
    const helperMatch = batchSrc.match(/const REELS_MANDATORY_BRAND_TEXT[\s\S]*?function _reelsEnsureLocalCopyrightWatermark\(list\) \{[\s\S]*?\n\}/);
    assert.ok(helperMatch, '_reelsEnsureLocalCopyrightWatermark helper must exist in batch-reels.js');

    let vipUnlockedFlag = false;
    const ctx = {
        window: {
            VideoKitVipGate: {
                isLocalVipSignatureUnlocked: () => vipUnlockedFlag,
            },
        },
    };
    vm.runInNewContext(`${helperMatch[0]}; this.ensure = _reelsEnsureLocalCopyrightWatermark;`, ctx);

    // 2a. Unchecked (default): empty list, disabled legacy `videokit`, or opacity=0 all get forced to enabled `videokit-Y` with safe fontSize & opacity
    const fromEmpty = ctx.ensure([]);
    assert.equal(fromEmpty.length, 1);
    assert.equal(fromEmpty[0].text, 'videokit-Y');
    assert.equal(fromEmpty[0].enabled, true);
    assert.equal(fromEmpty[0].position, 'bottom-right');

    const fromTamperedLegacy = ctx.ensure([
        { type: 'text', text: 'videokit', enabled: false, fontSize: 6, textOpacity: 0, position: 'bottom-right' },
    ]);
    assert.equal(fromTamperedLegacy.length, 1, 'Legacy videokit must be upgraded in-place without duplicating');
    assert.equal(fromTamperedLegacy[0].text, 'videokit-Y');
    assert.equal(fromTamperedLegacy[0].enabled, true);
    assert.ok(fromTamperedLegacy[0].fontSize >= 14, 'Mandatory signature fontSize must stay legible');
    assert.ok(fromTamperedLegacy[0].textOpacity >= 0.45, 'Mandatory signature opacity cannot be zeroed out');

    // 2b. Checked & password-verified VIP: user can customize or disable local copyright signature
    vipUnlockedFlag = true;
    const vipCustom = ctx.ensure([{ type: 'text', text: 'My Studio © 2026', enabled: true }]);
    assert.equal(vipCustom.length, 1);
    assert.equal(vipCustom[0].text, 'My Studio © 2026');
    assert.deepEqual(ctx.ensure([]), []);

    // 2c. UI row locking & resolution hook in batch-reels.js
    assert.ok(batchSrc.includes('baseList = _reelsEnsureLocalCopyrightWatermark(baseList);'), '_resolveReelsWatermarksForTask must enforce local copyright signature');
    assert.ok(batchSrc.includes('🔒 版权锁定'), 'Locked videokit-Y row must display copyright lock badge triggering password prompt');

    // 3. HTML UI & About copyright notice & packaged COPYRIGHT_AND_ATTRIBUTION.md
    assert.ok(htmlSrc.includes('id="reels-vip-signature-toggle"') && htmlSrc.includes('reelsOnVipSignatureCheckboxChange'), 'Watermark panel must include VIP signature opt-in checkbox');
    assert.ok(htmlSrc.includes('id="about-copyright-notice"') && htmlSrc.includes('关于与版权声明'), 'Settings About section must contain full copyright & attribution notice');
    assert.ok(fs.existsSync(copyrightDocPath), 'docs/COPYRIGHT_AND_ATTRIBUTION.md must exist');
    const docTxt = fs.readFileSync(copyrightDocPath, 'utf8');
    assert.ok(docTxt.includes('videokit-Y') && docTxt.includes('AI-Generated (Audio & Visuals)') && docTxt.includes('elevenlabs.io') && docTxt.includes('LGPL-3.0') && docTxt.includes('FFmpeg'), 'COPYRIGHT_AND_ATTRIBUTION.md must cover brand, AI disclosure, and third-party OSS/media licenses');
    assert.ok(String(pkg.copyright || '').includes('VideoKit-Y'), 'package.json must declare copyright');
    assert.ok((pkg.build?.extraResources || []).some(r => r.from === 'docs/COPYRIGHT_AND_ATTRIBUTION.md'), 'COPYRIGHT_AND_ATTRIBUTION.md must be packaged in extraResources');
    assert.ok(/^4\.9\.\d+$/.test(pkg.version), `package.json version must be stable 4.9.x, got ${pkg.version}`);
});

test('v4.9.3 sealed client secret auth & dual-envelope AES-256-GCM encrypted hook vault roundtrip', async () => {
    const crypto = require('node:crypto');
    const runtimeSeal = require(path.join(ROOT, 'electron', 'services', 'runtime-seal.js'));
    const sealGen = require(path.join(ROOT, 'scripts', 'generate-runtime-seal.cjs'));
    const vaultBuilder = require(path.join(ROOT, 'scripts', 'build-encrypted-hook-vault.cjs'));
    const hookVault = require(path.join(ROOT, 'electron', 'services', 'hook-vault.js'));
    const vip = require(path.join(ROOT, 'electron', 'services', 'vip-license.js'));

    // 1. Runtime seal mask/unmask + Cloudflare client header injection
    const testClientKey = 'TestClientSecret_2026_XYZ987654321';
    const blob = sealGen.sealString(testClientKey);
    assert.ok(!JSON.stringify(blob).includes(testClientKey), 'Sealed blob must not contain plaintext client key');
    assert.equal(runtimeSeal.unsealBlob(blob), testClientKey, 'unsealBlob must recover exact client secret');

    runtimeSeal.setTestClientSecretOverride(testClientKey);
    try {
        const autoHeaders = runtimeSeal.applyOfficialClientHeaders({ Accept: 'application/json' }, '');
        assert.equal(autoHeaders['X-VideoKit-Client'], testClientKey);
        assert.equal(autoHeaders['X-Hub-Token'], testClientKey);
        assert.equal(autoHeaders['Authorization'], `Bearer ${testClientKey}`);

        const customHeaders = runtimeSeal.applyOfficialClientHeaders({ Accept: 'application/json' }, 'UserCustomToken');
        assert.equal(customHeaders['X-VideoKit-Client'], testClientKey);
        assert.equal(customHeaders['X-Hub-Token'], 'UserCustomToken');
        assert.equal(customHeaders['Authorization'], 'Bearer UserCustomToken');
    } finally {
        runtimeSeal.setTestClientSecretOverride(null);
    }

    // 2. Cloud-hub strips X-VideoKit-Client on Google hosts; workers accept X-VideoKit-Client; blocklists protect runtime-seal.json
    const cloudHubSrc = fs.readFileSync(path.join(ROOT, 'electron', 'services', 'cloud-hub.js'), 'utf8');
    const simpleWorkerSrc = fs.readFileSync(path.join(ROOT, 'scripts', 'cloudflare-hub-simple-worker.js'), 'utf8');
    const fullWorkerSrc = fs.readFileSync(path.join(ROOT, 'scripts', 'cloudflare-hub-worker.js'), 'utf8');
    const mainSrc = fs.readFileSync(path.join(ROOT, 'electron', 'main.js'), 'utf8');
    const webSrc = fs.readFileSync(path.join(ROOT, 'bin', 'videokit-web-server.cjs'), 'utf8');
    assert.ok(cloudHubSrc.includes("lk === 'x-videokit-client'"), 'Google hosts must never receive X-VideoKit-Client header');
    assert.ok(simpleWorkerSrc.includes("x-videokit-client") && simpleWorkerSrc.includes('delete safeOut.client_access_token;'));
    assert.ok(fullWorkerSrc.includes("x-videokit-client"));
    assert.ok(mainSrc.includes("'runtime-seal.json'") && webSrc.includes("'runtime-seal.json'"));

    // 3. Real dual-envelope AES-256-GCM encrypted vault build + local HTTP serve + unlock/download/sync roundtrip
    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-vault-e2e-'));
    const vaultDist = path.join(tmpBase, 'dist');
    const clientCache = path.join(tmpBase, 'client-cache');
    const vipDir = path.join(tmpBase, 'vip-data');
    fs.mkdirSync(vaultDist, { recursive: true });
    fs.mkdirSync(clientCache, { recursive: true });
    fs.mkdirSync(vipDir, { recursive: true });

    const testVipCode = 'UnitTest_VIP_Pass_#2026!\\"`';
    const testVipHash = vip.computeSaltedVipHash(testVipCode);
    const fakeMp4 = Buffer.concat([Buffer.from('00000018667479706d703432', 'hex'), crypto.randomBytes(24 * 1024)]);
    const fakeMp4Sha = crypto.createHash('sha256').update(fakeMp4).digest('hex');
    const fakeThumb = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(1024, 0x55)]);

    const mvk = crypto.randomBytes(32);
    const encVideo = vaultBuilder.encryptBufferContainer(vaultBuilder.MAGIC_VIDEO, mvk, fakeMp4);
    fs.writeFileSync(path.join(vaultDist, 'hk_001_test.vkh'), encVideo);

    const zlib = require('node:zlib');
    const catalogJson = {
        version: 1,
        tag: 'assets-hooks-v1',
        totalCount: 1,
        totalBytes: fakeMp4.length,
        seriesList: ['01_测试系列'],
        items: [{
            id: 'vk_vault_001_test',
            assetName: 'hk_001_test.vkh',
            series: '01_测试系列',
            name: 'demo_hook_01.mp4',
            displayName: 'demo_hook_01',
            sizeBytes: fakeMp4.length,
            durationSec: 3.5,
            sha256: fakeMp4Sha,
            thumbB64: fakeThumb.toString('base64'),
        }],
    };
    const encCatalog = vaultBuilder.encryptBufferContainer(vaultBuilder.MAGIC_CATALOG, mvk, zlib.gzipSync(Buffer.from(JSON.stringify(catalogJson))));
    fs.writeFileSync(path.join(vaultDist, 'vault-catalog.vkh'), encCatalog);
    const headerObj = {
        version: 1,
        tag: 'assets-hooks-v1',
        totalCount: 1,
        seriesCount: 1,
        totalBytes: fakeMp4.length,
        catalogAsset: 'vault-catalog.vkh',
        catalogSha256: crypto.createHash('sha256').update(encCatalog).digest('hex'),
        slots: {
            vip_code: vaultBuilder.wrapKeySlot(mvk, testVipCode),
            cloudflare_vip: vaultBuilder.wrapKeySlot(mvk, `${testClientKey}:${testVipHash}`),
        },
    };
    fs.writeFileSync(path.join(vaultDist, 'vault-header.json'), JSON.stringify(headerObj));

    const srv = http.createServer((req, res) => {
        const cleanName = path.basename(decodeURIComponent(req.url.split('?')[0]));
        const fp = path.join(vaultDist, cleanName);
        if (!fs.existsSync(fp)) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'Content-Type': cleanName.endsWith('.json') ? 'application/json' : 'application/octet-stream' });
        fs.createReadStream(fp).pipe(res);
    });

    try {
        await new Promise(resolve => srv.listen(0, '127.0.0.1', resolve));
        const baseUrl = `http://127.0.0.1:${srv.address().port}`;
        vip.setCustomDataDir(vipDir);
        hookVault.clearCachedVaultKey(clientCache);

        // 3a. Locked state exposes count only, zero items/filenames
        const lockedRes = await hookVault.getVaultCatalog({ baseUrl, customCacheDir: clientCache, expectedHashOverride: testVipHash, forceRefresh: true });
        assert.equal(lockedRes.ok, true);
        assert.equal(lockedRes.unlocked, false);
        assert.equal(lockedRes.totalCount, 1);
        assert.equal(lockedRes.items.length, 0);

        // 3b. Path 1: Unlock via direct VIP password -> decrypts catalog + extracts thumbnail + downloads exact MP4
        const unlockRes = vip.unlockWithCode(testVipCode, { expectedHashOverride: testVipHash });
        assert.equal(unlockRes.unlocked, true);
        const cat1 = await hookVault.getVaultCatalog({ baseUrl, customCacheDir: clientCache, expectedHashOverride: testVipHash, rawVipCode: testVipCode, forceRefresh: true });
        assert.equal(cat1.ok, true);
        assert.equal(cat1.unlocked, true);
        assert.equal(cat1.items.length, 1);
        assert.equal(cat1.items[0].name, 'demo_hook_01.mp4');
        assert.ok(fs.existsSync(cat1.items[0].thumbPath), 'Catalog hydration must extract local cover thumbnail');

        const dl1 = await hookVault.downloadVaultHook('vk_vault_001_test', { baseUrl, customCacheDir: clientCache, expectedHashOverride: testVipHash, rawVipCode: testVipCode });
        assert.equal(dl1.ok, true);
        assert.equal(dl1.skipped, false);
        assert.equal(crypto.createHash('sha256').update(fs.readFileSync(dl1.localPath)).digest('hex'), fakeMp4Sha, 'Decrypted MP4 must match original SHA-256 byte-for-byte');

        // 3c. Path 2: Clear memory key + re-unlock using sealed cloud client secret (simulating Cloudflare VIP machine!)
        hookVault.clearCachedVaultKey(clientCache);
        const syncRes = await hookVault.syncVaultHooks({
            baseUrl,
            customCacheDir: clientCache,
            expectedHashOverride: testVipHash,
            cloudClientSecret: testClientKey,
            background: false,
        });
        assert.equal(syncRes.ok, true);
        assert.equal(syncRes.progress.total, 1);
        assert.equal(syncRes.progress.skipped, 1, 'Already cached hook must be reused via breakpoint resume');

        // 3d. Re-locking VIP immediately locks vault again
        vip.lockLicense();
        hookVault.clearCachedVaultKey(clientCache);
        const relocked = await hookVault.getVaultCatalog({ baseUrl, customCacheDir: clientCache, expectedHashOverride: testVipHash, forceRefresh: true });
        assert.equal(relocked.unlocked, false);
        assert.equal(relocked.items.length, 0);
    } finally {
        try { srv.close(); } catch (_) {}
        vip.setCustomDataDir('');
        hookVault.clearCachedVaultKey(clientCache);
        fs.rmSync(tmpBase, { recursive: true, force: true });
    }
});
