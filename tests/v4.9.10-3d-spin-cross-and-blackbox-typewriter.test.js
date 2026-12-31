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
        font: '700 72px Poppins',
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
        fill() { ops.push(['fill', String(this.fillStyle)]); },
        stroke() { ops.push(['stroke']); },
        fillRect(x, y, w, h) { ops.push(['fillRect', x, y, w, h]); },
        strokeRect() {},
        clearRect() {},
        drawImage(...args) { ops.push(['drawImage', ...args]); },
        fillText(text, x, y) { ops.push(['fillText', String(text), Number(x), Number(y), String(this.fillStyle)]); },
        strokeText(text, x, y) { ops.push(['strokeText', String(text), Number(x), Number(y)]); },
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

    for (const rel of [
        'src/reels-style-engine.js',
        'src/reels-anim-engine.js',
        'src/reels-3d-spin-cross-pack.js',
        'src/reels-overlay.js',
        'src/reels-canvas-renderer.js',
        'src/reels-presets-init.js',
    ]) {
        const full = path.join(ROOT, rel);
        if (fs.existsSync(full)) vm.runInContext(fs.readFileSync(full, 'utf8'), sandbox, { filename: rel });
    }
    return { sandbox, saveCounter };
}

test('v4.9.10: 6 true-3D spinning metallic cross & relic stickers register and render cleanly across 360-deg spin', () => {
    const { sandbox, saveCounter } = createSandbox();
    const {
        SPIN3D_CROSS_STICKER_SPECS,
        HOLIDAY_ICON_CATALOG,
        drawHolidayStickerIcon,
        ReelsOverlay,
    } = sandbox.window;

    assert.ok(Array.isArray(SPIN3D_CROSS_STICKER_SPECS), 'SPIN3D_CROSS_STICKER_SPECS must be exposed');
    assert.strictEqual(SPIN3D_CROSS_STICKER_SPECS.length, 6, 'Expected 6 3D spinning metallic relics');

    const expectedIds = [
        'spin3d_gold_cross',
        'spin3d_gold_cross_rays',
        'spin3d_diamond_platinum_cross',
        'spin3d_ruby_rose_gold_cross',
        'spin3d_royal_crown_gold',
        'spin3d_sacred_heart_gold',
    ];

    for (const id of expectedIds) {
        const catEntry = HOLIDAY_ICON_CATALOG.find(item => item && item.id === id);
        assert.ok(catEntry, `${id} must be registered in HOLIDAY_ICON_CATALOG`);
        assert.strictEqual(catEntry.isSpin3dCrossIcon, true);
        assert.strictEqual(catEntry.alsoInFaith, true);

        // Render across multiple 360-deg spin angles (front, bevel, near edge-on, rear)
        for (const t of [0, 0.55, 1.15, 2.25, 3.6]) {
            saveCounter.depth = 0;
            const ctx = makeMockCanvas2D(saveCounter);
            const ok = drawHolidayStickerIcon(ctx, id, 540, 480, 320, { time: t });
            assert.strictEqual(ok, true, `${id} at t=${t} must return true`);
            assert.strictEqual(saveCounter.depth, 0, `${id} at t=${t} must balance save/restore`);
            assert.ok(ctx._ops.filter(o => o[0] === 'fill').length >= 6, `${id} at t=${t} must draw 3D faceted polygons`);
        }

        // Verify sticker overlay with flip_x mirroring works seamlessly
        const ov = ReelsOverlay.createStickerOverlay({
            sticker_kind: id,
            x: 540,
            y: 420,
            size: 280,
            flip_x: true,
            start: 0,
            end: 10,
        });
        saveCounter.depth = 0;
        const ovCtx = makeMockCanvas2D(saveCounter);
        ovCtx.canvas = { width: 1080, height: 1920 };
        ReelsOverlay.drawOverlay(ovCtx, ov, 1.2, 1080, 1920);
        assert.strictEqual(saveCounter.depth, 0, `Sticker overlay ${id} must balance save/restore`);
    }
});

test('v4.9.10: 5 FB-style black-box typewriter T-subtitle presets (sub-461..sub-465) resolve and render yellow caret', () => {
    const { sandbox, saveCounter } = createSandbox();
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
        text: 'prosperity. Share this blessing',
        words: [
            { text: 'prosperity.', start: 0.0, end: 0.8 },
            { text: 'Share', start: 0.8, end: 1.4 },
            { text: 'this', start: 1.4, end: 2.0 },
            { text: 'blessing', start: 2.0, end: 3.0 },
        ],
    };

    for (let n = 461; n <= 465; n++) {
        const code = `sub-${n}`;
        const res = resolveBuiltinPreset(code);
        assert.ok(res && res.kind === 'subtitle', `${code} must resolve as subtitle preset`);
        assert.strictEqual(REELS_PRESET_ID_MAP[code], res.name);
        assert.ok(REELS_BUILTIN_PRESETS[res.name]);

        const st = ReelsStyleEngine.mergeStyle(res.preset);
        assert.strictEqual(st.use_box, true, `${code} must enable dark rounded box`);
        assert.strictEqual(st.anim_in_type, 'typewriter', `${code} must use typewriter animation`);
        assert.strictEqual(st.typewriter_reveal_type, 'char', `${code} must reveal char-by-char`);
        assert.strictEqual(st.tw_unrevealed_opacity, 0, `${code} must hide unrevealed characters cleanly`);
        assert.strictEqual(st.subtitle_cursor_enabled, true, `${code} must enable typewriter cursor`);
        assert.strictEqual(st.fullpage_typewriter_cursor_kind, 'char');
        assert.strictEqual(st.fullpage_typewriter_cursor_char, '|');

        // Render at t = 1.6s (blinking caret ON: Math.floor(1.6 * 2) = 3? Use t = 1.2s -> floor(2.4)=2 even -> caret ON!)
        const ctx = makeMockCanvas2D(saveCounter);
        ctx.canvas = { width: 1080, height: 1920 };
        const renderer = new ReelsCanvasRenderer({ width: 1080, height: 1920, getContext: () => ctx });
        saveCounter.depth = 0;
        renderer.renderSubtitle(st, sampleSeg, 1.2, 1080, 1920, false, false);
        assert.strictEqual(saveCounter.depth, 0, `${code} renderSubtitle must balance save/restore`);
        const caretOp = ctx._ops.find(o => o[0] === 'fillText' && o[1] === '|');
        assert.ok(caretOp, `${code} must draw blinking yellow caret "|" during active typing`);
    }
});

test('v4.9.10: Full bundle wiring across package.json, src/index.html, Electron WYSIWYG workers, shadow renderer, and drawer', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const mainJs = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    const rawvideoJs = fs.readFileSync(path.join(ROOT, 'electron/services/ffmpeg-rawvideo.js'), 'utf8');
    const shadowHtml = fs.readFileSync(path.join(ROOT, 'electron/shadow-renderer.html'), 'utf8');
    const drawerJs = fs.readFileSync(path.join(ROOT, 'src/reels-effect-drawer.js'), 'utf8');

    const verParts = String(pkg.version || '').split('.').map(Number);
    assert.ok(
        verParts.length === 3 && (verParts[0] > 4 || (verParts[0] === 4 && (verParts[1] > 9 || (verParts[1] === 9 && verParts[2] >= 10)))),
        `Expected version >= 4.9.10, got ${pkg.version}`
    );
    assert.strictEqual(lock.version, pkg.version);
    assert.strictEqual(lock.packages[''].version, pkg.version);
    assert.ok(html.includes(`id="app-version-display">v${pkg.version}<`));
    assert.ok(pkg.build.files.includes('src/reels-3d-spin-cross-pack.js'));
    const packIdx = html.indexOf('src="reels-3d-spin-cross-pack.js"');
    const rendererIdx = html.indexOf('src="reels-canvas-renderer.js"');
    assert.ok(packIdx !== -1 && packIdx < rendererIdx, 'reels-3d-spin-cross-pack.js must load before reels-canvas-renderer.js');
    assert.equal((mainJs.match(/['"]reels-3d-spin-cross-pack\.js['"]/g) || []).length, 2);
    assert.ok(rawvideoJs.includes('reels-3d-spin-cross-pack.js'));
    assert.ok(shadowHtml.includes('scriptPaths.spin3dCrossPack'));
    assert.ok(drawerJs.includes('isSpin3dCrossIcon'));
});
