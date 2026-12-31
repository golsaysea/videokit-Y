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
        font: '700 72px Georgia',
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
        arc(x, y, r) { ops.push(['arc', Number(x), Number(y), Number(r)]); },
        ellipse() {},
        rect() {},
        roundRect() {},
        clip() {},
        translate() {},
        rotate() {},
        scale() {},
        fill() { ops.push(['fill', String(this.fillStyle)]); },
        stroke() { ops.push(['stroke']); },
        fillRect(x, y, w, h) { ops.push(['fillRect', x, y, w, h]); },
        strokeRect() {},
        clearRect() {},
        drawImage(...args) { ops.push(['drawImage', ...args]); },
        fillText(text, x, y) { ops.push(['fillText', String(text), Number(x), Number(y)]); },
        strokeText(text, x, y) { ops.push(['strokeText', String(text), Number(x), Number(y)]); },
        measureText(t) { return { width: String(t || '').length * 32 }; },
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
        'src/reels-2027-emblem-pack.js',
        'src/reels-overlay.js',
        'src/reels-canvas-renderer.js',
    ]) {
        const full = path.join(ROOT, rel);
        if (fs.existsSync(full)) vm.runInContext(fs.readFileSync(full, 'utf8'), sandbox, { filename: rel });
    }
    return { sandbox, saveCounter };
}

const EXPECTED_KEYS = [
    'rose_dove',
    'crimson_rose_gold',
    'white_lily_grace',
    'blush_peony_ribbon',
    'olive_dove_peace',
    'holy_cross_gold',
    'angel_wings_gold',
    'bethlehem_star',
    'royal_crown_jewel',
    'candle_pine_blessing',
    'cardinal_pine',
    'winter_deer_frost',
    'golden_butterfly',
    'crescent_moon_star',
    'autumn_maple_gold',
    'crystal_diamond',
    'champagne_firework',
    'times_square_ball',
    'red_velvet_wreath',
    'emerald_baroque_gold',
];

test('v4.9.11: 20 luxury 2027 emblems register in Sticker Library and render cleanly with flip & time animation', () => {
    const { sandbox, saveCounter } = createSandbox();
    const {
        EMBLEM2027_STICKER_SPECS,
        EMBLEM2027_SPRITE_KEYS,
        HOLIDAY_ICON_CATALOG,
        drawHolidayStickerIcon,
        ReelsOverlay,
    } = sandbox.window;

    assert.ok(Array.isArray(EMBLEM2027_STICKER_SPECS), 'EMBLEM2027_STICKER_SPECS must be exposed');
    assert.strictEqual(EMBLEM2027_STICKER_SPECS.length, 20, 'Expected exactly 20 luxury 2027 stickers');
    assert.deepStrictEqual(EMBLEM2027_SPRITE_KEYS, EXPECTED_KEYS, 'All 20 sprite keys must match expected order');

    for (const key of EXPECTED_KEYS) {
        const id = `emblem2027_${key}`;
        const entry = HOLIDAY_ICON_CATALOG.find(item => item && item.id === id);
        assert.ok(entry, `${id} must be registered in HOLIDAY_ICON_CATALOG`);
        assert.strictEqual(entry.isEmblem2027Icon, true);
        assert.strictEqual(entry.category, '2027高奢花艺徽章');
        assert.strictEqual(entry.alsoInNye2027, true);

        for (const t of [0, 0.85, 2.4]) {
            saveCounter.depth = 0;
            const ctx = makeMockCanvas2D(saveCounter);
            const ok = drawHolidayStickerIcon(ctx, id, 540, 360, 420, { time: t });
            assert.strictEqual(ok, true, `${id} at t=${t} must return true`);
            assert.strictEqual(saveCounter.depth, 0, `${id} at t=${t} must balance save/restore`);
            assert.ok(ctx._ops.length >= 6, `${id} at t=${t} must emit drawing operations`);
            // Guard against pixel-space radius leak inside normalized [-0.5..0.5] sticker unit space
            for (const op of ctx._ops) {
                if (op[0] === 'arc') {
                    assert.ok(op[3] <= 0.75, `${id} unit-space arc radius ${op[3]} must stay <= 0.75`);
                }
            }
        }

        // Verify sticker overlay with flip_x mirroring works seamlessly
        const ov = ReelsOverlay.createStickerOverlay({
            sticker_kind: id,
            x: 540,
            y: 320,
            size: 360,
            flip_x: true,
            start: 0,
            end: 10,
        });
        saveCounter.depth = 0;
        const ovCtx = makeMockCanvas2D(saveCounter);
        ovCtx.canvas = { width: 1080, height: 1920 };
        ReelsOverlay.drawOverlay(ovCtx, ov, 1.4, 1080, 1920);
        assert.strictEqual(saveCounter.depth, 0, `Sticker overlay ${id} must balance save/restore`);
    }
});

test('v4.9.11: All 20 emblems register as one-click top-centered Decor Ornaments across 9:16 portrait and 16:9 landscape', () => {
    const { sandbox, saveCounter } = createSandbox();
    const { EMBLEM2027_TOP_DECOR_STYLES, ReelsOverlay } = sandbox.window;

    assert.ok(EMBLEM2027_TOP_DECOR_STYLES && typeof EMBLEM2027_TOP_DECOR_STYLES === 'object');
    assert.strictEqual(Object.keys(EMBLEM2027_TOP_DECOR_STYLES).length, 20);

    for (const key of EXPECTED_KEYS) {
        const styleId = `emblem2027_top_${key}`;
        const cfg = ReelsOverlay.DECOR_OVERLAY_STYLES[styleId];
        assert.ok(cfg, `${styleId} must be merged into ReelsOverlay.DECOR_OVERLAY_STYLES`);
        assert.strictEqual(cfg.category, 'dynamic_frame');
        assert.strictEqual(cfg.decor_kind, 'animated_border');
        assert.strictEqual(cfg.isEmblem2027TopDecor, true);
        assert.strictEqual(ReelsOverlay.getDecorStyleKind(styleId, cfg), 'animated_border');

        // Render on both 9:16 vertical and 16:9 horizontal canvases
        for (const [W, H] of [[1080, 1920], [1920, 1080]]) {
            const ov = ReelsOverlay.createDecorOverlay({
                decor_style: styleId,
                x: 0,
                y: 0,
                w: W,
                h: H,
                start: 0,
                end: 15,
            });
            saveCounter.depth = 0;
            const ctx = makeMockCanvas2D(saveCounter);
            ctx.canvas = { width: W, height: H };
            ReelsOverlay.drawOverlay(ctx, ov, 1.25, W, H);
            assert.strictEqual(saveCounter.depth, 0, `${styleId} on ${W}x${H} must balance save/restore`);
            assert.ok(ctx._ops.length >= 6, `${styleId} on ${W}x${H} must render`);
        }
    }
});

test('v4.9.11: Full bundle wiring across package.json, lockfile, index.html, Electron WYSIWYG workers, shadow renderer, drawer & panel', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const mainJs = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    const rawvideoJs = fs.readFileSync(path.join(ROOT, 'electron/services/ffmpeg-rawvideo.js'), 'utf8');
    const shadowHtml = fs.readFileSync(path.join(ROOT, 'electron/shadow-renderer.html'), 'utf8');
    const drawerJs = fs.readFileSync(path.join(ROOT, 'src/reels-effect-drawer.js'), 'utf8');
    const panelJs = fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8');
    const overlayJs = fs.readFileSync(path.join(ROOT, 'src/reels-overlay.js'), 'utf8');

    const verParts = String(pkg.version || '').split('.').map(Number);
    assert.ok(
        verParts.length === 3 && (verParts[0] > 4 || (verParts[0] === 4 && (verParts[1] > 9 || (verParts[1] === 9 && verParts[2] >= 11)))),
        `Expected version >= 4.9.11, got ${pkg.version}`
    );
    assert.strictEqual(lock.version, pkg.version);
    assert.strictEqual(lock.packages[''].version, pkg.version);
    assert.ok(html.includes(`id="app-version-display">v${pkg.version}<`));
    assert.ok(pkg.build.files.includes('src/reels-2027-emblem-pack.js'));

    const packIdx = html.indexOf('src="reels-2027-emblem-pack.js"');
    const rendererIdx = html.indexOf('src="reels-canvas-renderer.js"');
    const overlayIdx = html.indexOf('src="reels-overlay.js"');
    assert.ok(packIdx !== -1 && packIdx < rendererIdx && packIdx < overlayIdx, 'reels-2027-emblem-pack.js must load before canvas-renderer and overlay');

    assert.equal((mainJs.match(/['"]reels-2027-emblem-pack\.js['"]/g) || []).length, 2, 'electron/main.js must wire reels-2027-emblem-pack.js in both WYSIWYG worker lists');
    assert.ok(rawvideoJs.includes('reels-2027-emblem-pack.js'));
    assert.ok(shadowHtml.includes('scriptPaths.emblem2027Pack'));
    assert.ok(overlayJs.includes('primeEmblem2027Sprites'));
    assert.ok(drawerJs.includes('isEmblem2027Icon'));
    assert.ok(drawerJs.includes('isEmblem2027TopDecor'));
    assert.ok(panelJs.includes('isEmblem2027Icon'));
    assert.ok(panelJs.includes('isEmblem2027TopDecor'));
});
