const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function makeRecordingCtx() {
    const ops = [];
    const nans = [];
    const checkNums = (vals, op) => {
        for (const v of vals) {
            if (typeof v === 'number' && !Number.isFinite(v)) {
                nans.push({ op, val: v });
            }
        }
    };
    const mkGrad = () => ({ addColorStop() {} });
    const ctx = {
        ops,
        nans,
        save() { ops.push('save'); },
        restore() { ops.push('restore'); },
        scale(x, y) { checkNums([x, y], 'scale'); ops.push('scale'); },
        rotate(a) { checkNums([a], 'rotate'); ops.push('rotate'); },
        translate(x, y) { checkNums([x, y], 'translate'); ops.push('translate'); },
        beginPath() { ops.push('beginPath'); },
        closePath() { ops.push('closePath'); },
        moveTo(x, y) { checkNums([x, y], 'moveTo'); ops.push('moveTo'); },
        lineTo(x, y) { checkNums([x, y], 'lineTo'); ops.push('lineTo'); },
        bezierCurveTo(a, b, c, d, e, f) { checkNums([a, b, c, d, e, f], 'bezier'); ops.push('bezierCurveTo'); },
        quadraticCurveTo(a, b, c, d) { checkNums([a, b, c, d], 'quad'); ops.push('quadraticCurveTo'); },
        arc(x, y, r, s, e) { checkNums([x, y, r, s, e], 'arc'); ops.push('arc'); },
        ellipse(x, y, rx, ry, rot, s, e) { checkNums([x, y, rx, ry, rot, s, e], 'ellipse'); ops.push('ellipse'); },
        rect(x, y, w, h) { checkNums([x, y, w, h], 'rect'); ops.push('rect'); },
        roundRect(x, y, w, h) { checkNums([x, y, w, h], 'roundRect'); ops.push('roundRect'); },
        clip() { ops.push('clip'); },
        fill() { ops.push('fill'); },
        stroke() { ops.push('stroke'); },
        fillRect(x, y, w, h) { checkNums([x, y, w, h], 'fillRect'); ops.push('fillRect'); },
        strokeRect(x, y, w, h) { checkNums([x, y, w, h], 'strokeRect'); ops.push('strokeRect'); },
        fillText(_t, x, y) { checkNums([x, y], 'fillText'); ops.push('fillText'); },
        drawImage() { ops.push('drawImage'); },
        setLineDash() {},
        createLinearGradient() { return mkGrad(); },
        createRadialGradient() { return mkGrad(); },
        measureText(t) { return { width: String(t || '').length * 10 }; },
    };
    return ctx;
}

function loadBrowserSandbox() {
    const sb = {
        console,
        Math,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Map,
        Set,
        Promise,
        setTimeout,
        clearTimeout,
        Image: class DummyImage { set src(_v) {} },
        window: {},
    };
    sb.window = sb;
    sb.globalThis = sb;
    vm.createContext(sb);
    for (const rel of [
        'src/reels-xmas-canva-stickers.js',
        'src/reels-xmas-canva-frames.js',
        'src/reels-xmas-corner-pack.js',
        'src/reels-canvas-renderer.js',
        'src/reels-overlay.js',
    ]) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, { filename: rel });
    }
    return sb;
}

test('XMAS corner pack exports exactly 100 clean static_border Christmas styles', () => {
    const pack = require(path.join(ROOT, 'src/reels-xmas-corner-pack.js'));
    assert.equal(pack.RAW_CORNER_SPECS.length, 100);
    const keys = Object.keys(pack.XMAS_CORNER_PACK_STYLES);
    assert.equal(keys.length, 100);

    const seenNames = new Set();
    for (const id of keys) {
        assert.ok(id.startsWith('xmas_corner_'), `ID should start with xmas_corner_: ${id}`);
        const cfg = pack.XMAS_CORNER_PACK_STYLES[id];
        assert.ok(cfg.name && !seenNames.has(cfg.name), `Duplicate or empty name for ${id}: ${cfg.name}`);
        seenNames.add(cfg.name);
        assert.equal(cfg.category, 'xmas');
        assert.equal(cfg.decor_kind, 'static_border');
        assert.equal(cfg.glow_stars, false);
        assert.equal(cfg.snowflakes, false);
        assert.equal(cfg.floating_particles, false);
        const spec = pack.RAW_CORNER_SPECS.find(s => s[0] === id);
        assert.ok(spec, `Missing RAW_CORNER_SPECS row for ${id}`);
        assert.equal(cfg.corner_ornaments, true);
        assert.equal(cfg.edge_garland, spec[8] !== 'none' || spec[9] !== 'none');
        assert.equal(cfg.layout, 'edges_only');
    }
});

test('Every icon ID referenced in all 100 corner specs exists and draws cleanly', () => {
    const sb = loadBrowserSandbox();
    const pack = sb.ReelsXmasCornerPack;
    const catalogIds = new Set((sb.HOLIDAY_ICON_CATALOG || []).map(x => x.id));
    const missingFromCatalog = [];
    const failedToDraw = [];

    const referenced = new Set();
    for (const spec of pack.RAW_CORNER_SPECS) {
        for (const slot of ['tl', 'tr', 'bl', 'br']) {
            if (spec[slot] && spec[slot] !== 'none') referenced.add(spec[slot]);
        }
        if (spec.bcStyle === 'curly_lights') referenced.add('xmas_curly_fairy_lights');
    }

    for (const iconId of referenced) {
        if (!catalogIds.has(iconId)) missingFromCatalog.push(iconId);
        const ctx = makeRecordingCtx();
        const ok = sb.drawHolidayStickerIcon(ctx, iconId, 120, 120, 160, { time: 0.4, shadow: false });
        if (!ok || ctx.ops.length === 0) failedToDraw.push(iconId);
        assert.deepEqual(ctx.nans, [], `NaN coordinate while drawing icon ${iconId}`);
    }

    assert.deepEqual(missingFromCatalog, [], `Missing icons in HOLIDAY_ICON_CATALOG: ${missingFromCatalog.join(', ')}`);
    assert.deepEqual(failedToDraw, [], `Icons failed to draw: ${failedToDraw.join(', ')}`);
});

test('ReelsOverlay merges and renders all 100 corner packs cleanly across aspect ratios without corner star fallback', () => {
    const sb = loadBrowserSandbox();
    const { ReelsOverlay, CANVA_XMAS_BORDER_STYLES } = sb;
    const DECOR_OVERLAY_STYLES = ReelsOverlay.DECOR_OVERLAY_STYLES;
    const getDecorStyleKind = ReelsOverlay.getDecorStyleKind;

    assert.equal(Object.keys(CANVA_XMAS_BORDER_STYLES).length, 20);

    const cornerIds = Object.keys(DECOR_OVERLAY_STYLES).filter(k => k.startsWith('xmas_corner_'));
    assert.equal(cornerIds.length, 100);

    for (const id of cornerIds) {
        assert.equal(getDecorStyleKind(id, DECOR_OVERLAY_STYLES[id]), 'static_border');
    }

    // Render every single one at 9:16 (1080x1920)
    for (const id of cornerIds) {
        const ctx = makeRecordingCtx();
        const ov = ReelsOverlay.createDecorOverlay({
            id: `ov_${id}`,
            decor_style: id,
            start: 0,
            end: 30,
            x: 0,
            y: 0,
            w: 1080,
            h: 1920,
        });
        assert.equal(ov.decor_glow_stars, false);
        assert.equal(ov.decor_snowflakes, false);
        assert.equal(ov.decor_floating_particles, false);
        ReelsOverlay.drawOverlay(ctx, ov, 1.25, 1080, 1920);
        assert.ok(ctx.ops.length > 5, `${id} drew too few ops: ${ctx.ops.length}`);
        assert.deepEqual(ctx.nans, [], `${id} produced NaN coordinates`);
    }

    // Verify bottom curly_lights garland actually renders by default and responds to decor_edge_garland=false
    const garlandFull = makeRecordingCtx();
    ReelsOverlay.drawOverlay(garlandFull, ReelsOverlay.createDecorOverlay({
        id: 'ov_g1',
        decor_style: 'xmas_corner_001_classic_bells_swap',
        start: 0,
        end: 10,
        x: 0,
        y: 0,
        w: 1080,
        h: 1920,
    }), 0.5, 1080, 1920);
    const garlandNoEdge = makeRecordingCtx();
    ReelsOverlay.drawOverlay(garlandNoEdge, ReelsOverlay.createDecorOverlay({
        id: 'ov_g2',
        decor_style: 'xmas_corner_001_classic_bells_swap',
        decor_edge_garland: false,
        start: 0,
        end: 10,
        x: 0,
        y: 0,
        w: 1080,
        h: 1920,
    }), 0.5, 1080, 1920);
    assert.ok(garlandFull.ops.length > garlandNoEdge.ops.length, `Expected bottom fairy lights garland to render when decor_edge_garland is enabled (${garlandFull.ops.length} vs ${garlandNoEdge.ops.length})`);

    // Render multi-aspect ratios (16:9 and 1:1) & toggle checks
    for (const [w, h] of [[1920, 1080], [1080, 1080]]) {
        const ctx = makeRecordingCtx();
        ReelsOverlay.drawOverlay(ctx, ReelsOverlay.createDecorOverlay({
            id: 'ov_aspect',
            decor_style: cornerIds[0],
            start: 0,
            end: 10,
            x: 0,
            y: 0,
            w,
            h,
        }), 0.5, w, h);
        assert.ok(ctx.ops.length > 5);
        assert.deepEqual(ctx.nans, []);
    }

    // Turning off corner ornaments & edge garland must suppress icon & garland draws gracefully
    const ctxSuppressed = makeRecordingCtx();
    ReelsOverlay.drawOverlay(ctxSuppressed, ReelsOverlay.createDecorOverlay({
        id: 'ov_suppressed',
        decor_style: cornerIds[0],
        decor_corner_ornaments: false,
        decor_edge_garland: false,
        start: 0,
        end: 10,
        x: 0,
        y: 0,
        w: 1080,
        h: 1920,
    }), 0.5, 1080, 1920);
    assert.ok(ctxSuppressed.ops.length > 0 && ctxSuppressed.ops.length < 30, `Expected only corner brackets when icons+garland off, got ${ctxSuppressed.ops.length}`);
});

test('App HTML, Electron main WYSIWYG worker lists, and package.json wire reels-xmas-corner-pack.js', () => {
    const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const packScriptIdx = html.indexOf('src="reels-xmas-corner-pack.js"');
    const rendererIdx = html.indexOf('src="reels-canvas-renderer.js"');
    const overlayIdx = html.indexOf('src="reels-overlay.js"');
    assert.ok(packScriptIdx !== -1, 'src/index.html must load reels-xmas-corner-pack.js');
    assert.ok(packScriptIdx < rendererIdx && rendererIdx < overlayIdx, 'reels-xmas-corner-pack.js must load before reels-canvas-renderer.js and reels-overlay.js');

    const mainJs = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    const mainMatches = mainJs.match(/['"]reels-xmas-corner-pack\.js['"]/g) || [];
    assert.equal(mainMatches.length, 2, 'electron/main.js must include reels-xmas-corner-pack.js in both WYSIWYG script arrays');

    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.ok(pkg.build.files.includes('src/reels-xmas-corner-pack.js'), 'package.json build.files must include src/reels-xmas-corner-pack.js');
});
