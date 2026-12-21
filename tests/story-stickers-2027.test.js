const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const Module = require('node:module');

const ROOT = path.resolve(__dirname, '..');

function loadWorkspaceCopilot() {
    const origLoad = Module._load;
    try {
        Module._load = function patchedLoad(request, parent, isMain) {
            if (request === 'electron') {
                return {
                    ipcMain: { handle() {}, on() {}, removeHandler() {} },
                    app: { getPath: () => os.tmpdir(), isPackaged: false, getAppPath: () => ROOT },
                    BrowserWindow: { getAllWindows: () => [] },
                    safeStorage: { isEncryptionAvailable: () => false, encryptString: s => Buffer.from(s), decryptString: b => b.toString() },
                    shell: { openPath: async () => '' },
                    dialog: {},
                };
            }
            return origLoad.apply(this, arguments);
        };
        return require('../electron/services/workspace-copilot.js');
    } finally {
        Module._load = origLoad;
    }
}

function makeRecordingCtx() {
    let saveDepth = 0;
    const ops = [];
    const texts = [];
    const radialGrads = [];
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
        get saveDepth() { return saveDepth; },
        ops,
        texts,
        radialGrads,
        nans,
        save() { saveDepth++; ops.push('save'); },
        restore() { saveDepth--; ops.push('restore'); },
        scale(x, y) { checkNums([x, y], 'scale'); ops.push(['scale', +x.toFixed(3), +y.toFixed(3)]); },
        rotate(a) { checkNums([a], 'rotate'); ops.push(['rotate', +a.toFixed(3)]); },
        translate(x, y) { checkNums([x, y], 'translate'); ops.push(['translate', +x.toFixed(3), +y.toFixed(3)]); },
        beginPath() { ops.push('beginPath'); },
        closePath() { ops.push('closePath'); },
        moveTo(x, y) { checkNums([x, y], 'moveTo'); ops.push(['moveTo', +x.toFixed(3), +y.toFixed(3)]); },
        lineTo(x, y) { checkNums([x, y], 'lineTo'); ops.push(['lineTo', +x.toFixed(3), +y.toFixed(3)]); },
        bezierCurveTo(a, b, c, d, e, f) { checkNums([a, b, c, d, e, f], 'bezier'); ops.push('bezier'); },
        quadraticCurveTo(a, b, c, d) { checkNums([a, b, c, d], 'quad'); ops.push(['quad', +c.toFixed(3), +d.toFixed(3)]); },
        arc(x, y, r, s, e) { checkNums([x, y, r, s, e], 'arc'); ops.push(['arc', +x.toFixed(3), +y.toFixed(3), +r.toFixed(3)]); },
        ellipse(x, y, rx, ry, rot, s, e) { checkNums([x, y, rx, ry, rot, s, e], 'ellipse'); ops.push(['ellipse', +x.toFixed(3), +y.toFixed(3)]); },
        rect(x, y, w, h) { checkNums([x, y, w, h], 'rect'); ops.push(['rect', +x.toFixed(3), +y.toFixed(3)]); },
        clip() { ops.push('clip'); },
        fill() { ops.push('fill'); },
        stroke() { ops.push('stroke'); },
        fillRect(x, y, w, h) { checkNums([x, y, w, h], 'fillRect'); ops.push(['fillRect', +x.toFixed(3), +y.toFixed(3)]); },
        strokeRect(x, y, w, h) { checkNums([x, y, w, h], 'strokeRect'); ops.push(['strokeRect', +x.toFixed(3), +y.toFixed(3)]); },
        fillText(t, x, y) {
            checkNums([x, y], 'fillText');
            texts.push(String(t));
            ops.push(['fillText', String(t), +x.toFixed(3), +y.toFixed(3)]);
        },
        strokeText(t, x, y) { checkNums([x, y], 'strokeText'); ops.push(['strokeText', String(t)]); },
        drawImage() { ops.push('drawImage'); },
        setLineDash() {},
        createLinearGradient() { return mkGrad(); },
        createRadialGradient(x0, y0, r0, x1, y1, r1) {
            checkNums([x0, y0, r0, x1, y1, r1], 'radialGrad');
            radialGrads.push([+x0.toFixed(3), +y0.toFixed(3), +r1.toFixed(3)]);
            return mkGrad();
        },
        measureText(t) { return { width: String(t || '').length * 10 }; },
        globalAlpha: 1,
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        lineCap: 'round',
        lineJoin: 'round',
        font: '',
        textAlign: 'center',
        textBaseline: 'middle',
    };
    return ctx;
}

function makeSandbox({ withCanva = true, withStoryFirst = true, withPanel = true } = {}) {
    const sb = {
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
        JSON,
        RegExp,
        Error,
        Promise,
        setTimeout,
        clearTimeout,
        Image: class { set src(_v) {} },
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
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-intro-assets.js'), 'utf8'), sb);
    if (withCanva) {
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-xmas-canva-stickers.js'), 'utf8'), sb);
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-xmas-canva-frames.js'), 'utf8'), sb);
    }
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-style-engine.js'), 'utf8'), sb);
    if (withStoryFirst) {
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-story-stickers.js'), 'utf8'), sb);
    }
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-canvas-renderer.js'), 'utf8'), sb);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-overlay.js'), 'utf8'), sb);
    if (withPanel) {
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8'), sb);
    }
    return sb;
}

test('Story stickers 2026-2027 & Christmas animations register cleanly in both load orders without breaking legacy catalog count', () => {
    const storyMod = require('../src/reels-story-stickers.js');
    assert.ok(Array.isArray(storyMod.STORY_ANIM_STICKER_SPECS));
    assert.equal(storyMod.STORY_ANIM_STICKER_SPECS.length, 23);

    // Order A: story module before canvas renderer
    const sbPre = makeSandbox({ withCanva: true, withStoryFirst: true, withPanel: false });
    const idsPre = new Set(sbPre.HOLIDAY_ICON_CATALOG.map(i => i.id));
    for (const s of storyMod.STORY_ANIM_STICKER_SPECS) {
        assert.ok(idsPre.has(s.id), `Missing ${s.id} in HOLIDAY_ICON_CATALOG`);
        assert.equal(sbPre.HOLIDAY_ICON_SET.has(s.id), true, `Missing ${s.id} in HOLIDAY_ICON_SET`);
        assert.equal(sbPre.isImageOrVectorWritingTip(s.id), true, `Missing ${s.id} in writing tip registry`);
    }

    // Order B: legacy load WITHOUT story module or Canva addons keeps exact 291 baseline count (after removing 2 non-Christian stickers)
    const sbLegacy = makeSandbox({ withCanva: false, withStoryFirst: false, withPanel: false });
    assert.equal(sbLegacy.HOLIDAY_ICON_CATALOG.length, 291);

    // Order C: late load AFTER canvas renderer appends 23 idempotently
    const sbPost = makeSandbox({ withCanva: true, withStoryFirst: false, withPanel: false });
    assert.equal(sbPost.HOLIDAY_ICON_CATALOG.length, 391);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-story-stickers.js'), 'utf8'), sbPost);
    assert.equal(sbPost.HOLIDAY_ICON_CATALOG.length, 391 + 23);
    // Calling register twice stays idempotent
    sbPost.registerStoryStickers(sbPost);
    assert.equal(sbPost.HOLIDAY_ICON_CATALOG.length, 391 + 23);
});

test('All 23 story animations render finite balanced geometry and animate distinctively across phases', () => {
    const sb = makeSandbox({ withStoryFirst: true, withPanel: true });
    const storyMod = require('../src/reels-story-stickers.js');

    for (const s of storyMod.STORY_ANIM_STICKER_SPECS) {
        const ctxEarly = makeRecordingCtx();
        const ctxMid = makeRecordingCtx();
        const ctxLate = makeRecordingCtx();
        const ctxThumb = makeRecordingCtx();

        assert.equal(sb.drawHolidayStickerIcon(ctxEarly, s.id, 540, 540, 320, { time: 0.20 }), true, `${s.id} early`);
        assert.equal(sb.drawHolidayStickerIcon(ctxMid, s.id, 540, 540, 320, { time: 1.55 }), true, `${s.id} mid`);
        assert.equal(sb.drawHolidayStickerIcon(ctxLate, s.id, 540, 540, 320, { time: 3.10 }), true, `${s.id} late`);
        assert.equal(sb.drawHolidayStickerIcon(ctxThumb, s.id, 40, 40, 50, { time: 0.42, thumbnail: true }), true, `${s.id} thumb`);

        for (const [label, ctx] of [['early', ctxEarly], ['mid', ctxMid], ['late', ctxLate], ['thumb', ctxThumb]]) {
            assert.equal(ctx.saveDepth, 0, `${s.id} (${label}) unbalanced save/restore: ${ctx.saveDepth}`);
            assert.equal(ctx.nans.length, 0, `${s.id} (${label}) produced non-finite numbers: ${JSON.stringify(ctx.nans)}`);
            assert.ok(ctx.ops.length > 15, `${s.id} (${label}) drew too few ops`);
        }

        assert.notDeepEqual(ctxEarly.ops, ctxMid.ops, `${s.id} must animate between early & mid`);
        assert.notDeepEqual(ctxMid.ops, ctxLate.ops, `${s.id} must animate between mid & late`);
        assert.notDeepEqual(ctxEarly.ops, ctxLate.ops, `${s.id} must transform between early & late`);

        // Classification check: anim_icon + proper holiday themes
        const item = sb.HOLIDAY_ICON_MAP[s.id];
        const cls = sb._classifyStickerCatalogItem(item);
        assert.equal(cls.typeGroup, 'anim_icon', `${s.id} must classify as anim_icon`);
        assert.ok(cls.themes.includes('xmas'), `${s.id} should match xmas theme`);
        if (s.supportsFromTo) {
            assert.ok(cls.themes.includes('nye'), `${s.id} swap icon should match nye theme`);
        }
    }
});

test('Rabbit 6->7 swap & Reindeer bump tree lights prove narrative transformation and custom from/to works', () => {
    const sb = makeSandbox({ withStoryFirst: true, withPanel: true });

    // 1. Rabbit 2026 -> 2027 swap: t=0.20 shows '6' next to '202'; t=3.10 shows '7' next to '202'
    const rabbitBefore = makeRecordingCtx();
    const rabbitAfter = makeRecordingCtx();
    sb.drawHolidayStickerIcon(rabbitBefore, 'story_rabbit_swap_67', 540, 540, 340, { time: 0.20 });
    sb.drawHolidayStickerIcon(rabbitAfter, 'story_rabbit_swap_67', 540, 540, 340, { time: 3.10 });
    assert.ok(rabbitBefore.texts.includes('202') && rabbitBefore.texts.includes('6'), `Expected 202 + 6 early, got ${JSON.stringify(rabbitBefore.texts)}`);
    assert.ok(!rabbitBefore.texts.includes('7'));
    assert.ok(rabbitAfter.texts.includes('202') && rabbitAfter.texts.includes('7'), `Expected 202 + 7 late, got ${JSON.stringify(rabbitAfter.texts)}`);
    assert.ok(!rabbitAfter.texts.includes('6'));

    // Custom pair override (e.g., 2025 -> 2026)
    const rabbitCustomEarly = makeRecordingCtx();
    const rabbitCustomLate = makeRecordingCtx();
    sb.drawHolidayStickerIcon(rabbitCustomEarly, 'story_rabbit_swap_67', 540, 540, 340, { time: 0.20, from: '2025', to: '2026' });
    sb.drawHolidayStickerIcon(rabbitCustomLate, 'story_rabbit_swap_67', 540, 540, 340, { time: 3.10, from: '2025', to: '2026' });
    assert.ok(rabbitCustomEarly.texts.includes('5'));
    assert.ok(rabbitCustomLate.texts.includes('6'));

    // 2. Reindeer bumps tree: early has only nose glow, late lights up all tree bulbs & star radial halos
    const deerBefore = makeRecordingCtx();
    const deerAfter = makeRecordingCtx();
    sb.drawHolidayStickerIcon(deerBefore, 'story_deer_bump_tree_lights', 540, 540, 340, { time: 0.20 });
    sb.drawHolidayStickerIcon(deerAfter, 'story_deer_bump_tree_lights', 540, 540, 340, { time: 3.10 });
    assert.ok(deerBefore.radialGrads.length <= 2, `Before bump only reindeer nose glows, got ${deerBefore.radialGrads.length}`);
    assert.ok(deerAfter.radialGrads.length >= 10, `After bump tree lights & star blaze with halos, got ${deerAfter.radialGrads.length}`);

    // 3. Overlay creation & ReelsOverlay.drawOverlay integration
    const ovRabbit = sb.ReelsOverlay.createStickerOverlay({ sticker_kind: 'story_rabbit_swap_67' });
    assert.equal(ovRabbit.w, 340);
    assert.equal(ovRabbit.cta_loop_anim, 'none');
    assert.equal(ovRabbit.sticker_shadow, false);
    const ctxOv = makeRecordingCtx();
    sb.ReelsOverlay.drawOverlay(ctxOv, { ...ovRabbit, _exporting: true }, 2.9, 1080, 1920);
    assert.equal(ctxOv.saveDepth, 0);
    assert.ok(ctxOv.texts.includes('7'));
});

test('App packaging, worker bundles, and AI Copilot recognize creative 2026-2027 & Christmas story animations', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const pkgJson = fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8');
    const mainJs = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    assert.ok(indexHtml.includes('reels-story-stickers.js'));
    assert.ok(pkgJson.includes('src/reels-story-stickers.js'));
    assert.equal((mainJs.match(/reels-story-stickers\.js/g) || []).length, 2, 'Story stickers must be in both Electron WYSIWYG worker arrays');

    const { planDeterministicWorkspaceActions } = loadWorkspaceCopilot();
    const planRabbit = planDeterministicWorkspaceActions('帮我加个小兔子把6改成7的创意动画', { activeTabName: 'Tab1' }, {});
    const actRabbit = planRabbit?.actions.find(a => a.type === 'set_sticker');
    assert.ok(actRabbit);
    assert.equal(actRabbit.category, '创意动画');
    assert.equal(actRabbit.mode, 'preset');

    const planDeer = planDeterministicWorkspaceActions('来个小鹿撞圣诞树亮灯动画', { activeTabName: 'Tab1' }, {});
    const actDeer = planDeer?.actions.find(a => a.type === 'set_sticker');
    assert.ok(actDeer);
    assert.equal(actDeer.category, '创意动画');

    const planFb = planDeterministicWorkspaceActions('加个日历手和2027的效果', { activeTabName: 'Tab1' }, {});
    const actFb = planFb?.actions.find(a => a.type === 'set_sticker');
    assert.ok(actFb);
    assert.equal(actFb.category, '创意动画');

    // Verify FB 1845816586504454 animations transition JAN/10 -> 11/1·1·11 & orb -> 2027 cleanly
    const sb = makeSandbox({ withCanva: false, withStoryFirst: true, withPanel: false });
    const calEarly = makeRecordingCtx();
    const calLate = makeRecordingCtx();
    sb.drawHolidayStickerIcon(calEarly, 'story_fb_calendar_flip_2027', 540, 540, 340, { time: 0.25 });
    sb.drawHolidayStickerIcon(calLate, 'story_fb_calendar_flip_2027', 540, 540, 340, { time: 3.0 });
    assert.ok(calEarly.texts.includes('JAN') && calEarly.texts.includes('2027'));
    assert.ok(calLate.texts.includes('11') && calLate.texts.includes('DAY 1 OF 31'));

    const handsLate = makeRecordingCtx();
    sb.drawHolidayStickerIcon(handsLate, 'story_fb_hands_cradle_2027', 540, 540, 340, { time: 3.1 });
    assert.ok(handsLate.texts.includes('2027'));

    const mathLate = makeRecordingCtx();
    sb.drawHolidayStickerIcon(mathLate, 'story_fb_math_2027_11', 540, 540, 340, { time: 3.1 });
    assert.ok(mathLate.texts.includes('= 11'));
});
