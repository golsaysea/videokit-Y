const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

function makeMockCanvas2D() {
    const ops = [];
    return {
        _ops: ops,
        font: '700 40px Georgia, serif',
        fillStyle: '#fff',
        strokeStyle: '#000',
        lineWidth: 1,
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        shadowColor: 'transparent',
        shadowBlur: 0,
        shadowOffsetX: 0,
        shadowOffsetY: 0,
        textAlign: 'center',
        textBaseline: 'middle',
        lineCap: 'round',
        lineJoin: 'round',
        save() { ops.push(['save']); },
        restore() { ops.push(['restore']); },
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        bezierCurveTo() {},
        arc() { ops.push(['arc']); },
        ellipse() {},
        rect() {},
        roundRect() {},
        clip() {},
        setLineDash() {},
        translate(x, y) { ops.push(['translate', x, y]); },
        rotate() {},
        scale(sx, sy) { ops.push(['scale', sx, sy]); },
        fill() { ops.push(['fill']); },
        stroke() { ops.push(['stroke']); },
        fillRect(x, y, w, h) { ops.push(['fillRect', x, y, w, h]); },
        strokeRect() {},
        clearRect() {},
        drawImage(...args) { ops.push(['drawImage', ...args]); },
        fillText(t) { ops.push(['fillText', String(t || '')]); },
        strokeText(t) { ops.push(['strokeText', String(t || '')]); },
        measureText(t) { return { width: String(t || '').length * 18 }; },
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; },
    };
}

test('v4.9.7 NYE 2026->2027 Master Pack registers exactly 33 curated photorealistic effects (11 intros + 12 borders + 10 stickers) and renders cleanly across 9:16 & 16:9', () => {
    const pack = require('../src/reels-nye2026-master-pack.js');
    const overlay = require('../src/reels-overlay.js');
    const renderer = require('../src/reels-canvas-renderer.js');

    const introIds = Object.keys(pack.NYE2026_MASTER_INTRO_PRESETS);
    const borderIds = Object.keys(pack.NYE2026_MASTER_BORDER_STYLES);
    const stickerIds = pack.NYE2026_MASTER_STICKER_SPECS.map(s => s.id);

    assert.equal(pack.NYE2026_SPRITE_KEYS.length, 16, 'Must embed all 16 photorealistic studio sprites');
    assert.equal(introIds.length, 11, 'Must export exactly 11 NYE 2026->2027 intros');
    assert.equal(borderIds.length, 12, 'Must export exactly 12 NYE 2026->2027 borders/decors');
    assert.equal(stickerIds.length, 10, 'Must export exactly 10 NYE 2026->2027 animated stickers');
    assert.equal(introIds.length + borderIds.length + stickerIds.length, 33, 'Total curated NYE pack must equal 33');

    // 1. Intros merged into INTRO_COUNTDOWN_PRESETS & render cleanly in 9:16 and 16:9
    for (const id of introIds) {
        const cfg = overlay.INTRO_COUNTDOWN_PRESETS[id];
        assert.ok(cfg, `INTRO_COUNTDOWN_PRESETS must include ${id}`);
        assert.equal(cfg.intro_layout, 'nye2026_master_motion');
        assert.equal(cfg.intro_category, 'nye_2027');
        for (const [cw, ch] of [[1080, 1920], [1920, 1080]]) {
            const ctx = makeMockCanvas2D();
            overlay.drawOverlay(ctx, {
                type: 'intro_countdown',
                enabled: true,
                start: 0,
                end: cfg.intro_duration || 4,
                x: 0,
                y: 0,
                w: cw,
                h: ch,
                ...cfg,
            }, 1.8, cw, ch);
            assert.ok(ctx._ops.length > 20, `Intro ${id} at ${cw}x${ch} must produce canvas draw ops`);
        }
    }

    // 2. Borders merged into DECOR_OVERLAY_STYLES & render cleanly in 9:16 and 16:9
    for (const id of borderIds) {
        const cfg = overlay.DECOR_OVERLAY_STYLES[id];
        assert.ok(cfg, `DECOR_OVERLAY_STYLES must include ${id}`);
        assert.equal(cfg.decor_kind, 'animated_border');
        assert.equal(cfg.category, 'dynamic_frame');
        for (const [cw, ch] of [[1080, 1920], [1920, 1080]]) {
            const ctx = makeMockCanvas2D();
            overlay.drawOverlay(ctx, {
                type: 'decor',
                enabled: true,
                start: 0,
                end: 20,
                x: 0,
                y: 0,
                w: cw,
                h: ch,
                decor_style: id,
            }, 2.4, cw, ch);
            assert.ok(ctx._ops.length > 10, `Border ${id} at ${cw}x${ch} must produce canvas draw ops`);
        }
    }

    // 3. Stickers registered in HOLIDAY_ICON_CATALOG & render cleanly (including with horizontal flip!)
    for (const id of stickerIds) {
        const entry = renderer.HOLIDAY_ICON_CATALOG.find(it => it && it.id === id);
        assert.ok(entry, `HOLIDAY_ICON_CATALOG must include ${id}`);
        assert.equal(entry.alsoInNye2027, true);
        const ctx = makeMockCanvas2D();
        const ok = renderer.drawHolidayStickerIcon(ctx, id, 540, 400, 260, { time: 1.5 });
        assert.equal(ok, true, `Sticker ${id} must draw cleanly via drawHolidayStickerIcon`);
        assert.ok(ctx._ops.length > 5, `Sticker ${id} must emit draw operations`);
    }
});

test('v4.9.7 full bundle wiring across package.json, src/index.html, Electron WYSIWYG workers, shadow renderer, and drawers', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const mainJs = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    const rawvideoJs = fs.readFileSync(path.join(ROOT, 'electron/services/ffmpeg-rawvideo.js'), 'utf8');
    const shadowHtml = fs.readFileSync(path.join(ROOT, 'electron/shadow-renderer.html'), 'utf8');

    assert.ok(/^4\.9\.(?:[7-9]|\d{2,})$|^(?:[5-9]|\d{2,})\./.test(pkg.version), `Expected version >= 4.9.7, got ${pkg.version}`);
    assert.ok(pkg.build.files.includes('src/reels-nye2026-master-pack.js'));
    assert.ok(html.includes(`v${pkg.version}`), `src/index.html must include v${pkg.version}`);
    const packIdx = html.indexOf('src="reels-nye2026-master-pack.js"');
    const rendererIdx = html.indexOf('src="reels-canvas-renderer.js"');
    const overlayIdx = html.indexOf('src="reels-overlay.js"');
    assert.ok(packIdx !== -1 && packIdx < rendererIdx && packIdx < overlayIdx, 'reels-nye2026-master-pack.js must load before reels-canvas-renderer.js and reels-overlay.js');
    assert.equal((mainJs.match(/['"]reels-nye2026-master-pack\.js['"]/g) || []).length, 2, 'electron/main.js must wire reels-nye2026-master-pack.js in both WYSIWYG script arrays');
    assert.ok(rawvideoJs.includes('reels-nye2026-master-pack.js'));
    assert.ok(shadowHtml.includes('scriptPaths.nye2026MasterPack'));
});
