const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function makeMockCtx() {
    const ops = [];
    let saveDepth = 0;
    const ctx = {
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        fillStyle: '#fff',
        strokeStyle: '#fff',
        lineWidth: 1,
        lineCap: 'butt',
        lineJoin: 'miter',
        shadowColor: 'transparent',
        shadowBlur: 0,
        shadowOffsetX: 0,
        shadowOffsetY: 0,
        font: '24px Georgia',
        textAlign: 'center',
        textBaseline: 'middle',
        save() { saveDepth += 1; ops.push('save'); },
        restore() { saveDepth -= 1; ops.push('restore'); },
        translate() {},
        scale() {},
        rotate() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        bezierCurveTo() {},
        quadraticCurveTo() {},
        arc() {},
        ellipse() {},
        rect() {},
        roundRect() {},
        clip() { ops.push('clip'); },
        fill() { ops.push('fill'); },
        stroke() { ops.push('stroke'); },
        fillRect() { ops.push('fillRect'); },
        strokeRect() {},
        clearRect() {},
        fillText(txt) { ops.push(`fillText:${txt}`); },
        strokeText(txt) { ops.push(`strokeText:${txt}`); },
        measureText(txt) {
            const m = String(this.font || '').match(/(\d+(?:\.\d+)?)px/);
            const px = m ? parseFloat(m[1]) : 24;
            return { width: String(txt || '').length * px * 0.56 };
        },
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; },
        _getStats() { return { ops, saveDepth }; },
    };
    return ctx;
}

function loadRuntime() {
    const sb = {
        console,
        Math,
        Date,
        Map,
        Set,
        Array,
        Object,
        String,
        Number,
        Boolean,
        RegExp,
        JSON,
        isFinite,
        isNaN,
        parseFloat,
        parseInt,
        performance: { now: () => 0 },
        window: {},
        document: {
            createElement() {
                return { width: 0, height: 0, getContext() { return null; } };
            },
        },
    };
    sb.window = sb;
    sb.globalThis = sb;
    sb.self = sb;
    vm.createContext(sb);
    for (const rel of [
        'src/reels-2027-neon-word-pack.js',
        'src/reels-canvas-renderer.js',
        'src/reels-overlay.js',
    ]) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, { filename: rel });
    }
    return sb;
}

test('v4.9.17: Exports exactly 24 January editorial, crushed diamond & minimalist American countdown presets (#61-#84), 84 total', () => {
    const pack = require(path.join(ROOT, 'src/reels-2027-neon-word-pack.js'));
    assert.equal(pack.NEON_2027_JAN_DIAMOND_SPECS.length, 24, 'must export exactly 24 v4.9.17 presets');
    assert.equal(pack.NEON_2027_WORD_SPECS.length, 84, 'total 2027 neon word pack must now be 84 (40 + 20 + 24)');
    assert.equal(pack.NEON_2027_INTRO_PRESET_SPECS.length, 30, 'total flagship 2027 openers must now be 30 (10 + 8 + 12)');

    const families = { editorial_jan: 0, diamond_glitter: 0, minimal_countdown: 0 };
    const landmarks = new Set();
    const diamondPalettes = new Set();

    for (let i = 0; i < 24; i++) {
        const spec = pack.NEON_2027_JAN_DIAMOND_SPECS[i];
        const expectedPrefix = `neon2027_${61 + i}_`;
        assert.ok(spec.id.startsWith(expectedPrefix), `spec ${i + 1} (${spec.id}) must start with ${expectedPrefix}`);
        assert.equal(spec.packTier, 'jan_diamond_2027', `${spec.id} must have packTier=jan_diamond_2027`);
        families[spec.styleFamily] = (families[spec.styleFamily] || 0) + 1;
        if (spec.countdownLandmark) landmarks.add(spec.countdownLandmark);
        if (spec.diamondPalette) diamondPalettes.add(spec.diamondPalette);
    }

    assert.equal(families.editorial_jan, 8, 'must include 8 January 2027 3-line editorial presets');
    assert.equal(families.diamond_glitter, 8, 'must include 8 crushed-diamond glitter presets');
    assert.equal(families.minimal_countdown, 8, 'must include 8 minimalist countdown presets');
    for (const lm of ['times_square', 'american_farm', 'winter_cardinal', 'country_chapel', 'nyc_skyline', 'minimal_clock']) {
        assert.ok(landmarks.has(lm), `minimalist countdown pack must include landmark: ${lm}`);
    }
    assert.ok(diamondPalettes.size >= 5, `diamond pack must cover rich jewel palettes (>=5), got ${diamondPalettes.size}`);

    // Top 10 flagship openers must be the new v4.9.17 presets
    const top10 = pack.NEON_2027_INTRO_PRESET_SPECS.slice(0, 10);
    assert.ok(top10.every((it) => it && it.spec && it.spec.packTier === 'jan_diamond_2027'), 'top 10 flagship openers must be v4.9.17 presets');
});

test('v4.9.17: All 24 presets register with isJanDiamond2027=true, render balanced states (per-glyph dissolve, diamond, countdown 5->1->2027+fireworks), and pin at top', () => {
    const sb = loadRuntime();
    const catalog = Array.from(sb.window.HOLIDAY_ICON_CATALOG || []);
    const drawIcon = sb.window.drawHolidayStickerIcon;
    const O = sb.ReelsOverlay;

    const entries = catalog.filter((it) => it && it.isJanDiamond2027);
    assert.equal(entries.length, 24, 'all 24 v4.9.17 presets must register with isJanDiamond2027=true');

    for (const entry of entries) {
        assert.equal(entry.isNeon2027PackIcon, true);
        assert.equal(entry.alsoInNye2027, true);
        for (const [label, opts] of [
            ['early', { time: 0.35 }],
            ['mid', { time: 1.45 }],
            ['reveal', { time: 4.55 }],
            ['thumb', { time: 0, thumbnail: true }],
        ]) {
            const ctx = makeMockCtx();
            const ok = drawIcon(ctx, entry.id, 540, 420, 420, opts);
            assert.equal(ok, true, `${entry.id} (${label}) must render cleanly`);
            const stats = ctx._getStats();
            assert.equal(stats.saveDepth, 0, `${entry.id} (${label}) unbalanced save/restore: ${stats.saveDepth}`);
            assert.ok(
                stats.ops.some((op) => op.startsWith('fillText:') || op.startsWith('strokeText:')),
                `${entry.id} (${label}) must draw visible text`
            );
        }
    }

    // Countdown timing verification: t=0.3 -> "5", t=1.55 -> "3", t=4.55 -> "2027" + post-reveal fireworks
    const ctx5 = makeMockCtx();
    drawIcon(ctx5, 'neon2027_77_cd_times_square_gold', 540, 420, 420, { time: 0.3 });
    assert.ok(ctx5._getStats().ops.some((op) => op === 'fillText:5'), 'countdown at t=0.3s must display 5');

    const ctx3 = makeMockCtx();
    drawIcon(ctx3, 'neon2027_77_cd_times_square_gold', 540, 420, 420, { time: 1.55 });
    const stats3 = ctx3._getStats();
    assert.ok(stats3.ops.some((op) => op === 'fillText:3'), 'countdown at t=1.55s must display 3');

    const ctx2027 = makeMockCtx();
    drawIcon(ctx2027, 'neon2027_77_cd_times_square_gold', 540, 420, 420, { time: 4.55 });
    const stats2027 = ctx2027._getStats();
    assert.ok(stats2027.ops.some((op) => op === 'fillText:2027'), 'countdown at t=4.55s must display 2027');
    const strokesDuringCd = stats3.ops.filter((op) => op === 'stroke').length;
    const strokesAfterReveal = stats2027.ops.filter((op) => op === 'stroke').length;
    assert.ok(strokesAfterReveal > strokesDuringCd + 80, `post-reveal fireworks must erupt AFTER 2027 appears (${strokesAfterReveal} vs ${strokesDuringCd})`);

    // FB 1163856793183109 Rose Diamond multi-line blessing verification
    const diaCtx = makeMockCtx();
    drawIcon(diaCtx, 'neon2027_69_dia_rose_blessing_2027', 540, 420, 420, { time: 1.85 });
    const diaOps = diaCtx._getStats().ops;
    assert.ok(diaOps.some((op) => op.includes('Wishing you a')), '#69 must draw Wishing you a');
    assert.ok(diaOps.some((op) => op.includes('Happy New Year!')), '#69 must draw Happy New Year!');
    assert.ok(diaOps.some((op) => op.includes('2027')), '#69 must draw 2027');
    assert.ok(diaOps.some((op) => op.includes('hope, joy & peace.')), '#69 must draw blessing subtitle');

    // All 10 new flagship openers render through ReelsOverlay.drawOverlay
    const top10 = sb.window.NEON_2027_INTRO_PRESET_SPECS.slice(0, 10);
    for (const item of top10) {
        const ov = O.createIntroCountdownOverlay({ intro_style: item.id });
        assert.equal(ov.intro_layout, 'neon_2027_pack');
        const ctx = makeMockCtx();
        O.drawOverlay(ctx, ov, 4.5, 1080, 1920);
        assert.equal(ctx._getStats().saveDepth, 0, `opener ${item.id} unbalanced save/restore`);
    }

    // Verify top pinning in UI panel & drawer
    const panelSrc = fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8');
    assert.ok(panelSrc.includes('item.isJanDiamond2027'), 'reels-overlay-panel.js must pin isJanDiamond2027 at very top');
    const drawerSrc = fs.readFileSync(path.join(ROOT, 'src/reels-effect-drawer.js'), 'utf8');
    assert.ok(drawerSrc.includes('item.isJanDiamond2027'), 'reels-effect-drawer.js must pin isJanDiamond2027 at very top');
});

test('v4.9.17: Version consistency across package.json, package-lock.json, and src/index.html', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const indexHtml = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const m = indexHtml.match(/id="app-version-display"[^>]*>\s*v?(\d+\.\d+\.\d+)\s*</);

    assert.ok(m);
    assert.equal(pkg.version, lock.version);
    assert.equal(pkg.version, lock.packages[''].version);
    assert.equal(pkg.version, m[1]);
    const [maj, min, pat] = pkg.version.split('.').map(Number);
    const cmp = (maj - 4) * 10000 + (min - 9) * 100 + (pat - 17);
    assert.ok(cmp >= 0, `version must be >= 4.9.17, got ${pkg.version}`);
});
