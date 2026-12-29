const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

test('Batch-cut backend applies even-dimension safe scale and exposes has_audio in /media/info', () => {
    const ffmpegSrc = fs.readFileSync(path.join(ROOT, 'electron/services/ffmpeg.js'), 'utf8');
    const routerSrc = fs.readFileSync(path.join(ROOT, 'electron/apiRouter.js'), 'utf8');

    const batchCutStart = ffmpegSrc.indexOf('async function batchCut(');
    assert.ok(batchCutStart !== -1, 'batchCut must exist in ffmpeg.js');
    const batchCutSlice = ffmpegSrc.slice(batchCutStart, batchCutStart + 2600);
    assert.ok(batchCutSlice.includes('scale=trunc(iw/2)*2:trunc(ih/2)*2'), 'batchCut precise mode must normalize odd AI video dimensions');
    assert.ok(batchCutSlice.includes('if (totalDuration && end > totalDuration + 0.05) end = totalDuration'), 'batchCut must clamp overshot end time safely');

    const infoIdx = routerSrc.indexOf("case 'media/info':");
    assert.ok(infoIdx !== -1, 'media/info route must exist');
    const infoSlice = routerSrc.slice(infoIdx, infoIdx + 600);
    assert.ok(infoSlice.includes('hasAudioTrack') && infoSlice.includes('has_audio'), 'media/info must return has_audio for silent AI video detection');
});

test('Batch-cut smart guard stays silent on healthy clips and auto-prompts on problem AI assets or >= 2 errors', () => {
    const appSrc = fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8');
    const startIdx = appSrc.indexOf('const batchCutSmartGuardState = {');
    const endIdx = appSrc.indexOf('// ---- 剪辑点预览 ----', startIdx);
    assert.ok(startIdx !== -1 && endIdx > startIdx, 'Must locate batchCutSmartGuard block in src/app.js');
    const guardCode = appSrc.slice(startIdx, endIdx);

    const modals = [];
    const toasts = [];
    const addedRows = [];
    const checkboxes = { 'batchcut-precise-mode': { checked: true } };

    const sandbox = {
        batchCutFilePath: 'C:\\clips\\veo_nativity_01.mp4',
        batchCutSegments: [],
        escapeHtml: (s) => String(s || ''),
        formatBatchCutTime: (sec) => `00:00:${Number(sec).toFixed(2)}`,
        batchCutAddRow: (name, s, e) => addedRows.push({ name, s, e }),
        toggleBatchCutPaddingUI: () => {},
        showToast: (msg, type) => toasts.push({ msg, type }),
        startBatchCut: () => {},
        document: {
            body: { appendChild: (el) => modals.push(el) },
            getElementById: (id) => checkboxes[id] || null,
            createElement: () => ({ id: '', style: {}, innerHTML: '', addEventListener() {}, remove() {} }),
        },
        setTimeout,
        console,
    };

    vm.runInNewContext(`${guardCode};
        this.state = batchCutSmartGuardState;
        this.inspect = batchCutInspectVideoRisk;
        this.evalHealth = batchCutEvaluateAssetHealth;
        this.recordError = batchCutRecordError;
        this.applySafeTrim = batchCutApplySafeTrimPreset;
    `, sandbox);

    // 1. Healthy clip -> 0 high issues, 0 modal popups (silent during normal operation!)
    const healthy = sandbox.evalHealth({ duration: 15.0, resolution: '1080x1920', has_audio: true }, 'normal_clip.mp4', { trigger: 'load' });
    assert.equal(healthy.issues.length, 0, 'Healthy video must produce zero warnings');
    assert.equal(modals.length, 0, 'Healthy video must NOT pop up any modal');

    // 2. Single transient error -> silent (waits until >= 2 errors!)
    sandbox.recordError('start_cut', 'First minor error');
    assert.equal(modals.length, 0, 'First single error should stay quiet');

    // 3. Second error -> auto-triggers assistant modal!
    sandbox.recordError('start_cut', 'Second error triggers modal');
    assert.equal(modals.length, 1, 'Second error (>= 2) must pop up diagnostic modal');

    // 4. Odd-dimension AI video on fast mode -> immediate high-risk modal!
    checkboxes['batchcut-precise-mode'].checked = false;
    const oddRes = sandbox.evalHealth({ duration: 6.0, resolution: '767x1365', has_audio: false }, 'kling_ai_01.mp4', { trigger: 'load' });
    assert.ok(oddRes.issues.some(i => i.code === 'odd_dimensions'), 'Must detect odd pixel dimensions');
    assert.ok(oddRes.issues.some(i => i.code === 'no_audio'), 'Must detect silent AI clip');
    assert.ok(oddRes.issues.some(i => i.code === 'fast_mode_ai_risk'), 'Must warn against fast stream-copy on AI clip');
    assert.equal(modals.length, 2, 'High-risk problem AI asset must trigger modal');

    // 5. 1-click safe head/tail trim preset creates clean trimmed row and turns precise mode ON
    const ok = sandbox.applySafeTrim();
    assert.equal(ok, true);
    assert.equal(addedRows.length, 1);
    assert.equal(checkboxes['batchcut-precise-mode'].checked, true, 'Safe trim must re-enable precise mode');
});
