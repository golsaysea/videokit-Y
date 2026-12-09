const test = require('node:test');
const assert = require('node:assert/strict');

const ReelsAeTypography = require('../src/reels-ae-typography.js');
const { ReelsCanvasRenderer } = require('../src/reels-canvas-renderer.js');
const ReelsOverlay = require('../src/reels-overlay.js');
const PresetsInit = require('../src/reels-presets-init.js');

function createMockCanvasContext() {
    const ops = [];
    const gradientStub = { addColorStop() {} };
    const ctx = {
        ops,
        canvas: { width: 1080, height: 1920 },
        fillStyle: '#000000',
        strokeStyle: '#000000',
        lineWidth: 1,
        lineJoin: 'round',
        lineCap: 'round',
        miterLimit: 2,
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        shadowColor: 'transparent',
        shadowBlur: 0,
        shadowOffsetX: 0,
        shadowOffsetY: 0,
        font: '700 72px Montserrat',
        textAlign: 'left',
        textBaseline: 'alphabetic',
        direction: 'ltr',
        filter: 'none',
        lineDashOffset: 0,
        save() { ops.push({ op: 'save' }); },
        restore() { ops.push({ op: 'restore' }); },
        beginPath() { ops.push({ op: 'beginPath' }); },
        closePath() { ops.push({ op: 'closePath' }); },
        moveTo(x, y) { ops.push({ op: 'moveTo', x, y }); },
        lineTo(x, y) { ops.push({ op: 'lineTo', x, y }); },
        quadraticCurveTo(cpx, cpy, x, y) { ops.push({ op: 'quad', cpx, cpy, x, y }); },
        bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y) { ops.push({ op: 'bezier', x, y }); },
        arc(x, y, r) { ops.push({ op: 'arc', x, y, r }); },
        ellipse(x, y, rx, ry) { ops.push({ op: 'ellipse', x, y, rx, ry }); },
        rect(x, y, w, h) { ops.push({ op: 'rect', x, y, w, h }); },
        roundRect(x, y, w, h, r) { ops.push({ op: 'roundRect', x, y, w, h, r }); },
        clip() { ops.push({ op: 'clip' }); },
        fill() { ops.push({ op: 'fill', fillStyle: this.fillStyle }); },
        stroke() { ops.push({ op: 'stroke', strokeStyle: this.strokeStyle }); },
        fillRect(x, y, w, h) { ops.push({ op: 'fillRect', x, y, w, h }); },
        strokeRect(x, y, w, h) { ops.push({ op: 'strokeRect', x, y, w, h }); },
        clearRect() {},
        translate(x, y) { ops.push({ op: 'translate', x, y }); },
        scale(sx, sy) { ops.push({ op: 'scale', sx, sy }); },
        rotate(a) { ops.push({ op: 'rotate', a }); },
        transform(a, b, c, d, e, f) { ops.push({ op: 'transform', a, b, c, d, e, f }); },
        setLineDash(d) { ops.push({ op: 'setLineDash', d }); },
        createLinearGradient() { return gradientStub; },
        createRadialGradient() { return gradientStub; },
        createPattern() { return gradientStub; },
        drawImage() { ops.push({ op: 'drawImage' }); },
        measureText(str) {
            const len = Array.from(String(str || '')).length;
            return {
                width: Math.max(8, len * 28),
                actualBoundingBoxAscent: 52,
                actualBoundingBoxDescent: 14,
            };
        },
        fillText(text, x, y) {
            ops.push({ op: 'fillText', text: String(text), x, y, fillStyle: this.fillStyle });
        },
        strokeText(text, x, y) {
            ops.push({ op: 'strokeText', text: String(text), x, y, strokeStyle: this.strokeStyle, lineWidth: this.lineWidth });
        },
    };
    const canvas = {
        width: 1080,
        height: 1920,
        getContext: () => ctx,
    };
    return { canvas, ctx, ops };
}

test('18 AE Canvas 2D Typography Engines render cleanly and preserve #000000 user stroke & complex scripts', () => {
    assert.equal(ReelsAeTypography.AE_ENGINE_CATALOG.length, 18);

    // Check remote aliases map to canonical engines
    assert.equal(ReelsAeTypography.resolveAeEngine({ anim_in_type: 'ae_particle_sparkle' }), 'particle_morph_gold');
    assert.equal(ReelsAeTypography.resolveAeEngine({ anim_in_type: 'extruded_3d_flip' }), 'extruded_3d_gold');
    assert.equal(ReelsAeTypography.resolveAeEngine({ anim_in_type: 'ae_holy_rays' }), 'underline_brush_draw');
    assert.equal(ReelsAeTypography.resolveAeEngine({ anim_in_type: 'fb_whip_blur_sticker' }), 'whip_streak_sticker');
    assert.equal(ReelsAeTypography.resolveAeEngine({ ae_engine_ref: 'ae_neon_flip' }), 'neon_flip_bloom');

    const sampleSeg = {
        text: 'God is protecting your family',
        start: 0.0,
        end: 2.4,
        words: [
            { word: 'God', start: 0.0, end: 0.45 },
            { word: 'is', start: 0.45, end: 0.80 },
            { word: 'protecting', start: 0.80, end: 1.45 },
            { word: 'your', start: 1.45, end: 1.85 },
            { word: 'family', start: 1.85, end: 2.40 },
        ],
    };

    for (const item of ReelsAeTypography.AE_ENGINE_CATALOG) {
        const { canvas, ops } = createMockCanvasContext();
        const renderer = new ReelsCanvasRenderer(canvas);
        const style = {
            font_family: 'Montserrat',
            fontsize: 76,
            bold: true,
            color_text: '#FFFFFF',
            color_high: '#FDE047',
            use_stroke: true,
            color_outline: '#000000',
            border_width: 5,
            anim_in_type: item.id,
            anim_in_duration: 0.35,
        };

        for (const t of [0.06, 0.95, 2.25]) {
            renderer.renderSubtitle(style, sampleSeg, t, 1080, 1920);
        }
        const textOps = ops.filter(o => o.op === 'fillText' || o.op === 'strokeText');
        assert.ok(textOps.length > 0, `AE engine ${item.id} should emit glyph draw operations`);
    }

    // Verify pure black #000000 stroke is preserved (not clamped away)
    {
        const { canvas, ops } = createMockCanvasContext();
        const renderer = new ReelsCanvasRenderer(canvas);
        renderer.renderSubtitle({
            anim_in_type: 'ae_split_curtain',
            color_text: '#FFFFFF',
            color_high: '#38BDF8',
            use_stroke: true,
            color_outline: '#000000',
            border_width: 6,
        }, sampleSeg, 1.0, 1080, 1920);
        const blackStrokes = ops.filter(o => o.op === 'strokeText' && o.strokeStyle === '#000000');
        assert.ok(blackStrokes.length > 0, 'Explicit #000000 black stroke must be preserved');
    }

    // Verify Arabic & Khmer complex scripts stay whole shaped words without character fragmentation
    {
        const { canvas, ops } = createMockCanvasContext();
        const renderer = new ReelsCanvasRenderer(canvas);
        const complexSeg = {
            text: 'اللَّهُمَّ بَارِكْ សូមព្រះប្រទានពរ',
            start: 0,
            end: 2.0,
        };
        renderer.renderSubtitle({
            anim_in_type: 'magnetic_wave_karaoke',
            color_text: '#FFFFFF',
            color_high: '#FDE047',
        }, complexSeg, 0.9, 1080, 1920);
        const drawnWords = ops.filter(o => o.op === 'fillText').map(o => o.text);
        assert.ok(drawnWords.includes('اللَّهُمَّ'), 'Arabic ligature word must be drawn intact');
        assert.ok(drawnWords.includes('សូមព្រះប្រទានពរ'), 'Khmer cluster word must be drawn intact');
    }

    // Verify sub-370 .. sub-387 built-in presets resolve cleanly
    for (let codeNum = 370; codeNum <= 387; codeNum++) {
        const code = `sub-${codeNum}`;
        const resolved = PresetsInit.resolveBuiltinPreset(code);
        assert.ok(resolved && resolved.kind === 'subtitle', `${code} should resolve as builtin subtitle preset`);
        assert.ok(ReelsAeTypography.resolveAeEngine(resolved.preset), `${code} should use an AE engine`);
    }
});

test('6 AE Cinematic Scroll Modes and sc-285..sc-290 presets render cleanly', () => {
    const expectedModes = [
        'ae_dof_karaoke_scroll',
        'ae_3d_drum_scroll',
        'cinema_dual_focus_scroll',
        'ae_word_bounce_scroll',
        'ae_spark_quill_scroll',
        'ae_ribbon_track_scroll',
    ];
    const registeredIds = ReelsOverlay.AE_SCROLL_MODES.map(m => m.id);
    const prevDocument = global.document;
    global.document = {
        createElement: () => createMockCanvasContext().canvas,
    };
    try {
        for (const modeId of expectedModes) {
            assert.ok(registeredIds.includes(modeId), `${modeId} must be in AE_SCROLL_MODES`);
            // 1) Direct non-feathered render path (verifies direct ctx operations)
            const { ctx, ops } = createMockCanvasContext();
            const ov = ReelsOverlay.createScrollOverlay({
                content: 'Lord bless this home\nGuide every step today\nFill our hearts with peace\nAmen and Amen',
                scroll_title: 'MORNING PRAYER',
                start: 0,
                end: 10,
                feather_top: 0,
                feather_bottom: 0,
                bg_edge_feather: 0,
                scroll_ae_mode: modeId,
                scroll_ae_particle_mode: modeId === 'cinema_dual_focus_scroll' ? 'festive_snow_sparks' : 'none',
                bg_enabled: true,
                bg_style: modeId === 'ae_ribbon_track_scroll' ? 'vn_lantern_silk_card' : 'solid',
            });
            ReelsOverlay.drawOverlay(ctx, ov, 3.5, 1080, 1920);
            const fills = ops.filter(o => o.op === 'fillText');
            assert.ok(fills.length > 0, `AE scroll mode ${modeId} should render visible scroll lines`);

            // 2) Feathered offscreen canvas render path
            const { ctx: fCtx, ops: fOps } = createMockCanvasContext();
            const fOv = ReelsOverlay.createScrollOverlay({
                content: 'Lord bless this home\nGuide every step today',
                start: 0,
                end: 10,
                feather_top: 64,
                feather_bottom: 64,
                scroll_ae_mode: modeId,
            });
            ReelsOverlay.drawOverlay(fCtx, fOv, 2.5, 1080, 1920);
            assert.ok(fOps.some(o => o.op === 'drawImage'), `Feathered AE scroll mode ${modeId} should composite feather canvas`);
        }
    } finally {
        if (prevDocument === undefined) delete global.document;
        else global.document = prevDocument;
    }

    for (let scNum = 285; scNum <= 290; scNum++) {
        const code = `sc-${scNum}`;
        const resolved = PresetsInit.resolveBuiltinPreset(code);
        assert.ok(resolved && resolved.kind === 'scroll_style', `${code} should resolve as scroll_style preset`);
        assert.ok(expectedModes.includes(resolved.style.scroll_ae_mode), `${code} should enable an AE scroll mode`);
    }
});

test('16 1080p Native Dynamic Face-Guard Frames & Sacred Particle styles render cleanly', () => {
    const newDecorIds = [
        // 10 Dynamic Face-Guard Frames
        'dyn_crimson_dual_comet_frame',
        'dyn_xmas_baubles_bells_curtain',
        'dyn_crimson_crystal_snowflake_frame',
        'dyn_rosegold_heart_faceguard',
        'dyn_golden_cross_star_faceguard',
        'dyn_angel_wings_faceguard',
        'dyn_rosary_pearl_star_curtain',
        'dyn_diamond_marquee_border',
        'dyn_stained_glass_rose_arch',
        'dyn_silk_palace_lantern_frame',
        // 6 Sacred Particle Modes
        'halo_rim_aura',
        'curl_gold_river',
        'holy_feather_drift',
        'tyndall_god_rays',
        'heartbeat_ripple_sparks',
        'rose_gold_heart_float',
    ];

    for (const styleId of newDecorIds) {
        const preset = ReelsOverlay.DECOR_OVERLAY_STYLES[styleId];
        assert.ok(preset, `Decor style ${styleId} must exist in DECOR_OVERLAY_STYLES`);
        const { ctx, ops } = createMockCanvasContext();
        const ov = ReelsOverlay.createDecorOverlay({ decor_style: styleId, start: 0, end: 10 });
        ReelsOverlay.applyDecorStylePreset(ov, styleId);
        ReelsOverlay.drawOverlay(ctx, ov, 1.8, 1080, 1920);
        assert.ok(ops.length > 15, `Decor style ${styleId} must emit 1080x1920 procedural Canvas 2D draw operations`);
    }
});
