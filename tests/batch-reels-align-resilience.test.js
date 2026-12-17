'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const Module = require('node:module');

const repoRoot = path.resolve(__dirname, '..');

function loadApiRouter() {
    const origLoad = Module._load;
    try {
        Module._load = function patchedLoad(request, parent, isMain) {
            if (request === 'electron') {
                return {
                    ipcMain: { handle() {}, on() {}, removeHandler() {} },
                    app: { getPath: () => os.tmpdir(), isPackaged: false, getAppPath: () => repoRoot },
                    BrowserWindow: { getAllWindows: () => [] },
                    shell: { openPath: async () => '' },
                    dialog: {},
                };
            }
            return origLoad.apply(this, arguments);
        };
        return require('../electron/apiRouter.js');
    } finally {
        Module._load = origLoad;
    }
}

const apiRouter = loadApiRouter();
const cloudTranscription = require('../electron/services/cloudTranscription.js');
const subtitleAlignment = require('../electron/services/subtitleAlignment.js');
const subtitleUtils = require('../electron/services/subtitleUtils.js');

function withTempDir(fn) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-batch-reels-align-'));
    try {
        return fn(dir);
    } finally {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
}

function loadBatchAlignHelpersFromSource() {
    const src = fs.readFileSync(path.join(repoRoot, 'src/reels-batch-table.js'), 'utf8');
    const fnNames = [
        '_showMismatchDialog',
        '_normalizeStrictSubtitleMatch',
        '_findExactBatchAlignCandidate',
        '_levenshteinDistance',
        '_textSimilarityForBatchAlign',
        '_findBestBatchAlignCandidate',
        '_isSimilarityAutoPass',
        '_isRetryableBatchAlignError',
        '_computeBatchAlignCooldownMs',
    ];
    let docCreateCount = 0;
    const context = {
        console,
        Promise,
        Number,
        Math,
        String,
        Array,
        Set,
        RegExp,
        document: {
            createElement() {
                docCreateCount++;
                throw new Error('Modal DOM should not be created when >=85%');
            },
        },
        getModalCreateCount: () => docCreateCount,
    };
    vm.createContext(context);

    for (const name of fnNames) {
        const startToken = `\nfunction ${name}(`;
        const rawIdx = src.indexOf(startToken);
        assert.ok(rawIdx >= 0, `Missing top-level function ${name} in src/reels-batch-table.js`);
        const idx = rawIdx + 1;
        const tail = src.slice(idx);
        const endMatch = /\r?\n\}(?=\r?\n)/.exec(tail);
        assert.ok(endMatch, `Missing closing column-0 brace for function ${name}`);
        const end = idx + endMatch.index + endMatch[0].length;
        vm.runInContext(src.slice(idx, end), context);
    }
    return context;
}

test('buildEffectiveTranscriptionConfig prioritizes highest accuracy (Groq V3 -> Gladia -> Deepgram) for high_accuracy', () => {
    const cfg = {
        primary: 'deepgram',
        fallback: 'groq',
        rescue: 'gladia',
        providers: {
            deepgram: { keys: ['dg-key'] },
            groq: { keys: ['gsk-key'] },
            gladia: { keys: ['gl-key'] },
        },
    };
    const highAcc = apiRouter.buildEffectiveTranscriptionConfig(cfg, 'high_accuracy', false, { alignSource: 'audio' });
    assert.equal(highAcc.primary, 'groq');
    assert.equal(highAcc.fallback, 'gladia');
    assert.equal(highAcc.rescue, 'deepgram');

    // Preserve auto mode behavior for existing regression contract
    const dryAuto = apiRouter.buildEffectiveTranscriptionConfig(cfg, 'auto', false, { blindMode: false, alignSource: 'audio' });
    assert.equal(dryAuto.primary, 'deepgram');
});

test('cloudTranscription Groq defaults to full whisper-large-v3 for maximum accuracy', async () => {
    const modelsCalled = [];
    const res = await cloudTranscription.transcribeProvider(
        __filename,
        'groq',
        ['gsk_test'],
        'english',
        null,
        null,
        5,
        null,
        null,
        {
            _disableRateLimiter: true,
            _audioSegments: [{ path: __filename, duration: 2.5 }],
            _transcribeSegmentFn: async (provider, segPath, key, language, signal, meta) => {
                modelsCalled.push({ provider, musicMode: meta.musicMode });
                return {
                    text: 'Lord hear my prayer today',
                    words: [
                        { word: 'Lord', start: 0.1, end: 0.4 },
                        { word: 'hear', start: 0.4, end: 0.7 },
                        { word: 'my', start: 0.7, end: 0.9 },
                        { word: 'prayer', start: 0.9, end: 1.4 },
                        { word: 'today', start: 1.4, end: 1.9 },
                    ],
                };
            },
        }
    );
    assert.equal(modelsCalled.length, 1);
    assert.equal(res.fullText, 'Lord hear my prayer today');

    const ctSrc = fs.readFileSync(path.join(repoRoot, 'electron/services/cloudTranscription.js'), 'utf8');
    assert.ok(ctSrc.includes("const preferFullWhisperV3 = provider === 'groq' && meta.useTurboOnly !== true;"), 'Groq should default to full whisper-large-v3');
});

test('apiRouter resolves >=85% matches automatically without mismatch prompts and keeps <85% guarded', () => {
    // 88% similarity: 1 minor word variation in 50+ chars
    const sourceText = 'The Lord is my shepherd I shall not want He makes me lie down in green pastures';
    const recognized89 = 'The Lord is my shepherd I shall not want He make me lie down in green pasture today';
    const sim = apiRouter.computeNormalizedTextSimilarity(recognized89, sourceText);
    assert.ok(sim >= 0.85, `Expected >=0.85 similarity, got ${sim}`);

    const resolvedOwn = apiRouter.resolveSourceTextForAlignment({
        recognizedText: recognized89,
        selectedSourceText: sourceText,
        sourceTextCandidates: [],
        ignoreMismatch: false,
        requireAutoSourceMatch: false,
        musicMode: false,
    });
    assert.equal(resolvedOwn.bypassStrongMismatch, true);
    assert.equal(resolvedOwn.selectedSourceText, sourceText);

    // Candidate pool pick at >=85%
    const candidates = [
        { source_text: 'Completely unrelated script about cooking pasta tonight', translate_text: '' },
        { source_text: sourceText, translate_text: 'T-Shepherd' },
    ];
    const resolvedCand = apiRouter.resolveSourceTextForAlignment({
        recognizedText: recognized89,
        selectedSourceText: '',
        sourceTextCandidates: candidates,
        ignoreMismatch: false,
        requireAutoSourceMatch: true,
        musicMode: false,
    });
    assert.ok(resolvedCand.autoMatchedSource);
    assert.equal(resolvedCand.autoMatchedSource.index, 1);
    assert.equal(resolvedCand.selectedTranslateText, 'T-Shepherd');
    assert.equal(resolvedCand.bypassStrongMismatch, true);

    // Genuine mismatch (<85%) still surfaces TEXT_MISMATCH
    assert.throws(() => {
        apiRouter.resolveSourceTextForAlignment({
            recognizedText: 'Completely different words spoken here',
            selectedSourceText: sourceText,
            sourceTextCandidates: [],
            ignoreMismatch: false,
            requireAutoSourceMatch: false,
            musicMode: false,
        });
    }, (err) => {
        const parsed = JSON.parse(err.message);
        return parsed.code === 'TEXT_MISMATCH' && parsed.similarity < 85;
    });
});

test('subtitleAlignment allows >=85% similarity with minor punctuation diffs without TEXT_MISMATCH', () => {
    withTempDir((tmpDir) => {
        const txtFile = path.join(tmpDir, 'src.txt');
        const sourceContent = "It's a brand new morning, walk in peace today.";
        fs.writeFileSync(txtFile, sourceContent, 'utf8');
        const sourceInfo = subtitleUtils.readTextWithGoogleDoc(txtFile);

        const asrWords = [
            { word: 'Its', start: 0.1, end: 0.3 },
            { word: 'a', start: 0.3, end: 0.4 },
            { word: 'brand', start: 0.4, end: 0.7 },
            { word: 'new', start: 0.7, end: 0.9 },
            { word: 'morning', start: 0.9, end: 1.3 },
            { word: 'walk', start: 1.3, end: 1.6 },
            { word: 'in', start: 1.6, end: 1.8 },
            { word: 'peace', start: 1.8, end: 2.1 },
            { word: 'today', start: 2.1, end: 2.5 },
        ];
        const res = subtitleAlignment.audioSubtitleSearchDifferentStrong(
            'en', tmpDir, 'test_85',
            [{ audio_start: 0.1, audio_end: 2.5, text: 'Its a brand new morning walk in peace today', words: asrWords }],
            'Its a brand new morning walk in peace today',
            sourceInfo, {}, false, true, false, false, null, null, false
        );
        assert.ok(typeof res === 'string' && res.startsWith('生成了字幕文件'), `Expected aligned SRT success at >=85%, got: ${res}`);
    });
});

test('Batch Reels frontend helpers auto-confirm >=85% without modal and classify retryable errors', async () => {
    const h = loadBatchAlignHelpersFromSource();

    // Short line (<40 normalized chars) at ~88% should now auto-match cleanly instead of requiring 94%
    const shortCands = [
        { rowIndex: 0, sourceText: 'Walk in faith and peace every day!' },
        { rowIndex: 1, sourceText: 'Cooking soup in a big pan' },
    ];
    const shortHit = h._findBestBatchAlignCandidate('Walk in faith and peace every dayy', shortCands);
    assert.ok(shortHit && shortHit.candidate.rowIndex === 0, 'Short line >=85% must auto-match');

    // _showMismatchDialog resolves immediately without creating modal DOM at >=85%
    const choice85 = await h._showMismatchDialog('row1', { similarity: 85, recognized_text: 'abc' }, 'orig text');
    assert.equal(choice85, 'FORCE');
    assert.equal(h.getModalCreateCount(), 0);

    // Similarity text check even if payload similarity is omitted/stale
    const longSrc = 'The Lord will guide every single step you take tomorrow and forevermore';
    const longRec = 'The Lord will guide every single step you take tomorrow and forever';
    const textChoice = await h._showMismatchDialog('row2', { similarity: 0, recognized_text: longRec }, longSrc);
    assert.equal(textChoice, 'FORCE');
    assert.equal(h.getModalCreateCount(), 0);

    // Error classification for auto-retry
    assert.equal(h._isRetryableBatchAlignError({ message: '所有已配置的转录服务均失败：429 rate limit' }), true);
    assert.equal(h._isRetryableBatchAlignError({ message: 'Groq Whisper 未返回逐词时间码' }), true);
    assert.equal(h._isRetryableBatchAlignError({ message: 'Failed to fetch (ECONNRESET)' }), true);
    assert.equal(h._isRetryableBatchAlignError({ message: '没有音频文件' }), false);
    assert.equal(h._isRetryableBatchAlignError({ message: '401 Unauthorized' }), false);
});

test('UI align model selectors default to high_accuracy and Batch Reels includes cooldown rescue & retry-failed button', () => {
    const indexHtml = fs.readFileSync(path.join(repoRoot, 'src/index.html'), 'utf8');
    const batchTableSrc = fs.readFileSync(path.join(repoRoot, 'src/reels-batch-table.js'), 'utf8');
    const batchReelsSrc = fs.readFileSync(path.join(repoRoot, 'src/batch-reels.js'), 'utf8');

    assert.ok(indexHtml.includes('<option value="high_accuracy" selected>'), 'index.html should default align selectors to high_accuracy');
    assert.ok(batchTableSrc.includes('value="high_accuracy"'), 'reels-batch-table.js should offer high_accuracy option');
    assert.ok(batchTableSrc.includes('rbt-retry-failed-modal-btn'), 'reels-batch-table.js modal should include one-click retry failed button');
    assert.ok(batchTableSrc.includes('_isRescuePass: true'), 'reels-batch-table.js should run post-batch cooldown serial rescue pass');
    assert.ok(batchTableSrc.includes('!_isSimilarityAutoPass(tripleSim, 0.85)'), 'reels-batch-table.js triple check should skip confirm() at >=85%');
    assert.ok(batchReelsSrc.includes('_isRetryableReelsAlignError') && batchReelsSrc.includes('simPct >= 85'), 'batch-reels.js should auto-retry transient errors and skip prompt at >=85%');
});
