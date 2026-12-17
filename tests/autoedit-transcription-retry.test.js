'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const cloudTranscription = require('../electron/services/cloudTranscription.js');
const gladia = require('../electron/services/gladia.js');
const autoEdit = require('../electron/services/autoEdit.js');

async function withTempDirAsync(fn) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-asr-retry-'));
    try {
        return await fn(dir);
    } finally {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
}

test('cloudTranscription classifies transient errors accurately and retries up to 3 transient/empty failures', async () => {
    const { isTransientTranscriptionError } = cloudTranscription._test;
    assert.equal(isTransientTranscriptionError(Object.assign(new Error('bad gateway'), { status: 502 })), true);
    assert.equal(isTransientTranscriptionError(new Error('Gladia 网络连接被中断 socket hang up')), true);
    assert.equal(isTransientTranscriptionError(new Error('Groq Whisper 未返回逐词时间码')), true);
    assert.equal(isTransientTranscriptionError(new Error('Groq Whisper API Key 无效（401 鉴权失败）')), false);

    let attempts = 0;
    const waits = [];
    const res = await cloudTranscription.transcribeProvider(
        __filename,
        'groq',
        ['gsk_key_test_01'],
        'english',
        null,
        null,
        5,
        null,
        null,
        {
            _disableRateLimiter: true,
            _audioSegments: [{ path: __filename, duration: 3 }],
            _waitFn: async ms => waits.push(ms),
            _transcribeSegmentFn: async () => {
                attempts++;
                if (attempts === 1) {
                    const e = new Error('Server overloaded (503)');
                    e.status = 503;
                    throw e;
                }
                if (attempts === 2) {
                    // Empty response should now trigger internal retry instead of aborting segment
                    return { text: '', words: [] };
                }
                if (attempts === 3) {
                    throw new Error('Groq Whisper 网络连接被中断 (ECONNRESET)');
                }
                return {
                    text: 'Grace and peace',
                    words: [
                        { word: 'Grace', start: 0.1, end: 0.5 },
                        { word: 'and', start: 0.5, end: 0.8 },
                        { word: 'peace', start: 0.8, end: 1.4 },
                    ],
                };
            },
        }
    );
    assert.equal(attempts, 4);
    assert.equal(waits.length, 3);
    assert.equal(res.fullText, 'Grace and peace');
});

test('cloudTranscription.transcribeWithFallback performs cooled-down 2nd pass for transient failures and fails fast on 401 config errors', async () => {
    const fakeWaits = [];
    let transientCalls = 0;
    const okRes = await cloudTranscription.transcribeWithFallback(
        __filename,
        {
            primary: 'groq',
            providers: { groq: { keys: ['gsk_valid_key'] }, deepgram: { keys: [] }, gladia: { keys: [] } },
        },
        'english',
        null,
        null,
        5,
        null,
        null,
        {
            _disableRateLimiter: true,
            _audioSegments: [{ path: __filename, duration: 2 }],
            _waitFn: async ms => fakeWaits.push(ms),
            _transcribeSegmentFn: async () => {
                transientCalls++;
                if (transientCalls <= 4) {
                    const err = new Error('Upstream 502 Bad Gateway');
                    err.status = 502;
                    throw err;
                }
                return {
                    text: 'Recovered on pass two',
                    words: [
                        { word: 'Recovered', start: 0.1, end: 0.6 },
                        { word: 'on', start: 0.6, end: 0.8 },
                        { word: 'pass', start: 0.8, end: 1.2 },
                        { word: 'two', start: 1.2, end: 1.6 },
                    ],
                };
            },
        }
    );
    assert.equal(okRes.fullText, 'Recovered on pass two');
    assert.equal(transientCalls, 5); // 4 attempts in pass 1 (initial + 3 transient retries) + 1st attempt in pass 2
    assert.ok(fakeWaits.includes(2000), 'Must cool down 2000ms between fallback passes');

    // Permanent 401 error must NOT waste extra fallback passes
    let authCalls = 0;
    const authWaits = [];
    await assert.rejects(
        () => cloudTranscription.transcribeWithFallback(
            __filename,
            {
                primary: 'groq',
                providers: { groq: { keys: ['gsk_bad_key'] }, deepgram: { keys: [] }, gladia: { keys: [] } },
            },
            'english',
            null,
            null,
            5,
            null,
            null,
            {
                _disableRateLimiter: true,
                _audioSegments: [{ path: __filename, duration: 2 }],
                _waitFn: async ms => authWaits.push(ms),
                _transcribeSegmentFn: async () => {
                    authCalls++;
                    const err = new Error('Groq Whisper API Key 无效（401 鉴权失败）');
                    err.status = 401;
                    throw err;
                },
            }
        ),
        /401 鉴权失败/
    );
    assert.equal(authCalls, 1);
    assert.equal(authWaits.length, 0);
});

test('gladia.pollResult survives transient 502 / invalid JSON / network blips and getJsonResult rejects empty structures', async () => {
    let pollIdx = 0;
    const data = await gladia.pollResult('gladia_test_key', 'https://api.gladia.io/v2/pre-recorded/job-123', 10, 1, null, {
        _requestFn: async () => {
            pollIdx++;
            if (pollIdx === 1) throw new Error('Gladia 网络连接被中断 (ECONNRESET)');
            if (pollIdx === 2) return { status: 502, body: Buffer.from('Bad Gateway') };
            if (pollIdx === 3) return { status: 200, body: Buffer.from('<html>temporary proxy page</html>') };
            return {
                status: 200,
                body: Buffer.from(JSON.stringify({
                    status: 'done',
                    result: { transcription: { full_transcript: 'Blessed morning', utterances: [{ text: 'Blessed morning', start: 0, end: 1.5, words: [{ word: 'Blessed', start: 0, end: 0.7 }, { word: 'morning', start: 0.8, end: 1.5 }] }] } },
                })),
            };
        },
    });
    assert.equal(pollIdx, 4);
    assert.equal(data.status, 'done');

    const emptyOut = [];
    const emptyText = [];
    assert.equal(gladia.getJsonResult({ result: { transcription: { utterances: [] } } }, emptyOut, emptyText, 0), false);
    assert.equal(gladia.getJsonResult({ prediction: [] }, emptyOut, emptyText, 0), false);

    const synthOut = [];
    const synthText = [];
    assert.equal(gladia.getJsonResult({ result: { metadata: { audio_duration: 2.0 }, transcription: { utterances: [], full_transcript: 'Peace today' } } }, synthOut, synthText, 0), true);
    assert.equal(synthOut.length, 1);
    assert.deepEqual(synthText, ['Peace', 'today']);
});

test('autoEdit.js serial rescue pass, apiRouter cache clearing regex, and app.js batch retry-failed UI wiring', async () => {
    // Verify autoEdit.transcribeClip retries when underlying transcription throws transient error then recovers
    await withTempDirAsync(async (tmpDir) => {
        const fakeClip = path.join(tmpDir, 'clip_01.mp4');
        const cacheDir = path.join(tmpDir, 'cache');
        fs.writeFileSync(fakeClip, Buffer.from('FAKE_CLIP_BYTES'));

        const origFallback = cloudTranscription.transcribeWithFallback;
        let callCount = 0;
        cloudTranscription.transcribeWithFallback = async (_m, _cfg, _lang, jsonPath, txtPath) => {
            callCount++;
            if (callCount === 1) {
                throw new Error('503 Service Unavailable');
            }
            if (callCount === 2) {
                return { fullText: '', wordTimeInfo: [], provider: 'groq' };
            }
            const res = {
                fullText: 'Third time works',
                wordTimeInfo: [{ text: 'Third time works', audio_start: 0, audio_end: 2, words: [{ word: 'Third', start: 0, end: 0.5 }, { word: 'time', start: 0.5, end: 1.0 }, { word: 'works', start: 1.0, end: 1.8 }] }],
                provider: 'groq',
            };
            fs.writeFileSync(jsonPath, JSON.stringify(res.wordTimeInfo));
            fs.writeFileSync(txtPath, res.fullText);
            return res;
        };
        try {
            const clipRes = await autoEdit._test.transcribeClip(
                fakeClip,
                'en',
                { primary: 'groq', providers: { groq: { keys: ['k1'] } } },
                cacheDir,
                true,
                null
            );
            assert.equal(callCount, 3);
            assert.equal(clipRes.fullText, 'Third time works');
            assert.equal(clipRes.source, 'groq');
        } finally {
            cloudTranscription.transcribeWithFallback = origFallback;
        }
    });

    // Source wiring checks for serial rescue pass, apiRouter cache regex, and UI retry button
    const autoEditSrc = fs.readFileSync(path.join(repoRoot, 'electron', 'services', 'autoEdit.js'), 'utf8');
    const apiRouterSrc = fs.readFileSync(path.join(repoRoot, 'electron', 'apiRouter.js'), 'utf8');
    const appSrc = fs.readFileSync(path.join(repoRoot, 'src', 'app.js'), 'utf8');

    assert.ok(autoEditSrc.includes('const maxRescuePasses = 2;') && autoEditSrc.includes('runAndRecordClip(targetClipIdx, { isRescuePass: true'));
    assert.ok(apiRouterSrc.includes('[a-zA-Z0-9_-]{2,12}_') && apiRouterSrc.includes('(json|txt|wav)'));
    assert.ok(appSrc.includes('window.retranscribeAllFailedAutoEditClips') && appSrc.includes('一键重录失败片段'));
});
