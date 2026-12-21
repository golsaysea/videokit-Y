'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function createSandbox(extraWindow = {}) {
    const win = {
        addEventListener() {},
        devicePixelRatio: 1,
        ...extraWindow,
    };
    const sandbox = {
        window: win,
        self: win,
        globalThis: win,
        document: {
            createElement: () => ({ getContext: () => null }),
        },
        console,
        Math,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Set,
        Map,
        Date,
        RegExp,
        JSON,
        parseFloat,
        parseInt,
        isFinite,
        isNaN,
        Image: class MockImage {
            constructor() { this.complete = false; this.naturalWidth = 0; }
            set src(v) { this._src = v; }
        },
    };
    sandbox.window.window = sandbox.window;
    vm.createContext(sandbox);
    return sandbox;
}

function loadScript(relPath, sandbox) {
    const absPath = path.join(ROOT, relPath);
    const code = fs.readFileSync(absPath, 'utf8');
    vm.runInContext(code, sandbox, { filename: absPath });
    return sandbox;
}

function createTrackingCtx() {
    const state = {
        saves: 0,
        restores: 0,
        ops: 0,
        fillCalls: 0,
        rectCalls: 0,
        drawnTexts: [],
        nonFiniteErrors: [],
    };
    const checkNums = (opName, vals) => {
        for (let i = 0; i < vals.length; i++) {
            const v = vals[i];
            if (typeof v === 'number' && !Number.isFinite(v)) {
                state.nonFiniteErrors.push(`${opName}[${i}]=${v}`);
            }
        }
    };
    const mockGrad = { addColorStop() {} };
    const ctx = {
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        font: '400 40px "Cinzel"',
        fillStyle: '#FFFFFF',
        strokeStyle: '#000000',
        lineWidth: 1,
        lineCap: 'butt',
        lineJoin: 'miter',
        textAlign: 'center',
        textBaseline: 'middle',
        shadowColor: 'transparent',
        shadowBlur: 0,
        shadowOffsetX: 0,
        shadowOffsetY: 0,
        save() { state.saves++; },
        restore() { state.restores++; },
        beginPath() {},
        closePath() {},
        clip() {},
        setLineDash() {},
        translate(x, y) { checkNums('translate', [x, y]); },
        rotate(a) { checkNums('rotate', [a]); },
        scale(sx, sy) { checkNums('scale', [sx, sy]); },
        moveTo(x, y) { checkNums('moveTo', [x, y]); },
        lineTo(x, y) { checkNums('lineTo', [x, y]); },
        quadraticCurveTo(cx, cy, x, y) { checkNums('quadraticCurveTo', [cx, cy, x, y]); },
        bezierCurveTo(c1x, c1y, c2x, c2y, x, y) { checkNums('bezierCurveTo', [c1x, c1y, c2x, c2y, x, y]); },
        arc(cx, cy, r, a0, a1) { checkNums('arc', [cx, cy, r, a0, a1]); state.ops++; },
        ellipse(cx, cy, rx, ry, rot, a0, a1) { checkNums('ellipse', [cx, cy, rx, ry, rot, a0, a1]); state.ops++; },
        rect(x, y, w, h) { checkNums('rect', [x, y, w, h]); },
        roundRect(x, y, w, h, r) { checkNums('roundRect', [x, y, w, h, typeof r === 'number' ? r : 0]); },
        fill() { state.fillCalls++; state.ops++; },
        stroke() { state.ops++; },
        fillRect(x, y, w, h) { checkNums('fillRect', [x, y, w, h]); state.rectCalls++; state.ops++; },
        strokeRect(x, y, w, h) { checkNums('strokeRect', [x, y, w, h]); state.ops++; },
        fillText(txt, x, y) {
            checkNums('fillText', [x, y]);
            state.drawnTexts.push(String(txt));
            state.ops++;
        },
        strokeText(txt, x, y) {
            checkNums('strokeText', [x, y]);
            state.ops++;
        },
        createLinearGradient(x0, y0, x1, y1) {
            checkNums('createLinearGradient', [x0, y0, x1, y1]);
            return mockGrad;
        },
        createRadialGradient(x0, y0, r0, x1, y1, r1) {
            checkNums('createRadialGradient', [x0, y0, r0, x1, y1, r1]);
            return mockGrad;
        },
        measureText: (txt) => ({ width: String(txt || '').length * 14 }),
    };
    return { ctx, state };
}

test('100 Christmas AE intro presets: exact count, unique IDs/names, valid engines/icons/audio', () => {
    const sandbox = createSandbox();
    loadScript('src/reels-intro-audio.js', sandbox);
    loadScript('src/reels-style-engine.js', sandbox);
    loadScript('src/reels-xmas-ae-intros.js', sandbox);
    loadScript('src/reels-overlay.js', sandbox);
    loadScript('src/reels-canvas-renderer.js', sandbox);

    const RO = sandbox.window.ReelsOverlay;
    const RIA = sandbox.window.ReelsIntroAudio || require('../src/reels-intro-audio.js');
    const AE = sandbox.window.ReelsXmasAeIntros;
    const iconCatalog = sandbox.window.HOLIDAY_ICON_CATALOG || [];
    const iconIds = new Set(iconCatalog.map(it => it && (it.id || it.kind)).filter(Boolean));

    assert.ok(AE && Array.isArray(AE.RAW_AE_XMAS_SPECS), 'ReelsXmasAeIntros must expose RAW_AE_XMAS_SPECS');
    assert.equal(AE.RAW_AE_XMAS_SPECS.length, 100, 'Must define exactly 100 AE Christmas intro specs');

    const aePresets = Object.values(RO.INTRO_COUNTDOWN_PRESETS).filter(p => p && p.intro_category === 'xmas_ae');
    assert.equal(aePresets.length, 100, 'ReelsOverlay must register all 100 xmas_ae presets');

    const visibleIntros = Object.values(RO.INTRO_COUNTDOWN_PRESETS).filter(p => p && !p.hiddenFromIntroPicker);
    assert.equal(visibleIntros.length, 329, 'Visible intro count must be 329 (225 existing + 100 AE Christmas + 4 envelope card intros)');

    const seenIds = new Set();
    const seenNames = new Set();
    const engineCounts = {};

    for (const preset of aePresets) {
        assert.ok(preset.id.startsWith('xmas_ae_'), `Unexpected ID prefix: ${preset.id}`);
        assert.ok(!seenIds.has(preset.id), `Duplicate ID: ${preset.id}`);
        seenIds.add(preset.id);

        assert.ok(!seenNames.has(preset.name), `Duplicate display name: ${preset.name}`);
        seenNames.add(preset.name);

        assert.equal(preset.intro_layout, 'xmas_ae_motion');
        assert.equal(preset.intro_category, 'xmas_ae');
        assert.equal(preset.intro_is_new, true);
        assert.ok(preset.duration >= 2.4 && preset.duration <= 4.0, `Unexpected duration on ${preset.id}: ${preset.duration}`);

        const spec = AE.XMAS_AE_SPEC_MAP[preset.id];
        assert.ok(spec, `Missing XMAS_AE_SPEC_MAP entry for ${preset.id}`);
        engineCounts[spec.engine] = (engineCounts[spec.engine] || 0) + 1;

        assert.ok(iconIds.has(spec.iconId), `Preset ${preset.id} references unknown iconId "${spec.iconId}"`);

        const created = RO.createIntroCountdownOverlay({ intro_style: preset.id });
        assert.equal(created.intro_layout, 'xmas_ae_motion');
        assert.ok(created.intro_audio_preset && created.intro_audio_preset !== 'none', `Missing audio on ${preset.id}`);
        assert.ok(RIA.getIntroAudioTrackMeta(created.intro_audio_preset), `Invalid audio track "${created.intro_audio_preset}" on ${preset.id}`);
        assert.equal(RIA.getDefaultIntroAudioForPreset(preset), created.intro_audio_preset);
    }

    assert.equal(Object.keys(engineCounts).length, 10, 'Must cover 10 distinct AE compositing engines');
    for (const [eng, cnt] of Object.entries(engineCounts)) {
        assert.equal(cnt, 10, `Engine ${eng} should have exactly 10 choreographies`);
    }
});

test('All 100 Christmas AE intro presets render cleanly across 9:16, 16:9, 1:1 with zero NaNs and balanced state', () => {
    const sandbox = createSandbox();
    loadScript('src/reels-intro-audio.js', sandbox);
    loadScript('src/reels-style-engine.js', sandbox);
    loadScript('src/reels-xmas-ae-intros.js', sandbox);
    loadScript('src/reels-overlay.js', sandbox);
    loadScript('src/reels-canvas-renderer.js', sandbox);

    const RO = sandbox.window.ReelsOverlay;
    const aeIds = Object.keys(sandbox.window.XMAS_AE_INTRO_PRESETS);
    assert.equal(aeIds.length, 100);

    for (const id of aeIds) {
        const pausedOv = RO.createIntroCountdownOverlay({ intro_style: id, _previewPlaying: false });
        const playOv = { ...pausedOv, _previewPlaying: true };
        const dur = Number(playOv.end || 3.0);

        // 1. Paused snapshot at t=0
        {
            const { ctx, state } = createTrackingCtx();
            RO.drawOverlay(ctx, pausedOv, 0.0, 1080, 1920);
            assert.equal(state.saves, state.restores, `Unbalanced save/restore at t=0 paused for ${id}`);
            assert.deepEqual(state.nonFiniteErrors, [], `Non-finite draw values at t=0 for ${id}: ${state.nonFiniteErrors.join(', ')}`);
            assert.ok(state.ops >= 10, `Expected rich AE motion ops (>=10) at paused snapshot for ${id}, got ${state.ops}`);
        }

        // 2. Entry, mid motion, and exit reveal frames
        for (const t of [0.35, dur * 0.45, dur * 0.92]) {
            const { ctx, state } = createTrackingCtx();
            RO.drawOverlay(ctx, playOv, t, 1080, 1920);
            assert.equal(state.saves, state.restores, `Unbalanced save/restore at t=${t} for ${id}`);
            assert.deepEqual(state.nonFiniteErrors, [], `Non-finite draw values at t=${t} for ${id}: ${state.nonFiniteErrors.join(', ')}`);
            assert.ok(state.ops >= 5, `Expected drawing ops at t=${t} for ${id}, got ${state.ops}`);
        }

        // 3. Past end duration draws zero
        {
            const { ctx, state } = createTrackingCtx();
            RO.drawOverlay(ctx, playOv, dur + 0.4, 1080, 1920);
            assert.equal(state.saves, state.restores, `Unbalanced save/restore past end for ${id}`);
            assert.equal(state.ops, 0, `Preset ${id} should draw nothing past end (${dur}s)`);
        }
    }

    // 4. Multi-aspect sanity (16:9 and 1:1) across all 10 engines
    const engineReps = aeIds.filter((_, idx) => idx % 10 === 0);
    assert.equal(engineReps.length, 10);
    for (const id of engineReps) {
        const ov = RO.createIntroCountdownOverlay({ intro_style: id, _previewPlaying: true });
        for (const [w, h] of [[1920, 1080], [1080, 1080]]) {
            const { ctx, state } = createTrackingCtx();
            RO.drawOverlay(ctx, ov, 1.3, w, h);
            assert.equal(state.saves, state.restores, `Unbalanced save/restore at ${w}x${h} for ${id}`);
            assert.deepEqual(state.nonFiniteErrors, [], `Non-finite values at ${w}x${h} for ${id}`);
            assert.ok(state.ops >= 8, `Expected ops >= 8 at ${w}x${h} for ${id}`);
        }
    }
});

test('Wiring across index.html, electron/main.js, package.json, drawer, panel, render-plan, batch-table, and AI services', () => {
    const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const idxAe = html.indexOf('reels-xmas-ae-intros.js');
    const idxOv = html.indexOf('reels-overlay.js');
    assert.ok(idxAe > 0 && idxOv > idxAe, 'index.html must load reels-xmas-ae-intros.js before reels-overlay.js');

    const mainJs = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    const aeMatches = mainJs.match(/reels-xmas-ae-intros\.js/g) || [];
    assert.equal(aeMatches.length, 2, 'electron/main.js must include reels-xmas-ae-intros.js in both script lists');

    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.ok(pkg.build.files.includes('src/reels-xmas-ae-intros.js'), 'package.json build.files must include src/reels-xmas-ae-intros.js');

    const drawerSrc = fs.readFileSync(path.join(ROOT, 'src/reels-effect-drawer.js'), 'utf8');
    assert.ok(drawerSrc.includes("'xmas_ae'") && drawerSrc.includes("cfg.intro_category === 'xmas_ae'"), 'Effect drawer must include xmas_ae category and Christmas grouping');

    const panelSrc = fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8');
    assert.ok(panelSrc.includes("xmas_ae_motion: '🎬AE圣诞'") && panelSrc.includes("'xmas_ae'"), 'Overlay panel must include xmas_ae_motion badge and xmas_ae category');

    const renderPlanSrc = fs.readFileSync(path.join(ROOT, 'src/reels-render-plan.js'), 'utf8');
    assert.ok(renderPlanSrc.includes("ov.intro_layout === 'xmas_ae_motion'"), 'Render plan must label xmas_ae_motion overlays');

    const batchSrc = fs.readFileSync(path.join(ROOT, 'src/reels-batch-table.js'), 'utf8');
    assert.ok(batchSrc.includes("xmas_ae:"), 'Batch table must label xmas_ae intro category');

    const aiDirSrc = fs.readFileSync(path.join(ROOT, 'electron/services/ai-director.js'), 'utf8');
    assert.ok(aiDirSrc.includes("xmas_ae: '🎬 AE高级圣诞百款片头'") && aiDirSrc.includes("'xmas_ae'"), 'ai-director must expose xmas_ae label and category regex');

    const tableCopilot = fs.readFileSync(path.join(ROOT, 'electron/services/table-copilot.js'), 'utf8');
    assert.ok(tableCopilot.includes("'xmas_ae'"), 'Table copilot must detect xmas_ae category keywords');

    const rrp = require('../src/reels-render-plan.js');
    if (typeof rrp.buildReelsRenderPlan === 'function') {
        const sandbox = createSandbox();
        loadScript('src/reels-intro-audio.js', sandbox);
        loadScript('src/reels-xmas-ae-intros.js', sandbox);
        loadScript('src/reels-overlay.js', sandbox);
        const ov = sandbox.window.ReelsOverlay.createIntroCountdownOverlay({ intro_style: 'xmas_ae_001_vortex_nativity_gold' });
        const plan = rrp.buildReelsRenderPlan({
            duration: 12,
            overlays: [ov],
        });
        const introItem = (plan.overlayItems || []).find(it => it.intro_layout === 'xmas_ae_motion' || String(it.label || '').includes('AE圣诞开场'));
        assert.ok(introItem && String(introItem.label || '').includes('🎬 AE圣诞开场:'), `Render plan must generate AE Christmas intro label, got: ${introItem && introItem.label}`);
    }
});
