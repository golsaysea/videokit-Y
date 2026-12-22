const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function makeRecordingCtx() {
    const ops = [];
    const nans = [];
    let saveDepth = 0;
    const rec = (name, args) => {
        for (const a of args) {
            if (typeof a === 'number' && !Number.isFinite(a)) nans.push({ name, args });
        }
        ops.push([name, ...args.map(a => (typeof a === 'number' ? Math.round(a * 100) / 100 : typeof a))]);
    };
    const grad = () => ({ addColorStop(off, col) { ops.push(['stop', Math.round(Number(off) * 100) / 100, String(col)]); } });
    return {
        ops,
        nans,
        get saveDepth() { return saveDepth; },
        canvas: { width: 1080, height: 1920 },
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        fillStyle: '#000',
        strokeStyle: '#000',
        lineWidth: 1,
        lineCap: 'round',
        lineJoin: 'round',
        font: 'bold 40px sans-serif',
        textAlign: 'center',
        textBaseline: 'middle',
        shadowColor: 'transparent',
        shadowBlur: 0,
        shadowOffsetX: 0,
        shadowOffsetY: 0,
        filter: 'none',
        save() { saveDepth++; ops.push(['save']); },
        restore() { saveDepth--; ops.push(['restore']); },
        translate(...a) { rec('translate', a); },
        rotate(...a) { rec('rotate', a); },
        scale(...a) { rec('scale', a); },
        beginPath() { ops.push(['beginPath']); },
        closePath() { ops.push(['closePath']); },
        clip() { ops.push(['clip']); },
        rect(...a) { rec('rect', a); },
        roundRect(...a) { rec('roundRect', a); },
        moveTo(...a) { rec('moveTo', a); },
        lineTo(...a) { rec('lineTo', a); },
        arc(...a) { rec('arc', a); },
        quadraticCurveTo(...a) { rec('quadraticCurveTo', a); },
        fill() { ops.push(['fill']); },
        stroke() { ops.push(['stroke']); },
        fillRect(...a) { rec('fillRect', a); },
        strokeRect(...a) { rec('strokeRect', a); },
        fillText(...a) { rec('fillText', a); },
        strokeText(...a) { rec('strokeText', a); },
        measureText(t) { return { width: String(t || '').length * 20 }; },
        drawImage(...a) { rec('drawImage', a.slice(1)); },
        createLinearGradient(...a) { rec('createLinearGradient', a); return grad(); },
        createRadialGradient(...a) { rec('createRadialGradient', a); return grad(); },
    };
}

function makeSandbox() {
    const sb = {
        console: { log() {}, warn() {}, error() {} },
        Math, Number, String, Boolean, Array, Object, Set, Map, Date, Promise, RegExp, JSON,
        setTimeout: () => 0,
        clearTimeout: () => {},
        document: {
            getElementById: () => null,
            head: { appendChild() {} },
            createElement: () => ({ style: {}, getContext: () => null }),
        },
        require,
        module: { exports: {} },
        window: {},
    };
    sb.window = sb;
    for (const rel of [
        'src/reels-intro-assets.js',
        'src/reels-intro-audio.js',
        'src/reels-xmas-ae-intros.js',
        'src/reels-xmas-viral-pack.js',
        'src/reels-capcut-pro-intros.js',
        'src/reels-overlay.js',
    ]) {
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb);
    }
    return sb;
}

test('All 14 CapCut & IG Pro intros register in INTRO_COUNTDOWN_PRESETS and pair to valid bundled CC0 audio tracks', () => {
    const sb = makeSandbox();
    const mod = sb.ReelsCapcutProIntros;
    const RO = sb.ReelsOverlay;
    const RIA = sb.ReelsIntroAudio || require('../src/reels-intro-audio.js');

    const ids = Object.keys(mod.CAPCUT_PRO_INTRO_PRESETS);
    assert.equal(ids.length, 14);

    for (const id of ids) {
        const preset = RO.INTRO_COUNTDOWN_PRESETS[id];
        assert.ok(preset, `Missing ${id} in INTRO_COUNTDOWN_PRESETS`);
        assert.equal(preset.intro_category, 'capcut_pro');
        assert.equal(preset.intro_layout, 'capcut_pro_motion');
        assert.equal(preset.intro_is_new, true);
        const audioId = RIA.resolveIntroAudioPresetId(preset);
        assert.ok(RIA.INTRO_AUDIO_TRACK_MAP[audioId], `${id} must map to a valid bundled CC0 track, got ${audioId}`);
    }
});

test('All 10 CapCut Pro intros render balanced finite geometry across early, mid, late, and custom-text frames', () => {
    const sb = makeSandbox();
    const RO = sb.ReelsOverlay;
    const ids = Object.keys(sb.ReelsCapcutProIntros.CAPCUT_PRO_INTRO_PRESETS);

    for (const id of ids) {
        const ov = RO.createIntroCountdownOverlay({
            intro_style: id,
            intro_top_text: 'CUSTOM HEADER',
            intro_center_text: 'AMEN',
            intro_bottom_text: 'now',
        });
        const dur = Number(ov.end || 2.0);
        const ctxEarly = makeRecordingCtx();
        const ctxMid = makeRecordingCtx();
        const ctxLate = makeRecordingCtx();
        const ctxSnap = makeRecordingCtx();

        RO.drawOverlay(ctxSnap, ov, 0, 1080, 1920);
        RO.drawOverlay(ctxEarly, ov, dur * 0.12, 1080, 1920);
        RO.drawOverlay(ctxMid, ov, dur * 0.48, 1080, 1920);
        RO.drawOverlay(ctxLate, ov, dur * 0.84, 1080, 1920);

        for (const [tag, ctx] of [['snap', ctxSnap], ['early', ctxEarly], ['mid', ctxMid], ['late', ctxLate]]) {
            assert.equal(ctx.saveDepth, 0, `${id} (${tag}) unbalanced save/restore: ${ctx.saveDepth}`);
            assert.equal(ctx.nans.length, 0, `${id} (${tag}) produced NaN/Infinity: ${JSON.stringify(ctx.nans)}`);
            assert.ok(ctx.ops.length > 4, `${id} (${tag}) emitted too few draw ops`);
        }
        assert.notDeepEqual(ctxEarly.ops, ctxMid.ops, `${id} must animate between early and mid`);
    }
});

test('CapCut Pro intros are wired into index.html, package.json, drawer, panel, and Electron export workers', () => {
    const checks = [
        ['src/index.html', 'reels-capcut-pro-intros.js'],
        ['package.json', 'src/reels-capcut-pro-intros.js'],
        ['electron/services/ffmpeg-rawvideo.js', 'reels-capcut-pro-intros.js'],
        ['electron/shadow-renderer.html', 'scriptPaths.capcutProIntros'],
        ['src/reels-effect-drawer.js', "'capcut_pro'"],
        ['src/reels-overlay-panel.js', "'capcut_pro'"],
    ];
    for (const [rel, needle] of checks) {
        const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        assert.ok(txt.includes(needle), `${rel} must contain ${needle}`);
    }
    const mainJs = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    assert.equal((mainJs.match(/reels-capcut-pro-intros\.js/g) || []).length, 2, 'electron/main.js must load CapCut Pro intros in both worker arrays');
});

test('Standalone IG 2026->2027 odometer date sticker (story_nye_2026_2027_odometer) registers and renders cleanly', () => {
    const sb = {
        console: { log() {}, warn() {}, error() {} },
        Math, Number, String, Boolean, Array, Object, Set, Map, Date, RegExp, JSON,
        window: {},
    };
    sb.window = sb;
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-story-stickers.js'), 'utf8'), sb);
    const spec = sb.STORY_ANIM_STICKER_MAP['story_nye_2026_2027_odometer'];
    assert.ok(spec, 'Missing story_nye_2026_2027_odometer in STORY_ANIM_STICKER_MAP');
    assert.equal(spec.supportsFromTo, true);
    assert.equal(spec.alsoInNye2027, true);

    for (const opts of [
        { thumbnail: true, time: 0 },
        { time: 0.2 },
        { time: 1.8 },
        { time: 3.6 },
        { time: 2.0, from: '2025', to: '2026' },
    ]) {
        const ctx = makeRecordingCtx();
        const drawn = sb.drawStoryAnimatedSticker(ctx, 'story_nye_2026_2027_odometer', opts.time, opts);
        assert.equal(drawn, true);
        assert.equal(ctx.saveDepth, 0, `Unbalanced save/restore for ${JSON.stringify(opts)}`);
        assert.equal(ctx.nans.length, 0, `NaN produced for ${JSON.stringify(opts)}`);
        assert.ok(ctx.ops.length > 8, `Too few draw ops for ${JSON.stringify(opts)}`);
    }
});
