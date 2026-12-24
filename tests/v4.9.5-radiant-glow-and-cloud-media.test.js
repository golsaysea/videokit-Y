'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const vm = require('node:vm');
const { spawn } = require('node:child_process');

function runNodeAsync(args, opts = {}) {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, args, {
            cwd: opts.cwd || ROOT,
            env: opts.env || process.env,
            windowsHide: true,
        });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (d) => { stdout += d.toString('utf8'); });
        child.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
        const timer = setTimeout(() => {
            try { child.kill(); } catch (_) {}
            reject(new Error(`Timeout running node ${args.join(' ')}`));
        }, opts.timeout || 60000);
        child.on('error', (err) => { clearTimeout(timer); reject(err); });
        child.on('close', (status) => { clearTimeout(timer); resolve({ status, stdout, stderr }); });
    });
}

const ROOT = path.resolve(__dirname, '..');
const cloudMedia = require('../electron/services/cloud-media-engine');

test('v4.9.5 radiant ambient glow restores classic bright illumination while keeping unified offscreen protection', () => {
    const offscreenCtxs = [];
    const makeCtx = () => {
        const ops = [];
        const makeGrad = () => {
            const stops = [];
            return { _stops: stops, addColorStop(o, c) { stops.push([o, c]); } };
        };
        return {
            canvas: { width: 1080, height: 1920 },
            globalAlpha: 1,
            globalCompositeOperation: 'source-over',
            fillStyle: '',
            save() {},
            restore() {},
            clearRect() {},
            fillRect() { ops.push({ type: 'fillRect', op: this.globalCompositeOperation, fill: this.fillStyle }); },
            drawImage() { ops.push({ type: 'drawImage', op: this.globalCompositeOperation, alpha: this.globalAlpha }); },
            createRadialGradient: makeGrad,
            _ops: ops,
        };
    };

    const mainCtx = makeCtx();
    const sandbox = {
        window: {},
        console,
        Math,
        Date,
        Intl,
        document: {
            createElement: (tag) => {
                if (tag === 'canvas') {
                    const c = makeCtx();
                    offscreenCtxs.push(c);
                    return { width: 1080, height: 1920, getContext: () => c };
                }
                return {};
            },
        },
        Image: class {},
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    for (const rel of ['src/reels-style-engine.js', 'src/reels-presets-init.js', 'src/reels-anim-engine.js', 'src/reels-overlay.js', 'src/reels-canvas-renderer.js']) {
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
    }
    const renderer = new sandbox.window.ReelsCanvasRenderer({ width: 1080, height: 1920, getContext: () => mainCtx });

    // 1. Default lighter mode (classic bright radiant): screen + bounded lighter + soft-light
    renderer._renderAmbientGlowUnified(mainCtx, {
        ambient_glow_enabled: true,
        ambient_glow_color: '#F59E0B',
        ambient_glow_radius: 560,
        ambient_glow_opacity: 0.65,
        ambient_glow_blend_mode: 'lighter',
    }, [{ x: 540, y: 1100, alpha: 1 }], 1080, 1920);

    const drawOps = mainCtx._ops.filter(o => o.type === 'drawImage');
    assert.ok(drawOps.some(o => o.op === 'screen' && o.alpha >= 0.88), 'Classic lighter must composite bright screen base');
    const lighterDraw = drawOps.find(o => o.op === 'lighter');
    assert.ok(lighterDraw && lighterDraw.alpha > 0.10 && lighterDraw.alpha <= 0.30, 'Classic lighter must add bounded sunlit exposure boost');
    assert.equal(mainCtx._ops.filter(o => o.type === 'fillRect' && o.op === 'lighter').length, 0, 'Must never blast raw per-word lighter fillRects on main canvas');

    // Verify offscreen outer gradient peak is bright (restored from dimmed 0.18 -> >= 0.70)
    const offOuter = offscreenCtxs[0]._ops.find(o => o.type === 'fillRect');
    const peakAlpha = Number(offOuter.fill._stops[0][1].match(/([\d.]+)\)$/)[1]);
    assert.ok(peakAlpha >= 0.70, `Classic glow offscreen peak alpha must be radiant >= 0.70 (got ${peakAlpha})`);

    // 2. Soft screen mode: no lighter boost pass
    const softCtx = makeCtx();
    const softRenderer = new sandbox.window.ReelsCanvasRenderer({ width: 1080, height: 1920, getContext: () => softCtx });
    softRenderer._renderAmbientGlowUnified(softCtx, {
        ambient_glow_enabled: true,
        ambient_glow_color: '#FFFA75',
        ambient_glow_radius: 650,
        ambient_glow_opacity: 0.80,
        ambient_glow_blend_mode: 'screen',
    }, [{ x: 540, y: 960, alpha: 1 }], 1080, 1920);
    assert.equal(softCtx._ops.filter(o => o.type === 'drawImage' && o.op === 'lighter').length, 0, 'Soft screen mode must not apply lighter boost');
});

test('v4.9.5 cloud-media-engine parses Drive/R2/TXT/CSV/JSON manifests, enforces SSRF blocks, deduplicates downloads, bypasses Drive confirm HTML, and protects pinned LRU files', async () => {
    // 1. SSRF security blocks
    assert.equal(cloudMedia.isSafeRemoteMediaUrl('http://127.0.0.1:8080/secret.mp4'), false);
    assert.equal(cloudMedia.isSafeRemoteMediaUrl('http://localhost/video.mp4'), false);
    assert.equal(cloudMedia.isSafeRemoteMediaUrl('http://192.168.1.50/a.mp4'), false);
    assert.equal(cloudMedia.isSafeRemoteMediaUrl('http://169.254.169.254/latest/meta-data'), false);
    assert.equal(cloudMedia.isSafeRemoteMediaUrl('file:///C:/Windows/win.ini'), false);
    assert.equal(cloudMedia.isSafeRemoteMediaUrl('https://cdn.example.com/clips/sunrise.mp4'), true);

    // 2. Canonical parsing & stream URL generation
    const gd = cloudMedia.parseCloudMediaRef('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWx/view?usp=drive_link', { fileName: 'sunrise.mp4' });
    assert.equal(gd.kind, 'gdrive');
    assert.equal(gd.driveFileId, '1AbCdEfGhIjKlMnOpQrStUvWx');
    assert.equal(gd.canonicalRef, 'gdrive://1AbCdEfGhIjKlMnOpQrStUvWx/sunrise.mp4');
    assert.equal(gd.streamUrl, 'cloud-media://gdrive/1AbCdEfGhIjKlMnOpQrStUvWx/sunrise.mp4');

    const roundTrip = cloudMedia.parseCloudMediaRef(gd.streamUrl);
    assert.equal(roundTrip.driveFileId, gd.driveFileId);

    // 3. Multi-format manifest parsing (TXT, CSV, JSON)
    const txtItems = cloudMedia.parseCloudLinksManifestText([
        '# Comment line',
        '圣诞雪景 | https://drive.google.com/file/d/1AaBbCcDdEeFfGgHhIiJjKkLl/view',
        '配音系列 | 晨祷01.mp3 | https://cdn.example.com/audio/morning01.mp3',
        'https://cdn.example.com/bg/heaven_cloud.mp4',
    ].join('\n'));
    assert.equal(txtItems.length, 3);
    assert.equal(txtItems[0].name, '圣诞雪景');
    assert.equal(txtItems[1].category, '配音系列');
    assert.equal(txtItems[1].name, '晨祷01.mp3');

    const csvItems = cloudMedia.parseCloudLinksManifestText(
        '名称,分类,链接,类型\n日出云海,风景,https://cdn.example.com/v1.mp4,video\n祷告词01,配音,https://cdn.example.com/a1.mp3,audio\n'
    );
    assert.equal(csvItems.length, 2);
    assert.equal(csvItems[0].category, '风景');
    assert.equal(csvItems[1].mediaKind, 'audio');

    const jsonItems = cloudMedia.parseCloudLinksManifestText(JSON.stringify({
        items: [{ name: 'clipA.mp4', url: 'https://cdn.example.com/clipA.mp4', category: 'R2' }],
    }));
    assert.equal(jsonItems.length, 1);

    // 4. Single-flight download + Google Drive confirm HTML interstitial bypass + LRU & pin protection
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-cloud-media-test-'));
    try {
        let fetchCalls = 0;
        const fakeBinary = Buffer.alloc(64 * 1024, 0x55);
        const mockFetch = async (url) => {
            fetchCalls++;
            if (url.includes('drive.usercontent.google.com') && !url.includes('uuid=OKUUID99')) {
                return {
                    ok: true,
                    status: 200,
                    url,
                    headers: { get: (k) => (k.toLowerCase() === 'content-type' ? 'text/html; charset=utf-8' : '') },
                    text: async () => '<form><input name="confirm" value="t"><input name="uuid" value="OKUUID99"></form>',
                };
            }
            return {
                ok: true,
                status: 200,
                url,
                headers: {
                    get: (k) => {
                        const lk = k.toLowerCase();
                        if (lk === 'content-type') return 'video/mp4';
                        if (lk === 'content-disposition') return 'attachment; filename="holy_sunrise.mp4"';
                        return '';
                    },
                },
                arrayBuffer: async () => fakeBinary,
            };
        };

        // 4 concurrent calls -> single-flight dedup (only 2 fetches: 1 HTML interstitial + 1 confirmed binary)
        const ref = 'gdrive://1ZzYyXxWwVvUuTtSsRrQqPpOo';
        const results = await Promise.all([
            cloudMedia.ensureCloudMediaCached(ref, { dataDir: tmpDir, fetchFn: mockFetch, pin: true }),
            cloudMedia.ensureCloudMediaCached(ref, { dataDir: tmpDir, fetchFn: mockFetch }),
            cloudMedia.ensureCloudMediaCached(ref, { dataDir: tmpDir, fetchFn: mockFetch }),
            cloudMedia.ensureCloudMediaCached(ref, { dataDir: tmpDir, fetchFn: mockFetch }),
        ]);
        assert.equal(fetchCalls, 2, `Expected 1 interstitial + 1 binary fetch via single-flight dedup, got ${fetchCalls}`);
        assert.ok(results.every(r => r.ok && r.localPath && fs.existsSync(r.localPath)));
        assert.ok(results[0].fileName.endsWith('holy_sunrise.mp4'), `Expected Content-Disposition filename, got ${results[0].fileName}`);

        // Pinned file must survive forceClearAll LRU prune!
        const pruneWhilePinned = cloudMedia.pruneCloudMediaCache({ dataDir: tmpDir, forceClearAll: true });
        assert.equal(pruneWhilePinned.removedCount, 0, 'Pinned active-export cloud file must never be evicted');
        assert.equal(fs.existsSync(results[0].localPath), true);

        // Task materialization clones task cleanly without mutating original lightweight project task
        const originalTask = { id: 't1', baseName: 'Prayer01', bgPath: ref };
        const mat = await cloudMedia.materializeTaskCloudMedia(originalTask, { dataDir: tmpDir, fetchFn: mockFetch });
        assert.equal(mat.ok, true);
        assert.equal(originalTask.bgPath, ref, 'Original project task must keep lightweight cloud ref');
        assert.equal(mat.task.bgPath, results[0].localPath, 'Materialized export clone must resolve to cached local path');

        // Release with unpin deletes the temporary cache file
        const rel = cloudMedia.releaseCloudMediaCacheFiles([results[0].localPath], { dataDir: tmpDir, unpin: true });
        assert.equal(rel.removedCount, 1);
        assert.equal(fs.existsSync(results[0].localPath), false);

        // Safety: releaseCloudMediaCacheFiles must NEVER delete files outside cloud-media-stream-cache
        const outsideFile = path.join(tmpDir, 'important_user_file.mp4');
        fs.writeFileSync(outsideFile, 'keep');
        const badRel = cloudMedia.releaseCloudMediaCacheFiles([outsideFile], { dataDir: tmpDir, force: true });
        assert.equal(badRel.removedCount, 0);
        assert.equal(fs.existsSync(outsideFile), true);
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test('v4.9.5 end-to-end CLI cloud-manifest + real FFmpeg render from HTTP cloud URL + auto-cleanup + MCP cloud tools', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-cloud-e2e-'));
    const sampleImg = path.join(ROOT, 'examples', 'cli-demo', 'heaven-0001.png');
    const imgBuf = fs.readFileSync(sampleImg);

    // Local mock cloud CDN server serving sampleImg
    let servedRequests = 0;
    const server = http.createServer((req, res) => {
        servedRequests++;
        res.writeHead(200, {
            'Content-Type': 'image/png',
            'Content-Length': String(imgBuf.length),
            'Content-Disposition': 'attachment; filename="heaven_cloud_bg.png"',
        });
        res.end(imgBuf);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const cloudBgUrl = `http://127.0.0.1:${port}/assets/heaven_cloud_bg.png`;

    try {
        // 1. CLI `cloud-manifest` parses TXT manifest & matches lightweight cloud URL onto a project JSON
        const linksTxt = path.join(tmpDir, 'cloud_links.txt');
        fs.writeFileSync(linksTxt, `Heaven_01 | ${cloudBgUrl}\n`, 'utf8');
        const projIn = path.join(tmpDir, 'project_in.json');
        const projOut = path.join(tmpDir, 'project_cloud.json');
        fs.writeFileSync(projIn, JSON.stringify({
            tabs: [{ name: 'Tab1', tasks: [{ id: 't1', baseName: 'Heaven_01', bgPath: '' }] }],
        }), 'utf8');

        const env = {
            ...process.env,
            VIDEOKIT_DISABLE_ELECTRON: '1',
            VIDEOKIT_ALLOW_LOOPBACK_CLOUD_MEDIA: '1',
            VIDEOKIT_DATA_DIR: tmpDir,
        };
        const mfRes = await runNodeAsync([
            path.join(ROOT, 'bin', 'videokit-cli.cjs'),
            'cloud-manifest', '--input', linksTxt,
            '--match-project', projIn, '--out-project', projOut,
            '--target', 'bgPath', '--mode', 'by-name',
        ], { cwd: ROOT, timeout: 30000, env });
        assert.equal(mfRes.status, 0, `cloud-manifest failed: ${mfRes.stderr || mfRes.stdout}`);
        const mfJson = JSON.parse(mfRes.stdout.trim().split(/\r?\n/).pop());
        assert.equal(mfJson.status, 'ok');
        assert.equal(mfJson.imported_count, 1);
        assert.equal(mfJson.match.matchedTasks, 1);
        const savedProj = JSON.parse(fs.readFileSync(projOut, 'utf8'));
        assert.equal(savedProj.tabs[0].tasks[0].bgPath, cloudBgUrl, 'Project JSON must hold lightweight cloud URL');

        // 2. Real FFmpeg CLI `reels` render directly from cloud HTTP URL + auto-cleanup temp cache!
        const taskPath = path.join(tmpDir, 'cloud_render_task.json');
        const outMp4 = path.join(tmpDir, 'cloud_rendered.mp4');
        fs.writeFileSync(taskPath, JSON.stringify({
            id: 'cloud-e2e-01',
            engine: 'ass',
            width: 1280,
            height: 720,
            fps: 24,
            duration: 1.0,
            quality: 'low',
            bgPath: cloudBgUrl,
            segments: [{ start: 0, end: 1.0, text: 'Cloud Stream Render OK' }],
        }), 'utf8');

        const renderRes = await runNodeAsync([
            path.join(ROOT, 'bin', 'videokit-cli.cjs'),
            'reels', '--task', taskPath, '--output', outMp4,
            '--allow-ass-fallback', '--quiet',
        ], { cwd: ROOT, timeout: 60000, env });
        assert.equal(renderRes.status, 0, `Cloud CLI render failed: ${renderRes.stderr || renderRes.stdout}`);
        assert.ok(fs.existsSync(outMp4) && fs.statSync(outMp4).size > 4096, 'Cloud-rendered MP4 must exist');
        assert.ok(servedRequests >= 1, 'Cloud mock server must have served the remote asset');

        // Confirm original task JSON stayed pure-cloud and temp stream cache was auto-cleaned!
        const cacheDir = path.join(tmpDir, 'cloud-media-stream-cache');
        const leftovers = fs.existsSync(cacheDir) ? fs.readdirSync(cacheDir) : [];
        assert.equal(leftovers.length, 0, `Auto-cleanup must leave 0 temp cloud files, found: ${leftovers.join(', ')}`);

        // 3. MCP server exposes & executes videokit_import_cloud_materials + videokit_list_cloud_materials
        const mcpServer = require('../bin/videokit-mcp-server.cjs');
        const listResp = await mcpServer.handleMcpJsonRpcMessage({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
        const toolNames = (listResp.result?.tools || []).map(t => t.name);
        assert.ok(toolNames.includes('videokit_import_cloud_materials'), 'MCP must expose videokit_import_cloud_materials');
        assert.ok(toolNames.includes('videokit_list_cloud_materials'), 'MCP must expose videokit_list_cloud_materials');

        const callImport = await mcpServer.handleMcpJsonRpcMessage({
            jsonrpc: '2.0',
            id: 2,
            method: 'tools/call',
            params: {
                name: 'videokit_import_cloud_materials',
                arguments: {
                    text: '圣光海景 | https://drive.google.com/file/d/1MnOpQrStUvWxYzAbCdEfGhIj/view',
                    category: 'MCP测试云素材',
                },
            },
        });
        assert.ok(!callImport.error, `MCP import failed: ${JSON.stringify(callImport.error)}`);
        const importPayload = JSON.parse(callImport.result.content[0].text);
        assert.equal(importPayload.ok, true);
        assert.ok(importPayload.sampleItems[0].canonicalRef.startsWith('gdrive://1MnOpQrStUvWxYzAbCdEfGhIj'));
    } finally {
        server.close();
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});
