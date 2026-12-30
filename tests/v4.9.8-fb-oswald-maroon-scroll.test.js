const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function makeMockCanvas2D(saveCounter) {
    const ops = [];
    const ctx = {
        _ops: ops,
        font: '600 102px Oswald',
        fillStyle: '#fff',
        strokeStyle: '#000',
        lineWidth: 1,
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        shadowColor: 'transparent',
        shadowBlur: 0,
        shadowOffsetX: 0,
        shadowOffsetY: 0,
        textAlign: 'left',
        textBaseline: 'alphabetic',
        lineCap: 'butt',
        lineJoin: 'miter',
        miterLimit: 10,
        direction: 'ltr',
        save() { if (saveCounter) saveCounter.depth++; ops.push(['save']); },
        restore() { if (saveCounter) saveCounter.depth--; ops.push(['restore']); },
        setTransform() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        bezierCurveTo() {},
        arc() {},
        rect() {},
        roundRect() {},
        clip() {},
        translate(x, y) { ops.push(['translate', x, y]); },
        rotate() {},
        scale() {},
        fill() { ops.push(['fill']); },
        stroke() { ops.push(['stroke']); },
        fillRect(x, y, w, h) { ops.push(['fillRect', x, y, w, h]); },
        strokeRect() {},
        clearRect() {},
        drawImage(...args) { ops.push(['drawImage', ...args]); },
        fillText(text, x, y) { ops.push(['fillText', String(text), Number(x), Number(y), String(this.fillStyle)]); },
        strokeText(text, x, y) { ops.push(['strokeText', String(text), Number(x), Number(y), String(this.strokeStyle), Number(this.lineWidth)]); },
        measureText(t) { return { width: String(t || '').length * 36 }; },
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; },
        setLineDash() {},
    };
    return ctx;
}

function createSandbox() {
    const saveCounter = { depth: 0 };
    const makeCanvas = (w = 1080, h = 1920) => {
        const c = { width: w, height: h };
        const ctx = makeMockCanvas2D(null);
        ctx.canvas = c;
        c.getContext = () => ctx;
        return c;
    };
    const sandbox = {
        console,
        Math,
        Date,
        JSON,
        Set,
        Map,
        Array,
        Object,
        Number,
        String,
        Boolean,
        RegExp,
        Error,
        parseFloat,
        parseInt,
        isFinite,
        isNaN,
        performance: { now: () => 0 },
        requestAnimationFrame: () => 0,
        cancelAnimationFrame: () => {},
        localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        document: {
            createElement: (tag) => (tag === 'canvas' ? makeCanvas() : { style: {}, getContext: () => makeMockCanvas2D(null) }),
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => [],
        },
        window: {},
    };
    sandbox.window = sandbox;
    sandbox.self = sandbox;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);

    const scripts = [
        'src/reels-style-engine.js',
        'src/reels-anim-engine.js',
        'src/reels-brush-engine.js',
        'src/reels-overlay.js',
        'src/reels-canvas-renderer.js',
        'src/reels-presets-init.js',
    ];
    for (const rel of scripts) {
        const full = path.join(ROOT, rel);
        if (fs.existsSync(full)) {
            vm.runInContext(fs.readFileSync(full, 'utf8'), sandbox, { filename: rel });
        }
    }
    return { sandbox, saveCounter };
}

test('v4.9.8: FB Reel Oswald narrow maroon-stroke scroll presets (sc-310 ~ sc-312) resolve, sit at top, and render cleanly', () => {
    const { sandbox, saveCounter } = createSandbox();
    const {
        ReelsOverlay,
        REELS_BUILTIN_SCROLL_STYLE_PRESETS,
        REELS_SCROLL_PRESET_ID_MAP,
        resolveBuiltinPreset,
    } = sandbox.window;

    assert.ok(REELS_BUILTIN_SCROLL_STYLE_PRESETS, 'REELS_BUILTIN_SCROLL_STYLE_PRESETS must exist');
    assert.ok(Object.keys(REELS_BUILTIN_SCROLL_STYLE_PRESETS).length >= 312);
    assert.ok(Object.keys(REELS_SCROLL_PRESET_ID_MAP).length >= 624);

    // Top 3 entries should be our new FB narrow maroon-stroke presets for instant discovery
    const top3 = Object.keys(REELS_BUILTIN_SCROLL_STYLE_PRESETS).slice(0, 3);
    assert.deepEqual(top3, [
        '🍷 FB爆款同款·窄体白字深酒红粗边丝滑滚屏',
        '🍷 FB爆款跟读版·窄体白字酒红边+朗读行暖金聚焦',
        '🖤 FB爆款高对比·窄体白字纯黑粗边丝滑滚屏',
    ]);

    const expected = [
        { id: 'sc-310', alias: 'scroll-310', stroke: '#3A0F1A', highlight: false },
        { id: 'sc-311', alias: 'scroll-311', stroke: '#3A0F1A', highlight: true },
        { id: 'sc-312', alias: 'scroll-312', stroke: '#09090B', highlight: false },
    ];

    const sampleContent = 'Seven signs you are blessed. 1. You open your eyes. 2. You can still walk and breathe. 3. You have food to eat. 4. You have joy in your heart. 5. You are loved. 6. You have a roof over your head.';

    for (const item of expected) {
        const res = resolveBuiltinPreset(item.id);
        const aliasRes = resolveBuiltinPreset(item.alias);
        assert.ok(res && res.kind === 'scroll_style', `${item.id} must resolve as scroll_style`);
        assert.strictEqual(res.id, item.id);
        assert.ok(aliasRes && aliasRes.name === res.name, `${item.alias} must alias ${item.id}`);

        const st = res.style;
        assert.strictEqual(st.category, '🍷 FB爆款窄体粗边滚屏');
        assert.strictEqual(st.font_family, 'Oswald');
        assert.strictEqual(st.color, '#FFFFFF');
        assert.strictEqual(st.use_stroke, true);
        assert.strictEqual(st.stroke_color, item.stroke);
        assert.ok(st.stroke_width >= 8, `${item.id} must have bold outline stroke`);
        assert.strictEqual(st.scroll_uppercase, false, `${item.id} must keep sentence case`);
        assert.strictEqual(st.scroll_body_bg_enabled, false, `${item.id} must float directly over footage without card box`);
        assert.strictEqual(st.bg_enabled, false);
        assert.strictEqual(st.feather_mode, 'clip');
        assert.ok(st.feather_top >= 120 && st.feather_bottom >= 150, `${item.id} must have smooth top & bottom feather fade`);
        assert.strictEqual(Boolean(st.scroll_tw_active_highlight), item.highlight);

        // Render on both 9:16 portrait and 16:9 landscape
        for (const [cw, ch] of [[1080, 1920], [1920, 1080]]) {
            const ov = ReelsOverlay.createScrollOverlay({
                ...st,
                content: sampleContent,
                start: 0,
                end: 18,
            });
            saveCounter.depth = 0;
            const ctx = makeMockCanvas2D(saveCounter);
            ctx.canvas = { width: cw, height: ch };
            ReelsOverlay.drawOverlay(ctx, ov, 6.0, cw, ch);
            assert.strictEqual(saveCounter.depth, 0, `${item.id} (${cw}x${ch}) must balance save/restore`);
            const drawImages = ctx._ops.filter(o => o[0] === 'drawImage');
            const fills = ctx._ops.filter(o => o[0] === 'fillText');
            assert.ok(drawImages.length > 0 || fills.length > 0, `${item.id} (${cw}x${ch}) must draw feathered or direct text`);
        }
    }
});

test('v4.9.8: Matching T-subtitle preset (sub-460) resolves, merges, and renders cleanly', () => {
    const { sandbox, saveCounter } = createSandbox();
    const {
        REELS_BUILTIN_PRESETS,
        REELS_PRESET_ID_MAP,
        ReelsStyleEngine,
        ReelsCanvasRenderer,
        resolveBuiltinPreset,
    } = sandbox.window;

    const resolved = resolveBuiltinPreset('sub-460');
    assert.ok(resolved && resolved.kind === 'subtitle', 'sub-460 must resolve as subtitle preset');
    assert.strictEqual(resolved.name, '🍷 FB爆款同款_Oswald窄体白字深酒红粗边');
    assert.strictEqual(REELS_PRESET_ID_MAP['sub-460'], resolved.name);
    assert.ok(REELS_BUILTIN_PRESETS[resolved.name], 'REELS_BUILTIN_PRESETS must include sub-460');

    const st = ReelsStyleEngine.mergeStyle(resolved.preset);
    assert.strictEqual(st.font_family, 'Oswald');
    assert.strictEqual(st.color_text, '#FFFFFF');
    assert.strictEqual(st.use_stroke, true);
    assert.strictEqual(st.color_outline, '#3A0F1A');
    assert.strictEqual(st.border_width, 9);
    assert.strictEqual(st.uppercase, false);
    assert.strictEqual(st.use_box, false);

    const ctx = makeMockCanvas2D(saveCounter);
    ctx.canvas = { width: 1080, height: 1920 };
    const renderer = new ReelsCanvasRenderer({ width: 1080, height: 1920, getContext: () => ctx });
    const sampleSeg = {
        start: 0,
        end: 4,
        text: 'Seven signs you are blessed. 1. You open your eyes.',
        words: [
            { text: 'Seven', start: 0.0, end: 0.4 },
            { text: 'signs', start: 0.4, end: 0.8 },
            { text: 'you', start: 0.8, end: 1.1 },
            { text: 'are', start: 1.1, end: 1.4 },
            { text: 'blessed.', start: 1.4, end: 2.0 },
        ],
    };
    saveCounter.depth = 0;
    renderer.renderSubtitle(st, sampleSeg, 1.5, 1080, 1920, false, false);
    assert.strictEqual(saveCounter.depth, 0, 'sub-460 renderSubtitle must balance save/restore');
    assert.ok(ctx._ops.some(o => o[0] === 'fillText'), 'sub-460 must draw subtitle text');
});

test('v4.9.8: Version consistency across package.json, package-lock.json, and src/index.html', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    assert.ok(/^4\.9\.(?:[8-9]|\d{2,})$|^(?:[5-9]|\d{2,})\./.test(pkg.version), `Expected version >= 4.9.8, got ${pkg.version}`);
    assert.strictEqual(lock.version, pkg.version);
    assert.strictEqual(lock.packages[''].version, pkg.version);
    assert.ok(html.includes(`id="app-version-display">v${pkg.version}<`), `index.html must show v${pkg.version}`);
});
