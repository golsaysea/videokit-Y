const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

function makeMockCanvas2D() {
    const ops = [];
    return {
        _ops: ops,
        font: '700 32px sans-serif',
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
        arc() {},
        ellipse() {},
        rect() {},
        roundRect() {},
        clip() {},
        setLineDash() {},
        translate(x, y) { ops.push(['translate', Number(x), Number(y)]); },
        rotate(r) { ops.push(['rotate', Number(r)]); },
        scale(sx, sy) { ops.push(['scale', Number(sx), Number(sy)]); },
        fill() {},
        stroke() {},
        fillRect() {},
        strokeRect() {},
        clearRect() {},
        drawImage(...args) { ops.push(['drawImage', ...args]); },
        fillText() {},
        strokeText() {},
        measureText(t) { return { width: String(t || '').length * 16 }; },
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; },
    };
}

test('Sticker & GIF overlays support horizontal (flip_x) and vertical (flip_y) mirroring in factory, renderer, and both UI panels', () => {
    const { createStickerOverlay, drawOverlay } = require('../src/reels-overlay.js');

    // 1. Factory defaults & explicit flags
    const ovDefault = createStickerOverlay({ sticker_kind: 'jingle_bell' });
    assert.equal(ovDefault.flip_x, false, 'Default sticker flip_x must be false');
    assert.equal(ovDefault.flip_y, false, 'Default sticker flip_y must be false');

    const ovFlipped = createStickerOverlay({
        sticker_kind: 'jingle_bell',
        x: 200,
        y: 300,
        size: 240,
        flip_x: true,
        flip_y: false,
        sticker_media_path: 'dove.gif',
        sticker_media_kind: 'gif',
    });
    assert.equal(ovFlipped.flip_x, true);
    assert.equal(ovFlipped.flip_y, false);

    // 2. Canvas render applies exact center-pivot scale(-1, 1) / scale(1, -1) / scale(-1, -1)
    const cases = [
        { flip_x: false, flip_y: false, expectScale: null },
        { flip_x: true, flip_y: false, expectScale: [-1, 1] },
        { flip_x: false, flip_y: true, expectScale: [1, -1] },
        { flip_x: true, flip_y: true, expectScale: [-1, -1] },
    ];
    for (const c of cases) {
        const ctx = makeMockCanvas2D();
        const ov = createStickerOverlay({
            sticker_kind: 'jingle_bell',
            x: 100,
            y: 200,
            size: 200,
            anim_in_type: 'none',
            cta_loop_anim: 'none',
            flip_x: c.flip_x,
            flip_y: c.flip_y,
        });
        drawOverlay(ctx, ov, 1.0, 1080, 1920);
        const mirrorOp = ctx._ops.find(op => op[0] === 'scale' && (op[1] === -1 || op[2] === -1));
        if (c.expectScale) {
            assert.ok(mirrorOp, `Expected mirror scale ${JSON.stringify(c.expectScale)} for flip_x=${c.flip_x}, flip_y=${c.flip_y}`);
            assert.deepEqual([mirrorOp[1], mirrorOp[2]], c.expectScale);
        } else {
            assert.equal(mirrorOp, undefined, 'Unflipped sticker should not emit negative scale');
        }
    }

    // 3. UI controls & bindings exist in both ReelsStickerPanel (#rsp-flip-x/y) and ReelsOverlayPanel (#rop-sticker-flip-x/y)
    const panelSrc = fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8');
    assert.ok(panelSrc.includes('id="rsp-flip-x"') && panelSrc.includes('水平翻转'), 'ReelsStickerPanel must render 水平翻转 button');
    assert.ok(panelSrc.includes('id="rsp-flip-y"') && panelSrc.includes('垂直翻转'), 'ReelsStickerPanel must render 垂直翻转 button');
    assert.ok(panelSrc.includes("q('#rsp-flip-x')?.addEventListener('click'"), 'ReelsStickerPanel must bind #rsp-flip-x click handler');
    assert.ok(panelSrc.includes("q('#rsp-flip-y')?.addEventListener('click'"), 'ReelsStickerPanel must bind #rsp-flip-y click handler');
    assert.ok(panelSrc.includes('_syncFlipButtonsUI('), 'ReelsStickerPanel must sync flip button active UI from selected overlay');
    assert.ok(panelSrc.includes('id="rop-sticker-flip-x"') && panelSrc.includes('id="rop-sticker-flip-y"'), 'ReelsOverlayPanel sticker props must also expose flip checkboxes');
});
