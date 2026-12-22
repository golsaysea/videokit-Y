'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function makeRecordingCtx(width = 1080, height = 1920) {
    let saveDepth = 0;
    const stateStack = [];
    const ops = [];
    const compositeOps = [];
    const makeGrad = () => {
        const stops = [];
        return {
            _stops: stops,
            addColorStop(offset, color) { stops.push([offset, color]); },
        };
    };
    const ctx = {
        canvas: { width, height },
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        lineCap: 'butt',
        lineJoin: 'miter',
        font: '',
        direction: 'ltr',
        textAlign: 'left',
        textBaseline: 'top',
        shadowColor: 'transparent',
        shadowBlur: 0,
        shadowOffsetX: 0,
        shadowOffsetY: 0,
        filter: 'none',
        save() {
            saveDepth++;
            stateStack.push({ globalAlpha: this.globalAlpha, globalCompositeOperation: this.globalCompositeOperation });
        },
        restore() {
            saveDepth--;
            const prev = stateStack.pop();
            if (prev) {
                this.globalAlpha = prev.globalAlpha;
                this.globalCompositeOperation = prev.globalCompositeOperation;
            }
        },
        setTransform() {},
        translate() {},
        rotate() {},
        scale() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        bezierCurveTo() {},
        arc() {},
        ellipse() {},
        rect() {},
        clip() {},
        clearRect() {},
        fillRect(x, y, w, h) {
            ops.push({ type: 'fillRect', op: this.globalCompositeOperation, alpha: this.globalAlpha, fill: this.fillStyle, x, y, w, h });
            compositeOps.push(this.globalCompositeOperation);
        },
        drawImage() {
            ops.push({ type: 'drawImage', op: this.globalCompositeOperation, alpha: this.globalAlpha });
            compositeOps.push(this.globalCompositeOperation);
        },
        fill() {},
        stroke() {},
        fillText(t) { ops.push({ type: 'fillText', text: t }); },
        strokeText(t) { ops.push({ type: 'strokeText', text: t, alpha: this.globalAlpha, op: this.globalCompositeOperation, lw: this.lineWidth }); },
        measureText(t) { return { width: String(t || '').length * 28, actualBoundingBoxAscent: 42, actualBoundingBoxDescent: 10 }; },
        createLinearGradient: makeGrad,
        createRadialGradient: makeGrad,
        setLineDash() {},
        _getSaveDepth: () => saveDepth,
        _ops: ops,
        _compositeOps: compositeOps,
    };
    return ctx;
}

test('Large glow (ambient_glow_enabled radius=650 & holy_glow radius=65) renders through unified highlight-safe buffer without N× additive whiteout', () => {
    const offscreenCtxs = [];
    const mainCtx = makeRecordingCtx(1080, 1920);
    const sandbox = {
        window: {},
        console,
        Math,
        Date,
        Intl,
        document: {
            createElement: (tag) => {
                if (tag === 'canvas') {
                    const c = makeRecordingCtx(1080, 1920);
                    offscreenCtxs.push(c);
                    return { width: 1080, height: 1920, getContext: () => c };
                }
                return {};
            },
        },
        Image: class { set src(v) { this._src = v; } },
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    for (const rel of ['src/reels-style-engine.js', 'src/reels-presets-init.js', 'src/reels-anim-engine.js', 'src/reels-overlay.js', 'src/reels-canvas-renderer.js']) {
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
    }

    const { ReelsStyleEngine, ReelsCanvasRenderer } = sandbox.window;
    const renderer = new ReelsCanvasRenderer({ width: 1080, height: 1920, getContext: () => mainCtx });

    const seg = {
        start: 0,
        end: 4.0,
        text: 'God is giving you a wonderful Christmas blessing today',
        words: [
            { word: 'God', start: 0.0, end: 0.4 },
            { word: 'is', start: 0.4, end: 0.8 },
            { word: 'giving', start: 0.8, end: 1.2 },
            { word: 'you', start: 1.2, end: 1.6 },
            { word: 'a', start: 1.6, end: 2.0 },
            { word: 'wonderful', start: 2.0, end: 2.5 },
            { word: 'Christmas', start: 2.5, end: 3.1 },
            { word: 'blessing', start: 3.1, end: 3.6 },
            { word: 'today', start: 3.6, end: 4.0 },
        ],
    };
    const style = ReelsStyleEngine.mergeStyle({
        ambient_glow_enabled: true,
        ambient_glow_color: '#FFFB8F',
        ambient_glow_radius: 650,
        ambient_glow_opacity: 0.85,
        ambient_glow_blend_mode: 'lighter',
        ambient_lighting_enabled: false,
    });

    renderer.renderSubtitle(style, seg, 3.8, 1080, 1920);
    assert.equal(mainCtx._getSaveDepth(), 0, 'Main ctx save/restore must balance');
    // Must NEVER blast raw 'lighter' additive fillRects directly onto main canvas per word!
    const rawLighterFillRects = mainCtx._ops.filter(o => o.type === 'fillRect' && o.op === 'lighter');
    assert.equal(rawLighterFillRects.length, 0, 'Must not stack raw additive lighter fillRects per word on main canvas');
    // Must composite unified offscreen glow buffer using highlight-safe 'screen'
    const screenDraws = mainCtx._ops.filter(o => o.type === 'drawImage' && o.op === 'screen');
    assert.equal(screenDraws.length, 1, 'Unified glow buffer must composite cleanly once via screen');
    assert.ok(offscreenCtxs.length >= 1, 'Offscreen ambient glow layer must be allocated');
    const offscreenLighterOps = offscreenCtxs[0]._ops.filter(o => o.op === 'lighter');
    assert.equal(offscreenLighterOps.length, 0, 'Offscreen buffer must accumulate via self-limiting screen, not linear lighter');

    // Large holy_glow_radius=65 must normalize ring count (<= 12 rings) and cap per-step alpha so it never turns opaque
    const holyCtx = makeRecordingCtx(1080, 1920);
    const holyRenderer = new ReelsCanvasRenderer({ width: 1080, height: 1920, getContext: () => holyCtx });
    const holyStyle = ReelsStyleEngine.mergeStyle({
        anim_in_type: 'holy_glow',
        holy_glow_radius: 65,
        holy_glow_color: '#FFFFAA',
    });
    const oneWordSeg = { start: 0, end: 2, text: 'Amen', words: [{ word: 'Amen', start: 0, end: 2 }] };
    holyRenderer.renderSubtitle(holyStyle, oneWordSeg, 1.0, 1080, 1920);
    assert.equal(holyCtx._getSaveDepth(), 0, 'holy_glow save/restore must balance');
    const holyScreenStrokes = holyCtx._ops.filter(o => o.type === 'strokeText' && o.op === 'screen');
    assert.ok(holyScreenStrokes.length >= 3 && holyScreenStrokes.length <= 12, `holy_glow rings must be bounded (got ${holyScreenStrokes.length})`);
    assert.ok(holyScreenStrokes.every(s => s.alpha <= 0.25), 'Each holy_glow stroke ring must keep alpha <= 0.25 to prevent solid chalk overexposure');

    // Kinetic glow backdrop with ambient_glow_enabled must cap spotlightOpacity and composite with screen
    const kinCtx = makeRecordingCtx(1080, 1920);
    const kinRenderer = new ReelsCanvasRenderer({ width: 1080, height: 1920, getContext: () => kinCtx });
    kinRenderer.renderKineticGlowBackdrop({
        ambient_glow_enabled: true,
        ambient_glow_opacity: 1.0,
        ambient_glow_radius: 750,
        ambient_glow_color: '#FFE600',
    }, 1080, 1920);
    assert.equal(kinCtx._getSaveDepth(), 0);
    const kinScreenFill = kinCtx._ops.find(o => o.type === 'fillRect' && o.op === 'screen');
    assert.ok(kinScreenFill, 'Kinetic glow backdrop spotlight must use highlight-safe screen compositing');
    const peakStop = kinScreenFill.fill._stops[0][1];
    const peakAlphaMatch = peakStop.match(/([\d.]+)\)$/);
    assert.ok(peakAlphaMatch && Number(peakAlphaMatch[1]) <= 0.50, `Kinetic glow spotlight peak alpha must be capped <= 0.50 (got ${peakStop})`);
});

test('Cloud Hook Video Library parses R2 XML, JSON manifests, persists config, and exposes API routes + Cloudflare Worker hook_folders', () => {
    const hookLib = require('../electron/services/hook-video-library.js');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-cloud-hook-test-'));
    try {
        // 1. Config save & load
        const saved = hookLib.saveCloudHookConfig({
            sources: [
                { name: '圣诞绿幕门帘', series: '圣诞门帘', url: 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz' },
                { name: '重复URL测试', series: '重复', url: 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz' },
            ],
            lastHubUrl: 'https://my-hub.workers.dev',
        }, tmpDir);
        assert.equal(saved.ok, true);
        assert.equal(saved.sources.length, 1, 'Duplicate cloud hook URLs must be deduplicated');
        const reloaded = hookLib.loadCloudHookConfig(tmpDir);
        assert.equal(reloaded.sources.length, 1);
        assert.equal(reloaded.sources[0].series, '圣诞门帘');

        // 2. R2 / S3 XML listing parser
        const xml = `<ListBucketResult>
            <Contents><Key>xmas-curtains/velvet_open_green.mp4</Key></Contents>
            <Contents><Key>xmas-curtains/readme.txt</Key></Contents>
            <Contents><Key>gift-box/real_ribbon_blue.mov</Key></Contents>
        </ListBucketResult>`;
        const r2Items = hookLib._parseR2OrXmlVideoListing(xml, 'https://pub-demo.r2.dev', '默认');
        assert.equal(r2Items.length, 2);
        assert.equal(r2Items[0].series, 'xmas-curtains');
        assert.equal(r2Items[0].url, 'https://pub-demo.r2.dev/xmas-curtains/velvet_open_green.mp4');
        assert.equal(r2Items[1].series, 'gift-box');

        // 3. Cloudflare Worker JSON payload parser (hook_folders + direct videos)
        const parsedJson = hookLib._parseJsonHookPayload({
            hook_folders: [
                { name: '圣诞实拍库', series: '圣诞实拍', url: 'https://drive.google.com/drive/folders/1FolderId1234567890' },
                { name: '单条MP4钩子', series: '教堂推门', url: 'https://cdn.example.com/hooks/door_open.mp4' },
            ],
        }, 'https://my-hub.workers.dev', '云端');
        assert.equal(parsedJson.videos.length, 1);
        assert.equal(parsedJson.videos[0].name, '单条MP4钩子.mp4');
        assert.equal(parsedJson.videos[0].url, 'https://cdn.example.com/hooks/door_open.mp4');
        assert.equal(parsedJson.nestedFolders.length, 1);
        assert.equal(parsedJson.nestedFolders[0].series, '圣诞实拍');

        // 4. API Router routes
        const routerSrc = fs.readFileSync(path.join(ROOT, 'electron/apiRouter.js'), 'utf8');
        for (const route of [
            'hook-library/cloud-config',
            'hook-library/cloud-from-hub',
            'hook-library/cloud-list',
            'hook-library/cloud-download',
        ]) {
            assert.ok(routerSrc.includes(`'${route}'`), `Missing apiRouter route ${route}`);
        }

        // 5. Cloudflare Worker supports hook_folders and copy-link buttons
        const workerSrc = fs.readFileSync(path.join(ROOT, 'scripts/cloudflare-hub-worker.js'), 'utf8');
        assert.ok(workerSrc.includes('hook_folders: []'), 'Worker DEFAULT_HUB_DATA must define hook_folders');
        assert.ok(workerSrc.includes("body.action === 'add_hook_folder'"), 'Worker must support add_hook_folder');
        assert.ok(workerSrc.includes("body.action === 'delete_hook_folder'"), 'Worker must support delete_hook_folder');
        assert.ok(workerSrc.includes('copyLinkText(') && workerSrc.includes('📋 复制链接'), 'Worker Admin UI must offer copy link buttons');
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test('Cloud Hub modal exposes exact Google Drive folder & project copy-link buttons on both synced and unsynced rows', () => {
    const batchTableSrc = fs.readFileSync(path.join(ROOT, 'src/reels-batch-table.js'), 'utf8');
    assert.ok(batchTableSrc.includes('parentFolderUrl,'), 'buildMergedEntries must preserve parent_folder_url');
    assert.ok(batchTableSrc.includes('ch-copy-folder-url-btn') && batchTableSrc.includes('📂 复制文件夹链接'), 'Cloud Hub must offer dedicated Google Drive folder link copy button');
    const syncedBlockIdx = batchTableSrc.indexOf('const actionsHtml = isSynced ? `');
    const unsyncedSplitIdx = batchTableSrc.indexOf('` : `', syncedBlockIdx);
    const syncedBranch = batchTableSrc.slice(syncedBlockIdx, unsyncedSplitIdx);
    assert.ok(syncedBranch.includes('${copyBtnsHtml}'), 'Synced Cloud Hub rows must also render copy-link buttons');
});

test('Startup skips Agent/Local onboarding modal and positions Agent strictly as sidebar helper', () => {
    const agentSrc = fs.readFileSync(path.join(ROOT, 'src/ai-agent-studio.js'), 'utf8');
    const htmlSrc = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    let onboardingCreated = false;
    const storageMap = new Map();
    const makeEl = (id = '') => ({
        id,
        style: {},
        classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c, f) { f ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
        addEventListener() {},
        querySelector: () => null,
        querySelectorAll: () => [],
        appendChild(ch) { if (ch?.id === 'vk-mode-onboarding-modal') onboardingCreated = true; },
        remove() {},
    });
    const sandbox = {
        console,
        requestAnimationFrame: (cb) => cb(),
        setTimeout: () => 0,
        localStorage: {
            getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
            setItem: (k, v) => storageMap.set(k, String(v)),
        },
        document: {
            readyState: 'complete',
            body: makeEl('body'),
            createElement: () => makeEl(),
            createComment: () => ({}),
            getElementById: (id) => (id === 'vk-mode-onboarding-modal' ? null : makeEl(id)),
            querySelector: () => makeEl(),
            querySelectorAll: () => [],
            addEventListener: () => {},
        },
        window: null,
    };
    sandbox.window = sandbox;
    sandbox.window.addEventListener = () => {};
    sandbox.window.apiFetch = async () => ({ ok: true, json: async () => ({ startupMode: 'agent', summary: { configured: true } }) });
    vm.runInNewContext(agentSrc, sandbox);
    assert.equal(onboardingCreated, false, 'Fresh launch must NOT show Agent/Local onboarding modal');
    assert.equal(sandbox.window.AiAgentStudio.getMode(), 'local', 'Fresh launch must remain in local workspace mode');
    assert.ok(htmlSrc.includes('id="vk-mode-btn-agent"') && htmlSrc.includes('🤖 AI 侧边助手'), 'Header must present Agent as sidebar helper');
    assert.ok(htmlSrc.includes('id="vk-mode-btn-local" data-mode="local" style="display:none;"'), 'Redundant local mode switcher button must stay hidden');
});

test('ReelsEffectDrawer supports subtitle & scroll sidebars + universal 窗口预览 across all 9 modes', () => {
    const drawerSrc = fs.readFileSync(path.join(ROOT, 'src/reels-effect-drawer.js'), 'utf8');
    const htmlSrc = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const overlayPanelSrc = fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8');
    const hookPanelSrc = fs.readFileSync(path.join(ROOT, 'src/reels-hook-panel.js'), 'utf8');
    const cssSrc = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf8');

    assert.ok(drawerSrc.includes("const VALID_MODES = ['decor', 'sticker', 'intro', 'hook', 'bgm', 'cta', 'card', 'subtitle', 'scroll'];"));
    assert.ok(drawerSrc.includes('openWindowPreview()') && drawerSrc.includes('setPopoutWindow(enabled)'));
    assert.ok(drawerSrc.includes('_paintSubtitlePresetThumb(') && drawerSrc.includes('_paintScrollPresetThumb('));
    assert.ok(drawerSrc.includes('id="red-hook-cloud-btn"'), 'Hook drawer toolbar must expose Cloud Hook button');
    assert.ok(htmlSrc.includes('id="inspector-subbar-subtitles-drawer-btn"'), 'Subtitles subbar must expose side preview library toggle');
    assert.ok(htmlSrc.includes('id="reels-subtitle-open-drawer-btn"'), 'T-Subtitle panel must expose side preview library button');
    assert.ok(overlayPanelSrc.includes('id="rop-scroll-library-actions"') && overlayPanelSrc.includes('openScrollStyleLibraryWindow('), 'Scroll panel must expose both side preview and window preview buttons');
    assert.ok(hookPanelSrc.includes('id="rhp-cloud-hooks-btn"') && hookPanelSrc.includes('async openCloudHookModal()'), 'Hook panel must expose Cloud Hook modal');
    assert.ok(cssSrc.includes('.red-drawer.red-drawer-window') && cssSrc.includes('.red-grid-subtitle') && cssSrc.includes('.red-grid-scroll'));

    // Verify openWindowPreview dispatches cleanly across subtitle, scroll, card, and popout studio modes
    let calledSubWin = false;
    let calledScrollWin = false;
    let calledCardWin = false;
    const ctx = {
        window: {},
        document: {
            body: { contains: () => true, appendChild: () => {} },
            createElement: () => ({
                style: {},
                classList: { add() {}, remove() {}, toggle() {} },
                addEventListener() {},
                querySelector: () => null,
                querySelectorAll: () => [],
                setAttribute() {},
                dataset: {},
            }),
            getElementById: () => null,
        },
        localStorage: { getItem: () => null, setItem: () => {} },
        requestAnimationFrame: (cb) => cb(),
        reelsOpenSubtitlePresetLibrary: () => { calledSubWin = true; },
        ReelsCardPresetCatalog: { openFullGallery: () => { calledCardWin = true; }, getAllItems: () => [] },
        _reelsState: { overlayPanel: { openScrollStyleLibraryWindow: () => { calledScrollWin = true; } } },
    };
    ctx.window = ctx;
    vm.runInNewContext(drawerSrc, ctx);
    const drawer = ctx.ReelsEffectDrawer;

    drawer._mode = 'subtitle';
    drawer.openWindowPreview();
    assert.equal(calledSubWin, true, 'subtitle sidebar 窗口预览 must open reelsOpenSubtitlePresetLibrary');

    drawer._mode = 'scroll';
    drawer.openWindowPreview();
    assert.equal(calledScrollWin, true, 'scroll sidebar 窗口预览 must open openScrollStyleLibraryWindow');

    drawer._mode = 'card';
    drawer.openWindowPreview();
    assert.equal(calledCardWin, true, 'card sidebar 窗口预览 must open ReelsCardPresetCatalog.openFullGallery');

    drawer._mode = 'decor';
    drawer._root = ctx.document.createElement('aside');
    drawer._isOpen = true;
    drawer.openWindowPreview();
    assert.equal(drawer._isWindowPopout, true, 'Studio sidebar 窗口预览 must toggle centered modal window mode');
    drawer.openWindowPreview();
    assert.equal(drawer._isWindowPopout, false, 'Clicking again must return to docked side drawer');
});

test('Hook video loading, frame-0 decode, image-hook fallback, legacy hook cleanup, and FFmpeg concatVideo yuv420p/bt709 end-to-end', async () => {
    const { execFileSync } = require('node:child_process');
    const previewV2Src = fs.readFileSync(path.join(ROOT, 'src/reels-preview-v2.js'), 'utf8');
    const hookPanelSrc = fs.readFileSync(path.join(ROOT, 'src/reels-hook-panel.js'), 'utf8');
    const batchTableSrc = fs.readFileSync(path.join(ROOT, 'src/reels-batch-table.js'), 'utf8');
    const hookLibSrc = fs.readFileSync(path.join(ROOT, 'electron/services/hook-video-library.js'), 'utf8');

    // 1. V2 preview frame-0 kick, image hook, poster fallback, reloadAndSeekStart, transcode status
    assert.ok(previewV2Src.includes('hookImage: null,') && previewV2Src.includes('hookPoster: null,'), 'PreviewV2 must track hookImage and hookPoster');
    assert.ok(previewV2Src.includes('reloadAndSeekStart: () => {'), 'PreviewV2 must expose reloadAndSeekStart()');
    assert.ok(previewV2Src.includes('if (isImagePath(hookPath))') && previewV2Src.includes('media.readyState < 2'), 'PreviewV2 must support image hooks and kick frame-0 decode');
    assert.ok(previewV2Src.includes('collectKey(getHookPath(t), label);'), 'PreviewV2 transcode status must track hook video');

    // 2. Hook panel syncs legacy task.hook & seeks preview to 0s + warns on image-only cloud folder
    assert.ok(hookPanelSrc.includes('t.hook = { ...(t.hook || {}), enabled: false, path: \'\' };'), 'Clearing hook must also clear legacy task.hook.path');
    assert.ok(hookPanelSrc.includes('window.ReelsPreviewV2.reloadAndSeekStart()'), 'Applying hook must jump preview back to 0:00');
    assert.ok(hookPanelSrc.includes('res.imageOnlyCount > 0'), 'Cloud hook modal must warn when folder contains only images');

    // 3. Batch table hook modal resolves Electron native path, calls .load(), and syncs PreviewV2
    assert.ok(batchTableSrc.includes('window.electronAPI.getFilePath(file)'), 'Batch table hook picker must resolve native path via electronAPI.getFilePath');
    assert.ok(batchTableSrc.includes('videoPreview.load();') && batchTableSrc.includes('rbt-hook-err-tip'), 'Batch table hook preview must call load() and display friendly codec error notice');
    assert.ok(batchTableSrc.includes('window.ReelsPreviewV2.reloadAndSeekStart()'), 'Saving hook in batch table must refresh & seek PreviewV2 to start');

    // 4. Cloud hook scanner supports 3-level nested Google Drive subfolders & imageOnlyCount detection
    assert.ok(hookLibSrc.includes('if (depth < 3 && Array.isArray(parsed.folders))'), 'Google Drive cloud hook scanner must support up to 3 levels of nested subfolders');
    assert.ok(hookLibSrc.includes('imageOnlyCount:'), 'Cloud hook scanner must report imageOnlyCount');

    // 5. Real FFmpeg end-to-end test: concatVideo with heterogeneous 720x1280 24fps smpte170m MP4 AND PNG image hook
    const ffmpegService = require('../electron/services/ffmpeg.js');
    const ffmpegBin = fs.existsSync(path.join(ROOT, 'vendor/windows/ffmpeg/bin/ffmpeg.exe'))
        ? path.join(ROOT, 'vendor/windows/ffmpeg/bin/ffmpeg.exe')
        : 'ffmpeg';
    const ffprobeBin = fs.existsSync(path.join(ROOT, 'vendor/windows/ffmpeg/bin/ffprobe.exe'))
        ? path.join(ROOT, 'vendor/windows/ffmpeg/bin/ffprobe.exe')
        : 'ffprobe';

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-hook-concat-e2e-'));
    try {
        const mainMp4 = path.join(tmpDir, 'main.mp4');
        const hookMp4 = path.join(tmpDir, 'hook_720p_24fps.mp4');
        const hookPng = path.join(tmpDir, 'hook_img.png');
        const outVideoConcat = path.join(tmpDir, 'out_video_concat.mp4');
        const outImgConcat = path.join(tmpDir, 'out_img_concat.mp4');

        // Synthesize 1080x1920 30fps main video + 720x1280 24fps smpte170m hook video (matching real Google Drive sample) + PNG image hook
        execFileSync(ffmpegBin, ['-y', '-f', 'lavfi', '-i', 'color=c=navy:s=360x640:r=30:d=1.2', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1.2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', mainMp4], { stdio: 'pipe' });
        execFileSync(ffmpegBin, ['-y', '-f', 'lavfi', '-i', 'color=c=gold:s=240x426:r=24:d=1.0', '-f', 'lavfi', '-i', 'sine=frequency=660:duration=1.0', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-colorspace', 'smpte170m', '-color_trc', 'iec61966-2-1', '-c:a', 'aac', hookMp4], { stdio: 'pipe' });
        execFileSync(ffmpegBin, ['-y', '-f', 'lavfi', '-i', 'color=c=crimson:s=240x426:d=0.1', '-frames:v', '1', hookPng], { stdio: 'pipe' });

        // Test A: Video hook concat with BT.709 / yuv420p normalization
        const resA = await ffmpegService.concatVideo({
            introPath: hookMp4,
            mainPath: mainMp4,
            outputPath: outVideoConcat,
            targetWidth: 360,
            targetHeight: 640,
            fps: 30,
        });
        assert.equal(resA.success, true);
        const probeA = JSON.parse(execFileSync(ffprobeBin, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', outVideoConcat], { encoding: 'utf8' }));
        const vStreamA = probeA.streams.find(s => s.codec_type === 'video');
        assert.equal(vStreamA.pix_fmt, 'yuv420p', 'Concat output must normalize to yuv420p');
        assert.equal(vStreamA.color_primaries, 'bt709', 'Concat output must normalize color_primaries to bt709');
        assert.equal(vStreamA.width, 360);
        assert.equal(vStreamA.height, 640);
        assert.ok(Number(probeA.format.duration) >= 1.9, `Concat video duration must include both hook and main (got ${probeA.format.duration}s)`);

        // Test B: Static PNG image hook concat (must NOT crash FFmpeg!)
        const resB = await ffmpegService.concatVideo({
            introPath: hookPng,
            mainPath: mainMp4,
            outputPath: outImgConcat,
            trimEnd: 1.0,
            targetWidth: 360,
            targetHeight: 640,
            fps: 30,
        });
        assert.equal(resB.success, true);
        const probeB = JSON.parse(execFileSync(ffprobeBin, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', outImgConcat], { encoding: 'utf8' }));
        const vStreamB = probeB.streams.find(s => s.codec_type === 'video');
        assert.equal(vStreamB.pix_fmt, 'yuv420p');
        assert.ok(Number(probeB.format.duration) >= 1.9, `Image-hook concat duration must include 1s image + 1.2s main (got ${probeB.format.duration}s)`);
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test('v4.8.5-beta: Hook library unwraps Electron IPC {success,data}, hides synthetic broken templates, detects thumbnails, and integrates Cloud Hub hook folder discovery', () => {
    const hookMod = require('../src/reels-hook-panel.js');
    const hookLib = require('../electron/services/hook-video-library.js');
    const drawerSrc = fs.readFileSync(path.join(ROOT, 'src/reels-effect-drawer.js'), 'utf8');
    const batchTableSrc = fs.readFileSync(path.join(ROOT, 'src/reels-batch-table.js'), 'utf8');
    const cloudHubSrc = fs.readFileSync(path.join(ROOT, 'electron/services/cloud-hub.js'), 'utf8');

    // 1. Electron IPC envelope { success: true, data: { ok: true, items: [...] } } unwraps cleanly
    const unwrapped = hookMod._unwrapApiResponse({ success: true, data: { ok: true, items: [{ id: 'hk_1' }] } });
    assert.equal(unwrapped.ok, true);
    assert.equal(unwrapped.items.length, 1);
    const errUnwrapped = hookMod._unwrapApiResponse({ success: false, error: '权限不足' });
    assert.equal(errUnwrapped.ok, false);
    assert.equal(errUnwrapped.reason, '权限不足');

    // 2. Synthetic built-in broken templates are hidden from UI by default (0 templates returned)
    const proto = hookMod.ReelsHookPanel.prototype;
    const mockInst = Object.assign(Object.create(proto), { _items: [], _cachedItems: [], _renderingIds: new Set() });
    assert.deepEqual(mockInst.getBuiltinTemplates(), [], 'Synthetic templates must be hidden by default');
    assert.ok(mockInst.getBuiltinTemplates({ includeLegacyTemplates: true }).length >= 12);

    // 3. Poster thumbnail discovery inside .thumbs/<stem>.jpg
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-hook-thumb-test-'));
    try {
        const seriesDir = path.join(tmpDir, '云端钩子', '01_2027跨年萌宠与红雀');
        const thumbsDir = path.join(seriesDir, '.thumbs');
        fs.mkdirSync(thumbsDir, { recursive: true });
        const mp4Path = path.join(seriesDir, 'sample_hook.mp4');
        const jpgPath = path.join(thumbsDir, 'sample_hook.jpg');
        fs.writeFileSync(mp4Path, Buffer.alloc(8192, 1));
        fs.writeFileSync(jpgPath, Buffer.alloc(1024, 2));

        const listed = hookLib.listCachedHookVideos(tmpDir);
        assert.equal(listed.ok, true);
        assert.equal(listed.items.length, 1);
        assert.equal(listed.items[0].source, 'cloud');
        assert.equal(listed.items[0].thumbPath, jpgPath, 'Hook entry must resolve matching .thumbs/<stem>.jpg');
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    // 4. Side drawer renders crisp <img> poster thumbnails and zero synthetic templates; Cloud Hub exposes Hook section
    assert.ok(drawerSrc.includes('red-hook-poster') && drawerSrc.includes('hook-library/ensure-thumb'), 'Drawer must render poster thumbnails with lazy fallback');
    assert.ok(drawerSrc.includes('unrenderedTpls: []'), 'Drawer must not display synthetic unrendered templates');
    assert.ok(cloudHubSrc.includes('discoverHookFoldersInDriveRoot') && cloudHubSrc.includes('cloud_hook_folders'), 'Cloud Hub must auto-discover hook video folders inside Drive root');
    assert.ok(batchTableSrc.includes('ch-hook-folders-list') && batchTableSrc.includes('四、云端钩子视频库'), 'Cloud Hub UI must display Section 4 Cloud Hook Video Library');
});

test('Multi-layer expand stroke (stroke_expand_enabled) does NOT leak hollow outlines on unread words in light_point_sweep or spotlight_follow modes', () => {
    const mainCtx = makeRecordingCtx(1080, 1920);
    const sandbox = {
        window: {},
        console,
        Math,
        Date,
        Intl,
        document: {
            createElement: (tag) => tag === 'canvas'
                ? { width: 1080, height: 1920, getContext: () => makeRecordingCtx(1080, 1920) }
                : {},
        },
        Image: class { set src(v) { this._src = v; } },
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    for (const rel of ['src/reels-style-engine.js', 'src/reels-presets-init.js', 'src/reels-anim-engine.js', 'src/reels-overlay.js', 'src/reels-canvas-renderer.js']) {
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
    }
    const { ReelsStyleEngine, ReelsCanvasRenderer } = sandbox.window;
    const renderer = new ReelsCanvasRenderer({ width: 1080, height: 1920, getContext: () => mainCtx });

    const seg = {
        start: 0,
        end: 3.0,
        text: 'Salita ng Diyos?',
        words: [
            { word: 'Salita', start: 0.0, end: 0.9 },
            { word: 'ng', start: 0.9, end: 1.4 },
            { word: 'Diyos?', start: 1.5, end: 3.0 },
        ],
    };
    const style = ReelsStyleEngine.mergeStyle({
        color_text: '#000000',
        ph_halo_mask_enabled: true,
        ph_halo_mask_mode: 'light_point_sweep',
        ph_halo_mask_color: '#FFFFFF',
        ph_halo_mask_radius: 65,
        stroke_expand_enabled: true,
        stroke_expand_layers: 3,
        stroke_expand_step: 2,
        stroke_expand_feather: 1,
        stroke_expand_colors: '#000000,#333333,#666666',
    });

    // At t=1.1s, light point is over "ng" — "Diyos?" is completely unread and must NOT have any hollow outline drawn!
    renderer.renderSubtitle(style, seg, 1.1, 1080, 1920);
    assert.equal(mainCtx._getSaveDepth(), 0, 'save/restore must stay balanced');
    const leakedWholeLine = mainCtx._ops.filter(o => o.type === 'strokeText' && String(o.text || '').includes('Diyos?'));
    assert.equal(leakedWholeLine.length, 0, 'Unread word "Diyos?" must NOT get a hollow expanded outline before light_point_sweep reaches it');
    const revealedStrokes = mainCtx._ops.filter(o => o.type === 'strokeText' && String(o.text || '') === 'Salita');
    assert.ok(revealedStrokes.length > 0, 'Revealed word "Salita" must still render its multi-layer expanded outline');
});

test('Hook preview URLs use electronAPI.toFileUrl / local-media:/// (never broken local-media://file?path=), drawer hover video is zero-flash, and PreviewV2 paints hook frames on seeked/canplay', () => {
    const hookPanelSrc = fs.readFileSync(path.join(ROOT, 'src/reels-hook-panel.js'), 'utf8');
    const drawerSrc = fs.readFileSync(path.join(ROOT, 'src/reels-effect-drawer.js'), 'utf8');
    const previewV2Src = fs.readFileSync(path.join(ROOT, 'src/reels-preview-v2.js'), 'utf8');
    const mainSrc = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');

    assert.ok(!hookPanelSrc.includes('local-media://file?path='), 'reels-hook-panel.js must NEVER emit broken local-media://file?path= URLs');
    assert.ok(!drawerSrc.includes('local-media://file?path='), 'reels-effect-drawer.js must NEVER emit broken local-media://file?path= URLs');
    assert.ok(drawerSrc.includes("classList.add('is-ready')"), 'Hover preview video must wait for decoded frame before revealing over poster');
    assert.ok(mainSrc.includes("parsedReq.hostname === 'file' && parsedReq.searchParams.has('path')"), 'electron/main.js local-media handler must defensively support legacy ?path= URLs before security checks');
    assert.ok(previewV2Src.includes('if (media === state.hookVideo && state.isOpen) render();'), 'PreviewV2 must re-render on hookVideo seeked/loadeddata/canplay');

    // Runtime check with electronAPI.toFileUrl present (real desktop app environment)
    const winWithElectron = {
        electronAPI: {
            toFileUrl: (p) => `local-media:///${String(p).replace(/\\/g, '/')}`,
        },
        localStorage: { getItem: () => null, setItem: () => {} },
    };
    winWithElectron.window = winWithElectron;
    winWithElectron.globalThis = winWithElectron;
    vm.runInNewContext(hookPanelSrc, winWithElectron, { filename: 'src/reels-hook-panel.js' });
    const samplePath = 'C:\\Users\\User\\AppData\\Roaming\\videokit\\hook-videos\\云端钩子\\01_2027跨年萌宠与红雀\\.thumbs\\03-小兔子推月亮-署名版.jpg';
    const urlDesktop = winWithElectron.ReelsHookPanel.toLocalMediaUrl(samplePath);
    assert.ok(urlDesktop.startsWith('local-media:///C:/Users/'), `Expected local-media:/// URL via electronAPI.toFileUrl, got ${urlDesktop}`);

    // Runtime check WITHOUT electronAPI (fallback must still be valid RFC local-media:/// URI, NOT ?path=)
    const winFallback = { localStorage: { getItem: () => null, setItem: () => {} } };
    winFallback.window = winFallback;
    winFallback.globalThis = winFallback;
    vm.runInNewContext(hookPanelSrc, winFallback, { filename: 'src/reels-hook-panel.js' });
    const urlFallback = winFallback.ReelsHookPanel.toLocalMediaUrl(samplePath);
    assert.ok(urlFallback.startsWith('local-media:///C:/Users/'), `Fallback must produce local-media:/// URL, got ${urlFallback}`);
    assert.ok(!urlFallback.includes('?path='), `Fallback must never produce ?path=, got ${urlFallback}`);
});
