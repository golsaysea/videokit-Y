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
        font: '600 100px Oswald',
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
        measureText(t) { return { width: String(t || '').length * 34 }; },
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
        console, Math, Date, JSON, Set, Map, Array, Object, Number, String, Boolean, RegExp, Error,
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

    for (const rel of ['src/reels-style-engine.js', 'src/reels-anim-engine.js', 'src/reels-overlay.js', 'src/reels-canvas-renderer.js', 'src/reels-presets-init.js']) {
        const full = path.join(ROOT, rel);
        if (fs.existsSync(full)) vm.runInContext(fs.readFileSync(full, 'utf8'), sandbox, { filename: rel });
    }
    return { sandbox, saveCounter };
}

test('v4.9.9: 20 FB-style scroll expansion presets (sc-313..sc-332) cover 10 bottom-half + 10 center-safe, favorite fonts, black & Christmas frames', () => {
    const { sandbox, saveCounter } = createSandbox();
    const {
        ReelsOverlay,
        REELS_BUILTIN_SCROLL_STYLE_PRESETS,
        REELS_SCROLL_PRESET_ID_MAP,
        resolveBuiltinPreset,
    } = sandbox.window;

    assert.ok(Object.keys(REELS_BUILTIN_SCROLL_STYLE_PRESETS).length >= 332, 'Expected >= 332 scroll presets');
    assert.ok(Object.keys(REELS_SCROLL_PRESET_ID_MAP).length >= 664, 'Expected >= 664 scroll preset ID map entries');

    const sampleContent = 'Seven signs you are blessed. 1. You open your eyes. 2. You can still walk and breathe. 3. You have food to eat. 4. You have joy in your heart. 5. You are loved. 6. You have a roof over your head.';

    let bottomHalfCount = 0;
    let centerSafeCount = 0;
    let blackBoxCount = 0;
    let xmasFrameCount = 0;
    const usedFonts = new Set();

    for (let n = 313; n <= 332; n++) {
        const scId = `sc-${n}`;
        const aliasId = `scroll-${n}`;
        const res = resolveBuiltinPreset(scId);
        const aliasRes = resolveBuiltinPreset(aliasId);
        assert.ok(res && res.kind === 'scroll_style', `${scId} must resolve as scroll_style`);
        assert.strictEqual(res.id, scId);
        assert.ok(aliasRes && aliasRes.name === res.name, `${aliasId} must alias ${scId}`);

        const st = res.style;
        usedFonts.add(st.font_family);
        assert.strictEqual(st.scroll_uppercase, false, `${scId} must keep sentence case`);
        assert.strictEqual(st.feather_mode, 'clip', `${scId} must use clip feather mode`);
        assert.ok(st.feather_top >= 100 && st.feather_bottom >= 130, `${scId} must have smooth top & bottom feather fade`);

        if (n <= 322) {
            bottomHalfCount++;
            assert.strictEqual(st.category, '🍷 FB爆款·底部半屏滚屏');
            assert.ok(st.y >= 800 && st.y + st.h <= 1700, `${scId} must occupy lower-half region (got y=${st.y}, bottom=${st.y + st.h})`);
        } else {
            centerSafeCount++;
            assert.strictEqual(st.category, '🎯 FB爆款·中区安全框滚屏');
            assert.ok(st.y >= 360 && st.y <= 440 && st.y + st.h <= 1500, `${scId} must stay inside 9:16 center safe frame (got y=${st.y}, bottom=${st.y + st.h})`);
        }

        if (st.bg_enabled && /^xmas_/.test(st.bg_style || '')) xmasFrameCount++;
        if ((st.bg_enabled && (st.bg_style === 'solid' || st.bg_style === 'dark_film_board' || st.bg_style === 'editorial_quote_obsidian')) || (st.scroll_body_bg_enabled && st.scroll_body_bg_color === '#090B10')) {
            blackBoxCount++;
        }

        // Render cleanly on 9:16 portrait
        const ov = ReelsOverlay.createScrollOverlay({
            ...st,
            content: sampleContent,
            start: 0,
            end: 20,
        });
        ov._exportDuration = 20;
        ov._exporting = true;
        saveCounter.depth = 0;
        const ctx = makeMockCanvas2D(saveCounter);
        ctx.canvas = { width: 1080, height: 1920 };
        ReelsOverlay.drawOverlay(ctx, ov, 6.2, 1080, 1920);
        assert.strictEqual(saveCounter.depth, 0, `${scId} must balance save/restore`);
        assert.ok(ctx._ops.some(o => o[0] === 'drawImage' || o[0] === 'fillText'), `${scId} must draw scroll output`);
    }

    assert.strictEqual(bottomHalfCount, 10, 'Must have exactly 10 bottom-half presets (sc-313..sc-322)');
    assert.strictEqual(centerSafeCount, 10, 'Must have exactly 10 center-safe presets (sc-323..sc-332)');
    assert.strictEqual(blackBoxCount, 6, 'Must have 6 dark/black frame & bar presets');
    assert.strictEqual(xmasFrameCount, 6, 'Must have 6 Christmas frame presets');
    // Confirm user-favorited fonts are well represented
    for (const favFont of ['Anton', 'Kalam', 'Boogaloo', 'Montserrat', 'Lilita One', 'Oleo Script', 'Carter One', 'Yeseva One', 'Caveat', 'Titan One']) {
        assert.ok(usedFonts.has(favFont), `Expected user favorite font ${favFont} to be featured in the 20-preset pack`);
    }
});

test('v4.9.9: Version consistency across package.json, package-lock.json, and src/index.html', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    assert.ok(/^4\.9\.(?:9|\d{2,})$|^(?:[5-9]|\d{2,})\./.test(pkg.version), `Expected version >= 4.9.9, got ${pkg.version}`);
    assert.strictEqual(lock.version, pkg.version);
    assert.strictEqual(lock.packages[''].version, pkg.version);
    assert.ok(html.includes(`id="app-version-display">v${pkg.version}<`), `index.html must show v${pkg.version}`);
});
