'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const subtitleUtils = require('../electron/services/subtitleUtils');
const cloudTranscription = require('../electron/services/cloudTranscription');
const matcherV2 = require('../electron/services/autoEditMatcherV2');
const subtitleAlignment = require('../electron/services/subtitleAlignment');
const rendererMod = require('../src/reels-canvas-renderer');
const ReelsTextDirection = require('../src/reels-text-direction');

test('107+ multilingual registry resolves colloquial country & alias names (French, Haitian Creole, Khmer, Arabic, Ukrainian, Burmese, Vietnamese, Thai, Indian languages)', () => {
    const cases = [
        ['auto', 'auto'],
        ['自动识别', 'auto'],
        ['法语', 'fr'],
        ['法国', 'fr'],
        ['Français', 'fr'],
        ['海地克里奥尔语', 'ht'],
        ['海地语', 'ht'],
        ['海底语', 'ht'],
        ['海地', 'ht'],
        ['Kreyòl Ayisyen', 'ht'],
        ['柬埔寨语', 'km'],
        ['柬埔寨', 'km'],
        ['高棉语', 'km'],
        ['ភាសាខ្មែរ', 'km'],
        ['阿拉伯语', 'ar'],
        ['阿拉伯', 'ar'],
        ['阿语', 'ar'],
        ['中东', 'ar'],
        ['乌克兰语', 'uk'],
        ['乌克兰', 'uk'],
        ['缅甸语', 'my'],
        ['缅甸', 'my'],
        ['缅语', 'my'],
        ['越南语', 'vi'],
        ['越南', 'vi'],
        ['越语', 'vi'],
        ['泰语', 'th'],
        ['泰国', 'th'],
        ['印地语', 'hi'],
        ['泰米尔语', 'ta'],
        ['泰卢固语', 'te'],
        ['孟加拉语', 'bn'],
        ['马拉地语', 'mr'],
        ['古吉拉特语', 'gu'],
        ['卡纳达语', 'kn'],
        ['马拉雅拉姆语', 'ml'],
        ['旁遮普语', 'pa'],
        ['乌尔都语', 'ur'],
        ['阿萨姆语', 'as'],
        ['他加禄语', 'tl'],
        ['菲律宾语', 'tl'],
        ['老挝语', 'lo'],
        ['老挝', 'lo'],
        ['僧伽罗语', 'si'],
        ['斯里兰卡', 'si'],
        ['波斯语', 'fa'],
        ['伊朗', 'fa'],
        ['希伯来语', 'he'],
        ['以色列', 'he'],
        ['斯瓦希里语', 'sw'],
        ['阿姆哈拉语', 'am'],
    ];

    for (const [input, expectedCode] of cases) {
        assert.equal(
            subtitleUtils.resolveLanguageCode(input),
            expectedCode,
            `subtitleUtils.resolveLanguageCode("${input}") should resolve to "${expectedCode}"`
        );
        const expectedIso = expectedCode === 'auto' ? '' : expectedCode;
        assert.equal(
            cloudTranscription.normalizeToIsoCode(input),
            expectedIso,
            `cloudTranscription.normalizeToIsoCode("${input}") should resolve to "${expectedIso}"`
        );
    }

    assert.ok(
        Object.keys(subtitleUtils.LANGUAGES).length >= 100,
        `Expected >= 100 registered languages, got ${Object.keys(subtitleUtils.LANGUAGES).length}`
    );

    assert.equal(subtitleUtils.changeLanguage('柬埔寨语'), 'km');
    assert.equal(subtitleUtils.getLanguage('km'), 'khmer');
    assert.equal(subtitleUtils.resolveLanguageCode('海地语 (克里奥尔)'), 'ht');
    assert.equal(subtitleUtils.changeLanguage('海底语'), 'ht');
    assert.equal(subtitleUtils.getLanguage('ht'), 'haitian creole');
});

test('Unspaced Southeast Asian scripts (Khmer, Burmese, Thai) segment cleanly and preserve Unicode combining marks (\\p{M})', () => {
    // Khmer: សួស្តីបងប្អូនទាំងអស់គ្នា។ (Hello everyone.)
    const khmerText = 'សួស្តីបងប្អូនទាំងអស់គ្នា។';
    const khmerTokens = subtitleUtils.segmentMultilingualWords(khmerText, 'km');
    assert.ok(khmerTokens.length >= 2, `Khmer clause should segment into multiple words, got: ${JSON.stringify(khmerTokens)}`);
    // Combining marks (\u17B4-\u17D3) must never start an isolated broken token
    for (const tok of khmerTokens) {
        assert.ok(!/^[\u17B4-\u17D3]/.test(tok), `Khmer token "${tok}" must not start with detached vowel/coeng sign`);
    }

    // Subdivide coarse unspaced Whisper word timestamps into word-level timestamps
    const refinedKhmer = subtitleUtils.refineNoSpaceWordTimestamps(
        [{ word: khmerText, start: 1.0, end: 3.4, confidence: 0.94 }],
        '柬埔寨语'
    );
    assert.ok(refinedKhmer.length >= 2, 'Coarse Khmer phrase timestamp should refine into multiple timed words');
    assert.ok(Math.abs(refinedKhmer[0].start - 1.0) < 1e-6);
    assert.ok(Math.abs(refinedKhmer[refinedKhmer.length - 1].end - 3.4) < 1e-6);
    for (let i = 1; i < refinedKhmer.length; i++) {
        assert.ok(refinedKhmer[i].start >= refinedKhmer[i - 1].start, 'Refined timestamps must be monotonic');
    }

    // Thai: สวัสดีครับทุกคน
    const thaiTokens = subtitleUtils.segmentMultilingualWords('สวัสดีครับทุกคน', 'th');
    assert.ok(thaiTokens.length >= 2, `Thai clause should segment into multiple words, got: ${JSON.stringify(thaiTokens)}`);

    // Burmese: မင်္ဂလာပါခင်ဗျာ။ (preserves all combining marks & trailing punctuation without splitting \p{M})
    const myanmarTokens = subtitleUtils.segmentMultilingualWords('မင်္ဂလာပါခင်ဗျာ။', 'my');
    assert.ok(myanmarTokens.length >= 1);
    assert.equal(myanmarTokens.join(''), 'မင်္ဂလာပါခင်ဗျာ။');
    assert.equal(subtitleUtils.removeSymbols(myanmarTokens.join('')), 'မင်္ဂလာပါခင်ဗျာ');

    // Punctuation checks: Southeast Asian, Arabic, and Indic punctuation recognized; combining marks NOT treated as punctuation
    for (const punct of ['។', '៕', '။', '၊', '،', '؛', '؟', '।', '॥']) {
        assert.equal(subtitleUtils.isPunctuation(punct), true, `"${punct}" should be recognized as punctuation`);
    }
    assert.equal(subtitleUtils.isPunctuation('សួស្តី'), false);
    assert.equal(subtitleUtils.isPunctuation('नमस्ते'), false);
    assert.equal(subtitleUtils.isPunctuation('မင်္ဂလာပါ'), false);
});

test('Auto-edit matcher & subtitle alignment preserve \\p{M} vowels while tolerating Arabic tashkeel and unspaced Khmer ASR spacing', () => {
    // 1. Vowel marks (\p{M}) in Hindi / Khmer / Burmese must NOT be stripped as symbols
    //    ("काम" kaam vs "कम" kam have different meanings because of \u093E vowel sign!)
    const hindiDiffSim = matcherV2.tolerantSimilarity('काम', 'कम');
    assert.ok(hindiDiffSim < 0.95, `Hindi words differing by \\p{M} vowel sign ("काम" vs "कम") must not collapse to 1.0 (got ${hindiDiffSim})`);

    const khmerSameSim = matcherV2.tolerantSimilarity('សួស្តីបងប្អូន', 'សួស្តីបងប្អូន');
    assert.equal(khmerSameSim, 1);
    const khmerDiffSim = matcherV2.tolerantSimilarity('កា', 'កិ');
    assert.ok(khmerDiffSim < 0.9, `Khmer words differing only by \\p{M} vowel ("កា" vs "កិ") must remain distinct (got ${khmerDiffSim})`);

    // 2. Vocalized Arabic (with tashkeel + Alef hamza) vs unvocalized ASR Arabic must match cleanly
    const vocalizedArabic = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
    const plainArabic = 'بسم الله الرحمن الرحيم';
    const arabicSim = matcherV2.tolerantSimilarity(vocalizedArabic, plainArabic);
    assert.ok(arabicSim >= 0.9, `Vocalized vs unvocalized Arabic similarity should be >= 0.9, got ${arabicSim}`);

    // 3. End-to-end subtitleAlignment on unspaced Khmer script vs space-segmented ASR JSON
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-multilingual-test-'));
    try {
        const khmerScriptPath = path.join(tmpDir, 'khmer_script.txt');
        const khmerJsonPath = path.join(tmpDir, 'khmer_asr.json');
        const khmerSrtPath = path.join(tmpDir, 'khmer_out.srt');

        const khmerSent1 = 'សួស្តីបងប្អូនទាំងអស់គ្នា។';
        const khmerSent2 = 'ថ្ងៃនេះយើងរៀនភាសាខ្មែរ។';
        fs.writeFileSync(khmerScriptPath, `${khmerSent1}\n${khmerSent2}\n`, 'utf8');

        const words1 = subtitleUtils.refineNoSpaceWordTimestamps([{ word: khmerSent1, start: 0.2, end: 2.2 }], 'km');
        const words2 = subtitleUtils.refineNoSpaceWordTimestamps([{ word: khmerSent2, start: 2.5, end: 4.8 }], 'km');
        const khmerUtterances = [
            { text: words1.map(w => w.word).join(' '), audio_start: 0.2, audio_end: 2.2, words: words1 },
            { text: words2.map(w => w.word).join(' '), audio_start: 2.5, audio_end: 4.8, words: words2 },
        ];
        fs.writeFileSync(khmerJsonPath, JSON.stringify(khmerUtterances), 'utf8');

        subtitleUtils.changeLanguage('柬埔寨语');
        const khmerSourceInfo = subtitleUtils.readTextWithGoogleDoc(khmerScriptPath, {});
        subtitleAlignment.audioSubtitleSearchDifferentStrong(
            subtitleUtils.getLanguage(),
            tmpDir,
            'khmer_out',
            khmerUtterances,
            khmerUtterances.map(u => u.text).join(' '),
            khmerSourceInfo,
            {},
            false,
            true,
            false,
            false,
            khmerSrtPath,
            null,
            false
        );
        const srt = fs.readFileSync(khmerSrtPath, 'utf8');
        assert.ok(srt.includes('សួស្តី'), 'Aligned Khmer SRT should contain Khmer script with intact vowels');
        assert.ok(srt.includes('-->'), 'Aligned Khmer SRT should contain valid SRT timestamps');

        // 4. End-to-end subtitleAlignment on vocalized Arabic script vs unvocalized ASR words
        const arScriptPath = path.join(tmpDir, 'ar_script.txt');
        const arSrtPath = path.join(tmpDir, 'ar_out.srt');
        fs.writeFileSync(arScriptPath, `${vocalizedArabic}.\n`, 'utf8');
        const arWords = plainArabic.split(' ').map((word, idx) => ({
            word,
            start: idx * 0.6,
            end: (idx + 1) * 0.6,
        }));
        const arUtterances = [
            { text: plainArabic, audio_start: 0, audio_end: 2.4, words: arWords },
        ];

        subtitleUtils.changeLanguage('阿拉伯语');
        const arSourceInfo = subtitleUtils.readTextWithGoogleDoc(arScriptPath, {});
        subtitleAlignment.audioSubtitleSearchDifferentStrong(
            subtitleUtils.getLanguage(),
            tmpDir,
            'ar_out',
            arUtterances,
            plainArabic,
            arSourceInfo,
            {},
            false,
            true,
            false,
            false,
            arSrtPath,
            null,
            false
        );
        const arSrt = fs.readFileSync(arSrtPath, 'utf8');
        assert.ok(arSrt.includes('بِسْمِ'), 'Aligned Arabic SRT should preserve original vocalized script without false TEXT_MISMATCH');
        subtitleUtils.changeLanguage('英语');
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test('Cloud provider router automatically promotes Groq Whisper / Gladia ahead of Deepgram for unsupported minority languages', () => {
    const defaultOrder = ['deepgram', 'groq', 'gladia'];

    // Minority / non-Deepgram languages must route straight to Groq / Gladia first
    for (const lang of ['海地语', '海底语', 'ht', '柬埔寨语', 'km', '缅甸语', 'my', '阿拉伯语', 'ar', '孟加拉语', 'bn', '泰米尔语', 'ta', '老挝语', 'lo', '波斯语', 'fa', '希伯来语', 'he']) {
        const iso = cloudTranscription.normalizeToIsoCode(lang);
        assert.equal(cloudTranscription.isDeepgramSupportedLanguage(iso), false, `Deepgram should not claim support for ${lang} (${iso})`);
        const routed = cloudTranscription.resolveProviderOrderForLanguage(defaultOrder, lang);
        assert.deepEqual(
            routed,
            ['groq', 'gladia', 'deepgram'],
            `Unsupported Deepgram language "${lang}" should promote Groq & Gladia ahead of Deepgram`
        );
    }

    // Supported Deepgram languages & auto-detect keep user primary order
    for (const lang of ['auto', '自动识别', '英语', '法语', '乌克兰语', '越南语', '泰语', '印地语']) {
        const routed = cloudTranscription.resolveProviderOrderForLanguage(defaultOrder, lang);
        assert.deepEqual(
            routed,
            defaultOrder,
            `Deepgram-supported language "${lang}" should preserve user primary provider order`
        );
    }

    // Low-resource languages should be flagged for high-accuracy 32-layer whisper-large-v3 on Groq
    for (const code of ['ht', 'km', 'my', 'lo', 'ta', 'te', 'bn', 'ml', 'kn', 'gu', 'pa', 'si', 'am']) {
        assert.ok(
            cloudTranscription.LOW_RESOURCE_WHISPER_CODES.has(code),
            `LOW_RESOURCE_WHISPER_CODES should include "${code}" for higher Whisper accuracy`
        );
    }
});

test('Frontend pickers, font catalog, and Canvas renderer protect complex scripts & country search aliases', () => {
    const appSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'app.js'), 'utf8');
    const rbtSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'reels-batch-table.js'), 'utf8');

    for (const keyword of ['海底语', '柬埔寨', '高棉语', '阿拉伯', '乌克兰', '缅甸', '越南', '泰国', '印度', 'videokit_recent_asr_langs_v1']) {
        assert.ok(appSrc.includes(keyword), `src/app.js should include multilingual search alias / feature "${keyword}"`);
    }
    assert.ok(rbtSrc.includes('id="rbt-lang-picker-wrap"'), 'src/reels-batch-table.js should render #rbt-lang-picker-wrap for outside-click dismissal');
    assert.ok(rbtSrc.includes('海底语') && rbtSrc.includes('柬埔寨'), 'src/reels-batch-table.js fallback list should include Haitian & Khmer aliases');

    // RTL detection for Arabic / Urdu / Persian / Hebrew vs LTR for Khmer / Burmese / Ukrainian / French / Haitian
    assert.equal(ReelsTextDirection.resolve('auto', 'مرحبا بكم في هذا الفيديو'), 'rtl');
    assert.equal(ReelsTextDirection.resolve('auto', 'សួស្តីបងប្អូន'), 'ltr');
    assert.equal(ReelsTextDirection.resolve('auto', 'Привіт друзі'), 'ltr');
    assert.equal(ReelsTextDirection.resolve('auto', 'Bonjou tout moun'), 'ltr');

    // Complex script shaping detection & grapheme cluster safety in Canvas renderer
    assert.equal(rendererMod.requiresComplexScriptShaping('សួស្តី'), true, 'Khmer requires complex script shaping');
    assert.equal(rendererMod.requiresComplexScriptShaping('မင်္ဂလာပါ'), true, 'Myanmar requires complex script shaping');
    assert.equal(rendererMod.requiresComplexScriptShaping('สวัสดี'), true, 'Thai requires complex script shaping');
    assert.equal(rendererMod.requiresComplexScriptShaping('नमस्ते'), true, 'Hindi Devanagari requires complex script shaping');
    assert.equal(rendererMod.requiresComplexScriptShaping('مرحبا'), true, 'Arabic requires complex script shaping');
    assert.equal(rendererMod.requiresComplexScriptShaping('Bonjour'), false, 'French Latin does not require whole-word ligature lock');

    // Per-char animation units keep complex words whole while keeping decomposed Vietnamese/French accents attached
    assert.deepEqual(rendererMod.getRenderableCharUnits('សួស្តី'), ['សួស្តី']);
    assert.deepEqual(rendererMod.getRenderableCharUnits('မင်္ဂလာပါ'), ['မင်္ဂလာပါ']);
    const decomposedViet = 'Vie\u0323\u0302t'; // NFD 'Việt'
    const vietUnits = rendererMod.getRenderableCharUnits(decomposedViet);
    assert.equal(vietUnits.length, 4, `Decomposed Vietnamese "Việt" must stay 4 grapheme units, got ${JSON.stringify(vietUnits)}`);

    // Even when letter_spacing > 0, _fillTextSpaced must NOT shatter Khmer/Myanmar/Hindi/Arabic words into detached code points
    const drawnChunks = [];
    const mockCtx = {
        fillText: (txt) => drawnChunks.push(txt),
        strokeText: () => {},
        measureText: (txt) => ({ width: String(txt).length * 20 }),
    };
    const r = new rendererMod.ReelsCanvasRenderer({ getContext: () => mockCtx });
    r._fillTextSpaced(mockCtx, 'សួស្តី', 0, 0, 12);
    assert.deepEqual(drawnChunks, ['សួស្តី'], 'Khmer word must be drawn in a single shaped fillText call even when spacing > 0');

    // Fallback font stack includes OS shaping fonts for Thai/Khmer/Lao, Myanmar, Indic, Arabic/Ukrainian/Vietnamese
    const fallbackStack = rendererMod._resolveGenericFallback('Bebas Neue');
    for (const osFont of ['Segoe UI', 'Leelawadee UI', 'Myanmar Text', 'Nirmala UI', 'Tahoma']) {
        assert.ok(fallbackStack.includes(osFont), `Canvas generic fallback stack should include "${osFont}"`);
    }

    // Font manager includes dedicated Google Noto & system fonts with Chinese display labels
    const metaSandbox = { window: {} };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'fonts-metadata.js'), 'utf8'), metaSandbox);
    const fontSandbox = {
        window: { FONTS_METADATA: metaSandbox.window.FONTS_METADATA },
        localStorage: { getItem: () => null, setItem: () => {} },
    };
    fontSandbox.globalThis = fontSandbox;
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'reels-font-manager.js'), 'utf8'), fontSandbox);
    const fm = fontSandbox.window.getFontManager();
    for (const gf of fontSandbox.window.GOOGLE_FONTS) {
        if (!fm._allowedFonts.includes(gf)) fm._allowedFonts.push(gf);
    }
    const catalog = fm.getUnifiedFontCatalog();
    for (const expectedFont of [
        'Noto Sans Khmer',
        'Kantumruy Pro',
        'Noto Sans Myanmar',
        'Noto Sans Thai',
        'Noto Sans Lao',
        'Noto Sans Devanagari',
        'Noto Sans Bengali',
        'Noto Sans Tamil',
        'Noto Sans Arabic',
        'Leelawadee UI',
        'Myanmar Text',
        'Nirmala UI',
    ]) {
        assert.ok(catalog.fonts.includes(expectedFont), `Unified font catalog should register "${expectedFont}"`);
        assert.ok(catalog.displayNames[expectedFont], `Unified font catalog should provide a Chinese displayName for "${expectedFont}"`);
    }
});
