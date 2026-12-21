const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function makeRecordingCtx() {
    let saveDepth = 0;
    let maxDepth = 0;
    let drawOps = 0;
    const texts = [];
    const filledRects = [];
    const coords = [];

    const checkFinite = (...vals) => {
        for (const v of vals) {
            if (typeof v === 'number' && !Number.isFinite(v)) {
                throw new Error(`Non-finite canvas arg: ${v}`);
            }
        }
    };
    const makeGrad = () => ({
        addColorStop(o, c) {
            checkFinite(o);
            if (typeof c !== 'string' || !c) throw new Error(`Invalid gradient color: ${c}`);
        },
    });

    return {
        _meta() {
            return { saveDepth, maxDepth, drawOps, texts, filledRects, coords };
        },
        fillStyle: '#fff',
        strokeStyle: '#fff',
        lineWidth: 1,
        lineCap: 'butt',
        lineJoin: 'miter',
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        shadowColor: 'transparent',
        shadowBlur: 0,
        shadowOffsetX: 0,
        shadowOffsetY: 0,
        font: '24px sans-serif',
        textAlign: 'left',
        textBaseline: 'alphabetic',
        save() { saveDepth++; if (saveDepth > maxDepth) maxDepth = saveDepth; },
        restore() { saveDepth--; if (saveDepth < 0) throw new Error('Unbalanced restore()'); },
        translate(x, y) { checkFinite(x, y); coords.push([x, y]); },
        rotate(a) { checkFinite(a); },
        scale(x, y) { checkFinite(x, y); },
        transform(a, b, c, d, e, f) { checkFinite(a, b, c, d, e, f); },
        setTransform(a, b, c, d, e, f) { checkFinite(a, b, c, d, e, f); },
        beginPath() {},
        closePath() {},
        moveTo(x, y) { checkFinite(x, y); },
        lineTo(x, y) { checkFinite(x, y); },
        quadraticCurveTo(cpx, cpy, x, y) { checkFinite(cpx, cpy, x, y); },
        bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y) { checkFinite(cp1x, cp1y, cp2x, cp2y, x, y); },
        arc(x, y, r, s, e) { checkFinite(x, y, r, s, e); },
        ellipse(x, y, rx, ry, rot, s, e) { checkFinite(x, y, rx, ry, rot, s, e); },
        rect(x, y, w, h) { checkFinite(x, y, w, h); },
        roundRect(x, y, w, h) { checkFinite(x, y, w, h); },
        clip() {},
        setLineDash(arr) { if (Array.isArray(arr)) arr.forEach(checkFinite); },
        fill() { drawOps++; },
        stroke() { drawOps++; },
        fillRect(x, y, w, h) { checkFinite(x, y, w, h); drawOps++; filledRects.push([x, y, w, h]); },
        strokeRect(x, y, w, h) { checkFinite(x, y, w, h); drawOps++; },
        clearRect(x, y, w, h) { checkFinite(x, y, w, h); },
        fillText(txt, x, y) { checkFinite(x, y); drawOps++; texts.push(String(txt)); },
        strokeText(txt, x, y) { checkFinite(x, y); drawOps++; texts.push(String(txt)); },
        measureText(txt) { return { width: String(txt || '').length * 14 }; },
        createLinearGradient(x0, y0, x1, y1) { checkFinite(x0, y0, x1, y1); return makeGrad(); },
        createRadialGradient(x0, y0, r0, x1, y1, r1) { checkFinite(x0, y0, r0, x1, y1, r1); return makeGrad(); },
        drawImage() { drawOps++; },
    };
}

function makeOverlaySandbox() {
    const sb = {
        console,
        Math,
        Date,
        JSON,
        Set,
        Map,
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
        performance: { now: () => 1000 },
        localStorage: {
            _d: new Map(),
            getItem(k) { return this._d.has(k) ? this._d.get(k) : null; },
            setItem(k, v) { this._d.set(k, String(v)); },
            removeItem(k) { this._d.delete(k); },
        },
        document: {
            createElement() { return { getContext: () => makeRecordingCtx(), width: 1080, height: 1920 }; },
            getElementById() { return null; },
            querySelector() { return null; },
            querySelectorAll() { return []; },
        },
        navigator: { userAgent: 'node-test' },
    };
    sb.window = sb;
    sb.globalThis = sb;
    sb.self = sb;
    for (const rel of [
        'src/reels-intro-audio.js',
        'src/reels-xmas-ae-intros.js',
        'src/reels-xmas-viral-pack.js',
        'src/reels-story-stickers.js',
        'src/reels-canvas-renderer.js',
        'src/reels-overlay.js',
    ]) {
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, { filename: rel });
    }
    return sb;
}

test('3 new fly-in envelope greeting card stickers render cleanly across all animation phases', () => {
    const sb = makeOverlaySandbox();
    const expectedIds = [
        'story_envelope_card_xmas',
        'story_envelope_card_faith',
        'story_envelope_card_2027',
    ];
    for (const id of expectedIds) {
        assert.ok(sb.HOLIDAY_ICON_SET.has(id), `Sticker ${id} missing from HOLIDAY_ICON_SET`);
        const samples = [0.25, 1.35, 2.35, 3.6];
        for (const t of samples) {
            const ctx = makeRecordingCtx();
            const drawn = sb.drawHolidayStickerIcon(ctx, id, 540, 960, 340, { time: t });
            assert.equal(drawn, true, `${id} should return true at t=${t}`);
            const m = ctx._meta();
            assert.equal(m.saveDepth, 0, `${id} unbalanced save/restore at t=${t}`);
            assert.ok(m.drawOps >= 12, `${id} should draw rich geometry at t=${t}, got ${m.drawOps}`);
        }
        const thumbCtx = makeRecordingCtx();
        assert.equal(sb.drawHolidayStickerIcon(thumbCtx, id, 32, 32, 48, { thumbnail: true, time: 0.4 }), true);
        assert.equal(thumbCtx._meta().saveDepth, 0);
    }
});

test('4 new full-screen envelope greeting card intro presets register and render cleanly across aspect ratios', () => {
    const sb = makeOverlaySandbox();
    const RO = sb.window.ReelsOverlay;
    const RIA = sb.window.ReelsIntroAudio;
    const presetIds = [
        'intro_envelope_card_xmas_ig',
        'intro_envelope_card_faith_blessing',
        'intro_envelope_card_nye_2027',
        'intro_envelope_card_transparent',
    ];

    for (const pid of presetIds) {
        const preset = RO.INTRO_COUNTDOWN_PRESETS[pid];
        assert.ok(preset, `Missing intro preset ${pid}`);
        assert.equal(preset.intro_layout, 'envelope_card_fly_open');
        assert.equal(preset.intro_category, 'envelope_card');
        assert.equal(preset.intro_is_new, true);

        const defaultTrackId = RIA.getDefaultIntroAudioForPreset(preset);
        assert.ok(RIA.getIntroAudioTrackMeta(defaultTrackId), `${pid} audio track ${defaultTrackId} must exist`);

        const ov = RO.createIntroCountdownOverlay({ intro_style: pid });
        for (const [W, H] of [[1080, 1920], [1920, 1080], [1080, 1080]]) {
            for (const t of [0.3, 1.35, 2.1, 3.4]) {
                const ctx = makeRecordingCtx();
                RO.drawOverlay(ctx, ov, t, W, H);
                const m = ctx._meta();
                assert.equal(m.saveDepth, 0, `${pid} unbalanced save/restore (${W}x${H} @ ${t}s)`);
                assert.ok(m.drawOps >= 20, `${pid} too few draw ops (${m.drawOps}) at ${W}x${H} @ ${t}s`);
                if (pid === 'intro_envelope_card_transparent' && t !== 2.1) {
                    const hasFullBgFill = m.filledRects.some(([x, y, rw, rh]) => x === 0 && y === 0 && rw === W && rh === H);
                    assert.equal(hasFullBgFill, false, `Transparent envelope preset must not fill an opaque backdrop at t=${t}`);
                }
                if (pid === 'intro_envelope_card_xmas_ig' && t === 0.3) {
                    const hasFullBgFill = m.filledRects.some(([x, y, rw, rh]) => x === 0 && y === 0 && rw === W && rh === H);
                    assert.equal(hasFullBgFill, true, 'Full-scene Christmas envelope preset should paint its midnight backdrop');
                }
            }
        }
    }
});

test('hook-video-library service scans nested series folders, lists cache, and blocks path traversal deletes', () => {
    const svc = require('../electron/services/hook-video-library.js');
    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-hook-lib-'));
    try {
        const userDataDir = path.join(tmpBase, 'userdata');
        const scanRoot = path.join(tmpBase, 'my-hooks');
        const seriesA = path.join(scanRoot, '圣诞拆封系列');
        const seriesB = path.join(scanRoot, '跨年烟花系列');
        fs.mkdirSync(seriesA, { recursive: true });
        fs.mkdirSync(seriesB, { recursive: true });

        fs.writeFileSync(path.join(seriesA, '01_xmas_envelope.mp4'), Buffer.alloc(64, 1));
        fs.writeFileSync(path.join(seriesA, 'ignore_me.txt'), 'nope');
        fs.writeFileSync(path.join(seriesB, '02_nye_2027.mov'), Buffer.alloc(48, 2));
        fs.writeFileSync(path.join(scanRoot, 'root_hook.mp4'), Buffer.alloc(32, 3));

        const scanRes = svc.scanHookVideoFolder(scanRoot, { maxDepth: 2 });
        assert.equal(scanRes.ok, true);
        assert.equal(scanRes.items.length, 3);
        const bySeries = new Map();
        for (const it of scanRes.items) {
            bySeries.set(it.series, (bySeries.get(it.series) || 0) + 1);
        }
        assert.equal(bySeries.get('圣诞拆封系列'), 1);
        assert.equal(bySeries.get('跨年烟花系列'), 1);
        assert.equal(bySeries.get('my-hooks'), 1);

        // Cache output resolution + listing + safe delete
        const cacheDir = path.join(userDataDir, 'hook-videos');
        const resolved = svc.resolveCachedOutputPath('hook_envelope_card_xmas_ig.mp4', '圣诞信封系列', cacheDir);
        assert.equal(resolved.ok, true);
        assert.ok(resolved.outputPath.startsWith(resolved.cacheDir));
        fs.writeFileSync(resolved.outputPath, Buffer.alloc(128, 7));

        const cached = svc.listCachedHookVideos(cacheDir);
        assert.equal(cached.items.length, 1);
        assert.equal(cached.items[0].series, '圣诞信封系列');
        assert.equal(cached.items[0].source, 'rendered');

        // Path traversal delete outside cacheDir MUST be rejected
        const outsideFile = path.join(tmpBase, 'outside_secret.mp4');
        fs.writeFileSync(outsideFile, Buffer.alloc(16, 9));
        const badDel = svc.deleteCachedHookVideo(outsideFile, cacheDir);
        assert.equal(badDel.ok, false);
        assert.equal(fs.existsSync(outsideFile), true);

        // Legitimate cached file delete succeeds
        const goodDel = svc.deleteCachedHookVideo(resolved.outputPath, cacheDir);
        assert.equal(goodDel.ok, true);
        assert.equal(fs.existsSync(resolved.outputPath), false);
    } finally {
        fs.rmSync(tmpBase, { recursive: true, force: true });
    }
});

test('Standalone hook video series UI is cleanly separated from intro tab in index.html, ReelsEffectDrawer, and ReelsHookPanel', () => {
    const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    assert.ok(html.includes('data-subtab="intro"'), 'intro subtab must remain intact');
    assert.ok(html.includes('data-subtab="hook"'), 'standalone hook subtab must exist');
    assert.ok(html.includes('id="inspector-tab-hook"'), 'standalone #inspector-tab-hook container must exist');
    assert.ok(html.includes('id="reels-hook-panel-root"'), '#reels-hook-panel-root must exist');
    assert.ok(html.includes('<script src="reels-hook-panel.js"></script>'), 'reels-hook-panel.js must be loaded in index.html');
    assert.match(html, /_REELS_STUDIO_SUBTABS\s*=\s*\[[^\]]*'intro'[^\]]*'hook'/);

    const drawerSrc = fs.readFileSync(path.join(ROOT, 'src/reels-effect-drawer.js'), 'utf8');
    assert.match(drawerSrc, /VALID_MODES\s*=\s*\[[^\]]*'hook'/);
    assert.ok(drawerSrc.includes('refreshHookLibrary()'));

    const apiRouterSrc = fs.readFileSync(path.join(ROOT, 'electron/apiRouter.js'), 'utf8');
    for (const route of [
        'hook-library/info',
        'hook-library/scan-folder',
        'hook-library/resolve-output',
        'hook-library/delete-cached',
        'hook-library/open-cache-dir',
    ]) {
        assert.ok(apiRouterSrc.includes(`'${route}'`), `Missing API route ${route}`);
    }

    const hookMod = require('../src/reels-hook-panel.js');
    assert.ok(Array.isArray(hookMod.BUILTIN_HOOK_VIDEO_TEMPLATES));
    assert.ok(hookMod.BUILTIN_HOOK_VIDEO_TEMPLATES.length >= 12);
    assert.ok(hookMod.BUILTIN_HOOK_VIDEO_TEMPLATES.some((t) => t.introStyle === 'intro_envelope_card_xmas_ig'));
    assert.ok(hookMod.BUILTIN_HOOK_VIDEO_TEMPLATES.some((t) => t.introStyle === 'xmas_viral_01_curtain_crimson_3layer'));
});

test('20 viral Christmas 2026 intros and 15 viral Christmas decor borders render cleanly and wire into all export bundles', () => {
    const sb = makeOverlaySandbox();
    const RO = sb.window.ReelsOverlay;
    const RIA = sb.window.ReelsIntroAudio;
    const VP = sb.window.ReelsXmasViralPack;

    assert.equal(VP.RAW_XMAS_VIRAL_INTROS.length, 20, 'Must define exactly 20 viral Christmas intros');
    assert.equal(VP.RAW_XMAS_VIRAL_DECORS.length, 15, 'Must define exactly 15 viral Christmas decor borders');

    for (const [id] of VP.RAW_XMAS_VIRAL_INTROS) {
        const preset = RO.INTRO_COUNTDOWN_PRESETS[id];
        assert.ok(preset, `Missing intro preset ${id}`);
        assert.equal(preset.intro_layout, 'xmas_viral_motion');
        assert.equal(preset.intro_category, 'xmas_viral');
        const trackId = RIA.getDefaultIntroAudioForPreset(preset);
        assert.ok(RIA.getIntroAudioTrackMeta(trackId), `${id} audio track ${trackId} must exist`);

        const ov = RO.createIntroCountdownOverlay({ intro_style: id });
        for (const [W, H] of [[1080, 1920], [1920, 1080], [1080, 1080]]) {
            for (const t of [0.25, 1.15, 2.2]) {
                const ctx = makeRecordingCtx();
                RO.drawOverlay(ctx, ov, t, W, H);
                const m = ctx._meta();
                assert.equal(m.saveDepth, 0, `${id} unbalanced save/restore (${W}x${H} @ ${t}s)`);
                assert.ok(m.drawOps >= 4, `${id} rendered too few ops (${m.drawOps}) at ${W}x${H} @ ${t}s`);
            }
        }
    }

    for (const [id, , expectedKind] of VP.RAW_XMAS_VIRAL_DECORS) {
        const cfg = RO.DECOR_OVERLAY_STYLES[id];
        assert.ok(cfg, `Missing decor style ${id}`);
        assert.equal(RO.getDecorStyleKind(id, cfg), expectedKind, `${id} decor_kind mismatch`);
        const ov = RO.createDecorOverlay({ decor_style: id, x: 0, y: 0, w: 1080, h: 1920, start: 0, end: 10 });
        const ctx = makeRecordingCtx();
        RO.drawOverlay(ctx, ov, 1.2, 1080, 1920);
        const m = ctx._meta();
        assert.equal(m.saveDepth, 0, `${id} unbalanced save/restore`);
        assert.ok(m.drawOps >= 4, `${id} rendered too few ops (${m.drawOps})`);
    }

    // Verify full export/worker/packaging wiring
    for (const rel of [
        'src/index.html',
        'electron/main.js',
        'electron/services/ffmpeg-rawvideo.js',
        'electron/shadow-renderer.html',
        'package.json',
    ]) {
        const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        assert.ok(txt.includes('reels-xmas-viral-pack.js') || txt.includes('xmasViralPack'), `${rel} must reference reels-xmas-viral-pack.js`);
    }
});
