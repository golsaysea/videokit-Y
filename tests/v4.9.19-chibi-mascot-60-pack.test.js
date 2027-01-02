const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function makeRecordingCtx() {
    let depth = 0;
    let maxDepth = 0;
    let drawOps = 0;
    let transforms = [];
    const grad = { addColorStop() {} };
    return {
        get depth() { return depth; },
        get maxDepth() { return maxDepth; },
        get drawOps() { return drawOps; },
        get transforms() { return transforms; },
        fillStyle: '#fff',
        strokeStyle: '#fff',
        lineWidth: 1,
        globalAlpha: 1,
        shadowColor: 'transparent',
        shadowBlur: 0,
        save() { depth++; if (depth > maxDepth) maxDepth = depth; },
        restore() { depth--; if (depth < 0) throw new Error('Unbalanced ctx.restore()'); },
        translate(x, y) { transforms.push(['T', Number(x.toFixed(4)), Number(y.toFixed(4))]); },
        rotate(a) { transforms.push(['R', Number(a.toFixed(4))]); },
        scale(x, y) { transforms.push(['S', Number(x.toFixed(4)), Number(y.toFixed(4))]); },
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        bezierCurveTo() {},
        arc() {},
        ellipse() {},
        fill() { drawOps++; },
        stroke() { drawOps++; },
        drawImage() { drawOps++; },
        createRadialGradient() { return grad; },
        createLinearGradient() { return grad; },
    };
}

test('v4.9.19: Chibi Mascot Pack exports exactly 60 unique sprites (15 Eagles, 15 Hearts, 15 Stars, 15 Red Cardinals)', () => {
    const pack = require(path.join(ROOT, 'src/reels-chibi-mascot-pack.js'));
    assert.ok(Array.isArray(pack.CHIBI_MASCOT_STICKER_SPECS), 'CHIBI_MASCOT_STICKER_SPECS must be an array');
    assert.equal(pack.CHIBI_MASCOT_STICKER_SPECS.length, 60, `Expected 60 specs, got ${pack.CHIBI_MASCOT_STICKER_SPECS.length}`);

    const ids = new Set();
    const groups = { '拟人化白头鹰': 0, '拟人化爱心': 0, '拟人化星星': 0, '拟人化红雀鸟': 0 };
    const animKinds = new Set();
    for (const s of pack.CHIBI_MASCOT_STICKER_SPECS) {
        assert.ok(s.id && !ids.has(s.id), `Duplicate or missing id: ${s.id}`);
        ids.add(s.id);
        assert.equal(s.isChibiMascotIcon, true);
        assert.equal(s.category, '拟人化萌趣动图');
        assert.ok(groups[s.subGroup] !== undefined, `Unexpected subGroup: ${s.subGroup}`);
        groups[s.subGroup]++;
        animKinds.add(s.animKind);
        const src = pack.CHIBI_MASCOT_SPRITES[s.id];
        assert.ok(typeof src === 'string' && src.startsWith('data:image/webp;base64,') && src.length > 500, `Sprite missing or malformed for ${s.id}`);
    }
    assert.equal(groups['拟人化白头鹰'], 15);
    assert.equal(groups['拟人化爱心'], 15);
    assert.equal(groups['拟人化星星'], 15);
    assert.equal(groups['拟人化红雀鸟'], 15);
    assert.ok(animKinds.size >= 16, `Expected at least 16 micro-motion animKinds, got ${animKinds.size}`);
});

test('v4.9.19: All 60 chibi animated stickers register cleanly in ReelsCanvasRenderer & render balanced animated motion', () => {
    const pack = require(path.join(ROOT, 'src/reels-chibi-mascot-pack.js'));
    const renderer = require(path.join(ROOT, 'src/reels-canvas-renderer.js'));
    const catalog = renderer.HOLIDAY_ICON_CATALOG || globalThis.HOLIDAY_ICON_CATALOG || [];
    const drawIcon = renderer.drawHolidayStickerIcon || globalThis.drawHolidayStickerIcon;
    assert.equal(typeof drawIcon, 'function', 'drawHolidayStickerIcon must be exported');

    const registered = catalog.filter(it => it && it.isChibiMascotIcon);
    assert.equal(registered.length, 60, `Expected 60 registered chibi stickers in HOLIDAY_ICON_CATALOG, got ${registered.length}`);

    for (const s of pack.CHIBI_MASCOT_STICKER_SPECS) {
        // Live animation across 3 timestamps must stay save/restore balanced and produce distinct motion transforms
        const sigs = new Set();
        for (const t of [0.15, 0.85, 1.55]) {
            const ctx = makeRecordingCtx();
            const ok = drawIcon(ctx, s.id, 120, 120, 180, { timeSec: t, angleDeg: 0, shadow: false, thumbnail: false });
            assert.equal(ok, true, `drawHolidayStickerIcon failed for ${s.id} at t=${t}`);
            assert.equal(ctx.depth, 0, `Unbalanced ctx.save/restore for ${s.id} at t=${t}: depth=${ctx.depth}`);
            assert.ok(ctx.drawOps >= 2, `Expected live micro-motion drawOps >= 2 for ${s.id}, got ${ctx.drawOps}`);
            sigs.add(JSON.stringify(ctx.transforms));
        }
        assert.ok(sigs.size >= 2, `Expected dynamic motion across timestamps for ${s.id}`);

        // Thumbnail mode must also stay balanced
        const thumbCtx = makeRecordingCtx();
        const thumbOk = drawIcon(thumbCtx, s.id, 32, 32, 50, { timeSec: 0.4, thumbnail: true });
        assert.equal(thumbOk, true);
        assert.equal(thumbCtx.depth, 0);
    }
});

test('v4.9.19: Full wiring across index.html, overlay preload, drawer, panel, Electron workers, and version consistency', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const overlaySrc = fs.readFileSync(path.join(ROOT, 'src/reels-overlay.js'), 'utf8');
    const panelSrc = fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8');
    const drawerSrc = fs.readFileSync(path.join(ROOT, 'src/reels-effect-drawer.js'), 'utf8');
    const mainJs = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    const ffmpegRaw = fs.readFileSync(path.join(ROOT, 'electron/services/ffmpeg-rawvideo.js'), 'utf8');
    const shadowHtml = fs.readFileSync(path.join(ROOT, 'electron/shadow-renderer.html'), 'utf8');

    assert.ok(indexHtml.includes('<script src="reels-chibi-mascot-pack.js"></script>'), 'index.html must load reels-chibi-mascot-pack.js');
    assert.ok(overlaySrc.includes('primeChibiMascotSprites'), 'reels-overlay.js primeIntroAssets must await primeChibiMascotSprites');
    assert.ok(panelSrc.includes('isChibiMascotIcon') && panelSrc.includes('isChibiMascot'), 'reels-overlay-panel.js must classify, pin, and configure chibi mascot stickers');
    assert.ok(drawerSrc.includes('isChibiMascotIcon') && drawerSrc.includes('data-sticker-id^="chibi_"'), 'reels-effect-drawer.js must pin and async-repaint chibi mascot stickers');

    const mainMatches = mainJs.match(/reels-chibi-mascot-pack\.js/g) || [];
    assert.ok(mainMatches.length >= 2, `electron/main.js must load reels-chibi-mascot-pack.js in both worker lists, found ${mainMatches.length}`);
    assert.ok(ffmpegRaw.includes('reels-chibi-mascot-pack.js'), 'ffmpeg-rawvideo.js must include chibiMascotPack');
    assert.ok(shadowHtml.includes('scriptPaths.chibiMascotPack'), 'shadow-renderer.html must load scriptPaths.chibiMascotPack');

    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const parseVer = (v) => String(v || '').split('.').map(n => parseInt(n, 10) || 0);
    const cmp = (a, b) => {
        const pa = parseVer(a), pb = parseVer(b);
        for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
        return 0;
    };
    assert.ok(cmp(pkg.version, '4.9.19') >= 0, `package.json version must be >= 4.9.19, got ${pkg.version}`);
    assert.equal(lock.version, pkg.version);
    assert.equal(lock.packages?.['']?.version, pkg.version);
    assert.ok(indexHtml.includes(`>v${pkg.version}<`));
});
