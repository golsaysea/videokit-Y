const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function makeMockCtx() {
    const ops = [];
    let saveDepth = 0;
    let maxDepth = 0;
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
        save() { saveDepth += 1; if (saveDepth > maxDepth) maxDepth = saveDepth; ops.push('save'); },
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
        clip() {},
        fill() { ops.push('fill'); },
        stroke() { ops.push('stroke'); },
        fillRect() { ops.push('fillRect'); },
        strokeRect() { ops.push('strokeRect'); },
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
        _getStats() { return { ops, saveDepth, maxDepth }; },
    };
    return ctx;
}

function loadNeonPackRuntime() {
    const sandbox = {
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
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    sandbox.self = sandbox;
    vm.createContext(sandbox);

    const files = [
        'src/reels-2027-neon-word-pack.js',
        'src/reels-canvas-renderer.js',
        'src/reels-overlay.js',
    ];
    for (const rel of files) {
        const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        vm.runInContext(code, sandbox, { filename: rel });
    }
    return sandbox;
}

test('v4.9.15: 2027 Neon Word Pack exports exactly 40 unique curated presets covering Goodbye 2026 -> Hello 2027 / Hello 2027 / New Year 2027', () => {
    const pack = require(path.join(ROOT, 'src/reels-2027-neon-word-pack.js'));
    assert.ok(Array.isArray(pack.NEON_2027_WORD_SPECS), 'NEON_2027_WORD_SPECS should be an array');
    assert.ok(pack.NEON_2027_WORD_SPECS.length >= 40, 'must provide at least the original 40 neon word presets');

    const ids = new Set();
    const engines = new Set();
    let dualStageCount = 0;
    let goodbyeHelloCount = 0;
    let hello2027Count = 0;
    let newYear2027Count = 0;

    for (let i = 0; i < pack.NEON_2027_WORD_SPECS.length; i++) {
        const spec = pack.NEON_2027_WORD_SPECS[i];
        const expectedPrefix = `neon2027_${String(i + 1).padStart(2, '0')}_`;
        assert.ok(spec.id.startsWith(expectedPrefix), `spec ${i + 1} id ${spec.id} must start with ${expectedPrefix}`);
        assert.ok(!ids.has(spec.id), `duplicate preset id: ${spec.id}`);
        ids.add(spec.id);
        assert.ok(spec.label && spec.label.length >= 6, `spec ${spec.id} needs descriptive label`);
        assert.ok(spec.glow && spec.glow.startsWith('#'), `spec ${spec.id} needs valid hex glow`);
        assert.ok(spec.tailGlow && spec.tailGlow.startsWith('#'), `spec ${spec.id} needs valid hex tailGlow`);
        engines.add(spec.engine);

        if (spec.dualStage) {
            dualStageCount += 1;
            assert.ok(spec.stage1Tail && spec.tail, `dualStage spec ${spec.id} needs stage1Tail and tail`);
        }
        const combined = `${spec.stage1Lead || ''} ${spec.stage1Tail || ''} ${spec.lead || ''} ${spec.tail || ''}`.toLowerCase();
        if (combined.includes('goodbye') && combined.includes('2026') && combined.includes('2027')) goodbyeHelloCount += 1;
        if (spec.subGroup === 'Hello 2027') hello2027Count += 1;
        if (spec.subGroup === 'New Year 2027') newYear2027Count += 1;
    }

    assert.ok(dualStageCount >= 14, `expected >= 14 dual-stage 2026->2027 transitions, got ${dualStageCount}`);
    assert.ok(goodbyeHelloCount >= 12, `expected >= 12 Goodbye 2026 -> 2027 specs, got ${goodbyeHelloCount}`);
    assert.equal(hello2027Count, 10, 'expected 10 Hello 2027 specs');
    assert.equal(newYear2027Count, 10, 'expected 10 New Year 2027 specs');
    assert.ok(engines.size >= 8, `expected rich optical diversity (>=8 engines), got ${engines.size}`);
    assert.ok(pack.NEON_2027_INTRO_PRESET_SPECS.length >= 12, 'expected >= 12 flagship neon openers');
    assert.ok(pack.NEON_2027_QUICK_PHRASES.length >= 8, 'expected >= 8 one-click 2027 quick phrases');
});

test('v4.9.15: All 40 presets register cleanly into ReelsCanvasRenderer & render balanced save/restore across all animation stages', () => {
    const sb = loadNeonPackRuntime();
    const catalog = sb.window.HOLIDAY_ICON_CATALOG;
    const iconMap = sb.window.HOLIDAY_ICON_MAP;
    const drawIcon = sb.window.drawHolidayStickerIcon;
    assert.ok(catalog && catalog.length > 0, 'window.HOLIDAY_ICON_CATALOG must load');
    assert.equal(typeof drawIcon, 'function', 'window.drawHolidayStickerIcon must be exposed');

    const neon2027Entries = Array.from(catalog).filter((it) => it && it.isNeon2027PackIcon);
    assert.ok(neon2027Entries.length >= 40, 'all 40+ neon2027 specs must register into HOLIDAY_ICON_CATALOG');

    for (const entry of neon2027Entries) {
        assert.equal(entry.category, '2027跨年霓虹字', `${entry.id} category mismatch`);
        assert.equal(entry.isNeonWordIcon, true, `${entry.id} must have isNeonWordIcon=true`);
        assert.equal(entry.alsoInNye2027, true, `${entry.id} must appear in 2027 NYE filter`);
        if (iconMap) assert.ok(iconMap[entry.id], `${entry.id} must exist in HOLIDAY_ICON_MAP`);

        // Render Stage 1 (t=0.6s), Transition Burst (t=1.95s), Stage 2 (t=2.9s), Thumbnail, and Custom Phrase Override
        for (const [label, extra] of [
            ['stage1', { time: 0.6 }],
            ['transition', { time: 1.95 }],
            ['stage2', { time: 2.9 }],
            ['thumb', { time: 0, thumbnail: true }],
            ['custom_text', { time: 2.8, lead: 'Bye 2026', tail: 'Welcome 2027', glowColor: '#38BDF8', tailColor: '#FDE047' }],
        ]) {
            const ctx = makeMockCtx();
            const ok = drawIcon(ctx, entry.id, 540, 420, 420, extra);
            assert.equal(ok, true, `${entry.id} (${label}) drawHolidayStickerIcon must return true`);
            const stats = ctx._getStats();
            assert.equal(stats.saveDepth, 0, `${entry.id} (${label}) unbalanced ctx.save/restore: depth=${stats.saveDepth}`);
            assert.ok(
                stats.ops.some((op) => op.startsWith('fillText:') || op.startsWith('strokeText:')),
                `${entry.id} (${label}) should draw visible neon text`
            );
        }
    }

    // Dual-stage transition check: t=0.6 draws Goodbye/2026, t=2.9 draws Hello/2027
    const ctxS1 = makeMockCtx();
    drawIcon(ctxS1, 'neon2027_01_goodbye_hello_bulb', 540, 420, 420, { time: 0.6 });
    assert.ok(ctxS1._getStats().ops.some((op) => op.includes('Goodbye')), 'Stage 1 should render Goodbye');
    assert.ok(ctxS1._getStats().ops.some((op) => op.includes('2026')), 'Stage 1 should render 2026');

    const ctxS2 = makeMockCtx();
    drawIcon(ctxS2, 'neon2027_01_goodbye_hello_bulb', 540, 420, 420, { time: 2.9 });
    assert.ok(ctxS2._getStats().ops.some((op) => op.includes('Hello')), 'Stage 2 should render Hello');
    assert.ok(ctxS2._getStats().ops.some((op) => op.includes('2027')), 'Stage 2 should render 2027');
});

test('v4.9.15: 12 flagship openers, 8 quick phrases, sticker defaults, and UI panel/drawer pinning are wired', () => {
    const sb = loadNeonPackRuntime();
    const O = sb.ReelsOverlay;
    assert.ok(O, 'ReelsOverlay must load');

    // Quick phrases prepended
    const quickLabels = Array.from(O.UNIVERSAL_HOLIDAY_PHRASES || []).map((p) => p.label);
    assert.ok(quickLabels.some((l) => l.includes('Goodbye 2026') && l.includes('Hello 2027')), 'Quick phrases must include Goodbye 2026 -> Hello 2027');
    assert.ok(quickLabels.some((l) => l.includes('New Year 2027')), 'Quick phrases must include New Year 2027');

    // 12 flagship neon2027 openers registered in INTRO_COUNTDOWN_PRESETS & render cleanly
    const introMap = O.INTRO_COUNTDOWN_PRESETS || {};
    const introPresets = Object.entries(introMap)
        .filter(([, p]) => p && p.intro_layout === 'neon_2027_pack')
        .map(([id, p]) => Object.assign({ id }, p));
    assert.ok(introPresets.length >= 12, 'all 12+ flagship neon2027 openers must register in INTRO_COUNTDOWN_PRESETS');

    for (const preset of introPresets) {
        assert.equal(preset.intro_category, 'neon_digit', `${preset.id} must be in neon_digit category`);
        assert.equal(preset.intro_is_new, true, `${preset.id} should be marked intro_is_new`);
        const ov = O.createIntroCountdownOverlay({ intro_style: preset.id });
        assert.equal(ov.type, 'intro_countdown', `${preset.id} overlay type must be intro_countdown`);
        assert.equal(ov.intro_layout, 'neon_2027_pack', `${preset.id} overlay must resolve intro_layout=neon_2027_pack`);
        const ctx = makeMockCtx();
        O.drawOverlay(ctx, ov, 2.4, 1080, 1920);
        const stats = ctx._getStats();
        assert.equal(stats.saveDepth, 0, `intro ${preset.id} unbalanced save/restore`);
        assert.ok(stats.ops.some((op) => op.startsWith('fillText:') || op.startsWith('strokeText:')), `intro ${preset.id} should render neon text`);
    }

    // createStickerOverlay defaults for neon2027_
    const stickerOv = O.createStickerOverlay({ sticker_kind: 'neon2027_01_goodbye_hello_bulb' });
    assert.equal(stickerOv.w, 520, 'neon2027 sticker default width should be 520');
    assert.equal(stickerOv.sticker_shadow, false, 'neon2027 sticker must not add muddy dark drop shadow');
    assert.equal(stickerOv.cta_loop_anim, 'float', 'neon2027 sticker should float gently by default');

    // Verify script tag order in index.html & pinning in panel + effect drawer
    const indexHtml = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const packIdx = indexHtml.indexOf('reels-2027-neon-word-pack.js');
    const rendererIdx = indexHtml.indexOf('reels-canvas-renderer.js');
    assert.ok(packIdx > 0 && rendererIdx > packIdx, 'reels-2027-neon-word-pack.js must load before reels-canvas-renderer.js in src/index.html');

    const panelSrc = fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8');
    assert.ok(panelSrc.includes('isNeon2027PackIcon') && panelSrc.includes('2027跨年霓虹字'), 'reels-overlay-panel.js must classify and pin 2027跨年霓虹字');
    assert.ok(panelSrc.includes('neon_2027_pack'), 'reels-overlay-panel.js must support neon_2027_pack intro layout');

    const drawerSrc = fs.readFileSync(path.join(ROOT, 'src/reels-effect-drawer.js'), 'utf8');
    assert.ok(drawerSrc.includes('isNeon2027PackIcon') && drawerSrc.includes('2027跨年霓虹字'), 'reels-effect-drawer.js must pin 2027跨年霓虹字 at top');

    // Verify Electron WYSIWYG / parallel shadow export workers also load reels-2027-neon-word-pack.js
    const mainJs = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    assert.ok(mainJs.includes('reels-2027-neon-word-pack.js'), 'electron/main.js must load reels-2027-neon-word-pack.js for WYSIWYG export');
    const rawVideoJs = fs.readFileSync(path.join(ROOT, 'electron/services/ffmpeg-rawvideo.js'), 'utf8');
    assert.ok(rawVideoJs.includes('reels-2027-neon-word-pack.js'), 'electron/services/ffmpeg-rawvideo.js must wire neon2027WordPack');
    const shadowHtml = fs.readFileSync(path.join(ROOT, 'electron/shadow-renderer.html'), 'utf8');
    assert.ok(shadowHtml.includes('scriptPaths.neon2027WordPack'), 'electron/shadow-renderer.html must load scriptPaths.neon2027WordPack');
});

test('v4.9.15: Version consistency across package.json, package-lock.json, and src/index.html', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const indexHtml = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const m = indexHtml.match(/id="app-version-display"[^>]*>\s*v?(\d+\.\d+\.\d+)\s*</);

    assert.ok(m, 'src/index.html must contain #app-version-display');
    assert.equal(pkg.version, lock.version, 'package.json and package-lock.json root version must match');
    assert.equal(pkg.version, lock.packages[''].version, 'package-lock.json packages[""].version must match');
    assert.equal(pkg.version, m[1], 'src/index.html #app-version-display must match package.json');

    const [maj, min, pat] = pkg.version.split('.').map(Number);
    const cmp = (maj - 4) * 10000 + (min - 9) * 100 + (pat - 15);
    assert.ok(cmp >= 0, `version must be >= 4.9.15, got ${pkg.version}`);
});
