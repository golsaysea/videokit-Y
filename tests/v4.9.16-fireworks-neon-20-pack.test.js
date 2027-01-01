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

test('v4.9.16: 20 photorealistic 3D fireworks neon presets (#41-#60) cover all 9 sky/lantern/candle scenes and append cleanly to 60 total', () => {
    const pack = require(path.join(ROOT, 'src/reels-2027-neon-word-pack.js'));
    assert.equal(pack.NEON_2027_FIREWORK_SPECS.length, 20, 'must export exactly 20 fireworks neon presets');
    assert.ok(pack.NEON_2027_WORD_SPECS.length >= 60, 'total 2027 neon word pack must be >= 60');
    assert.ok(pack.NEON_2027_INTRO_PRESET_SPECS.length >= 20, 'total flagship neon openers must be >= 20');

    const scenes = new Set();
    let dualFwCount = 0;
    let lanternCount = 0;
    let candleCount = 0;

    for (let i = 0; i < 20; i++) {
        const spec = pack.NEON_2027_FIREWORK_SPECS[i];
        const expectedPrefix = `neon2027_${41 + i}_fw_`;
        assert.ok(spec.id.startsWith(expectedPrefix), `firework spec ${i + 1} (${spec.id}) must start with ${expectedPrefix}`);
        assert.ok(spec.fireworkScene, `${spec.id} must define fireworkScene`);
        scenes.add(spec.fireworkScene);
        if (spec.dualStage) dualFwCount += 1;
        if (spec.fireworkScene === 'lantern_gala') lanternCount += 1;
        if (spec.fireworkScene === 'candle_bokeh') candleCount += 1;
    }

    assert.equal(scenes.size, 9, `must cover all 9 distinct photorealistic firework scenes, got ${Array.from(scenes).join(', ')}`);
    assert.ok(scenes.has('fb_real_sky'), 'must include FB Reel 1038144898816165 sky fireworks homage');
    assert.equal(dualFwCount, 6, 'must include 6 dual-stage Goodbye 2026 -> Hello 2027 fireworks designs');
    assert.ok(lanternCount >= 3, 'must include >= 3 glowing red lantern + fireworks scenes');
    assert.ok(candleCount >= 3, 'must include >= 3 warm candlelight bokeh + fireworks scenes');

    // All 8 v4.9.16 fireworks openers must be present in NEON_2027_INTRO_PRESET_SPECS
    const fwOpeners = pack.NEON_2027_INTRO_PRESET_SPECS.filter((it) => it && it.spec && Boolean(it.spec.fireworkScene) && it.spec.packTier !== 'jan_diamond_2027');
    assert.equal(fwOpeners.length, 8, 'must include all 8 v4.9.16 fireworks-backdrop openers');
});

test('v4.9.16: All 20 fireworks neon presets register with isFireworkNeon2027=true and render balanced optical trails + word-reveal + openers', () => {
    const sb = loadRuntime();
    const catalog = Array.from(sb.window.HOLIDAY_ICON_CATALOG || []);
    const drawIcon = sb.window.drawHolidayStickerIcon;
    const O = sb.ReelsOverlay;

    const fwEntries = catalog.filter((it) => it && it.isFireworkNeon2027);
    assert.equal(fwEntries.length, 20, 'all 20 fireworks neon presets must register with isFireworkNeon2027=true');

    for (const entry of fwEntries) {
        assert.equal(entry.isNeon2027PackIcon, true, `${entry.id} must have isNeon2027PackIcon=true`);
        assert.equal(entry.alsoInNye2027, true, `${entry.id} must appear in 2027 NYE tab`);

        for (const [phase, opts] of [
            ['early_word_reveal', { time: 0.25 }],
            ['peak_bloom', { time: 1.65 }],
            ['falling_ember_rain', { time: 2.85 }],
            ['thumb_clipped', { time: 0, thumbnail: true }],
            ['custom_override', { time: 2.6, lead: 'Happy', tail: '2027', glowColor: '#FDE047', tailColor: '#EF4444' }],
        ]) {
            const ctx = makeMockCtx();
            const ok = drawIcon(ctx, entry.id, 540, 420, 420, opts);
            assert.equal(ok, true, `${entry.id} (${phase}) must render successfully`);
            const stats = ctx._getStats();
            assert.equal(stats.saveDepth, 0, `${entry.id} (${phase}) unbalanced save/restore: ${stats.saveDepth}`);
            assert.ok(stats.ops.some((op) => op === 'stroke'), `${entry.id} (${phase}) must draw optical firework filaments`);
            assert.ok(
                stats.ops.some((op) => op.startsWith('fillText:') || op.startsWith('strokeText:')),
                `${entry.id} (${phase}) must render visible neon typography`
            );
            if (phase === 'thumb_clipped') {
                assert.ok(stats.ops.includes('clip'), `${entry.id} thumbnail must clip wide sky fireworks inside card`);
            }
        }
    }

    // Verify FB Reel homage (#47) renders all 3 lines (Hello / JANUARY 2027 / New Chapter Begins)
    const fbCtx = makeMockCtx();
    drawIcon(fbCtx, 'neon2027_47_fw_fb_sky_january_2027', 540, 420, 420, { time: 1.6 });
    const fbOps = fbCtx._getStats().ops;
    assert.ok(fbOps.some((op) => op.includes('Hello')), '#47 must draw Hello');
    assert.ok(fbOps.some((op) => op.includes('JANUARY 2027')), '#47 must draw JANUARY 2027');
    assert.ok(fbOps.some((op) => op.replace(/\u200A/g, '').includes('New Chapter Begins')), '#47 must draw New Chapter Begins');

    // Verify all 8 new flagship fireworks openers render through ReelsOverlay.drawOverlay
    const top8Openers = sb.window.NEON_2027_INTRO_PRESET_SPECS.slice(0, 8);
    for (const item of top8Openers) {
        const ov = O.createIntroCountdownOverlay({ intro_style: item.id });
        assert.equal(ov.intro_layout, 'neon_2027_pack', `${item.id} must resolve intro_layout=neon_2027_pack`);
        const ctx = makeMockCtx();
        O.drawOverlay(ctx, ov, 2.2, 1080, 1920);
        const stats = ctx._getStats();
        assert.equal(stats.saveDepth, 0, `opener ${item.id} unbalanced save/restore`);
        assert.ok(stats.ops.some((op) => op.startsWith('fillText:') || op.startsWith('strokeText:')), `opener ${item.id} must draw neon text`);
    }

    // Verify top pinning in both Sticker Panel and Effect Drawer
    const panelSrc = fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8');
    assert.ok(panelSrc.includes('item.isFireworkNeon2027'), 'reels-overlay-panel.js must pin isFireworkNeon2027 at top');
    const drawerSrc = fs.readFileSync(path.join(ROOT, 'src/reels-effect-drawer.js'), 'utf8');
    assert.ok(drawerSrc.includes('item.isFireworkNeon2027'), 'reels-effect-drawer.js must pin isFireworkNeon2027 at top');
});

test('v4.9.16: Version consistency across package.json, package-lock.json, and src/index.html', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const indexHtml = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const m = indexHtml.match(/id="app-version-display"[^>]*>\s*v?(\d+\.\d+\.\d+)\s*</);

    assert.ok(m, 'src/index.html must contain #app-version-display');
    assert.equal(pkg.version, lock.version);
    assert.equal(pkg.version, lock.packages[''].version);
    assert.equal(pkg.version, m[1]);
    const [maj, min, pat] = pkg.version.split('.').map(Number);
    const cmp = (maj - 4) * 10000 + (min - 9) * 100 + (pat - 16);
    assert.ok(cmp >= 0, `version must be >= 4.9.16, got ${pkg.version}`);
});
