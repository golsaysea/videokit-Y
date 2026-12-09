'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const Module = require('node:module');

// Stub electron main-process module so apiRouter can be required in pure Node test runner
const origLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
    if (request === 'electron') {
        return {
            ipcMain: { handle() {}, on() {}, removeHandler() {} },
            app: {
                getPath: () => os.tmpdir(),
                isPackaged: false,
                getAppPath: () => path.resolve(__dirname, '..'),
            },
            BrowserWindow: { getAllWindows: () => [] },
            shell: { openPath: async () => '' },
            dialog: {},
        };
    }
    return origLoad.apply(this, arguments);
};

const { buildBatchCutSpeechSegments } = require('../electron/apiRouter');

const ROOT = path.resolve(__dirname, '..');
const htmlSrc = fs.readFileSync(path.join(ROOT, 'src', 'index.html'), 'utf8');
const appSrc = fs.readFileSync(path.join(ROOT, 'src', 'app.js'), 'utf8');
const ffmpegSrc = fs.readFileSync(path.join(ROOT, 'electron', 'services', 'ffmpeg.js'), 'utf8');

function loadBatchCutSandbox() {
    const startIdx = appSrc.indexOf('let batchCutFilePath =');
    const fallbackStart = startIdx >= 0 ? startIdx : appSrc.indexOf('// ===== 多视频模式函数 =====') - 4000;
    const endIdx = appSrc.indexOf('// 📋 批量 TXT 导出');
    assert.ok(endIdx > 0, 'Must locate end of batchCut section in src/app.js');

    // Extract from batchCut state declaration above loadBatchCutVideoInfo
    const stateAnchor = appSrc.lastIndexOf('let batchCutSegments', endIdx);
    const sliceStart = stateAnchor >= 0 ? stateAnchor - 300 : fallbackStart;
    const codeSlice = appSrc.slice(Math.max(0, sliceStart), endIdx);

    // Strip top-level DOMContentLoaded registration block if included, keep pure functions & state
    const elements = new Map();
    const getOrCreateEl = (id) => {
        if (!elements.has(id)) {
            elements.set(id, {
                id,
                value: id === 'batchcut-fps' ? '25' : '',
                checked: id === 'batchcut-precise-mode',
                indeterminate: false,
                innerHTML: '',
                textContent: '',
                style: {},
                options: [],
                disabled: false,
                classList: { add() {}, remove() {} },
                querySelector: () => ({ style: {} }),
                addEventListener() {},
                removeEventListener() {},
                setAttribute(k, v) { this[k] = v; },
                getAttribute(k) { return this[k]; },
                scrollIntoView() {},
            });
        }
        return elements.get(id);
    };

    const toasts = [];
    const sandbox = {
        console,
        setTimeout: (fn) => { fn(); return 1; },
        clearTimeout: () => {},
        Promise,
        Set,
        Map,
        Math,
        Number,
        String,
        Boolean,
        Array,
        Object,
        RegExp,
        Date,
        JSON,
        parseInt,
        parseFloat,
        isNaN,
        isFinite,
        API_BASE: 'http://localhost/api',
        DAVINCI_CLIP_COLORS: { '': { label: '无', hex: 'transparent' }, Orange: { label: '橙色', hex: '#f97316' } },
        apiFetch: async () => ({ ok: true, json: async () => ({ duration: 12.5 }) }),
        showToast: (msg, type) => toasts.push({ msg, type }),
        getFileNativePath: (f) => f.path || f.name,
        normalizeFilePath: (p) => p,
        window: { electronAPI: {} },
        document: {
            getElementById: (id) => getOrCreateEl(id),
            querySelector: () => null,
            querySelectorAll: () => [],
            addEventListener: () => {},
            createElement: (tag) => getOrCreateEl(`created_${tag}_${elements.size}`),
        },
    };

    // Safely start right at `function formatPreviewTimecode` so no dangling brace precedes it
    const cleanFuncStart = appSrc.indexOf('function formatPreviewTimecode');
    assert.ok(cleanFuncStart > 0 && cleanFuncStart < endIdx, 'Must locate formatPreviewTimecode in src/app.js');
    const bootstrap = `
        let batchCutFilePath = '';
        let batchCutSegments = [];
        let batchCutOutputDir = '';
        let batchCutPreviewIndex = -1;
        let batchCutPreviewSrc = '';
        let batchCutMultiMode = false;
    ` + appSrc.slice(cleanFuncStart, endIdx) + `
        globalThis.__bc = {
            get segments() { return batchCutSegments; },
            set segments(v) { batchCutSegments = v; },
            get cols() { return batchCutSubtitleCols; },
            set cols(v) { batchCutSubtitleCols = v; },
            get previewIdx() { return batchCutPreviewIndex; },
            set previewIdx(v) { batchCutPreviewIndex = v; },
            get multiMode() { return batchCutMultiMode; },
            set multiMode(v) { batchCutMultiMode = v; },
            set filePath(v) { batchCutFilePath = v; },
            parseBatchCutTime,
            formatBatchCutTime,
            parseBatchCutSrtBlocks,
            parseInOutText,
            parseTsvWithQuotes,
            parseTableText,
            parseYouTubeText,
            stringSimilarity,
            batchCutDetectVideoNameCol,
            renderBatchCutTableHeader,
            renderFcpxmlStylePanel,
            renderBatchCutSegments,
            batchCutRemoveRow,
            batchCutMoveRow,
            batchCutToggleRow,
            batchCutToggleSelectAll,
            batchCutMultiSelectFolder,
            batchCutRunSpeechRecognition,
            batchCutTranscribeSingleRow,
        };
    `;

    vm.runInNewContext(bootstrap, sandbox, { filename: 'batchcut-sandbox.js' });
    return { bc: sandbox.__bc, elements, toasts, sandbox };
}

test('UI wiring: Batch Cut exposes 107+ speech recognition bar, clickable video input, frame apply buttons, and synced AutoEdit Batch language picker', () => {
    assert.ok(htmlSrc.includes('id="batchcut-asr-bar"'), 'Batch Cut speech recognition control bar must exist');
    assert.ok(htmlSrc.includes('id="batchcut-lang-picker-btn"'), 'Batch Cut 107+ searchable language picker button must exist');
    assert.ok(htmlSrc.includes('id="batchcut-language"'), 'Batch Cut hidden language value input must exist');
    assert.ok(htmlSrc.includes('id="batchcut-asr-provider"'), 'Batch Cut ASR engine selector must exist');
    assert.ok(htmlSrc.includes('id="batchcut-asr-target-col"'), 'Batch Cut target subtitle column selector must exist');
    assert.ok(htmlSrc.includes('id="batchcut-asr-run-btn"'), 'Batch Cut run speech recognition button must exist');
    assert.ok(htmlSrc.includes('id="batchcut-asr-stop-btn"'), 'Batch Cut stop speech recognition button must exist');
    assert.ok(htmlSrc.includes('id="autoedit-batch-lang-picker-btn"'), 'AutoEdit Batch mode synced language picker must exist');
    assert.ok(htmlSrc.includes('batchCutApplyPreviewTime(\'in\')') && htmlSrc.includes('batchCutApplyPreviewTime(\'out\')'), 'Preview apply cut-point buttons must exist');

    const singlePathInput = htmlSrc.match(/<input[^>]*id="batchcut-video-path"[^>]*>/s);
    assert.ok(singlePathInput && /batchcut-video-input/.test(singlePathInput[0]), 'Single-video path input must open file dialog on click');
    assert.ok(appSrc.includes('initBatchCutLangPicker();'), 'Startup must initialize Batch Cut 107+ language picker');
});

test('Backend speech segmenter splits multilingual word timelines by sentence punctuation, pauses, and sub-clip offsets without corrupting no-space scripts', () => {
    // 1. Space-separated multilingual sentences (French / Haitian Creole / English) + sub-clip offset
    const chunks = [{
        text: 'Bondye bon. Nou beni non li! Amen.',
        audio_start: 0,
        audio_end: 8,
        words: [
            { word: 'Bondye', start: 0.2, end: 0.7 },
            { word: 'bon.', start: 0.75, end: 1.3 },
            { word: 'Nou', start: 1.5, end: 1.8 },
            { word: 'beni', start: 1.85, end: 2.2 },
            { word: 'non', start: 2.25, end: 2.5 },
            { word: 'li!', start: 2.55, end: 3.1 },
            // Long silence gap (0.9s) followed by short utterance
            { word: 'Amen', start: 4.0, end: 4.6 },
            { word: 'toujou', start: 4.65, end: 5.2 },
        ],
    }];
    const segs = buildBatchCutSpeechSegments(chunks, '', 'ht', 10.0);
    assert.equal(segs.length, 3);
    assert.deepEqual(segs[0], { start: 10.2, end: 11.3, text: 'Bondye bon.' });
    assert.deepEqual(segs[1], { start: 11.5, end: 13.1, text: 'Nou beni non li!' });
    assert.deepEqual(segs[2], { start: 14, end: 15.2, text: 'Amen toujou' });

    // 2. No-space Southeast Asian / CJK scripts (Khmer khan ។ + Chinese 。) join without artificial spaces
    const khmerChunks = [{
        words: [
            { word: 'ព្រះ', start: 0.0, end: 0.4 },
            { word: 'ប្រទាន', start: 0.4, end: 0.9 },
            { word: 'ពរ។', start: 0.9, end: 1.4 },
            { word: 'អាម៉ែន', start: 2.2, end: 2.9 },
        ],
    }];
    const khmerSegs = buildBatchCutSpeechSegments(khmerChunks, '', 'km', 0);
    assert.equal(khmerSegs.length, 2);
    assert.equal(khmerSegs[0].text, 'ព្រះប្រទានពរ។');
    assert.equal(khmerSegs[1].text, 'អាម៉ែន');
});

test('Recognition Fix R1–R4: parseBatchCutTime, SRT blocks, multi-word In/Out lines, YouTube brackets/ranges, and multi-line Excel tables with headers', () => {
    const { bc } = loadBatchCutSandbox();

    // R1: SRT comma milliseconds & brackets
    assert.equal(bc.parseBatchCutTime('00:01:05,200'), 65.2);
    assert.equal(bc.parseBatchCutTime('[01:23.500]'), 83.5);
    assert.equal(bc.parseBatchCutTime('12,500'), 12.5);
    assert.equal(bc.parseBatchCutTime('00:01:05,200 --> 00:01:10,000'), null, 'Range string must not parse as single time');

    // R1 + R2: Direct full SRT block paste
    const srtSample = [
        '1',
        '00:00:01,250 --> 00:00:04,500',
        'Death is hitting all families.',
        'If you feel God is protecting you,',
        '',
        '2',
        '00:00:04,800 --> 00:00:07,100',
        'Praise Him. Amen.',
    ].join('\n');
    const srtParsed = bc.parseInOutText(srtSample);
    assert.equal(srtParsed.length, 2);
    assert.equal(srtParsed[0].start, '00:00:01,250');
    assert.equal(srtParsed[0].end, '00:00:04,500');
    assert.equal(srtParsed[0].subtitles[0], 'Death is hitting all families.\nIf you feel God is protecting you,');
    assert.equal(srtParsed[1].name, 'Praise Him. Amen.');

    // R2: Multi-word English/Chinese titles before or after timestamps & range connectors
    const inoutSample = [
        'God is protecting you 00:12.500 00:25.000',
        '00:26,100 - 00:35,400 第二段 带空格标题',
        '1. 00:40 --> 00:52 Numbered clip with spaces',
    ].join('\n');
    const inoutParsed = bc.parseInOutText(inoutSample);
    assert.equal(inoutParsed.length, 3);
    assert.deepEqual(
        JSON.parse(JSON.stringify(inoutParsed.map(s => ({ name: s.name, start: s.start, end: s.end })))),
        [
            { name: 'God is protecting you', start: '00:12.500', end: '00:25.000' },
            { name: '第二段 带空格标题', start: '00:26,100', end: '00:35,400' },
            { name: 'Numbered clip with spaces', start: '00:40', end: '00:52' },
        ]
    );

    // R3: YouTube bracketed, bulleted, hyphenated, and explicit-end timestamps
    const ytSample = [
        '• [00:00] - 片头开场',
        '1. 01:15 - 02:30 核心祷告段落',
        '(03:00) 结尾祝福',
    ].join('\n');
    const ytParsed = JSON.parse(JSON.stringify(bc.parseYouTubeText(ytSample)));
    assert.equal(ytParsed.length, 3);
    assert.deepEqual(ytParsed[0], { name: '片头开场', start: '00:00', end: '01:15' });
    assert.deepEqual(ytParsed[1], { name: '核心祷告段落', start: '01:15', end: '02:30' });
    assert.deepEqual(ytParsed[2], { name: '结尾祝福', start: '03:00', end: '' });

    // R4: Excel / Google Sheets table with header row + multi-line quoted subtitle cells + SRT arrow range
    const tsvSample = [
        '标题字幕\t内容字幕\t时间范围',
        '"祈祷标题"\t"第一行文案\n第二行文案"\t00:01,000 --> 00:05,500',
        '"感恩标题"\t"Praise Him\nAmen"\t00:06,000 - 00:09,200',
    ].join('\n');
    const tableParsed = JSON.parse(JSON.stringify(bc.parseTableText(tsvSample)));
    assert.equal(tableParsed.segments.length, 2);
    assert.deepEqual(tableParsed.columnMapping.subtitleHeaders, ['标题字幕', '内容字幕']);
    assert.equal(tableParsed.segments[0].subtitles[1], '第一行文案\n第二行文案', 'Multi-line breaks inside quoted cells must be preserved');
    assert.equal(tableParsed.segments[0].start, '00:01,000');
    assert.equal(tableParsed.segments[0].end, '00:05,500');
});

test('Recognition Fix R5: Multi-video paste column detector rejects 1-2 digit row numbers while matching real video filenames', () => {
    const { bc } = loadBatchCutSandbox();
    bc.multiMode = true;
    bc.segments = [
        { name: 'clip_01', videoPath: 'C:/videos/clip_01.mp4', subtitles: ['', ''], checked: true },
        { name: 'clip_02', videoPath: 'C:/videos/clip_02.mp4', subtitles: ['', ''], checked: true },
    ];

    // Row numbers "1", "2" must NOT match "clip 01", "clip 02"
    const numberedRows = [
        ['1', 'First prayer subtitle'],
        ['2', 'Second prayer subtitle'],
    ];
    const noFalseMatch = bc.batchCutDetectVideoNameCol(numberedRows, 2);
    assert.equal(noFalseMatch.col, -1, 'Short row indices 1/2 must not hijack subtitle column as video filename');

    // Actual filenames in reverse order MUST match accurately
    const namedRows = [
        ['clip_02.mp4', 'Subtitle for clip 2'],
        ['clip_01.mp4', 'Subtitle for clip 1'],
    ];
    const exactMatch = bc.batchCutDetectVideoNameCol(namedRows, 2);
    assert.equal(exactMatch.col, 0);
    assert.equal(exactMatch.matchMap[0], 1);
    assert.equal(exactMatch.matchMap[1], 0);
});

test('Click & UX Fixes C1–C8: Header delete button outside contenteditable, tracking=0 fidelity, handle-only row drag, preview index shift, folder scan, and per-row ASR', async () => {
    const { bc, elements, sandbox } = loadBatchCutSandbox();

    // C1: Column delete button ✕ is a separate <button> outside contenteditable="true"
    bc.renderBatchCutTableHeader();
    const headerHtml = elements.get('batchcut-table-header').innerHTML;
    assert.ok(headerHtml.includes('id="batchcut-select-all"'), 'Table header must include select-all checkbox');
    const editableSpans = headerHtml.match(/<span contenteditable="true"[\s\S]*?<\/span>/g) || [];
    assert.equal(editableSpans.length, 2);
    for (const spanHtml of editableSpans) {
        assert.ok(!spanHtml.includes('✕'), 'Delete icon ✕ must NOT be nested inside contenteditable span');
    }

    // C8: FCPXML style panel renders tracking=0 accurately instead of fake 11
    bc.renderFcpxmlStylePanel();
    const styleHtml = elements.get('fcpxml-style-container').innerHTML;
    assert.ok(styleHtml.includes('value="0"'), 'Default tracking=0 must render value="0"');
    assert.ok(!styleHtml.includes('value="11"'), 'Default tracking=0 must NOT render fake value="11"');

    // C4: Multi-video row has draggable="false" by default (only drag handle sets draggable="true") + per-row 🎙️ button
    bc.multiMode = true;
    bc.segments = [
        { name: 'v1', videoPath: 'C:/v/01.mp4', subtitles: ['a', 'b'], checked: true },
        { name: 'v2', videoPath: 'C:/v/02.mp4', subtitles: ['c', 'd'], checked: true },
    ];
    bc.renderBatchCutSegments();
    const listHtml = elements.get('batchcut-segment-list').innerHTML;
    assert.ok(listHtml.includes('draggable="false"'), 'Multi-video row must default to draggable="false" so textarea text selection works');
    assert.ok(listHtml.includes('class="batchcut-drag-handle"'), 'Multi-video row must provide dedicated drag handle');
    assert.ok(listHtml.includes('batchCutTranscribeSingleRow(0)'), 'Each row must render a dedicated 🎙️ single-row speech recognition button');

    // C6: Deleting a row before batchCutPreviewIndex shifts previewIdx cleanly
    bc.multiMode = false;
    bc.segments = [
        { name: 's1', start: '00:01', end: '00:02', subtitles: ['s1', ''], checked: true },
        { name: 's2', start: '00:03', end: '00:04', subtitles: ['s2', ''], checked: true },
        { name: 's3', start: '00:05', end: '00:06', subtitles: ['s3', ''], checked: true },
    ];
    bc.previewIdx = 2;
    bc.batchCutRemoveRow(0);
    assert.equal(bc.previewIdx, 1, 'Deleting row 0 must decrement preview index from 2 to 1');
    bc.batchCutRemoveRow(1);
    assert.equal(bc.previewIdx, -1, 'Deleting the active previewed row must reset preview index to -1');

    // C2: batchCutMultiSelectFolder uses selectDirectories/selectDirectory + scanDirectoryRecursive and excludes *_cuts
    bc.multiMode = true;
    bc.segments = [];
    sandbox.window.electronAPI = {
        selectDirectories: async () => ['C:/raw_clips'],
        scanDirectoryRecursive: async () => [
            { name: '02_clip.mp4', path: 'C:/raw_clips/02_clip.mp4', isDirectory: false },
            { name: '01_clip.mp4', path: 'C:/raw_clips/01_clip.mp4', isDirectory: false },
            { name: '01_old.mp4', path: 'C:/raw_clips/demo_cuts/01_old.mp4', isDirectory: false },
        ],
    };
    await bc.batchCutMultiSelectFolder();
    assert.equal(bc.segments.length, 2, 'Folder scan must import valid videos and exclude *_cuts export subfolders');
    assert.equal(bc.segments[0].name, '01_clip', 'Imported folder videos must be naturally sorted');
    assert.equal(bc.segments[1].name, '02_clip');

    // Speech recognition end-to-end UI fill in Single-Video mode
    bc.multiMode = false;
    bc.filePath = 'C:/sermon/french_prayer.mp4';
    sandbox.document.getElementById('batchcut-language').value = '法语';
    sandbox.document.getElementById('batchcut-asr-target-col').value = '1';
    sandbox.document.getElementById('batchcut-asr-fill-mode').value = 'replace';
    let lastTranscribedBody = null;
    sandbox.apiFetch = async (url, opts) => {
        if (url.endsWith('/media/batch-cut-transcribe')) {
            lastTranscribedBody = JSON.parse(opts.body);
            return {
                ok: true,
                json: async () => ({
                    provider: 'gladia',
                    language: 'fr',
                    cached: false,
                    segments: [
                        { start: 1.2, end: 4.5, text: 'Dieu protège votre famille.' },
                        { start: 5.0, end: 7.8, text: 'Louez le Seigneur, Amen.' },
                    ],
                }),
            };
        }
        return { ok: true, json: async () => ({}) };
    };
    await bc.batchCutRunSpeechRecognition();
    assert.equal(lastTranscribedBody.language, '法语');
    assert.equal(bc.segments.length, 2);
    assert.equal(bc.segments[0].subtitles[1], 'Dieu protège votre famille.');
    assert.equal(bc.segments[0].start, '00:01.200');
    assert.equal(bc.segments[0].end, '00:04.500');

    // FFmpeg container & long-filename hardening check
    assert.ok(ffmpegSrc.includes('.slice(0, 60)'), 'ffmpegService.batchCut must truncate overly long subtitle filenames');
    assert.ok(ffmpegSrc.includes('if (useFaststart) args.push(\'-movflags\', \'+faststart\')'), 'ffmpegService.batchCut must guard +faststart for non-MP4 containers');
});
