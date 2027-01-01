const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function makeMockCanvas2D(saveCounter, sharedOps) {
    const ops = [];
    const pushOp = (entry) => { ops.push(entry); if (sharedOps) sharedOps.push(entry); };
    const ctx = {
        _ops: ops,
        font: '600 78px Fredoka',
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
        save() { if (saveCounter) saveCounter.depth++; pushOp(['save']); },
        restore() { if (saveCounter) saveCounter.depth--; pushOp(['restore']); },
        setTransform() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        bezierCurveTo() { pushOp(['bezier']); },
        arc() {},
        ellipse() {},
        rect() {},
        roundRect() {},
        clip() {},
        translate() {},
        rotate() {},
        scale() {},
        fill() { pushOp(['fill']); },
        stroke() { pushOp(['stroke']); },
        fillRect(x, y, w, h) { pushOp(['fillRect', x, y, w, h]); },
        strokeRect() {},
        clearRect() {},
        drawImage(...args) { pushOp(['drawImage', ...args]); },
        fillText(text, x, y) { pushOp(['fillText', String(text), Number(x), Number(y), String(this.fillStyle)]); },
        strokeText(text, x, y) { pushOp(['strokeText', String(text), Number(x), Number(y)]); },
        measureText(t) { return { width: String(t || '').length * 36 }; },
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; },
        createPattern() { return {}; },
        setLineDash() {},
    };
    return ctx;
}

function createSandbox() {
    const saveCounter = { depth: 0 };
    const sharedOps = [];
    const makeCanvas = (w = 1080, h = 1920) => {
        const c = { width: w, height: h };
        const ctx = makeMockCanvas2D(null, sharedOps);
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
            createElement: (tag) => (tag === 'canvas' ? makeCanvas() : { style: {}, getContext: () => makeMockCanvas2D(null, sharedOps) }),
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
        'src/reels-capcut-pro-intros.js',
        'src/reels-overlay.js',
        'src/reels-canvas-renderer.js',
        'src/reels-presets-init.js',
        'src/reels-branch-panels.js',
    ]) {
        const full = path.join(ROOT, rel);
        if (fs.existsSync(full)) vm.runInContext(fs.readFileSync(full, 'utf8'), sandbox, { filename: rel });
    }
    return { sandbox, saveCounter, sharedOps };
}

test('v4.9.13: 6 editable editorial swash title cards pin at top of Prayer Cards and render swash flourish, wipe reveal & sparkles', () => {
    const { sandbox, saveCounter } = createSandbox();
    const { ReelsOverlay, BUILTIN_REELS_PRAYER_PRESETS } = sandbox.window;

    assert.ok(BUILTIN_REELS_PRAYER_PRESETS && typeof BUILTIN_REELS_PRAYER_PRESETS === 'object');
    const keys = Object.keys(BUILTIN_REELS_PRAYER_PRESETS);
    const top6 = keys.slice(0, 6);
    assert.ok(top6[0].includes('New Year Prayer'), 'First prayer card must be New Year Prayer FB replica');

    for (const name of top6) {
        const spec = BUILTIN_REELS_PRAYER_PRESETS[name];
        assert.strictEqual(spec.ph_card_deco, 'editorial_swash_title', `${name} must use editorial_swash_title`);
        assert.strictEqual(spec.title_swash_cap_enabled, true);
        assert.strictEqual(spec.card_wipe_reveal, true);
        assert.strictEqual(spec.card_sparkle_stars, true);

        const ov = ReelsOverlay.createTextCardOverlay({ ...spec });
        for (const [t, exporting] of [[0, false], [0.35, true], [0.75, true], [1.6, true]]) {
            ov._exporting = exporting;
            saveCounter.depth = 0;
            const ctx = makeMockCanvas2D(saveCounter);
            ctx.canvas = { width: 1080, height: 1920 };
            ReelsOverlay.drawOverlay(ctx, ov, t, 1080, 1920);
            assert.strictEqual(saveCounter.depth, 0, `${name} at t=${t} must balance save/restore`);
            assert.ok(ctx._ops.some(o => o[0] === 'fillText'), `${name} at t=${t} must render text`);
            assert.ok(ctx._ops.some(o => o[0] === 'bezier'), `${name} at t=${t} must render calligraphic swash flourish`);
        }
    }
});

test('v4.9.13: 5 rounded active-word yellow-pop T-subtitle presets (sub-466..sub-470) resolve and render cleanly', () => {
    const { sandbox, saveCounter, sharedOps } = createSandbox();
    const {
        REELS_BUILTIN_PRESETS,
        REELS_PRESET_ID_MAP,
        ReelsStyleEngine,
        ReelsCanvasRenderer,
        resolveBuiltinPreset,
    } = sandbox.window;

    const sampleSeg = {
        start: 0,
        end: 3.0,
        text: 'fill our hearts with peace',
        words: [
            { text: 'fill', start: 0.0, end: 0.5 },
            { text: 'our', start: 0.5, end: 1.0 },
            { text: 'hearts', start: 1.0, end: 1.8 },
            { text: 'with', start: 1.8, end: 2.3 },
            { text: 'peace', start: 2.3, end: 3.0 },
        ],
    };

    for (let n = 466; n <= 470; n++) {
        const code = `sub-${n}`;
        const res = resolveBuiltinPreset(code);
        assert.ok(res && res.kind === 'subtitle', `${code} must resolve as subtitle preset`);
        assert.strictEqual(REELS_PRESET_ID_MAP[code], res.name);
        assert.ok(REELS_BUILTIN_PRESETS[res.name]);

        const st = ReelsStyleEngine.mergeStyle(res.preset);
        assert.strictEqual(st.use_box, false, `${code} must be floating without box`);
        assert.strictEqual(st.use_stroke, true, `${code} must enable dark outline stroke`);
        assert.strictEqual(st.highlight_enabled, true);
        assert.strictEqual(st.karaoke_highlight, true);
        assert.strictEqual(st.highlight_cumulative, false, `${code} must highlight ONLY active spoken word`);
        assert.strictEqual(st.highlight_scale_enabled, true, `${code} must pop-scale active spoken word`);
        assert.ok(st.highlight_scale >= 120 && st.highlight_scale <= 130);
        assert.strictEqual(st.uppercase, false, `${code} must preserve sentence case`);

        sharedOps.length = 0;
        const ctx = makeMockCanvas2D(saveCounter, sharedOps);
        ctx.canvas = { width: 1080, height: 1920 };
        const renderer = new ReelsCanvasRenderer({ width: 1080, height: 1920, getContext: () => ctx });
        saveCounter.depth = 0;
        renderer.renderSubtitle(st, sampleSeg, 1.35, 1080, 1920, false, false);
        assert.strictEqual(saveCounter.depth, 0, `${code} must balance save/restore`);
        const renderedText = sharedOps.filter(o => o[0] === 'fillText').map(o => o[1]).join('');
        assert.ok(renderedText.includes('hearts'), `${code} must render active word (got "${renderedText.slice(0, 60)}")`);
    }
});

test('v4.9.13: Warm cream soft flash intro (capcut_15_prayer_cream_flash) registers & renders cleanly + version consistency', () => {
    const { sandbox, saveCounter } = createSandbox();
    const { ReelsOverlay, CAPCUT_PRO_INTRO_PRESETS } = sandbox.window;

    assert.ok(CAPCUT_PRO_INTRO_PRESETS && CAPCUT_PRO_INTRO_PRESETS.capcut_15_prayer_cream_flash);
    assert.ok(ReelsOverlay.INTRO_COUNTDOWN_PRESETS.capcut_15_prayer_cream_flash);

    const introOv = ReelsOverlay.createIntroCountdownOverlay({
        intro_style: 'capcut_15_prayer_cream_flash',
        start: 0,
        end: 1.15,
    });
    for (const t of [0, 0.08, 0.35, 0.85]) {
        saveCounter.depth = 0;
        const ctx = makeMockCanvas2D(saveCounter);
        ctx.canvas = { width: 1080, height: 1920 };
        ReelsOverlay.drawOverlay(ctx, introOv, t, 1080, 1920);
        assert.strictEqual(saveCounter.depth, 0, `prayer_cream_flash at t=${t} must balance save/restore`);
        assert.ok(ctx._ops.some(o => o[0] === 'fillRect' || o[0] === 'fill'), `prayer_cream_flash at t=${t} must draw`);
    }

    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const verParts = String(pkg.version || '').split('.').map(Number);
    assert.ok(
        verParts.length === 3 && (verParts[0] > 4 || (verParts[0] === 4 && (verParts[1] > 9 || (verParts[1] === 9 && verParts[2] >= 13)))),
        `Expected version >= 4.9.13, got ${pkg.version}`
    );
    assert.strictEqual(lock.version, pkg.version);
    assert.strictEqual(lock.packages[''].version, pkg.version);
    assert.ok(html.includes(`id="app-version-display">v${pkg.version}<`));
});
