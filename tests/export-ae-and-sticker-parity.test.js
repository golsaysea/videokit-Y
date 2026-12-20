'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function extractScriptListFromArrayLiteral(source, anchor) {
    const startIdx = source.indexOf(anchor);
    assert.ok(startIdx >= 0, `anchor not found: ${anchor}`);
    const bracketStart = source.indexOf('[', startIdx);
    const bracketEnd = source.indexOf('].map(', bracketStart);
    assert.ok(bracketStart >= 0 && bracketEnd > bracketStart, `array literal not found after: ${anchor}`);
    const body = source.slice(bracketStart + 1, bracketEnd);
    return Array.from(body.matchAll(/['"]([^'"]+\.js)['"]/g), (m) => m[1]);
}

function makeMock2dContext() {
    const calls = [];
    const grad = { addColorStop: (...args) => calls.push(['addColorStop', ...args]) };
    const ctx = {
        fillStyle: '#fff',
        strokeStyle: '#000',
        lineWidth: 1,
        lineCap: 'butt',
        lineJoin: 'miter',
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        shadowColor: 'transparent',
        shadowBlur: 0,
        shadowOffsetX: 0,
        shadowOffsetY: 0,
        font: '700 48px Arial',
        textAlign: 'left',
        textBaseline: 'top',
        filter: 'none',
        measureText: (txt) => ({ width: String(txt || '').length * 24 }),
        createLinearGradient: (...args) => { calls.push(['createLinearGradient', ...args]); return grad; },
        createRadialGradient: (...args) => { calls.push(['createRadialGradient', ...args]); return grad; },
        save: () => calls.push(['save']),
        restore: () => calls.push(['restore']),
        translate: (...args) => calls.push(['translate', ...args]),
        rotate: (...args) => calls.push(['rotate', ...args]),
        scale: (...args) => calls.push(['scale', ...args]),
        setTransform: (...args) => calls.push(['setTransform', ...args]),
        transform: (...args) => calls.push(['transform', ...args]),
        beginPath: () => calls.push(['beginPath']),
        closePath: () => calls.push(['closePath']),
        moveTo: (...args) => calls.push(['moveTo', ...args]),
        lineTo: (...args) => calls.push(['lineTo', ...args]),
        quadraticCurveTo: (...args) => calls.push(['quadraticCurveTo', ...args]),
        bezierCurveTo: (...args) => calls.push(['bezierCurveTo', ...args]),
        arc: (...args) => calls.push(['arc', ...args]),
        ellipse: (...args) => calls.push(['ellipse', ...args]),
        rect: (...args) => calls.push(['rect', ...args]),
        roundRect: (...args) => calls.push(['roundRect', ...args]),
        clip: () => calls.push(['clip']),
        fill: () => calls.push(['fill']),
        stroke: () => calls.push(['stroke']),
        fillRect: (...args) => calls.push(['fillRect', ...args]),
        strokeRect: (...args) => calls.push(['strokeRect', ...args]),
        clearRect: (...args) => calls.push(['clearRect', ...args]),
        fillText: (...args) => calls.push(['fillText', ...args]),
        strokeText: (...args) => calls.push(['strokeText', ...args]),
        drawImage: (...args) => calls.push(['drawImage', ...args]),
        setLineDash: (...args) => calls.push(['setLineDash', ...args]),
    };
    return { ctx, calls };
}

test('isolated WYSIWYG export script lists in electron/main.js include reels-ae-typography.js and all sticker/frame/intro engines', () => {
    const mainSrc = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    const workerScripts = extractScriptListFromArrayLiteral(mainSrc, 'function getWysiwygWorkerScriptPaths()');
    const inlineScripts = extractScriptListFromArrayLiteral(mainSrc, "handleTrusted('isolated-wysiwyg-export'");

    assert.deepEqual(inlineScripts, workerScripts, 'worker helper and inline isolated-wysiwyg-export scriptPaths must stay identical');

    const required = [
        'reels-scroll-timing.js',
        'reels-intro-assets.js',
        'reels-xmas-canva-stickers.js',
        'reels-xmas-canva-frames.js',
        'reels-xmas-corner-pack.js',
        'reels-story-stickers.js',
        'reels-xmas-ae-intros.js',
        'reels-overlay.js',
        'reels-canvas-renderer.js',
        'reels-ae-typography.js',
    ];
    for (const file of required) {
        assert.ok(workerScripts.includes(file), `missing ${file} in getWysiwygWorkerScriptPaths()`);
        assert.ok(fs.existsSync(path.join(ROOT, 'src', file)), `script file missing on disk: src/${file}`);
    }
    assert.ok(
        workerScripts.indexOf('reels-ae-typography.js') > workerScripts.indexOf('reels-canvas-renderer.js'),
        'reels-ae-typography.js must load after reels-canvas-renderer.js'
    );
});

test('parallel shadow renderer script lists include AE typography, Canva stickers/frames, story stickers, and Xmas AE intros', () => {
    const rawSrc = fs.readFileSync(path.join(ROOT, 'electron/services/ffmpeg-rawvideo.js'), 'utf8');
    const shadowHtml = fs.readFileSync(path.join(ROOT, 'electron/shadow-renderer.html'), 'utf8');

    const requiredFiles = [
        'reels-scroll-timing.js',
        'reels-xmas-canva-stickers.js',
        'reels-xmas-canva-frames.js',
        'reels-xmas-corner-pack.js',
        'reels-story-stickers.js',
        'reels-xmas-ae-intros.js',
        'reels-ae-typography.js',
    ];
    for (const file of requiredFiles) {
        assert.ok(rawSrc.includes(`'${file}'`), `ffmpeg-rawvideo.js missing ${file}`);
    }
    for (const key of ['scrollTiming', 'canvaStickers', 'canvaFrames', 'cornerPack', 'storyStickers', 'xmasAeIntros', 'aeTypography']) {
        assert.ok(shadowHtml.includes(`scriptPaths.${key}`), `shadow-renderer.html missing scriptPaths.${key}`);
    }
});

test('isolated export script bundle renders underline_brush_draw AE light rays & brush underline without Node require fallback', () => {
    const mainSrc = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    const scriptList = extractScriptListFromArrayLiteral(mainSrc, 'function getWysiwygWorkerScriptPaths()');

    const { ctx, calls } = makeMock2dContext();
    const mockCanvas = { width: 1080, height: 1920, getContext: () => ctx };
    const sandbox = {
        console,
        Math,
        Date,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Set,
        Map,
        JSON,
        RegExp,
        Error,
        parseFloat,
        parseInt,
        isFinite,
        isNaN,
        Float32Array,
        Uint8Array,
        Uint8ClampedArray,
        Int32Array,
        performance: { now: () => 1000 },
        setTimeout: () => 0,
        clearTimeout: () => {},
        requestAnimationFrame: () => 0,
        cancelAnimationFrame: () => {},
        document: {
            createElement: () => ({ width: 1080, height: 1920, getContext: () => makeMock2dContext().ctx }),
            fonts: { load: async () => [] },
        },
        navigator: { userAgent: 'Electron' },
        // Simulate isolated-wysiwyg-renderer.html where relative module lookups resolve inside electron/ and fail
        require: (id) => {
            throw new Error(`Simulated isolated renderer require failure for ${id}`);
        },
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    sandbox.self = sandbox;

    // Load all rendering scripts in the exact order main.js loads them (excluding reels-wysiwyg-export.js which uses ipcRenderer)
    for (const name of scriptList) {
        if (name === 'reels-wysiwyg-export.js' || name === 'reels-frame-pipeline.js') continue;
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src', name), 'utf8'), sandbox, { filename: name });
    }

    assert.ok(sandbox.ReelsAeTypography, 'window.ReelsAeTypography must be registered in isolated export runtime');
    assert.equal(sandbox.ReelsAeTypography.resolveAeEngine({ anim_in_type: 'underline_brush_draw' }), 'underline_brush_draw');
    assert.ok(sandbox.STORY_ANIM_STICKERS && sandbox.STORY_ANIM_STICKERS.length >= 20, 'story stickers must be registered in export runtime');
    assert.ok(sandbox.CANVA_XMAS_STATIC_STICKERS && sandbox.CANVA_XMAS_STATIC_STICKERS.length >= 100, 'Canva Xmas stickers must be registered in export runtime');

    const renderer = new sandbox.ReelsCanvasRenderer(mockCanvas);
    const segment = {
        start: 0,
        end: 2.5,
        text: 'Mwen te grandi nan povrete.',
        words: [
            { word: 'Mwen', start: 0.0, end: 0.4 },
            { word: 'te', start: 0.4, end: 0.8 },
            { word: 'grandi', start: 0.8, end: 1.3 },
            { word: 'nan', start: 1.3, end: 1.6 },
            { word: 'povrete.', start: 1.6, end: 2.4 },
        ],
    };
    const style = {
        font_family: 'Arial',
        font_size: 56,
        color: '#FFFFFF',
        highlight_color: '#FDE047',
        highlight_enabled: true,
        outline_width: 6,
        outline_color: '#000000',
        anim_in_type: 'underline_brush_draw',
        position_y: 0.52,
    };

    renderer.renderSubtitle(style, segment, 0.55, 1080, 1920);

    const linearGradCount = calls.filter((c) => c[0] === 'createLinearGradient').length;
    const radialGradCount = calls.filter((c) => c[0] === 'createRadialGradient').length;
    const quadCurveCount = calls.filter((c) => c[0] === 'quadraticCurveTo').length;
    assert.ok(radialGradCount >= 13, `expected >= 13 radial gradients (1 core halo + 12 golden holy rays), got ${radialGradCount}`);
    assert.ok(linearGradCount >= 1, `expected >= 1 linear gradient for two-tone golden brush underline, got ${linearGradCount}`);
    assert.ok(quadCurveCount >= 2, `expected >= 2 quadraticCurveTo strokes for marker brush underline, got ${quadCurveCount}`);
});

test('_ensureFeatureMasterToggleEnabled re-enables sticker/decor/intro toggles even when panel checkbox is already true but preview bar or V2 toggle is false', () => {
    const panelSrc = fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8');
    const fnStart = panelSrc.indexOf('function _ensureFeatureMasterToggleEnabled(');
    assert.ok(fnStart >= 0, '_ensureFeatureMasterToggleEnabled helper must exist');
    const fnEnd = panelSrc.indexOf('\nfunction _updateScopeQuickBadgeUI(', fnStart);
    assert.ok(fnEnd > fnStart);
    const fnCode = panelSrc.slice(fnStart, fnEnd);

    const elements = {
        'rsp-master-enable': { checked: true },
        'reels-sticker-toggle': { checked: false },
        v2Stickers: { checked: false },
    };
    let handlerCalledWith = null;
    let syncedState = null;

    const sandbox = {
        document: {
            getElementById: (id) => elements[id] || null,
            querySelector: (sel) => (sel.includes('data-role="stickers"') ? elements.v2Stickers : null),
        },
        window: {
            reelsOnStickerToggleChange: (el) => { handlerCalledWith = el; },
        },
    };
    vm.runInNewContext(fnCode, sandbox);

    const mockPanel = {
        container: { querySelector: (sel) => (sel === '#rsp-master-enable' ? elements['rsp-master-enable'] : null) },
        _syncMasterEnableUI: (val) => { syncedState = val; },
    };

    const reEnabled = sandbox._ensureFeatureMasterToggleEnabled(mockPanel, {
        masterId: 'rsp-master-enable',
        v1Id: 'reels-sticker-toggle',
        v2Role: 'stickers',
        handlerName: 'reelsOnStickerToggleChange',
    });

    assert.equal(reEnabled, true);
    assert.equal(elements['rsp-master-enable'].checked, true);
    assert.equal(elements['reels-sticker-toggle'].checked, true);
    assert.equal(elements.v2Stickers.checked, true);
    assert.equal(syncedState, true);
    assert.ok(handlerCalledWith, 'reelsOnStickerToggleChange must be invoked to synchronize preview');
});

test('V1 & V2 previews keep paused selected/previewing stickers visible under intro delay, and export clears stale _subtitlePreset', () => {
    const v2Src = fs.readFileSync(path.join(ROOT, 'src/reels-preview-v2.js'), 'utf8');
    const batchSrc = fs.readFileSync(path.join(ROOT, 'src/batch-reels.js'), 'utf8');

    assert.match(v2Src, /const allowPausedPreview = !isPlayingNow && !phase\.inCover && !phase\.inHook/);
    assert.match(v2Src, /window\.ReelsOverlay\.drawOverlay\(ctx, previewOv, drawEvalTime, w, h\)/);

    assert.match(batchSrc, /const allowPausedBodyPreview = !isMediaPlaying && \(/);
    assert.match(batchSrc, /if \(allowPausedBodyPreview && ovTime < \(Number\(ov\.start\) \|\| 0\)\)/);
    assert.match(batchSrc, /stickerPanel\._syncStickerStackToScopeTasks\(\{ structuralChange: false \}\)/);
    assert.match(batchSrc, /introPanel\._syncIntroStackToScopeTasks\(\{ structuralChange: false \}\)/);
    assert.match(batchSrc, /currentTaskForSync\._subtitlePreset = ''/);
    assert.match(batchSrc, /window\.addEventListener\('reels-intro-assets-ready', \(\) => \{[\s\S]*?reelsUpdatePreview\(true\)[\s\S]*?_requestReelsPreviewV2Render\(\)/);
});

test('standard T-subtitle writing-tip icon falls back to first visible word when paused before wordStart', () => {
    const cr = require('../src/reels-canvas-renderer.js');
    const { ctx, calls } = makeMock2dContext();
    const renderer = new cr.ReelsCanvasRenderer({ width: 1080, height: 1920, getContext: () => ctx });

    const segment = {
        start: 0,
        end: 3,
        text: 'God bless you',
        words: [
            { word: 'God', start: 0.8, end: 1.4 },
            { word: 'bless', start: 1.4, end: 2.1 },
            { word: 'you', start: 2.1, end: 2.9 },
        ],
    };
    const style = {
        font_family: 'Arial',
        font_size: 56,
        color: '#FFFFFF',
        subtitle_cursor_enabled: true,
        fullpage_typewriter_cursor_kind: 'jingle_bell',
        fullpage_typewriter_cursor_scale: 1.15,
        anim_in_type: 'none',
        hide_until_spoken: false,
        position_y: 0.55,
    };

    // Render at t = 0.0 (before first wordStart = 0.8)
    renderer.renderSubtitle(style, segment, 0.0, 1080, 1920);

    // drawSpeechWritingTip -> drawHolidayStickerIcon('jingle_bell') draws bells via ctx.arc + ctx.quadraticCurveTo + ctx.scale
    const scaleCalls = calls.filter((c) => c[0] === 'scale');
    const arcCalls = calls.filter((c) => c[0] === 'arc');
    assert.ok(scaleCalls.length > 0 && arcCalls.length > 0, 'writing-tip icon must render even when paused before first wordStart');
});
