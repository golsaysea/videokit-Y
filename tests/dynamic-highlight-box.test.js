const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function createRecordingCtx() {
    const ops = [];
    let fillStyle = '#000000';
    let strokeStyle = '#000000';
    let shadowColor = 'transparent';
    let shadowBlur = 0;
    let filter = 'none';
    let font = '700 60px Arial';
    let globalAlpha = 1;
    let lineWidth = 1;
    const stack = [];
    let lastPathBox = null;
    const ctx = {
        ops,
        get fillStyle() { return fillStyle; },
        set fillStyle(v) { fillStyle = v; },
        get strokeStyle() { return strokeStyle; },
        set strokeStyle(v) { strokeStyle = v; },
        get shadowColor() { return shadowColor; },
        set shadowColor(v) { shadowColor = v; },
        get shadowBlur() { return shadowBlur; },
        set shadowBlur(v) { shadowBlur = v; },
        get filter() { return filter; },
        set filter(v) { filter = v; },
        get font() { return font; },
        set font(v) { font = v; },
        get globalAlpha() { return globalAlpha; },
        set globalAlpha(v) { globalAlpha = v; },
        get lineWidth() { return lineWidth; },
        set lineWidth(v) { lineWidth = v; },
        lineCap: 'round',
        lineJoin: 'round',
        miterLimit: 2,
        textAlign: 'left',
        textBaseline: 'top',
        direction: 'ltr',
        letterSpacing: '0px',
        globalCompositeOperation: 'source-over',
        shadowOffsetX: 0,
        shadowOffsetY: 0,
        save() {
            stack.push({ fillStyle, strokeStyle, shadowColor, shadowBlur, filter, font, globalAlpha, lineWidth });
        },
        restore() {
            const s = stack.pop();
            if (s) ({ fillStyle, strokeStyle, shadowColor, shadowBlur, filter, font, globalAlpha, lineWidth } = s);
        },
        beginPath() { lastPathBox = null; },
        closePath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        bezierCurveTo() {},
        arc(x, y, r) { ops.push({ type: 'arc', x, y, r, fillStyle, strokeStyle }); },
        arcTo() {},
        ellipse() {},
        rect(x, y, w, h) { lastPathBox = { x, y, w, h }; },
        roundRect(x, y, w, h, r) {
            lastPathBox = { x, y, w, h, r };
            ops.push({ type: 'roundRect', x, y, w, h, r });
        },
        clip() {},
        fill() { ops.push({ type: 'fill', fillStyle, shadowColor, shadowBlur, globalAlpha, pathBox: lastPathBox }); },
        stroke() { ops.push({ type: 'stroke', strokeStyle, lineWidth, shadowColor, shadowBlur, globalAlpha, pathBox: lastPathBox }); },
        fillRect(x, y, w, h) { ops.push({ type: 'fillRect', x, y, w, h, fillStyle, globalAlpha }); },
        strokeRect(x, y, w, h) { ops.push({ type: 'strokeRect', x, y, w, h, strokeStyle, lineWidth, globalAlpha }); },
        clearRect() {},
        fillText(text, x, y) { ops.push({ type: 'fillText', text: String(text), x, y, fillStyle, shadowColor, shadowBlur, filter, globalAlpha }); },
        strokeText(text, x, y) { ops.push({ type: 'strokeText', text: String(text), x, y, strokeStyle, lineWidth, shadowColor, shadowBlur, filter, globalAlpha }); },
        translate(x, y) { ops.push({ type: 'translate', x, y }); },
        rotate() {},
        scale() {},
        setLineDash() {},
        drawImage() {},
        createLinearGradient() {
            const stops = [];
            return { stops, addColorStop(off, col) { stops.push([off, col]); } };
        },
        createRadialGradient(x0, y0, r0, x1, y1, r1) {
            const stops = [];
            const g = { kind: 'radial', x0, y0, r0, x1, y1, r1, stops, addColorStop(off, col) { stops.push([off, col]); } };
            ops.push({ type: 'radialGrad', x1, y1, r1, stops });
            return g;
        },
        measureText(txt) {
            const len = String(txt || '').length;
            return { width: Math.max(8, len * 22), actualBoundingBoxAscent: 42, actualBoundingBoxDescent: 12 };
        },
    };
    return ctx;
}

function loadDynBoxSandbox() {
    const windowObj = {};
    const ReelsRichText = require(path.join(ROOT, 'src/reels-rich-text.js'));
    const sandbox = {
        console,
        setTimeout,
        clearTimeout,
        Promise,
        Map,
        Set,
        WeakMap,
        URL,
        Math,
        Date,
        Intl,
        JSON,
        Array,
        Object,
        String,
        Number,
        Boolean,
        RegExp,
        Error,
        parseFloat,
        parseInt,
        isNaN,
        isFinite,
        encodeURIComponent,
        decodeURIComponent,
        ReelsRichText,
        Path2D: class MockPath2D { constructor(d = '') { this.d = d; } },
        localStorage: {
            _m: new Map(),
            getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
            setItem(k, v) { this._m.set(k, String(v)); },
            removeItem(k) { this._m.delete(k); },
        },
        document: {
            head: { appendChild() {}, querySelector: () => null },
            body: { appendChild() {} },
            createElement: () => ({
                width: 1080,
                height: 1920,
                style: {},
                dataset: {},
                classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
                appendChild() {},
                addEventListener() {},
                setAttribute() {},
                getContext: () => createRecordingCtx(),
            }),
            getElementById: () => null,
            querySelectorAll: () => [],
        },
        window: windowObj,
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    sandbox.self = sandbox;
    vm.createContext(sandbox);

    for (const rel of [
        'src/reels-style-engine.js',
        'src/reels-presets-init.js',
        'src/reels-anim-engine.js',
        'src/reels-ae-typography.js',
        'src/reels-canvas-renderer.js',
    ]) {
        const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        vm.runInContext(code, sandbox, { filename: rel });
    }
    return sandbox;
}

function makeRenderer(sandbox) {
    const ctx = createRecordingCtx();
    const canvas = { width: 1080, height: 1920, getContext: () => ctx };
    const renderer = new sandbox.ReelsCanvasRenderer(canvas);
    return { renderer, ctx };
}

const SAMPLE_SEGMENT = {
    start: 0,
    end: 3.0,
    text: 'This Christmas 2027 glory',
    words: [
        { word: 'This', start: 0.0, end: 0.7 },
        { word: 'Christmas', start: 0.7, end: 1.5 },
        { word: '2027', start: 1.5, end: 2.2 },
        { word: 'glory', start: 2.2, end: 3.0 },
    ],
};

function hasBoxFill(ops, color = '#FF1100', minAlpha = 0.25) {
    return ops.some(o =>
        o.type === 'fill'
        && String(o.fillStyle).toLowerCase() === color.toLowerCase()
        && o.globalAlpha >= minAlpha
    );
}

function hasBoxStroke(ops, color = '#FF1100', minAlpha = 0.25) {
    return ops.some(o =>
        o.type === 'stroke'
        && String(o.strokeStyle).toLowerCase() === color.toLowerCase()
        && o.globalAlpha >= minAlpha
    );
}

test('dynamic_box renders with screenshot settings across plain karaoke, auto_color_rules, rich number rules, and manual styled_ranges', () => {
    const sb = loadDynBoxSandbox();

    // 1. Plain karaoke (user screenshot settings: border=0, glow=0, filled red box)
    {
        const { renderer, ctx } = makeRenderer(sb);
        const style = sb.ReelsStyleEngine.mergeStyle({
            dynamic_box: true,
            dynamic_box_stroke: false,
            color_high_bg: '#FF1100',
            dynamic_box_border_color: '#FFE600',
            dynamic_box_border_width: 0,
            dynamic_box_glow_blur: 0,
            anim_in_type: 'none',
        });
        renderer.renderSubtitle(style, SAMPLE_SEGMENT, 0.9, 1080, 1920);
        assert.ok(hasBoxFill(ctx.ops, '#FF1100', 0.7), 'Plain karaoke must fill #FF1100 dynamic box');
    }

    // 2. With keyword auto_color_rules (border=0, glow=0) — previously bypassed into _renderRichTextSubtitle and lost box!
    {
        const { renderer, ctx } = makeRenderer(sb);
        const style = sb.ReelsStyleEngine.mergeStyle({
            dynamic_box: true,
            color_high_bg: '#FF1100',
            dynamic_box_border_width: 0,
            dynamic_box_glow_blur: 0,
            auto_color_rules: [{ type: 'keyword', keywords: ['Christmas'], color: '#FDE047', bold: true }],
        });
        renderer.renderSubtitle(style, SAMPLE_SEGMENT, 0.9, 1080, 1920);
        assert.ok(hasBoxFill(ctx.ops, '#FF1100', 0.7), 'auto_color_rules keyword mode must render dynamic_box');
    }

    // 3. With complex rich-only auto_color_rules (number / english) via _renderRichTextSubtitle
    {
        const { renderer, ctx } = makeRenderer(sb);
        const style = sb.ReelsStyleEngine.mergeStyle({
            dynamic_box: true,
            color_high_bg: '#FF1100',
            auto_color_rules: [{ type: 'number', keywords: ['\\d+'], color: '#38BDF8', fontsize: 84 }],
        });
        renderer.renderSubtitle(style, SAMPLE_SEGMENT, 1.7, 1080, 1920);
        assert.ok(hasBoxFill(ctx.ops, '#FF1100', 0.7), '_renderRichTextSubtitle with number auto_color_rules must render dynamic_box');
    }

    // 4. With manual segment.styled_ranges splitting one word across two spans
    {
        const { renderer, ctx } = makeRenderer(sb);
        const richSeg = {
            ...SAMPLE_SEGMENT,
            styled_ranges: [{ start: 5, end: 10, color: '#22D3EE', bold: true }],
        };
        const style = sb.ReelsStyleEngine.mergeStyle({
            dynamic_box: true,
            color_high_bg: '#FF1100',
        });
        renderer.renderSubtitle(style, richSeg, 0.9, 1080, 1920);
        const redFills = ctx.ops.filter(o => o.type === 'fill' && String(o.fillStyle).toLowerCase() === '#ff1100');
        assert.equal(redFills.length, 1, 'Multi-token spoken word should draw one unified dynamic box behind the whole word');
    }
});

test('dynamic_box supports stroke-only mode, outer border, glow blur, and dyn_box_anim at t=wordStart', () => {
    const sb = loadDynBoxSandbox();

    // Stroke-only mode
    {
        const { renderer, ctx } = makeRenderer(sb);
        const style = sb.ReelsStyleEngine.mergeStyle({
            dynamic_box: true,
            dynamic_box_stroke: true,
            dynamic_box_stroke_width: 3,
            color_high_bg: '#FF1100',
        });
        renderer.renderSubtitle(style, SAMPLE_SEGMENT, 0.9, 1080, 1920);
        assert.ok(!hasBoxFill(ctx.ops, '#FF1100', 0.05), 'Stroke-only dynamic_box must not fill');
        assert.ok(hasBoxStroke(ctx.ops, '#FF1100', 0.7), 'Stroke-only dynamic_box must stroke with color_high_bg');
    }

    // Filled box + outer border + glow blur + dyn_box_anim at exact wordStart
    {
        const { renderer, ctx } = makeRenderer(sb);
        const style = sb.ReelsStyleEngine.mergeStyle({
            dynamic_box: true,
            dynamic_box_stroke: false,
            color_high_bg: '#0033FF',
            dynamic_box_border_color: '#FFE600',
            dynamic_box_border_width: 5,
            dynamic_box_glow_blur: 14,
            dyn_box_anim: true,
        });
        renderer.renderSubtitle(style, SAMPLE_SEGMENT, 0.7, 1080, 1920);
        assert.ok(hasBoxFill(ctx.ops, '#0033FF', 0.7), 'dyn_box_anim at wordStart must remain visible and filled');
        assert.ok(hasBoxStroke(ctx.ops, '#FFE600', 0.9), 'Outer border must stroke in #FFE600');
    }

    const startScale = sb.ReelsAnimEngine.computeDynBoxScale(0, 0, 0.5, 1.3, 0.15);
    assert.ok(startScale > 0.5, `computeDynBoxScale at dt=0 must be > 0.5, got ${startScale}`);
});

test('dynamic_box renders across every supported animation mode & custom layout', () => {
    const sb = loadDynBoxSandbox();

    const modeCases = [
        { name: 'metronome', extra: { anim_in_type: 'metronome', metronome_bpm: 120 }, t: 0.9 },
        { name: 'word_pop_random', extra: { anim_in_type: 'word_pop_random' }, t: 0.9 },
        { name: 'word_pop_random_pulse', extra: { anim_in_type: 'word_pop_random_pulse' }, t: 0.9 },
        { name: 'only_show_active_word', extra: { anim_in_type: 'none', only_show_active_word: true }, t: 0.9 },
        { name: 'line_focus', extra: { anim_in_type: 'line_focus', active_line_focus_enabled: true }, t: 0.9 },
        { name: 'three_word_focus_stack', extra: { anim_in_type: 'three_word_focus_stack' }, t: 0.9 },
        { name: 'kinetic_glow_stack', extra: { anim_in_type: 'kinetic_glow_stack' }, t: 0.9 },
        { name: 'rolling_rainbow_karaoke', extra: { anim_in_type: 'rolling_rainbow_karaoke' }, t: 0.9 },
        { name: 'rolling_quill_karaoke', extra: { anim_in_type: 'rolling_quill_karaoke' }, t: 0.9 },
        { name: 'rolling_word_escalator', extra: { anim_in_type: 'rolling_word_escalator' }, t: 0.9 },
        { name: 'scatter_pop', extra: { anim_in_type: 'scatter_pop' }, t: 0.9 },
        { name: 'free_scatter_orbit', extra: { anim_in_type: 'free_scatter_orbit' }, t: 0.9 },
        { name: 'word_random_position', extra: { anim_in_type: 'word_random_position' }, t: 0.9 },
        { name: 'fullpage_typewriter', extra: { fullpage_typewriter: true }, t: 0.9 },
        { name: 'mixed_layout', extra: { mixed_layout: 'emphasis_hierarchy' }, t: 0.9 },
        { name: 'scrolling_mode', extra: { scrolling_mode: true }, t: 0.9 },
    ];

    for (const mc of modeCases) {
        const { renderer, ctx } = makeRenderer(sb);
        renderer.setContextSegments([
            SAMPLE_SEGMENT,
            {
                start: 3.1,
                end: 5.5,
                text: 'Second line coming next',
                words: [
                    { word: 'Second', start: 3.1, end: 3.7 },
                    { word: 'line', start: 3.7, end: 4.3 },
                    { word: 'coming', start: 4.3, end: 4.9 },
                    { word: 'next', start: 4.9, end: 5.5 },
                ],
            },
        ]);
        const style = sb.ReelsStyleEngine.mergeStyle({
            dynamic_box: true,
            dynamic_box_stroke: false,
            color_high_bg: '#FF1100',
            opacity_high_bg: 230,
            use_box: false,
            ...mc.extra,
        });
        renderer.renderSubtitle(style, SAMPLE_SEGMENT, mc.t, 1080, 1920);
        assert.ok(hasBoxFill(ctx.ops, '#FF1100', 0.3), `Mode ${mc.name} must render dynamic_box fill in #FF1100`);
    }

    // Metronome hidden unread word (bpm=30 => word 1 appears at 2.0s; at t=0.8s word 1 is invisible with opacity 0)
    {
        const { renderer, ctx } = makeRenderer(sb);
        const style = sb.ReelsStyleEngine.mergeStyle({
            anim_in_type: 'metronome',
            metronome_bpm: 30,
            metro_unread_opacity: 0,
            dynamic_box: true,
            color_high_bg: '#FF1100',
        });
        renderer.renderSubtitle(style, SAMPLE_SEGMENT, 0.8, 1080, 1920);
        assert.ok(!hasBoxFill(ctx.ops, '#FF1100', 0.1), 'Invisible unread metronome word must not draw a floating dynamic_box');
    }
});

test('dynamic_box renders across all 18 AE typography engines (fill and stroke)', () => {
    const sb = loadDynBoxSandbox();
    const catalog = sb.ReelsAeTypography.AE_ENGINE_CATALOG;
    assert.equal(catalog.length, 18, 'Expected 18 canonical AE engines');

    for (const entry of catalog) {
        const { renderer, ctx } = makeRenderer(sb);
        const style = sb.ReelsStyleEngine.mergeStyle({
            anim_in_type: entry.id,
            dynamic_box: true,
            dynamic_box_stroke: false,
            color_high_bg: '#E11D48',
            opacity_high_bg: 230,
        });
        const handled = renderer.renderSubtitle(style, SAMPLE_SEGMENT, 1.0, 1080, 1920);
        assert.ok(hasBoxFill(ctx.ops, '#E11D48', 0.25), `AE engine ${entry.id} must draw dynamic_box fill in #E11D48`);

        const { renderer: r2, ctx: ctx2 } = makeRenderer(sb);
        const strokeStyle = sb.ReelsStyleEngine.mergeStyle({
            anim_in_type: entry.id,
            dynamic_box: true,
            dynamic_box_stroke: true,
            dynamic_box_stroke_width: 3,
            color_high_bg: '#22C55E',
            opacity_high_bg: 230,
        });
        r2.renderSubtitle(strokeStyle, SAMPLE_SEGMENT, 1.0, 1080, 1920);
        assert.ok(hasBoxStroke(ctx2.ops, '#22C55E', 0.25), `AE engine ${entry.id} must draw dynamic_box_stroke in #22C55E`);
    }
});

test('opacity_high_bg defaults and fractional values normalize to 0..255 scale without invisible alpha', () => {
    const sb = loadDynBoxSandbox();
    assert.equal(sb.ReelsStyleEngine.DEFAULT_SUBTITLE_STYLE.opacity_high_bg, 200);
    assert.equal(sb.ReelsStyleEngine.mergeStyle({ opacity_high_bg: 0.95 }).opacity_high_bg, 242);

    const { renderer, ctx } = makeRenderer(sb);
    // Simulate legacy style loaded directly without mergeStyle (fractional opacity_high_bg)
    renderer.renderSubtitle({
        dynamic_box: true,
        color_high_bg: '#FF1100',
        opacity_high_bg: 0.95,
    }, SAMPLE_SEGMENT, 0.9, 1080, 1920);
    assert.ok(hasBoxFill(ctx.ops, '#FF1100', 0.85), 'Fractional opacity_high_bg=0.95 must render at ~0.95 alpha, not 0.95/255');

    for (const presetName of ['🟢 Hormozi_电光绿胶囊跳词', '📒 AliAbdaal_纸张高亮荧光笔', '✨ Submagic_冰蓝胶囊弹跳']) {
        const applied = sb.ReelsStyleEngine.applySubtitlePreset(presetName);
        assert.ok(applied && applied.dynamic_box === true, `${presetName} must enable dynamic_box`);
        assert.ok(applied.opacity_high_bg >= 200, `${presetName} opacity_high_bg must be >= 200, got ${applied.opacity_high_bg}`);
    }

    const communityJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'presets/community-viral-presets.json'), 'utf8'));
    const violetPreset = communityJson.packs[0].presets['🌐 达人_紫电胶囊快剪'];
    assert.equal(violetPreset.opacity_high_bg, 242);
});

test('batch-reels style normalization & UI dirty tracking handle dynamic_box and opacity_high_bg cleanly', () => {
    const batchSrc = fs.readFileSync(path.join(ROOT, 'src/batch-reels.js'), 'utf8');
    const presetLibSrc = fs.readFileSync(path.join(ROOT, 'src/reels-preset-library.js'), 'utf8');
    const styleEngine = loadDynBoxSandbox().ReelsStyleEngine;

    assert.ok(presetLibSrc.includes('dynamic_box: Boolean(style.dynamic_box)'), 'Preset library static card preview must preserve dynamic_box');
    assert.ok(batchSrc.includes("scope === 'tab' ? _collectCurrentTabSubtitleTasks()"), 'reelsMarkStyleDirty must handle tab scope');

    // Verify _normalizeSubtitleHighlight converts fractional opacity_high_bg < 1 to 0..255
    const fnMatch = batchSrc.match(/function _normalizeSubtitleHighlight\(style\)\s*\{[\s\S]*?\n\}/);
    assert.ok(fnMatch, '_normalizeSubtitleHighlight function must exist in batch-reels.js');
    const fn = vm.runInNewContext(`(${fnMatch[0]})`, {});
    assert.equal(fn({ opacity_high_bg: 0.95, color_high: '#FFD700' }).opacity_high_bg, 242);
    assert.equal(fn({ opacity_high_bg: 200, highlight_enabled: true }).opacity_high_bg, 200);
    assert.equal(styleEngine._normalizeOpacity255Value ? styleEngine._normalizeOpacity255Value(0.3) : styleEngine.mergeStyle({ opacity_high_bg: 0.3 }).opacity_high_bg, 77);
});

