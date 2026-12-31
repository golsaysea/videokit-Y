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
        font: '700 60px Montserrat',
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
        filter: 'none',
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
        ellipse() {},
        rect() {},
        roundRect() {},
        clip() {},
        translate() {},
        rotate() {},
        scale() {},
        fill() { ops.push(['fill']); },
        stroke() { ops.push(['stroke']); },
        fillRect(x, y, w, h) { ops.push(['fillRect', x, y, w, h]); },
        strokeRect() {},
        clearRect() {},
        drawImage(...args) { ops.push(['drawImage', ...args]); },
        fillText(text, x, y) { ops.push(['fillText', String(text), Number(x), Number(y)]); },
        strokeText(text, x, y) { ops.push(['strokeText', String(text), Number(x), Number(y)]); },
        measureText(t) { return { width: String(t || '').length * 30 }; },
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; },
        createPattern() { return {}; },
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
        console, Math, Date, JSON, Set, Map, Array, Object, Number, String, Boolean, RegExp, Error, Promise,
        parseFloat, parseInt, isFinite, isNaN,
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

    for (const rel of [
        'src/reels-style-engine.js',
        'src/reels-anim-engine.js',
        'src/reels-overlay.js',
        'src/reels-canvas-renderer.js',
        'src/reels-presets-init.js',
    ]) {
        const full = path.join(ROOT, rel);
        if (fs.existsSync(full)) vm.runInContext(fs.readFileSync(full, 'utf8'), sandbox, { filename: rel });
    }
    return { sandbox, saveCounter };
}

const EXPECTED_NEW_MODES = [
    'ae_apple_lyrics_blur',
    'ae_highlighter_marker_sweep',
    'ae_liquid_glass_lens',
    'ae_gold_foil_shimmer',
    'ae_teleprompter_bracket_hud',
    'ae_split_kinetic_slide',
    'ae_vertical_progress_bar',
    'ae_chromatic_neon_pulse',
    'ae_ink_stamp_impact',
    'ae_starlight_script_arc',
];

test('v4.9.12: 20 innovative scroll presets (sc-333..sc-352) pin at top, cover all 10 new AE engines, and render cleanly on 9:16 & 16:9', () => {
    const { sandbox, saveCounter } = createSandbox();
    const {
        ReelsOverlay,
        REELS_BUILTIN_SCROLL_STYLE_PRESETS,
        REELS_SCROLL_PRESET_ID_MAP,
        resolveBuiltinPreset,
    } = sandbox.window;

    assert.ok(Object.keys(REELS_BUILTIN_SCROLL_STYLE_PRESETS).length >= 352, 'Expected >= 352 builtin scroll presets');
    assert.ok(Object.keys(REELS_SCROLL_PRESET_ID_MAP).length >= 704, 'Expected >= 704 scroll preset ID map entries');

    // First 20 entries in REELS_BUILTIN_SCROLL_STYLE_PRESETS must be sc-333..sc-352
    const top20Names = Object.keys(REELS_BUILTIN_SCROLL_STYLE_PRESETS).slice(0, 20);
    const top20Ids = top20Names.map(k => REELS_BUILTIN_SCROLL_STYLE_PRESETS[k].preset_id);
    for (let i = 0; i < 20; i++) {
        assert.strictEqual(top20Ids[i], `sc-${333 + i}`, `Slot #${i + 1} must be sc-${333 + i}`);
    }

    const modeCounts = Object.create(null);
    const sampleContent = 'Seven blessings waiting for you in 2027.\n1. Peace that calms every silent storm.\n2. Doors opening where walls once stood.\n3. Renewed strength for every morning.\n4. Joy shared around a full table.\n5. Unshakeable hope for the year ahead.';

    for (let n = 333; n <= 352; n++) {
        const scId = `sc-${n}`;
        const aliasId = `scroll-${n}`;
        const res = resolveBuiltinPreset(scId);
        const aliasRes = resolveBuiltinPreset(aliasId);
        assert.ok(res && res.kind === 'scroll_style', `${scId} must resolve as scroll_style`);
        assert.strictEqual(res.id, scId);
        assert.ok(aliasRes && aliasRes.name === res.name, `${aliasId} must alias ${scId}`);

        const st = res.style;
        assert.strictEqual(st.category, '🚀 2027创新动效滚屏');
        assert.strictEqual(st.scroll_uppercase, false, `${scId} must preserve sentence case`);
        assert.ok(EXPECTED_NEW_MODES.includes(st.scroll_ae_mode), `${scId} must use one of the 10 new engines, got ${st.scroll_ae_mode}`);
        modeCounts[st.scroll_ae_mode] = (modeCounts[st.scroll_ae_mode] || 0) + 1;

        // Render across multiple timestamps on both 9:16 portrait and 16:9 landscape + static preview mode
        for (const [W, H, isStatic] of [[1080, 1920, false], [1920, 1080, false], [1080, 1920, true]]) {
            for (const t of [2.5, 8.4]) {
                const ov = ReelsOverlay.createScrollOverlay({
                    ...st,
                    content: sampleContent,
                    start: 0,
                    end: 20,
                    scroll_static: isStatic,
                });
                ov._exportDuration = 20;
                ov._exporting = true;
                saveCounter.depth = 0;
                const ctx = makeMockCanvas2D(saveCounter);
                ctx.canvas = { width: W, height: H };
                ReelsOverlay.drawOverlay(ctx, ov, t, W, H);
                assert.strictEqual(saveCounter.depth, 0, `${scId} (${st.scroll_ae_mode}) on ${W}x${H} static=${isStatic} t=${t} must balance save/restore`);
                assert.ok(ctx._ops.some(o => o[0] === 'drawImage' || o[0] === 'fillText'), `${scId} must emit render operations`);
            }
        }
    }

    // Exactly 2 curated styles per innovative engine
    for (const mode of EXPECTED_NEW_MODES) {
        assert.strictEqual(modeCounts[mode], 2, `Engine ${mode} must have exactly 2 curated presets`);
    }
});

test('v4.9.12: Full UI wiring for all 10 new AE scroll modes, drawer filter, and version consistency', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const overlayJs = fs.readFileSync(path.join(ROOT, 'src/reels-overlay.js'), 'utf8');
    const panelJs = fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8');
    const drawerJs = fs.readFileSync(path.join(ROOT, 'src/reels-effect-drawer.js'), 'utf8');

    const verParts = String(pkg.version || '').split('.').map(Number);
    assert.ok(
        verParts.length === 3 && (verParts[0] > 4 || (verParts[0] === 4 && (verParts[1] > 9 || (verParts[1] === 9 && verParts[2] >= 12)))),
        `Expected version >= 4.9.12, got ${pkg.version}`
    );
    assert.strictEqual(lock.version, pkg.version);
    assert.strictEqual(lock.packages[''].version, pkg.version);
    assert.ok(html.includes(`id="app-version-display">v${pkg.version}<`));

    for (const mode of EXPECTED_NEW_MODES) {
        assert.ok(overlayJs.includes(`'${mode}'`), `reels-overlay.js must register ${mode}`);
        assert.ok(panelJs.includes(`value="${mode}"`), `reels-overlay-panel.js select must expose ${mode}`);
    }
    assert.ok(drawerJs.includes("['innovative'"), 'reels-effect-drawer.js must include innovative scroll filter chip');
    assert.ok(drawerJs.includes('it.isInnovative'), 'reels-effect-drawer.js must filter by isInnovative');
});
