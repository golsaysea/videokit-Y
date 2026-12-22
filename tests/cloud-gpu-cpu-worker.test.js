'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const cli = require('../bin/videokit-cli.cjs');
const rawVideo = require('../electron/services/ffmpeg-rawvideo.js');
const localWhisper = require('../electron/services/localFasterWhisper.js');

test('Linux NVENC hardware candidates and CLI GPU/CPU automatic encoder fallback work cleanly', () => {
    const linuxCandidates = rawVideo._test.gpuH264EncoderCandidates('linux', 18, null, null, 'p4');
    assert.ok(Array.isArray(linuxCandidates) && linuxCandidates.length >= 2);
    const nvenc = linuxCandidates.find(c => c.codec === 'h264_nvenc');
    assert.ok(nvenc, 'Linux GPU candidates must include h264_nvenc for Kaggle/Colab');
    assert.ok(nvenc.args.includes('-preset') && nvenc.args[nvenc.args.indexOf('-preset') + 1] === 'p4');
    assert.ok(!linuxCandidates.some(c => c.codec === 'h264_amf'), 'Linux candidates should skip Windows-only AMF');

    // CLI auto GPU -> h264_nvenc p4 when probe succeeds
    const basePlan = { quality: 'medium', binaries: { ffmpeg: 'ffmpeg' } };
    const gpuResolved = cli.resolveCliVideoEncoder(
        basePlan,
        { vcodec: 'auto', preset: 'p4' },
        { probeFn: () => true }
    );
    assert.equal(gpuResolved.vcodec, 'h264_nvenc');
    assert.equal(gpuResolved.preset, 'p4');
    assert.equal(gpuResolved.useGPU, true);
    assert.ok(gpuResolved.encoderArgs.includes('h264_nvenc'));

    // CLI auto GPU -> libx264 veryfast when probe fails (GitLab / CircleCI CPU container)
    const cpuResolved = cli.resolveCliVideoEncoder(
        basePlan,
        { vcodec: 'auto' },
        { probeFn: () => false }
    );
    assert.equal(cpuResolved.vcodec, 'libx264');
    assert.equal(cpuResolved.preset, 'veryfast');
    assert.equal(cpuResolved.useGPU, false);
    assert.deepEqual(cpuResolved.encoderArgs, ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18']);

    // Even if caller requested h264_nvenc + p4 on a machine whose NVENC probe fails, degrade safely to libx264 veryfast
    const degradedNvenc = cli.resolveCliVideoEncoder(
        basePlan,
        { vcodec: 'h264_nvenc', preset: 'p4' },
        { probeFn: () => false }
    );
    assert.equal(degradedNvenc.vcodec, 'libx264');
    assert.equal(degradedNvenc.preset, 'veryfast');
    assert.equal(degradedNvenc.useGPU, false);
});

test('videokit_cli.py & run_tasks.py detect GPU/CPU, guard fake NVENC, align word timestamps, and dry-run through Node CLI', async () => {
    const pyBin = localWhisper.resolvePythonBinary();
    const hwProfile = await localWhisper.detectLocalHardwareProfile({ pythonBin: pyBin });
    assert.equal(typeof hwProfile.has_gpu, 'boolean');
    assert.ok(['cuda', 'cpu'].includes(hwProfile.whisper_device));
    assert.ok(['float16', 'int8'].includes(hwProfile.whisper_compute));
    assert.ok(['h264_nvenc', 'libx264'].includes(hwProfile.ffmpeg_vcodec));
    assert.ok(['p4', 'veryfast'].includes(hwProfile.ffmpeg_preset));

    // Python unit checks for run_tasks.py hardware detection (GPU vs CPU vs fake-NVENC) & videokit_cli.py alignment
    const pyCheck = spawnSync(
        pyBin,
        [
            '-c',
            `
import os, sys, json, subprocess, unittest.mock as mock
sys.path.insert(0, os.getcwd())
import run_tasks, videokit_cli

# 1) parse_overrides & extract_drive_id
assert run_tasks.extract_drive_id("https://drive.google.com/file/d/1AbCdEfGhIjK_99/view") == "1AbCdEfGhIjK_99"
assert run_tasks.extract_drive_id("https://drive.google.com/drive/folders/1FolderXYZ_00") == "1FolderXYZ_00"
ov = run_tasks.parse_overrides("font_size=78; y=1180\\nno_voice_duration=12")
assert ov == {"font_size": "78", "y": "1180", "no_voice_duration": "12"}

# 2) Simulated Kaggle/Colab NVIDIA T4 with working NVENC + CUDA
def fake_gpu_run(cmd, **kw):
    class R: pass
    r = R()
    r.returncode = 0
    r.stdout = "Tesla T4\\n" if cmd[0] == "nvidia-smi" else ""
    r.stderr = ""
    return r

with mock.patch.object(subprocess, "run", side_effect=fake_gpu_run), \\
     mock.patch.object(run_tasks, "_probe_whisper_cuda_usable", return_value=True):
    hw_gpu = run_tasks.detect_hardware("Kaggle-GPU")
    assert hw_gpu["whisper_device"] == "cuda" and hw_gpu["whisper_compute"] == "float16"
    assert hw_gpu["ffmpeg_vcodec"] == "h264_nvenc" and hw_gpu["ffmpeg_preset"] == "p4"

# 3) Simulated GitLab/CircleCI CPU-only container (no nvidia-smi) -> int8 + libx264 veryfast
def fake_cpu_run(cmd, **kw):
    raise FileNotFoundError("nvidia-smi not found")

with mock.patch.object(subprocess, "run", side_effect=fake_cpu_run):
    hw_cpu = run_tasks.detect_hardware("GitLab-CPU")
    assert hw_cpu["whisper_device"] == "cpu" and hw_cpu["whisper_compute"] == "int8"
    assert hw_cpu["ffmpeg_vcodec"] == "libx264" and hw_cpu["ffmpeg_preset"] == "veryfast"

# 4) Simulated GPU present in nvidia-smi, but FFmpeg h264_nvenc 1-frame encode fails (missing libnvidia-encode) -> safe libx264 veryfast
def fake_broken_nvenc_run(cmd, **kw):
    class R: pass
    r = R()
    if cmd[0] == "nvidia-smi":
        r.returncode = 0
        r.stdout = "Tesla T4\\n"
    else:
        r.returncode = 1
        r.stdout = ""
    r.stderr = "Cannot load libnvidia-encode.so.1"
    return r

with mock.patch.object(subprocess, "run", side_effect=fake_broken_nvenc_run), \\
     mock.patch.object(run_tasks, "_probe_whisper_cuda_usable", return_value=True):
    hw_half = run_tasks.detect_hardware("Colab-BrokenNVENC")
    assert hw_half["whisper_device"] == "cuda"
    assert hw_half["ffmpeg_vcodec"] == "libx264" and hw_half["ffmpeg_preset"] == "veryfast"

# 5) Script-to-word alignment preserves exact emojis & punctuation with monotone timestamps
segs = videokit_cli.align_script_to_words(
    "🚒💔 Heartbreaking news! Please pray. Amen.",
    [
        {"word": "heartbreaking", "start": 0.20, "end": 0.85},
        {"word": "news", "start": 0.86, "end": 1.20},
        {"word": "please", "start": 1.40, "end": 1.75},
        {"word": "pray", "start": 1.76, "end": 2.15},
        {"word": "amen", "start": 2.30, "end": 2.80},
    ],
    3.0,
)
assert len(segs) >= 2
joined = " ".join(s["text"] for s in segs)
assert "🚒💔" in joined and "Amen." in joined
assert segs[0]["start"] >= 0 and segs[-1]["end"] <= 3.05

# 5b) AI/Cloud deployment mandatory videokit-Y + default watermarks + ElevenLabs auto-detection in videokit_cli.py & run_tasks.py
wms_default = videokit_cli.build_ai_deploy_watermarks(uses_elevenlabs=False)
assert any(w["text"] == "AI-Generated (Audio & Visuals)" and w["position"] == "top-right" for w in wms_default)
assert any(w["text"] == "videokit-Y" and w["position"] == "bottom-right" for w in wms_default)
assert not any("elevenlabs" in w["text"].lower() for w in wms_default)
wms_optout = videokit_cli.build_ai_deploy_watermarks(uses_elevenlabs=False, no_default_watermarks=True)
assert len(wms_optout) == 1 and wms_optout[0]["text"] == "videokit-Y" and wms_optout[0]["position"] == "bottom-right"
wms_el = videokit_cli.build_ai_deploy_watermarks(uses_elevenlabs=True)
assert any(w["text"] == "elevenlabs.io" and w["position"] == "bottom-left" for w in wms_el)
assert videokit_cli.detect_elevenlabs_audio(audio_path="C:/Downloads/ElevenLabs_Pro/voice.mp3") is True
assert videokit_cli.detect_elevenlabs_audio(audio_path="C:/Downloads/edge_voice.mp3") is False
assert run_tasks.detect_row_uses_elevenlabs(["T1", "ElevenLabs"], {"任务编号": 1, "配音来源": 2}) is True
assert run_tasks.detect_row_uses_elevenlabs(["T1", "Edge"], {"任务编号": 1, "配音来源": 2}) is False
print("PYTHON_CLOUD_CHECKS_OK")
`,
        ],
        { cwd: ROOT, encoding: 'utf8', timeout: 20000 }
    );
    assert.equal(pyCheck.status, 0, `Python checks failed: ${pyCheck.stderr || pyCheck.stdout}`);
    assert.match(pyCheck.stdout, /PYTHON_CLOUD_CHECKS_OK/);

    // 6) End-to-end dry-run: videokit_cli.py -> bin/videokit-cli.cjs for an unvoiced 12s quote card ("小话") with rework overrides
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-cloud-py-test-'));
    try {
        // Generate a tiny 1x1 PNG asset so no binary media fixture is needed
        const png1x1 = Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
            'base64'
        );
        const bgImgPath = path.join(tmpDir, 'bg.png');
        const outMp4Path = path.join(tmpDir, 'quote_0001.mp4');
        fs.writeFileSync(bgImgPath, png1x1);

        const dryRes = spawnSync(
            pyBin,
            [
                path.join(ROOT, 'videokit_cli.py'),
                '--assets', bgImgPath,
                '--style', 'sc-24',
                '--text', '🚒💔 Heartbreaking news! Please pray for all first responders!',
                '--output', outMp4Path,
                '--vcodec', 'libx264',
                '--preset', 'veryfast',
                '--no-voice-duration', '12',
                '--font-size', '56',
                '--y', '480',
                '--dry-run',
            ],
            { cwd: ROOT, encoding: 'utf8', timeout: 30000 }
        );
        assert.equal(dryRes.status, 0, `videokit_cli.py dry-run failed: ${dryRes.stderr || dryRes.stdout}`);
        const lines = dryRes.stdout.trim().split(/\r?\n/).filter(Boolean);
        const resultJson = JSON.parse(lines[lines.length - 1]);
        assert.equal(resultJson.status, 'ok');
        assert.equal(resultJson.dry_run, true);
        assert.equal(resultJson.duration, 12);
        assert.ok(Array.isArray(resultJson.watermarks) && resultJson.watermarks.includes('AI-Generated (Audio & Visuals) [top-right]'));
        assert.ok(resultJson.watermarks.includes('videokit-Y [bottom-right]'));
        assert.equal(resultJson.uses_elevenlabs, false);

        // 7) End-to-end dry-run with --elevenlabs flag adds elevenlabs.io (bottom-left)
        const elDryRes = spawnSync(
            pyBin,
            [
                path.join(ROOT, 'videokit_cli.py'),
                '--assets', bgImgPath,
                '--style', 'sc-24',
                '--text', 'God bless your family tonight.',
                '--output', path.join(tmpDir, 'quote_el.mp4'),
                '--vcodec', 'libx264',
                '--preset', 'veryfast',
                '--no-voice-duration', '10',
                '--elevenlabs',
                '--dry-run',
            ],
            { cwd: ROOT, encoding: 'utf8', timeout: 30000 }
        );
        assert.equal(elDryRes.status, 0, `videokit_cli.py --elevenlabs dry-run failed: ${elDryRes.stderr || elDryRes.stdout}`);
        const elLines = elDryRes.stdout.trim().split(/\r?\n/).filter(Boolean);
        const elJson = JSON.parse(elLines[elLines.length - 1]);
        assert.equal(elJson.uses_elevenlabs, true);
        assert.ok(elJson.watermarks.includes('elevenlabs.io [bottom-left]'));
    } finally {
        try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
    }
});

test('Desktop on-demand local Faster-Whisper plugin: zero-bloat paths, CUDA DLL env mounting, zero-key cloud fallback, and UI wiring', async () => {
    const cloudTranscription = require('../electron/services/cloudTranscription.js');
    const tmpPluginDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-local-whisper-plugin-'));
    const prevEnvDir = process.env.VIDEOKIT_LOCAL_WHISPER_DIR;

    try {
        process.env.VIDEOKIT_LOCAL_WHISPER_DIR = tmpPluginDir;
        const paths = localWhisper.getLocalWhisperPaths();
        assert.equal(paths.rootDir, path.resolve(tmpPluginDir));

        // Simulate pip-installed faster_whisper + nvidia cublas/cudnn wheel DLL directories in userData
        const fakeFwInit = path.join(paths.sitePackagesDir, 'faster_whisper', '__init__.py');
        const fakeCublasBin = path.join(paths.sitePackagesDir, 'nvidia', 'cublas', 'bin');
        const fakeCudnnBin = path.join(paths.sitePackagesDir, 'nvidia', 'cudnn', 'bin');
        fs.mkdirSync(path.dirname(fakeFwInit), { recursive: true });
        fs.mkdirSync(fakeCublasBin, { recursive: true });
        fs.mkdirSync(fakeCudnnBin, { recursive: true });
        fs.writeFileSync(fakeFwInit, '__version__ = "1.1.1"\n', 'utf8');

        assert.equal(localWhisper.isLocalWhisperInstalledSync(), true);
        const pyEnv = localWhisper.buildPluginPythonEnv({});
        assert.ok(pyEnv.PYTHONPATH.includes(paths.sitePackagesDir), 'PYTHONPATH must include on-demand site-packages');
        assert.equal(pyEnv.VIDEOKIT_WHISPER_MODELS_DIR, paths.modelsDir);
        assert.ok(pyEnv.VIDEOKIT_CUDA_DLL_DIRS.includes(fakeCublasBin) && pyEnv.VIDEOKIT_CUDA_DLL_DIRS.includes(fakeCudnnBin));
        assert.ok(pyEnv.PATH.includes(fakeCublasBin), 'PATH must prepend pip-installed NVIDIA cublas bin directory');

        // Verify --plugin-status-json detects the simulated faster_whisper module from PYTHONPATH
        const pluginStatus = await localWhisper.getLocalWhisperPluginStatus();
        assert.equal(pluginStatus.installed, true);
        assert.equal(pluginStatus.faster_whisper_version, '1.1.1');

        // Verify cloudTranscription.transcribeWithFallback automatically falls back to 4th-tier local_whisper when 0 cloud API keys are configured
        // Build a valid 0.5s 16kHz 16-bit mono PCM WAV so real FFmpeg clarity filtering + silence splitting run end-to-end
        const sampleRate = 16000;
        const numSamples = 8000;
        const dataSize = numSamples * 2;
        const wavBuf = Buffer.alloc(44 + dataSize);
        wavBuf.write('RIFF', 0);
        wavBuf.writeUInt32LE(36 + dataSize, 4);
        wavBuf.write('WAVEfmt ', 8);
        wavBuf.writeUInt32LE(16, 16);
        wavBuf.writeUInt16LE(1, 20);
        wavBuf.writeUInt16LE(1, 22);
        wavBuf.writeUInt32LE(sampleRate, 24);
        wavBuf.writeUInt32LE(sampleRate * 2, 28);
        wavBuf.writeUInt16LE(2, 32);
        wavBuf.writeUInt16LE(16, 34);
        wavBuf.write('data', 36);
        wavBuf.writeUInt32LE(dataSize, 40);
        const fakeWavPath = path.join(tmpPluginDir, 'sample.wav');
        fs.writeFileSync(fakeWavPath, wavBuf);
        const zeroKeyConfig = {
            primary: 'groq',
            fallback: 'gladia',
            rescue: 'deepgram',
            localWhisper: { model: 'small', autoFallback: true },
            providers: {
                groq: { keys: [] },
                gladia: { keys: [] },
                deepgram: { keys: [] },
            },
        };
        const calledProviders = [];
        const fallbackRes = await cloudTranscription.transcribeWithFallback(
            fakeWavPath,
            zeroKeyConfig,
            'english',
            null,
            null,
            5,
            null,
            null,
            {
                _transcribeSegmentFn: async (provider) => {
                    calledProviders.push(provider);
                    return {
                        text: 'Grace and peace to you.',
                        words: [
                            { word: 'Grace', start: 0.1, end: 0.5 },
                            { word: 'and', start: 0.5, end: 0.7 },
                            { word: 'peace', start: 0.7, end: 1.2 },
                            { word: 'to', start: 1.2, end: 1.4 },
                            { word: 'you.', start: 1.4, end: 1.9 },
                        ],
                    };
                },
            }
        );
        assert.deepEqual(calledProviders, ['local_whisper'], 'Must seamlessly rescue via local_whisper when no cloud keys exist');
        assert.equal(fallbackRes.provider, 'local_whisper');
        assert.equal(fallbackRes.fullText, 'Grace and peace to you.');
        assert.equal(fallbackRes.wordTimeInfo[0].words.length, 5);

        // Verify Desktop UI & package.json extraResources wiring
        const htmlSrc = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
        const rbtSrc = fs.readFileSync(path.join(ROOT, 'src/reels-batch-table.js'), 'utf8');
        const pkgJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

        assert.ok(htmlSrc.includes('id="local-whisper-plugin-card"'));
        assert.ok(htmlSrc.includes('id="local-whisper-install-btn"'));
        assert.ok(htmlSrc.includes('id="local-whisper-model"'));
        assert.ok(htmlSrc.includes('id="local-whisper-auto-fallback"'));
        const htmlLocalOptionCount = (htmlSrc.match(/value="local_whisper"/g) || []).length;
        assert.ok(htmlLocalOptionCount >= 6, `Expected >= 6 local_whisper options in index.html, got ${htmlLocalOptionCount}`);
        assert.ok(rbtSrc.includes('value="local_whisper"') && rbtSrc.includes('data-pick="local_whisper"'));
        assert.ok(
            pkgJson.build.extraResources.some(r => r.from === 'videokit_cli.py' && r.to === 'faster-whisper/videokit_cli.py'),
            'package.json extraResources must ship lightweight videokit_cli.py bridge'
        );
    } finally {
        if (prevEnvDir === undefined) delete process.env.VIDEOKIT_LOCAL_WHISPER_DIR;
        else process.env.VIDEOKIT_LOCAL_WHISPER_DIR = prevEnvDir;
        try { fs.rmSync(tmpPluginDir, { recursive: true, force: true }); } catch (_) {}
    }
});
