'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const { spawnSync, execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');

test('v4.9.4 Batch Reels 16:9 quickbars, dynamic clip-pool concat, and preset editor landscape support', () => {
    const htmlSrc = fs.readFileSync(path.join(ROOT, 'src', 'index.html'), 'utf8');
    const batchSrc = fs.readFileSync(path.join(ROOT, 'src', 'batch-reels.js'), 'utf8');
    const btSrc = fs.readFileSync(path.join(ROOT, 'src', 'reels-batch-table.js'), 'utf8');
    const ovSrc = fs.readFileSync(path.join(ROOT, 'src', 'reels-overlay.js'), 'utf8');
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

    assert.ok(/^\d+\.\d+\.\d+/.test(pkg.version), 'package.json must have a valid semver version');
    // 1. Main preview quickbar
    assert.ok(htmlSrc.includes('id="reels-aspect-quickbar"'), 'Preview header must have #reels-aspect-quickbar');
    assert.ok(htmlSrc.includes(`data-res="1920x1080"`) && htmlSrc.includes('🖥️ 16:9'), 'Preview quickbar must expose 16:9 button');
    assert.ok(htmlSrc.includes('id="reels-preview-reflow-btn"'), 'Preview quickbar must expose Smart Reflow button');

    // 2. Batch table quickbar + zero hardcoded 1080x1920 in clip-pool concat + landscape preset editor
    assert.ok(btSrc.includes('id="rbt-aspect-quickbar"'), 'Batch table header must have #rbt-aspect-quickbar');
    assert.ok(btSrc.includes('data-ed-aspect="1920x1080"'), 'Batch overlay preset editor must support 16:9 preview toggle');
    assert.ok(btSrc.includes('const clipTargetW = Number(task?.targetWidth || window._reelsState?.targetWidth) || 1080;'), 'media/concat-clips must respect active 16:9 task/project width');
    assert.ok(!btSrc.includes('target_width: 1080,\n            target_height: 1920,'), 'media/concat-clips must not hardcode 1080x1920');

    // 3. batch-reels quick selector, crisp 640px landscape container, and live reflow sync
    assert.ok(batchSrc.includes('window.reelsQuickSelectResolution = function('), 'reelsQuickSelectResolution must exist');
    assert.ok(batchSrc.includes("container.style.width = '640px';"), 'Landscape V1 preview container should use crisp 640px base width');
    assert.ok(batchSrc.includes("ov.type === 'decor' || ov.type === 'intro_countdown'"), 'Reflow engine must resize decor and intro overlays to 16:9');
    assert.ok(!ovSrc.includes('Math.max(1920, ctx.canvas ? ctx.canvas.height : 1920)'), 'Scratch canvas in reels-overlay.js must not inflate 1080p height to 1920');
});

test('v4.9.4 overlay creation & smart reflow adapt cleanly to 16:9 (1920x1080) while preserving exact 9:16 defaults', () => {
    const ovSrc = fs.readFileSync(path.join(ROOT, 'src', 'reels-overlay.js'), 'utf8');
    const batchSrc = fs.readFileSync(path.join(ROOT, 'src', 'batch-reels.js'), 'utf8');

    // Load reels-overlay.js inside a clean VM sandbox
    const ctx = {
        window: { _reelsState: { targetWidth: 1080, targetHeight: 1920 } },
        document: { createElement: () => ({ getContext: () => null }) },
        console,
        Math,
        Date,
        JSON,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Set,
        Map,
        RegExp,
        parseInt,
        parseFloat,
        isFinite,
        isNaN,
    };
    ctx.globalThis = ctx;
    vm.runInNewContext(ovSrc, ctx);
    const RO = ctx.window.ReelsOverlay;
    assert.ok(RO, 'ReelsOverlay must initialize');

    // 1. In 9:16 mode, legacy defaults remain 100% identical
    const card916 = RO.createTextCardOverlay({});
    assert.equal(card916.x, 85);
    assert.equal(card916.y, 310);
    assert.equal(card916.w, 910);
    assert.equal(card916.h, 1300);
    const scroll916 = RO.createScrollOverlay({});
    assert.equal(scroll916.x, 40);
    assert.equal(scroll916.w, 1000);
    assert.equal(scroll916.h, 1120);

    // 2. Switch to 16:9 (1920x1080): newly created overlays stay cleanly centered within 1920x1080
    ctx.window._reelsState.targetWidth = 1920;
    ctx.window._reelsState.targetHeight = 1080;
    const img169 = RO.createImageOverlay({});
    assert.equal(img169.w, 1920);
    assert.equal(img169.h, 1080);

    const card169 = RO.createTextCardOverlay({});
    assert.ok(card169.w > card169.h, '16:9 textcard should be landscape-proportioned');
    assert.ok(card169.x >= 0 && card169.x + card169.w <= 1920, '16:9 textcard X must fit inside 1920px');
    assert.ok(card169.y >= 0 && card169.y + card169.h <= 1080, '16:9 textcard Y must fit inside 1080px');

    const scroll169 = RO.createScrollOverlay({});
    assert.ok(scroll169.w > scroll169.h, '16:9 scroll box should be landscape-proportioned');
    assert.ok(scroll169.x + scroll169.w <= 1920 && scroll169.y + scroll169.h <= 1080);

    const decor169 = RO.createDecorOverlay({});
    assert.equal(decor169.w, 1920);
    assert.equal(decor169.h, 1080);

    // 3. Smart reflow converts existing 9:16 task overlays & subtitles cleanly to 16:9
    const sanitizeMatch = batchSrc.match(/function _sanitizeReelsResolution[\s\S]*?\n\}/);
    const reflowMatch = batchSrc.match(/function reelsReflowTasksToResolution[\s\S]*?\n\}/);
    assert.ok(sanitizeMatch && reflowMatch, 'Reflow functions must exist in batch-reels.js');
    const rCtx = {};
    vm.runInNewContext(`${sanitizeMatch[0]}\n${reflowMatch[0]}\nthis.reflow = reelsReflowTasksToResolution;`, rCtx);
    const sampleTasks = [{
        targetWidth: 1080,
        targetHeight: 1920,
        subtitleStyle: { pos_y: 0.88, fontsize: 76, wrap_width_percent: 70 },
        overlays: [
            { type: 'scroll', x: 40, y: 400, w: 1000, h: 1120, fontsize: 52 },
            { type: 'textcard', x: 85, y: 310, w: 910, h: 1300 },
            { type: 'decor', x: 0, y: 0, w: 1080, h: 1920 },
            { type: 'sticker', x: 760, y: 1500, w: 240, h: 240 },
        ],
    }];
    const res = rCtx.reflow(sampleTasks, 1080, 1920, 1920, 1080);
    assert.equal(res.toW, 1920);
    assert.equal(res.toH, 1080);
    const t = sampleTasks[0];
    assert.equal(t.targetWidth, 1920);
    assert.equal(t.targetHeight, 1080);
    assert.ok(t.overlays[0].x + t.overlays[0].w <= 1920 && t.overlays[0].y + t.overlays[0].h <= 1080, 'Reflowed scroll fits 1920x1080');
    assert.ok(t.overlays[1].x + t.overlays[1].w <= 1920 && t.overlays[1].y + t.overlays[1].h <= 1080, 'Reflowed card fits 1920x1080');
    assert.equal(t.overlays[2].w, 1920);
    assert.equal(t.overlays[2].h, 1080);
    assert.ok(t.overlays[3].x + t.overlays[3].w <= 1920 && t.overlays[3].y + t.overlays[3].h <= 1080, 'Reflowed sticker fits 1920x1080');
    assert.ok(t.subtitleStyle.pos_y <= 0.80 && t.subtitleStyle.fontsize <= 62, 'Reflowed subtitle stays in 16:9 safe zone');
});

test('v4.9.4 real FFmpeg 16:9 (1920x1080) export produces genuine 1920x1080 MP4 via videokit-cli', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-16x9-export-'));
    try {
        const taskPath = path.join(tmpDir, 'task_16x9.json');
        const outMp4 = path.join(tmpDir, 'out_16x9.mp4');
        fs.writeFileSync(taskPath, JSON.stringify({
            id: 'landscape-16x9-verify',
            engine: 'ass',
            width: 1920,
            height: 1080,
            fps: 24,
            duration: 1.0,
            quality: 'low',
            bgPath: path.join(ROOT, 'examples', 'cli-demo', 'heaven-0001.png'),
            segments: [{ start: 0, end: 1.0, text: 'VideoKit 16:9 Landscape Export Verified' }],
            subtitleStyle: { font: 'Arial', fontsize: 56, pos_y: 0.78 },
        }), 'utf8');

        const cliRes = spawnSync(
            process.execPath,
            [path.join(ROOT, 'bin', 'videokit-cli.cjs'), 'reels', '--task', taskPath, '--output', outMp4, '--allow-ass-fallback', '--quiet'],
            { cwd: ROOT, encoding: 'utf8', timeout: 60000, env: { ...process.env, VIDEOKIT_DISABLE_ELECTRON: '1' } }
        );
        assert.equal(cliRes.status, 0, `16:9 render failed: ${cliRes.stderr || cliRes.stdout}`);
        assert.ok(fs.existsSync(outMp4) && fs.statSync(outMp4).size > 4096, '16:9 MP4 must be written');

        const ffprobe = fs.existsSync(path.join(ROOT, 'vendor', 'windows', 'ffmpeg', 'bin', 'ffprobe.exe'))
            ? path.join(ROOT, 'vendor', 'windows', 'ffmpeg', 'bin', 'ffprobe.exe')
            : 'ffprobe';
        const dims = execFileSync(ffprobe, [
            '-v', 'error', '-select_streams', 'v:0',
            '-show_entries', 'stream=width,height',
            '-of', 'csv=p=0', outMp4,
        ], { encoding: 'utf8', windowsHide: true }).trim();
        assert.equal(dims, '1920,1080', `Expected genuine 1920x1080 16:9 MP4, got ${dims}`);
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});
