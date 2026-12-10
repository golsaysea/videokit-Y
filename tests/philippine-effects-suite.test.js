const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function createRecordingCtx() {
    const ops = [];
    let fillStyle = '#000000';
    let strokeStyle = '#000000';
    let shadowColor = 'transparent';
    let shadowBlur = 0;
    let filter = 'none';
    let font = '700 60px Arial';
    let globalAlpha = 1;
    let lineWidth = 1;
    const stack = [];
    const ctx = {
        ops,
        get fillStyle() { return fillStyle; },
        set fillStyle(v) { fillStyle = v; },
        get strokeStyle() { return strokeStyle; },
        set strokeStyle(v) { strokeStyle = v; },
        get shadowColor() { return shadowColor; },
        set shadowColor(v) { shadowColor = v; },
        get shadowBlur() { return shadowBlur; },
        set shadowBlur(v) { shadowBlur = v; },
        get filter() { return filter; },
        set filter(v) { filter = v; },
        get font() { return font; },
        set font(v) { font = v; },
        get globalAlpha() { return globalAlpha; },
        set globalAlpha(v) { globalAlpha = v; },
        get lineWidth() { return lineWidth; },
        set lineWidth(v) { lineWidth = v; },
        lineCap: 'round',
        lineJoin: 'round',
        miterLimit: 2,
        textAlign: 'left',
        textBaseline: 'top',
        direction: 'ltr',
        letterSpacing: '0px',
        globalCompositeOperation: 'source-over',
        shadowOffsetX: 0,
        shadowOffsetY: 0,
        save() {
            stack.push({ fillStyle, strokeStyle, shadowColor, shadowBlur, filter, font, globalAlpha, lineWidth });
        },
        restore() {
            const s = stack.pop();
            if (s) ({ fillStyle, strokeStyle, shadowColor, shadowBlur, filter, font, globalAlpha, lineWidth } = s);
        },
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        bezierCurveTo() {},
        arc(x, y, r) { ops.push({ type: 'arc', x, y, r, fillStyle, strokeStyle }); },
        arcTo() {},
        ellipse() {},
        rect() {},
        roundRect(x, y, w, h, r) { ops.push({ type: 'roundRect', x, y, w, h, r }); },
        clip() {},
        fill() { ops.push({ type: 'fill', fillStyle, shadowColor, shadowBlur, globalAlpha }); },
        stroke() { ops.push({ type: 'stroke', strokeStyle, lineWidth, shadowColor, shadowBlur, globalAlpha }); },
        fillRect(x, y, w, h) { ops.push({ type: 'fillRect', x, y, w, h, fillStyle }); },
        strokeRect(x, y, w, h) { ops.push({ type: 'strokeRect', x, y, w, h, strokeStyle, lineWidth }); },
        clearRect() {},
        fillText(text, x, y) { ops.push({ type: 'fillText', text: String(text), x, y, fillStyle, shadowColor, shadowBlur, filter, globalAlpha }); },
        strokeText(text, x, y) { ops.push({ type: 'strokeText', text: String(text), x, y, strokeStyle, lineWidth, shadowColor, shadowBlur, filter, globalAlpha }); },
        translate(x, y) { ops.push({ type: 'translate', x, y }); },
        rotate() {},
        scale() {},
        setLineDash() {},
        drawImage() {},
        createLinearGradient() {
            const stops = [];
            return { stops, addColorStop(off, col) { stops.push([off, col]); } };
        },
        createRadialGradient(x0, y0, r0, x1, y1, r1) {
            const stops = [];
            const g = { kind: 'radial', x0, y0, r0, x1, y1, r1, stops, addColorStop(off, col) { stops.push([off, col]); } };
            ops.push({ type: 'radialGrad', x1, y1, r1, stops });
            return g;
        },
        measureText(txt) {
            const len = String(txt || '').length;
            return { width: Math.max(8, len * 22), actualBoundingBoxAscent: 42, actualBoundingBoxDescent: 12 };
        },
    };
    return ctx;
}

function createReelsSandbox() {
    const windowObj = {};
    const offscreenCtxs = [];
    const sandbox = {
        _offscreenCtxs: offscreenCtxs,
        console,
        setTimeout,
        clearTimeout,
        Promise,
        Map,
        Set,
        WeakMap,
        URL,
        Math,
        Date,
        Intl,
        JSON,
        Array,
        Object,
        String,
        Number,
        Boolean,
        RegExp,
        Error,
        parseFloat,
        parseInt,
        isNaN,
        isFinite,
        encodeURIComponent,
        decodeURIComponent,
        Path2D: class MockPath2D { constructor(d = '') { this.d = d; } },
        localStorage: {
            _m: new Map(),
            getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
            setItem(k, v) { this._m.set(k, String(v)); },
            removeItem(k) { this._m.delete(k); },
        },
        document: {
            head: { appendChild() {}, querySelector: () => null },
            body: { appendChild() {} },
            createElement: () => ({
                width: 1080,
                height: 1920,
                style: {},
                dataset: {},
                classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
                appendChild() {},
                addEventListener() {},
                setAttribute() {},
                getContext: () => {
                    const c = createRecordingCtx();
                    offscreenCtxs.push(c);
                    return c;
                },
            }),
            getElementById: () => null,
            querySelectorAll: () => [],
        },
        window: windowObj,
    };
    sandbox.globalThis = sandbox;
    sandbox.window.window = sandbox.window;
    sandbox.window.document = sandbox.document;
    sandbox.window.localStorage = sandbox.localStorage;
    vm.createContext(sandbox);

    const scripts = [
        'src/reels-text-direction.js',
        'src/reels-rich-text.js',
        'src/reels-style-engine.js',
        'src/reels-anim-engine.js',
        'src/reels-ae-typography.js',
        'src/reels-overlay.js',
        'src/reels-canvas-renderer.js',
        'src/reels-presets-init.js',
    ];
    for (const rel of scripts) {
        const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        vm.runInContext(code, sandbox, { filename: rel });
    }
    return sandbox;
}

test('Philippine Effects Suite: all 29 subtitle presets, 6 scroll presets, 13 overlay suites, and 10 sacred stickers register in dedicated folders', () => {
    const sb = createReelsSandbox();
    const { window: w } = sb;

    // 1. Verify all 29 subtitle presets sub-388 .. sub-416 (PH-01 .. PH-29)
    for (let i = 1; i <= 29; i++) {
        const subCode = `sub-${387 + i}`;
        const phTag = `PH-${String(i).padStart(2, '0')}`;
        const resolved = w.resolveBuiltinPreset(subCode);
        assert.ok(resolved && resolved.kind === 'subtitle', `Expected ${subCode} (${phTag}) to resolve as subtitle preset`);
        assert.ok(resolved.name.includes('🇵🇭') && resolved.name.includes(phTag), `Expected ${subCode} name "${resolved.name}" to include 🇵🇭 and ${phTag}`);
    }

    // 2. Verify dedicated 🇵🇭 菲律宾效果 categories in ReelsStyleEngine.getPresetsByCategory()
    const { categorized } = w.ReelsStyleEngine.getPresetsByCategory();
    const phGroups = categorized.filter(g => g.category.includes('🇵🇭 菲律宾效果'));
    assert.equal(phGroups.length, 5, 'Expected 5 grouped 🇵🇭 菲律宾效果 categories matching the 5 Google Sheet sections');
    const totalCategorizedPh = phGroups.reduce((acc, g) => acc + g.names.length, 0);
    assert.equal(totalCategorizedPh, 29, 'Expected all 29 Philippine presets uniquely categorized across the 5 Philippine folders');

    // 3. Verify extractStyleKeys & mergeStyle preserve auto_color_rules and all editable ph_* fields
    const sampleStyle = w.ReelsStyleEngine.mergeStyle({
        ph_halo_mask_enabled: true,
        ph_halo_mask_mode: 'spotlight_follow',
        ph_halo_mask_color: '#FDE047',
        ph_divine_color_enabled: true,
        ph_divine_color: '#2563EB',
        ph_row_follower_enabled: true,
        ph_row_follower_kind: 'christmas_tree',
        color_high_outline: '#991B1B',
        auto_color_rules: [{ type: 'keyword', keywords: ['Diyos'], color: '#DC2626', bold: true }],
    });
    const extracted = w.ReelsStyleEngine.extractStyleKeys(sampleStyle);
    assert.equal(extracted.ph_halo_mask_color, '#FDE047');
    assert.equal(extracted.ph_divine_color, '#2563EB');
    assert.equal(extracted.color_high_outline, '#991B1B');
    assert.equal(Array.isArray(extracted.auto_color_rules) && extracted.auto_color_rules.length, 1);

    // 4. Verify 6 Philippine Scroll Capsule presets (sc-291 .. sc-296)
    for (let codeNum = 291; codeNum <= 296; codeNum++) {
        const scCode = `sc-${codeNum}`;
        const resolvedSc = w.resolveBuiltinPreset(scCode);
        assert.ok(resolvedSc && resolvedSc.kind === 'scroll_style', `Expected ${scCode} to resolve as scroll_style`);
        assert.equal(resolvedSc.category, '🇵🇭 菲律宾效果 · 爆款祈祷滚动胶囊');
    }

    // 5. Verify 13 Philippine Overlay Group suites (ov-46 .. ov-58) & live Canvas drawing
    for (let ovNum = 46; ovNum <= 58; ovNum++) {
        const ovCode = `ov-${ovNum}`;
        const resolvedOv = w.resolveBuiltinPreset(ovCode);
        assert.ok(resolvedOv && resolvedOv.kind === 'overlay', `Expected ${ovCode} to resolve as overlay group`);
        assert.ok(resolvedOv.name.includes('🇵🇭 PH-'), `Expected ${ovCode} to belong to 🇵🇭 PH- folder`);
        for (const layer of resolvedOv.overlays) {
            const ovCtx = createRecordingCtx();
            w.ReelsOverlay.drawOverlay(ovCtx, { ...layer, _exporting: true }, 0.6, 1080, 1920);
            assert.ok(ovCtx.ops.length > 0, `Expected ${ovCode} layer (${layer.type}) to draw onto Canvas`);
        }
    }

    // 6. Verify 10 Philippine Sacred Dynamic Stickers in HOLIDAY_ICON_CATALOG
    const phIcons = w.HOLIDAY_ICON_CATALOG.filter(it => it.category === '菲律宾圣像');
    assert.equal(phIcons.length, 10, 'Expected 10 Philippine sacred dynamic icons');
    for (const icon of phIcons) {
        const ctx = createRecordingCtx();
        const ok = w.drawHolidayStickerIcon(ctx, icon.id, 120, 120, 160, { time: 0.5, glowColor: '#38BDF8' });
        assert.equal(ok, true, `Expected drawHolidayStickerIcon to render ${icon.id}`);
        assert.ok(ctx.ops.length > 0, `Expected canvas draw ops for ${icon.id}`);
    }

    // 7. Verify offline CLI font resolution & wysiwyg engine routing for all 29 sub-388..416
    const { resolveFontFamily, resolveTaskEngine } = require('../bin/videokit-cli.cjs');
    for (let i = 1; i <= 29; i++) {
        const subCode = `sub-${387 + i}`;
        const resolved = w.resolveBuiltinPreset(subCode);
        const fam = resolved.preset.font_family || 'Arial';
        const fontInfo = resolveFontFamily(fam);
        assert.ok(fontInfo && fontInfo.fontFiles.length > 0, `Expected ${subCode} font "${fam}" to resolve offline`);
        const routed = resolveTaskEngine({ engine: 'auto' }, resolved.preset, []);
        assert.equal(routed.engine, 'wysiwyg', `Expected ${subCode} to route to wysiwyg in auto mode`);
    }
});

test('Philippine Effects Rendering: editable halo/spotlight masks, Tagalog divine keyword coloring, hollow box + row-following Christmas tree, mist blur, and hook card decos', () => {
    const sb = createReelsSandbox();
    const { window: w } = sb;

    // A. PH-04 (sub-391): Moving spotlight halo + Tagalog divine word "Diyos" auto-colored crimson (and user-customizable!)
    const canvas = { width: 1080, height: 1920, getContext: () => createRecordingCtx() };
    const ctx1 = createRecordingCtx();
    canvas.getContext = () => ctx1;
    const renderer = new w.ReelsCanvasRenderer(canvas);

    const ph04Base = w.ReelsStyleEngine.applySubtitlePreset('🇵🇭 PH-04_聚光白晕球跟随_字随光出+上帝词变红 (G1-E3)');
    const seg = {
        start: 0,
        end: 2.0,
        text: 'Pinapaboran ng Diyos ngayon',
        words: [
            { word: 'Pinapaboran', start: 0.0, end: 0.5 },
            { word: 'ng', start: 0.5, end: 0.9 },
            { word: 'Diyos', start: 0.9, end: 1.5 },
            { word: 'ngayon', start: 1.5, end: 2.0 },
        ],
    };

    // At t = 1.1s ("Diyos" is spoken; "ngayon" at 1.5s is not yet reached by spotlight!)
    renderer.renderSubtitle(ph04Base, seg, 1.1, 1080, 1920);
    const fillTexts1 = ctx1.ops.filter(o => o.type === 'fillText');
    const diyosDraw = fillTexts1.filter(o => o.text === 'Diyos').at(-1);
    const futureDraw = fillTexts1.find(o => o.text === 'ngayon');
    assert.ok(diyosDraw, 'Expected spoken word "Diyos" to be revealed by spotlight');
    assert.equal(String(diyosDraw.fillStyle).toUpperCase(), '#DC2626', 'Expected Tagalog divine word "Diyos" to auto-color #DC2626');
    assert.equal(futureDraw, undefined, 'Expected future word beyond spotlight cursor to remain hidden until light reaches it');
    assert.ok(ctx1.ops.some(o => o.type === 'radialGrad'), 'Expected spotlight radial halo gradient to render');

    // User customizes mask color (#38BDF8) and divine word color (#7C3AED) in panel
    ctx1.ops.length = 0;
    const ph04Edited = { ...ph04Base, ph_halo_mask_color: '#38BDF8', ph_divine_color: '#7C3AED' };
    renderer.renderSubtitle(ph04Edited, seg, 1.1, 1080, 1920);
    const radialEdited = ctx1.ops.find(o => o.type === 'radialGrad');
    assert.ok(radialEdited.stops.some(([, col]) => col.includes('56, 189, 248')), 'Expected edited halo mask color #38BDF8 (rgb 56,189,248)');
    const diyosEdited = ctx1.ops.filter(o => o.type === 'fillText' && o.text === 'Diyos').at(-1);
    assert.equal(String(diyosEdited.fillStyle).toUpperCase(), '#7C3AED', 'Expected edited divine keyword color #7C3AED');

    // A2. PH-11 (sub-398) unread mist blur & PH-12 (sub-399) active stroke color switch
    ctx1.ops.length = 0;
    const ph11 = w.ReelsStyleEngine.applySubtitlePreset('🇵🇭 PH-11_柔白辉光雾团_藏青白边+未读迷雾渐清 (G3-C11)');
    renderer.renderSubtitle(ph11, seg, 0.2, 1080, 1920);
    const unreadBlurred = ctx1.ops.filter(o => o.type === 'fillText' && o.text === 'NGAYON').at(-1);
    assert.ok(unreadBlurred && String(unreadBlurred.filter).includes('blur('), 'Expected PH-11 unread words to render in Gaussian mist blur');

    ctx1.ops.length = 0;
    const ph12 = w.ReelsStyleEngine.applySubtitlePreset('🇵🇭 PH-12_纯白贴纸云朵底_跟读词动态换色换描边 (G3-D11)');
    renderer.renderSubtitle(ph12, seg, 1.1, 1080, 1920);
    const activeStroke = ctx1.ops.filter(o => o.type === 'strokeText' && o.text === 'Diyos').at(-1);
    assert.ok(activeStroke && String(activeStroke.strokeStyle).toUpperCase() === '#991B1B', 'Expected PH-12 active word to switch outline color to #991B1B');

    // B. PH-09 (sc-295): Scroll overlay hollow red rectangle + row-following Christmas tree hops from row 0 to row 1!
    const sc295 = w.resolveBuiltinPreset('sc-295').style;
    const scrollOv = sb.createScrollOverlay({
        ...sc295,
        start: 0,
        end: 4.0,
        content: 'PANGINOONG JESUS\nBASBASAN MO ITO',
    });
    const prevOffLen = sb._offscreenCtxs.length;
    const ctxScrollEarly = createRecordingCtx();
    w.ReelsOverlay.drawOverlay(ctxScrollEarly, scrollOv, 0.4, 1080, 1920);
    const earlyOffOps = sb._offscreenCtxs.slice(prevOffLen).flatMap(c => c.ops);
    const midOffLen = sb._offscreenCtxs.length;
    const ctxScrollLate = createRecordingCtx();
    w.ReelsOverlay.drawOverlay(ctxScrollLate, scrollOv, 3.2, 1080, 1920);
    const lateOffOps = sb._offscreenCtxs.slice(midOffLen).flatMap(c => c.ops);
    const allScrollOps = [
        ...ctxScrollEarly.ops,
        ...ctxScrollLate.ops,
        ...earlyOffOps,
        ...lateOffOps,
    ];
    // Both frames should draw hollow red box stroke (#B91C1C) and vector Christmas tree (#052e16 pine outline + #fde047 golden garland)
    assert.ok(
        allScrollOps.some(o => o.type === 'stroke' && String(o.strokeStyle).toUpperCase() === '#B91C1C'),
        'Expected PH-09 hollow crimson active-word rectangle stroke (#B91C1C)'
    );
    assert.ok(
        earlyOffOps.some(o => o.type === 'stroke' && String(o.strokeStyle).toLowerCase() === '#052e16')
        && lateOffOps.some(o => o.type === 'stroke' && String(o.strokeStyle).toLowerCase() === '#fde047'),
        'Expected PH-09 row-following Christmas tree icon (#052e16 pine + #fde047 garland) to render beside active row across both lines'
    );

    // C. PH-27 (ov-56) & PH-29 (ov-58): Editable orange quote L-frame and dual glow cloud title card decos
    const ov56Layer = sb.createTextCardOverlay(w.resolveBuiltinPreset('ov-56').overlays[0]);
    ov56Layer.card_border_color = '#10B981'; // User changes orange quote & L-frame to emerald green!
    const ctxQuote = createRecordingCtx();
    w.ReelsOverlay.drawOverlay(ctxQuote, ov56Layer, 0.5, 1080, 1920);
    const quoteGlyph = ctxQuote.ops.find(o => o.type === 'fillText' && o.text === '”');
    assert.ok(quoteGlyph, 'Expected PH-27 giant decorative quotation mark ” to render');
    assert.equal(String(quoteGlyph.fillStyle).toUpperCase(), '#10B981', 'Expected PH-27 quotation mark & L-frame to honor user-edited border color');
});
