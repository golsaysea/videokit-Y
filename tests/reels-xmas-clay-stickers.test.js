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
    const recordNum = (name, args) => {
        for (const a of args) {
            if (typeof a === 'number' && !Number.isFinite(a)) {
                nans.push({ name, args });
            }
        }
        ops.push([name, ...args.map(a => (typeof a === 'number' ? Math.round(a * 1000) / 1000 : typeof a))]);
    };
    const grad = () => ({ addColorStop() {} });
    return {
        ops,
        nans,
        get saveDepth() { return saveDepth; },
        globalAlpha: 1,
        fillStyle: '#000',
        strokeStyle: '#000',
        lineWidth: 1,
        lineCap: 'round',
        lineJoin: 'round',
        save() { saveDepth++; ops.push(['save']); },
        restore() { saveDepth--; ops.push(['restore']); },
        translate(...a) { recordNum('translate', a); },
        rotate(...a) { recordNum('rotate', a); },
        scale(...a) { recordNum('scale', a); },
        beginPath() { ops.push(['beginPath']); },
        closePath() { ops.push(['closePath']); },
        moveTo(...a) { recordNum('moveTo', a); },
        lineTo(...a) { recordNum('lineTo', a); },
        arc(...a) { recordNum('arc', a); },
        ellipse(...a) { recordNum('ellipse', a); },
        quadraticCurveTo(...a) { recordNum('quadraticCurveTo', a); },
        bezierCurveTo(...a) { recordNum('bezierCurveTo', a); },
        fill() { ops.push(['fill']); },
        stroke() { ops.push(['stroke']); },
        drawImage(...a) { recordNum('drawImage', a.slice(1)); },
        createLinearGradient(...a) { recordNum('createLinearGradient', a); return grad(); },
        createRadialGradient(...a) { recordNum('createRadialGradient', a); return grad(); },
    };
}

function makeSandbox({ withClayFirst = true, withPanel = false } = {}) {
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
        Promise,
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
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-style-engine.js'), 'utf8'), sb);
    if (withClayFirst) {
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-xmas-clay-stickers.js'), 'utf8'), sb);
    }
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-canvas-renderer.js'), 'utf8'), sb);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-overlay.js'), 'utf8'), sb);
    if (withPanel) {
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8'), sb);
    }
    return sb;
}

test('All 40 3D clay animated Christmas & star emotion stickers export valid WebP sprites and register cleanly in both load orders', () => {
    const clayMod = require('../src/reels-xmas-clay-stickers.js');
    assert.equal(clayMod.XMAS_CLAY_ANIM_STICKER_SPECS.length, 40);

    for (const spec of clayMod.XMAS_CLAY_ANIM_STICKER_SPECS) {
        const uri = clayMod.XMAS_CLAY_STICKER_SPRITES[spec.id];
        assert.ok(typeof uri === 'string' && uri.startsWith('data:image/webp;base64,'), `Invalid WebP URI for ${spec.id}`);
        assert.ok(uri.length > 4000, `Suspiciously small WebP sprite for ${spec.id}`);
    }

    // Order A: clay module loaded before canvas renderer
    const sbPre = makeSandbox({ withClayFirst: true });
    assert.equal(sbPre.HOLIDAY_ICON_CATALOG.length, 291 + 40);
    for (const s of clayMod.XMAS_CLAY_ANIM_STICKER_SPECS) {
        assert.equal(sbPre.HOLIDAY_ICON_SET.has(s.id), true, `Missing ${s.id} in HOLIDAY_ICON_SET`);
        assert.equal(sbPre.isImageOrVectorWritingTip(s.id), true, `Missing ${s.id} in writing tip set`);
    }

    // Order B: clay module loaded AFTER canvas renderer (idempotent)
    const sbPost = makeSandbox({ withClayFirst: false });
    assert.equal(sbPost.HOLIDAY_ICON_CATALOG.length, 291);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/reels-xmas-clay-stickers.js'), 'utf8'), sbPost);
    assert.equal(sbPost.HOLIDAY_ICON_CATALOG.length, 291 + 40);
    sbPost.registerXmasClayStickers(sbPost);
    assert.equal(sbPost.HOLIDAY_ICON_CATALOG.length, 291 + 40);
});

test('All 40 clay stickers render balanced finite geometry and animate distinctly across time', () => {
    const sb = makeSandbox({ withClayFirst: true, withPanel: true });
    const clayMod = require('../src/reels-xmas-clay-stickers.js');

    for (const s of clayMod.XMAS_CLAY_ANIM_STICKER_SPECS) {
        const ctx0 = makeRecordingCtx();
        const ctx1 = makeRecordingCtx();
        const ctx2 = makeRecordingCtx();
        const ctxThumb = makeRecordingCtx();

        assert.equal(sb.drawHolidayStickerIcon(ctx0, s.id, 540, 540, 260, { time: 0.12 }), true, `${s.id} t=0.12`);
        assert.equal(sb.drawHolidayStickerIcon(ctx1, s.id, 540, 540, 260, { time: 0.68 }), true, `${s.id} t=0.68`);
        assert.equal(sb.drawHolidayStickerIcon(ctx2, s.id, 540, 540, 260, { time: 1.45 }), true, `${s.id} t=1.45`);
        assert.equal(sb.drawHolidayStickerIcon(ctxThumb, s.id, 40, 40, 52, { time: 0.5, thumbnail: true }), true, `${s.id} thumb`);

        for (const [tag, ctx] of [['t0', ctx0], ['t1', ctx1], ['t2', ctx2], ['thumb', ctxThumb]]) {
            assert.equal(ctx.saveDepth, 0, `${s.id} (${tag}) unbalanced save/restore: ${ctx.saveDepth}`);
            assert.equal(ctx.nans.length, 0, `${s.id} (${tag}) produced NaN/Infinity`);
            assert.ok(ctx.ops.length > 10, `${s.id} (${tag}) drew too few ops`);
        }

        assert.notDeepEqual(ctx0.ops, ctx1.ops, `${s.id} must animate between t0 and t1`);
        assert.notDeepEqual(ctx1.ops, ctx2.ops, `${s.id} must animate between t1 and t2`);

        const item = sb.HOLIDAY_ICON_MAP[s.id];
        const cls = sb._classifyStickerCatalogItem(item);
        assert.equal(cls.typeGroup, 'anim_icon', `${s.id} must classify as anim_icon`);
        assert.ok(cls.themes.includes('xmas'), `${s.id} must include xmas theme`);
        if (s.alsoInFaith) {
            assert.ok(cls.themes.includes('faith'), `${s.id} must include faith theme`);
        }
    }
});

test('3D clay stickers are wired into index.html, package.json, and all Electron headless/shadow export workers', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const pkgJson = fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8');
    const mainJs = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    const rawvideoJs = fs.readFileSync(path.join(ROOT, 'electron/services/ffmpeg-rawvideo.js'), 'utf8');
    const shadowHtml = fs.readFileSync(path.join(ROOT, 'electron/shadow-renderer.html'), 'utf8');

    assert.ok(indexHtml.includes('reels-xmas-clay-stickers.js'), 'Missing script tag in src/index.html');
    assert.ok(pkgJson.includes('src/reels-xmas-clay-stickers.js'), 'Missing file entry in package.json build.files');
    assert.equal((mainJs.match(/reels-xmas-clay-stickers\.js/g) || []).length, 2, 'Must be in both Electron WYSIWYG script arrays');
    assert.ok(rawvideoJs.includes('reels-xmas-clay-stickers.js'), 'Missing scriptPaths.xmasClayStickers in ffmpeg-rawvideo.js');
    assert.ok(shadowHtml.includes('scriptPaths.xmasClayStickers'), 'Missing scriptPaths.xmasClayStickers in shadow-renderer.html');
});
