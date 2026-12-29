const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function makeMockCanvas2D() {
    const ops = [];
    const ctx = {
        _ops: ops,
        font: '700 40px Nunito',
        fillStyle: '#fff',
        strokeStyle: '#000',
        lineWidth: 1,
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        shadowColor: 'transparent',
        shadowBlur: 0,
        shadowOffsetX: 0,
        shadowOffsetY: 0,
        textAlign: 'left',
        textBaseline: 'alphabetic',
        lineCap: 'butt',
        lineJoin: 'miter',
        save() { ops.push(['save']); },
        restore() { ops.push(['restore']); },
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        bezierCurveTo() {},
        arc() {},
        rect() {},
        roundRect() {},
        clip() {},
        translate(x, y) { ops.push(['translate', x, y]); },
        rotate() {},
        scale() {},
        fill() { ops.push(['fill']); },
        stroke() { ops.push(['stroke']); },
        fillRect(x, y, w, h) { ops.push(['fillRect', x, y, w, h]); },
        strokeRect() {},
        clearRect() {},
        drawImage(...args) { ops.push(['drawImage', ...args]); },
        fillText(text, x, y) { ops.push(['fillText', String(text), Number(x), Number(y)]); },
        strokeText(text, x, y) { ops.push(['strokeText', String(text), Number(x), Number(y)]); },
        measureText(t) { return { width: String(t || '').length * 22 }; },
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; },
    };
    return ctx;
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. Bug #1: Textcard X/Y Offset Sliders Unlocked in Auto-Fit / Auto-Center
// ═══════════════════════════════════════════════════════════════════════════
test('v4.9.6 Bug #1: Textcard X/Y sliders remain enabled & active when auto_fit / auto_center_v are enabled', () => {
    const panelSrc = fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8');
    // Verify _syncTextcardAutoFitModeUI no longer locks X/Y sliders behind disableOffsets
    const fnStart = panelSrc.indexOf('_syncTextcardAutoFitModeUI() {');
    assert.ok(fnStart !== -1, '_syncTextcardAutoFitModeUI method definition must exist');
    const fnSlice = panelSrc.slice(fnStart, fnStart + 1800);
    assert.ok(!/const\s+disableOffsets\s*=\s*autoFit\s*\|\|\s*autoCenter/.test(fnSlice), 'Must NOT disable X/Y sliders when autoFit || autoCenter is true');
    for (const id of ['rop-offset-x', 'rop-offset-y', 'rop-title-offset-x', 'rop-title-offset-y', 'rop-body-offset-x', 'rop-body-offset-y', 'rop-footer-offset-x', 'rop-footer-offset-y']) {
        assert.ok(fnSlice.includes(`toggleControl('${id}', false)`), `Offset slider ${id} must remain enabled in auto_fit/auto_center_v mode`);
    }

    // Functional canvas verification: shifting body_offset_x/y & offset_y must move drawn text coordinates
    const { drawOverlay } = require('../src/reels-overlay.js');
    const baseOv = {
        type: 'textcard',
        enabled: true,
        start: 0,
        end: 10,
        x: 90,
        y: 360,
        w: 900,
        h: 700,
        auto_fit: true,
        auto_center_v: true,
        card_enabled: true,
        card_color: '#FFFFFF',
        card_opacity: 230,
        title_text: '',
        body_text: 'God bless your home today. Amen.',
        footer_text: '',
        body_font_family: 'Montserrat',
        body_fontsize: 48,
        body_color: '#111111',
        offset_y: 0,
        body_offset_x: 0,
        body_offset_y: 0,
    };

    const ctx0 = makeMockCanvas2D();
    drawOverlay(ctx0, baseOv, 1.0, 1080, 1920);
    const text0 = ctx0._ops.find(op => op[0] === 'fillText' && op[1].includes('God'));
    assert.ok(text0, 'Baseline textcard should draw body text');

    const shiftedOv = { ...baseOv, offset_y: 120, body_offset_x: 85, body_offset_y: -40 };
    const ctx1 = makeMockCanvas2D();
    drawOverlay(ctx1, shiftedOv, 1.0, 1080, 1920);
    const text1 = ctx1._ops.find(op => op[0] === 'fillText' && op[1].includes('God'));
    assert.ok(text1, 'Shifted textcard should draw body text');

    const dx = text1[2] - text0[2];
    const dy = text1[3] - text0[3];
    assert.ok(Math.abs(dx - 85) <= 2, `Expected body_offset_x to shift X by ~85px even with auto_fit=true, got dx=${dx}`);
    assert.ok(Math.abs(dy - (120 - 40)) <= 2, `Expected offset_y + body_offset_y to shift Y by ~80px even with auto_center_v=true, got dy=${dy}`);
});

// ═══════════════════════════════════════════════════════════════════════════
// 2. Bug #2A: AutoEdit Long Oral Script Clip Order Protection (Repeated Phrases)
// ═══════════════════════════════════════════════════════════════════════════
test('v4.9.6 Bug #2A: Long oral script with repeated phrases keeps strictly monotonic clip order in second half', () => {
    const autoEdit = require('../electron/services/autoEdit.js');
    const { normalizeText } = autoEdit;
    const { findBestWordWindowAvoidingRanges } = autoEdit._test;
    assert.equal(typeof findBestWordWindowAvoidingRanges, 'function', 'findBestWordWindowAvoidingRanges must be exported in _test');

    // Construct a realistic 24-segment long oral prayer script with repeated hooks/refrains
    const sentences = [
        'Good morning my beloved friend in Christ',
        'Thank you Jesus for waking us up today',
        'I declare peace over your family right now',
        'May the Lord guard every step you take',
        'Thank you Jesus for your endless mercy',
        'No weapon formed against you shall prosper',
        'Open your heart to receive divine favor',
        'He sees every tear you cried in secret',
        'God bless you and strengthen your spirit',
        'Walk boldly into your new season of grace',
        'Every closed door is opening by faith',
        'Thank you Jesus for healing every wound',
        'Your household is covered under holy wings',
        'Rest in His promise when the night feels long',
        'God bless you with wisdom and clear vision',
        'Joy is returning to your table this week',
        'Fear has no authority over your future',
        'Thank you Jesus for the breakthrough ahead',
        'Angels are watching over your coming and going',
        'Speak life over your children every morning',
        'God bless you with abundant peace and strength',
        'Receive this prayer with a grateful heart',
        'Share this blessing with someone you love',
        'Thank you Jesus forever and ever Amen',
    ];

    const scriptWords = [];
    let wordIndex = 0;
    for (let li = 0; li < sentences.length; li++) {
        for (const raw of sentences[li].split(/\s+/)) {
            scriptWords.push({ raw, norm: normalizeText(raw), lineIdx: li, wordIndex });
            wordIndex++;
        }
    }

    // Simulate matching all 24 clips sequentially using the v4.9.6 algorithm (avoiding usedRanges + local cursor bonus)
    const usedRanges = [];
    let scriptCursor = 0;
    const assignedStarts = [];

    for (let i = 0; i < sentences.length; i++) {
        const clipText = sentences[i];
        const wordsLen = clipText.split(/\s+/).length;
        const localSpan = Math.max(90, wordsLen * 6, Math.round(scriptWords.length * 0.22));
        const localSlice = scriptWords.slice(scriptCursor, scriptCursor + localSpan);
        const localMatch = findBestWordWindowAvoidingRanges(localSlice, clipText, 0.60, usedRanges, scriptCursor);
        const searchSlice = scriptWords.slice(scriptCursor);
        const cursorMatch = findBestWordWindowAvoidingRanges(searchSlice, clipText, 0.60, usedRanges, scriptCursor);
        const globalMatch = findBestWordWindowAvoidingRanges(scriptWords, clipText, 0.60, usedRanges, 0);

        const cands = [];
        if (localMatch) cands.push({ start: scriptCursor + localMatch.startIdx, end: scriptCursor + localMatch.endIdx, adj: localMatch.adjustedScore + 0.055 });
        if (cursorMatch) cands.push({ start: scriptCursor + cursorMatch.startIdx, end: scriptCursor + cursorMatch.endIdx, adj: cursorMatch.adjustedScore + 0.025 });
        if (globalMatch) cands.push({ start: globalMatch.startIdx, end: globalMatch.endIdx, adj: globalMatch.adjustedScore });
        cands.sort((a, b) => b.adj - a.adj || a.start - b.start);

        assert.ok(cands.length > 0, `Clip #${i + 1} must match`);
        const best = cands[0];
        usedRanges.push({ start: best.start, end: best.end });
        assignedStarts.push(best.start);
        if (best.end >= scriptCursor) {
            scriptCursor = best.end + 1;
        }
    }

    for (let i = 1; i < assignedStarts.length; i++) {
        assert.ok(
            assignedStarts[i] > assignedStarts[i - 1],
            `Clip #${i + 1} scrambled out of order: start ${assignedStarts[i]} <= prev ${assignedStarts[i - 1]}`
        );
    }

    // Also verify autoEdit.js source preserves post-concat subtitle timeline offset remapping
    const autoEditSrc = fs.readFileSync(path.join(ROOT, 'electron/services/autoEdit.js'), 'utf8');
    assert.ok(autoEditSrc.includes('clipTimelineOffsetsSec'), 'autoEdit.js must remap subtitle cues using actual concat clipTimelineOffsetsSec');
    assert.ok(autoEditSrc.includes('findBestWordWindowAvoidingRanges(localSlice'), 'autoEdit.js cut_first must use local cursor avoiding ranges');
});

// ═══════════════════════════════════════════════════════════════════════════
// 3. Bug #2B: Real FFmpeg Multi-Clip (>8 Batch Tree) Concat A/V & Subtitle Sync
// ═══════════════════════════════════════════════════════════════════════════
test('v4.9.6 Bug #2B: Real FFmpeg concatClips & concatClipsWithTransitions (10 clips > batch 8) keep exact timeline offsets and zero A/V drift', async () => {
    const ffmpegService = require('../electron/services/ffmpeg.js');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-v496-sync-'));
    try {
        const clipPaths = [];
        // Generate 10 real short clips with slight duration variations (0.85s .. 1.12s) at 30fps
        const clipDurs = [0.90, 0.85, 1.05, 0.95, 0.88, 1.12, 0.92, 0.86, 1.04, 0.96];
        for (let i = 0; i < clipDurs.length; i++) {
            const p = path.join(tmpDir, `clip_${String(i).padStart(2, '0')}.mp4`);
            const freq = 320 + i * 35;
            await ffmpegService.runCommand('ffmpeg', [
                '-y',
                '-f', 'lavfi', '-i', `color=c=0x1e293b:s=320x180:r=30:d=${clipDurs[i]}`,
                '-f', 'lavfi', '-i', `sine=frequency=${freq}:sample_rate=48000:duration=${clipDurs[i]}`,
                '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
                '-c:a', 'aac', '-b:a', '96k', '-ar', '48000', '-ac', '2',
                '-shortest', p,
            ], { timeout: 60000 });
            clipPaths.push(p);
        }

        // Case 1: Hard-cut concatClips (10 clips)
        const outHard = path.join(tmpDir, 'out_hard.mp4');
        const hardRes = await ffmpegService.concatClips({
            clips: clipPaths,
            outputPath: outHard,
            targetWidth: 320,
            targetHeight: 180,
            fps: 30,
            preset: 'ultrafast',
        });
        assert.ok(Array.isArray(hardRes.clipTimelineOffsetsSec) && hardRes.clipTimelineOffsetsSec.length === 10, 'concatClips must return 10 exact clipTimelineOffsetsSec');
        assert.ok(Array.isArray(hardRes.clipDurationsSec) && hardRes.clipDurationsSec.length === 10, 'concatClips must return 10 clipDurationsSec');
        for (let i = 1; i < 10; i++) {
            assert.ok(hardRes.clipTimelineOffsetsSec[i] > hardRes.clipTimelineOffsetsSec[i - 1], `Hard-cut offset ${i} must increase`);
        }
        const hardInfo = await ffmpegService.getDurationDetailed(outHard);
        const hardVDur = Number(hardInfo.video || hardInfo.duration || 0);
        const hardADur = Number(hardInfo.audio || hardInfo.duration || 0);
        assert.ok(Math.abs(hardVDur - hardADur) < 0.12, `Hard-cut A/V drift too large: V=${hardVDur.toFixed(3)}s A=${hardADur.toFixed(3)}s`);
        const hardEndEst = hardRes.clipTimelineOffsetsSec[9] + hardRes.clipDurationsSec[9];
        assert.ok(Math.abs(hardEndEst - hardVDur) < 0.18, `Hard-cut clip #10 timeline end (${hardEndEst.toFixed(3)}s) drifted from actual V (${hardVDur.toFixed(3)}s)`);

        // Case 2: Transition concatClipsWithTransitions (10 clips -> forces divide-and-conquer batch tree > 8!)
        const outXfade = path.join(tmpDir, 'out_xfade.mp4');
        const xfadeRes = await ffmpegService.concatClipsWithTransitions({
            clips: clipPaths,
            outputPath: outXfade,
            transition: 'fade',
            transitionDuration: 0.25,
            targetWidth: 320,
            targetHeight: 180,
            fps: 30,
            preset: 'ultrafast',
        });
        assert.ok(Array.isArray(xfadeRes.clipTimelineOffsetsSec) && xfadeRes.clipTimelineOffsetsSec.length === 10, 'concatClipsWithTransitions must return 10 leaf offsets across batch tree');
        for (let i = 1; i < 10; i++) {
            assert.ok(xfadeRes.clipTimelineOffsetsSec[i] > xfadeRes.clipTimelineOffsetsSec[i - 1], `Transition offset ${i} must increase`);
        }
        const xfadeInfo = await ffmpegService.getDurationDetailed(outXfade);
        const xfadeVDur = Number(xfadeInfo.video || xfadeInfo.duration || 0);
        const xfadeADur = Number(xfadeInfo.audio || xfadeInfo.duration || 0);
        assert.ok(Math.abs(xfadeVDur - xfadeADur) < 0.12, `Transition batch-tree A/V drift too large: V=${xfadeVDur.toFixed(3)}s A=${xfadeADur.toFixed(3)}s`);
        const xfadeEndEst = xfadeRes.clipTimelineOffsetsSec[9] + xfadeRes.clipDurationsSec[9];
        assert.ok(Math.abs(xfadeEndEst - xfadeVDur) < 0.18, `Transition clip #10 timeline end (${xfadeEndEst.toFixed(3)}s) drifted from actual V (${xfadeVDur.toFixed(3)}s)`);
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

// ═══════════════════════════════════════════════════════════════════════════
// 4. Bug #3: Clipboard Permission & Native Electron Read Fallback
// ═══════════════════════════════════════════════════════════════════════════
test('v4.9.6 Bug #3: Electron allows trusted clipboard-read & voiceover-workflow parses HTML tables via native clipboard API', async () => {
    const mainSrc = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    const preloadSrc = fs.readFileSync(path.join(ROOT, 'electron/preload.js'), 'utf8');
    const vwSrc = fs.readFileSync(path.join(ROOT, 'src/voiceover-workflow.js'), 'utf8');
    const sortSrc = fs.readFileSync(path.join(ROOT, 'src/sort-upload.js'), 'utf8');

    assert.ok(mainSrc.includes("'clipboard-read'") && mainSrc.includes("'clipboard-sanitized-write'"), 'electron/main.js must allow clipboard-read/write for trusted renderer origins');
    assert.ok(preloadSrc.includes('readClipboardText:') && preloadSrc.includes('readClipboardHtml:'), 'electron/preload.js must expose native readClipboardText & readClipboardHtml');
    assert.ok(vwSrc.includes('window.electronAPI.readClipboardHtml'), 'voiceover-workflow.js must prioritize native Electron clipboard HTML read');
    assert.ok(sortSrc.includes('window.electronAPI.readClipboardText'), 'sort-upload.js batchPaste must prioritize native Electron clipboard text read');

    // Execute vwPasteFromClipboard in a sandbox where navigator.clipboard.read() THROWS Read permission denied
    const fnStart = vwSrc.indexOf('async function vwPasteFromClipboard()');
    const fnEnd = vwSrc.indexOf('\nfunction ', fnStart + 10);
    assert.ok(fnStart !== -1 && fnEnd > fnStart, 'Must locate vwPasteFromClipboard');
    const fnCode = vwSrc.slice(fnStart, fnEnd);

    let pushedTasks = [];
    let toastMsg = '';
    const sandbox = {
        vwTasks: [],
        vwWorkflowBatchOutputDir: '',
        vwLooksLikeBgmPath: () => false,
        vwApplyFolderGrouping: (r) => r,
        renderVWTasks() { pushedTasks = sandbox.vwTasks.slice(); },
        updateVWTaskCount() {},
        resetVWWorkflowUI() {},
        showToast(msg) { toastMsg = String(msg || ''); },
        console,
        navigator: {
            clipboard: {
                async read() { throw new Error("Failed to execute 'read' on 'Clipboard': Read permission denied"); },
                async readText() { throw new Error("Read permission denied"); },
            },
        },
        window: {
            electronAPI: {
                readClipboardHtml: () => '<table><tr><td>Praise the Lord today</td><td>Praise the Lord<br>today</td><td>voice_abc</td><td></td><td>01-Folder</td></tr></table>',
                readClipboardText: () => 'Praise the Lord today\tPraise the Lord today\tvoice_abc',
            },
        },
        document: {
            getElementById: () => null,
        },
        DOMParser: class {
            parseFromString(html) {
                // Minimal table parser sufficient to verify HTML path execution
                const cellTexts = [];
                const re = /<td[^>]*>([\s\S]*?)<\/td>/gi;
                let m;
                while ((m = re.exec(html))) {
                    cellTexts.push(m[1].replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''));
                }
                const cells = cellTexts.map(txt => ({
                    textContent: txt,
                    cloneNode() {
                        return {
                            querySelectorAll() { return []; },
                            textContent: txt,
                        };
                    },
                }));
                return {
                    querySelectorAll(sel) {
                        if (sel === 'tr') return [{ querySelectorAll: () => cells }];
                        return [];
                    },
                };
            }
        },
    };
    vm.runInNewContext(`${fnCode}; this.__run = vwPasteFromClipboard;`, sandbox);
    await sandbox.__run();
    assert.equal(pushedTasks.length, 1, `Should parse 1 row from native Electron HTML clipboard even when navigator.clipboard throws; toast=${toastMsg}`);
    assert.equal(pushedTasks[0].ttsText, 'Praise the Lord today');
    assert.equal(pushedTasks[0].subtitleText, 'Praise the Lord\ntoday');
    assert.equal(pushedTasks[0].voiceId, 'voice_abc');
    assert.equal(pushedTasks[0].folderName, '01-Folder');
});

// ═══════════════════════════════════════════════════════════════════════════
// 5. Feature: Yuqing 1225 Subtitle Presets (sub-458, sub-459) & 6 Luxury Decors
// ═══════════════════════════════════════════════════════════════════════════
test('v4.9.6 Feature: Yuqing 1225 subtitle presets (sub-458/459), 6 photorealistic Amen bottom decors, and full wiring', () => {
    const { resolveBuiltinPreset, REELS_BUILTIN_PRESETS } = require('../src/reels-presets-init.js');
    const p458 = resolveBuiltinPreset('sub-458');
    const p459 = resolveBuiltinPreset('sub-459');
    assert.ok(p458 && p458.name.includes('雨晴1225同款'), 'sub-458 must resolve');
    assert.ok(p459 && p459.name.includes('雨晴1225同款'), 'sub-459 must resolve');
    const s458 = REELS_BUILTIN_PRESETS[p458.name];
    const s459 = REELS_BUILTIN_PRESETS[p459.name];
    assert.equal(s458.font_family, 'Nunito');
    assert.equal(s458.color_outline, '#5A0A1B');
    assert.equal(s458.border_width, 9);
    assert.equal(s458.pos_y, 0.62);
    assert.equal(s459.karaoke_highlight, true);
    assert.equal(s459.color_outline, '#5A0A1B');

    // Verify reels-yuqing-amen-pack.js & DECOR_OVERLAY_STYLES registration
    const pack = require('../src/reels-yuqing-amen-pack.js');
    const { DECOR_OVERLAY_STYLES, drawOverlay } = require('../src/reels-overlay.js');
    const expectedDecorIds = [
        'yuqing_amen_script_pearl',
        'yuqing_amen_ruby_serif',
        'yuqing_amen_diamond_ruby',
        'yuqing_amen_baroque_gem',
        'yuqing_amen_4scene_cycle',
        'yuqing_rose_gold_heart_blank',
    ];
    assert.equal(pack.YUQING_AMEN_SPRITE_KEYS.length, 5, 'Must embed 5 photorealistic transparent WebP jewelry sprites');
    for (const id of expectedDecorIds) {
        assert.ok(DECOR_OVERLAY_STYLES[id], `DECOR_OVERLAY_STYLES must register ${id}`);
        assert.equal(DECOR_OVERLAY_STYLES[id].decor_kind, 'animated_border');
        assert.equal(DECOR_OVERLAY_STYLES[id].category, 'dynamic_frame');

        // Render both 9:16 and 16:9 without error
        for (const [cw, ch] of [[1080, 1920], [1920, 1080]]) {
            const ctx = makeMockCanvas2D();
            drawOverlay(ctx, {
                type: 'decor',
                enabled: true,
                start: 0,
                end: 30,
                x: 0,
                y: 0,
                w: cw,
                h: ch,
                decor_style: id,
            }, 5.8, cw, ch);
            assert.ok(ctx._ops.length > 15, `${id} at ${cw}x${ch} must produce canvas draw operations`);
        }
    }

    // Verify full script wiring & version 4.9.6
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const mainJs = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    const rawvideoJs = fs.readFileSync(path.join(ROOT, 'electron/services/ffmpeg-rawvideo.js'), 'utf8');
    const shadowHtml = fs.readFileSync(path.join(ROOT, 'electron/shadow-renderer.html'), 'utf8');

    assert.match(pkg.version, /^4\.9\.\d+/);
    assert.ok(pkg.build.files.includes('src/reels-yuqing-amen-pack.js'));
    assert.ok(html.includes(`v${pkg.version}`) && html.includes('src="reels-yuqing-amen-pack.js"'));
    assert.ok(html.indexOf('src="reels-yuqing-amen-pack.js"') < html.indexOf('src="reels-overlay.js"'), 'reels-yuqing-amen-pack.js must load before reels-overlay.js');
    assert.equal((mainJs.match(/['"]reels-yuqing-amen-pack\.js['"]/g) || []).length, 2, 'electron/main.js must wire reels-yuqing-amen-pack.js in both WYSIWYG worker script arrays');
    assert.ok(rawvideoJs.includes('reels-yuqing-amen-pack.js'), 'ffmpeg-rawvideo.js must pass yuqingAmenPack');
    assert.ok(shadowHtml.includes('scriptPaths.yuqingAmenPack'), 'shadow-renderer.html must load yuqingAmenPack');
});
