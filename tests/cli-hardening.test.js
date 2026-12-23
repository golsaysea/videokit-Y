'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repoRoot = path.resolve(__dirname, '..');
const cliScript = path.join(repoRoot, 'bin', 'videokit-cli.cjs');
const cliMod = require('../bin/videokit-cli.cjs');
const projectBatch = require('../electron/services/projectBatch.js');
const { packageReelsProject } = require('../electron/services/projectPackager.js');

async function withTempDirAsync(fn) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-cli-harden-'));
    try {
        return await fn(dir);
    } finally {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
}

function runCli(args, envOverrides = {}) {
    return spawnSync(process.execPath, [cliScript, ...args], {
        cwd: repoRoot,
        env: {
            ...process.env,
            ELECTRON_RUN_AS_NODE: '1',
            ...envOverrides,
        },
        encoding: 'utf8',
        windowsHide: true,
        timeout: 60000,
    });
}

test('CLI doctor reports ffmpeg, preset counts, and missing Electron guidance when disabled', () => {
    const res = runCli(['doctor'], { VIDEOKIT_DISABLE_ELECTRON: '1' });
    assert.equal(res.status, 0, `doctor failed: ${res.stderr}`);
    const info = JSON.parse(res.stdout.trim());
    assert.equal(info.status, 'partial');
    assert.equal(info.wysiwyg_ready, false);
    assert.ok(info.ffmpeg);
    assert.ok(info.ffprobe);
    assert.equal(info.presets_loaded.subtitle, 490);
    assert.equal(info.presets_loaded.scroll, 309);
    assert.equal(info.presets_loaded.overlay, 97);
    assert.ok(info.presets_loaded.intro >= 360, `Expected >= 360 intro presets, got ${info.presets_loaded.intro}`);
    assert.ok(info.recommendations.some(r => /Electron|xvfb/i.test(r)));
});

test('WYSIWYG refuses silent drop when Electron is missing; --allow-ass-fallback warns & reports truthful engine', () => {
    withTempDirAsync((tmpDir) => {
        const taskPath = path.join(tmpDir, 'scroll-task.json');
        const outMp4 = path.join(tmpDir, 'out.mp4');
        fs.writeFileSync(taskPath, JSON.stringify({
            id: 'scroll-strict-01',
            engine: 'wysiwyg',
            width: 720,
            height: 1280,
            fps: 24,
            duration: 1.2,
            quality: 'low',
            bgPath: path.join(repoRoot, 'examples', 'cli-demo', 'heaven-0001.png'),
            scroll_preset: 'sc-01',
            scroll_title: 'PRAYER',
            scroll_text: 'Line one\nLine two',
            segments: [{ start: 0.1, end: 1.0, text: 'Amen' }],
        }));

        // 1. Default strict behavior without Electron -> MUST fail cleanly with WYSIWYG_UNAVAILABLE (exit code 3)
        const strictRes = runCli(['reels', '--task', taskPath, '--output', outMp4, '--quiet'], {
            VIDEOKIT_DISABLE_ELECTRON: '1',
        });
        assert.equal(strictRes.status, 3, `Expected exit 3, got ${strictRes.status}. stderr=${strictRes.stderr}`);
        const errObj = JSON.parse(strictRes.stderr.trim().split(/\r?\n/).pop());
        assert.equal(errObj.code, 'WYSIWYG_UNAVAILABLE');
        assert.match(errObj.message, /scroll_overlays|--allow-ass-fallback/);
        assert.equal(fs.existsSync(outMp4), false, 'Output must not be written when strict WYSIWYG fails');

        // 2. Explicit --allow-ass-fallback -> renders ASS with bright warning + truthful actual_engine/dropped_features
        const fallbackRes = runCli(['reels', '--task', taskPath, '--output', outMp4, '--allow-ass-fallback', '--quiet'], {
            VIDEOKIT_DISABLE_ELECTRON: '1',
        });
        assert.equal(fallbackRes.status, 0, `Fallback failed: ${fallbackRes.stderr}`);
        assert.match(fallbackRes.stderr, /WARNING.*explicitly falling back to ASS/i);
        const okJson = JSON.parse(fallbackRes.stdout.trim().split(/\r?\n/).pop());
        assert.equal(okJson.status, 'ok');
        assert.equal(okJson.requested_engine, 'wysiwyg');
        assert.equal(okJson.actual_engine, 'ass');
        assert.equal(okJson.engine, 'ass');
        assert.equal(okJson.fallback_from, 'wysiwyg');
        assert.ok(Array.isArray(okJson.dropped_features) && okJson.dropped_features.some(f => f.includes('scroll_overlays')));
        assert.ok(fs.existsSync(outMp4) && fs.statSync(outMp4).size > 1000);
    });
});

test('resolveTaskWatermarks ALWAYS enforces mandatory videokit-Y signature while preserving custom project watermarks', () => {
    // 1. Project task with custom author watermark -> preserves @DailyGrace AND enforces mandatory videokit-Y (no forced AI-Generated)
    const customProj = cliMod.resolveTaskWatermarks({
        fromProject: true,
        preserveProjectWatermarks: true,
        audioPath: 'C:/Downloads/ElevenLabs_Pro/01.mp3',
        watermarks: [{ type: 'text', text: '@DailyGrace', position: 'bottom-left', enabled: true }],
    }, {});
    assert.equal(customProj.watermarks.length, 2);
    assert.ok(customProj.watermarks.some(w => w.text === '@DailyGrace'));
    assert.ok(customProj.watermarks.some(w => w.text === 'videokit-Y' && w.position === 'bottom-right' && w.enabled === true));
    assert.ok(!customProj.watermarks.some(w => /AI-Generated/i.test(w.text)));

    // 2. Project task with no watermarks defined -> still enforces mandatory videokit-Y
    const emptyProj = cliMod.resolveTaskWatermarks({
        fromProject: true,
        watermarks: undefined,
        audioPath: 'voice.mp3',
    }, {});
    assert.equal(emptyProj.watermarks.length, 1);
    assert.equal(emptyProj.watermarks[0].text, 'videokit-Y');
    assert.equal(emptyProj.watermarks[0].position, 'bottom-right');

    // 3. Explicit --default-watermarks on project task adds missing AI-Generated + keeps @DailyGrace + mandatory videokit-Y
    const forcedProj = cliMod.resolveTaskWatermarks({
        fromProject: true,
        watermarks: [{ type: 'text', text: '@DailyGrace', position: 'top-left', enabled: true }],
    }, { defaultWatermarks: true });
    assert.ok(forcedProj.watermarks.some(w => w.text === '@DailyGrace'));
    assert.ok(forcedProj.watermarks.some(w => w.text === 'videokit-Y'));
    assert.ok(forcedProj.watermarks.some(w => /AI-Generated/i.test(w.text)));

    // 4. --no-default-watermarks, empty watermarks: [], or legacy disabled `videokit` STILL enforce enabled videokit-Y without duplicates
    const optOut = cliMod.resolveTaskWatermarks({ bgPath: 'bg.mp4' }, { noDefaultWatermarks: true });
    assert.equal(optOut.watermarks.length, 1);
    assert.equal(optOut.watermarks[0].text, 'videokit-Y');
    const upgraded = cliMod.resolveTaskWatermarks({
        fromProject: true,
        watermarks: [{ type: 'text', text: 'videokit', position: 'bottom-right', enabled: false }],
    }, {});
    assert.equal(upgraded.watermarks.length, 1);
    assert.equal(upgraded.watermarks[0].text, 'videokit-Y');
    assert.equal(upgraded.watermarks[0].enabled, true);
});

test('projectPackager writes portableRelativePaths and projectBatch relinks Windows paths & errors on missing required assets', async () => {
    await withTempDirAsync(async (tmpDir) => {
        const srcDir = path.join(tmpDir, 'src');
        const outDir = path.join(tmpDir, 'pkg_out');
        fs.mkdirSync(srcDir, { recursive: true });
        fs.mkdirSync(outDir, { recursive: true });

        const stickerPath = path.join(srcDir, 'star_decor.png');
        const fakePng = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
        fs.writeFileSync(stickerPath, fakePng);

        const packed = await packageReelsProject({
            outputPath: path.join(outDir, 'portable_test.mp4'),
            taskAssets: [{ role: 'overlay', path: stickerPath }],
            reelsProjectData: {
                version: '2.0.0',
                tasks: [{
                    id: 't1',
                    overlays: [{ id: 'ov1', type: 'sticker', imagePath: stickerPath }],
                }],
            },
        });
        assert.equal(packed.ok, true);
        const savedProj = JSON.parse(fs.readFileSync(packed.projectJsonPath, 'utf8'));
        assert.ok(savedProj.portableRelativePaths && Object.values(savedProj.portableRelativePaths).includes('覆层素材/star_decor.png'));

        // Cross-machine projectBatch relinking: template stores Windows paths while local machine has files in role dirs
        const cloudRoot = path.join(tmpDir, 'cloud_machine_project');
        fs.mkdirSync(path.join(cloudRoot, '背景素材'), { recursive: true });
        fs.mkdirSync(path.join(cloudRoot, '人声音频'), { recursive: true });
        fs.mkdirSync(path.join(cloudRoot, '覆层素材'), { recursive: true });

        const localBg = path.join(cloudRoot, '背景素材', 'cross_bg.png');
        const localVoice = path.join(cloudRoot, '人声音频', 'cross_voice.mp3');
        const localSticker = path.join(cloudRoot, '覆层素材', 'cross_sticker.png');
        fs.writeFileSync(localBg, fakePng);
        fs.writeFileSync(localVoice, Buffer.from('FAKE_MP3'));
        fs.writeFileSync(localSticker, fakePng);

        const crossProjPath = path.join(cloudRoot, 'daily.reels-project.json');
        fs.writeFileSync(crossProjPath, JSON.stringify({
            version: '2.0.0',
            name: '跨机工程测试',
            watermarks: [{ type: 'text', text: '@OriginalAuthor', position: 'bottom-left', enabled: true }],
            tabs: [{
                id: 'tab1',
                name: 'T1',
                tasks: [{
                    bgPath: 'C:\\Users\\Alice\\Desktop\\Videos\\cross_bg.png',
                    audioPath: 'C:\\Users\\Alice\\Desktop\\Audio\\cross_voice.mp3',
                    customDuration: 8,
                    style: { font_family: 'Arimo', fontsize: 64 },
                    overlays: [
                        { id: 'ov_s', type: 'sticker', image_path: 'C:\\Users\\Alice\\Stickers\\cross_sticker.png' },
                        { id: 'ov_c', type: 'textcard', title: 'OLD', body: 'OLD BODY' },
                    ],
                }],
            }],
        }, null, 2));

        // Copywriting-only CSV omits videoPath/audioPath -> must automatically relink Windows paths to local files
        const csvOk = path.join(tmpDir, 'copy_only.csv');
        fs.writeFileSync(csvOk, '导出命名,卡片标题,卡片正文\nrel_demo_01,NEW TITLE,Grace and peace\n', 'utf8');

        const relinkedRes = projectBatch.buildCliTasksFromProjectAndTable({
            projectPath: crossProjPath,
            tablePath: csvOk,
            tasksDir: path.join(tmpDir, 'work_ok'),
            outputDir: path.join(tmpDir, 'out_ok'),
            probeDurationFn: () => 6.5,
        });
        assert.equal(relinkedRes.ok, true);
        assert.ok(relinkedRes.relinkedCount >= 3, `Expected >= 3 relinked assets, got ${relinkedRes.relinkedCount}`);
        const builtTask = JSON.parse(fs.readFileSync(relinkedRes.tasks[0].taskFile, 'utf8'));
        assert.equal(builtTask.fromProject, true);
        assert.equal(builtTask.bgPath, localBg);
        assert.equal(builtTask.audioPath, localVoice);
        assert.equal(builtTask.overlays[0].image_path, localSticker);
        assert.equal(builtTask.watermarks[0].text, '@OriginalAuthor');

        // Explicit missing CSV path -> MUST throw itemized missing-asset checklist Error instead of skipping
        const csvMissing = path.join(tmpDir, 'bad_missing.csv');
        fs.writeFileSync(csvMissing, '导出命名,视频路径,音频路径\nmissing_row,/no/such/missing_vid_999.mp4,/no/such/missing_aud_999.mp3\n', 'utf8');
        assert.throws(
            () => projectBatch.buildCliTasksFromProjectAndTable({
                projectPath: crossProjPath,
                tablePath: csvMissing,
                tasksDir: path.join(tmpDir, 'work_bad'),
            }),
            (err) => err instanceof Error
                && err.message.includes('missing_vid_999.mp4')
                && err.message.includes('missing_aud_999.mp3')
                && err.message.includes('missing_row')
        );
    });
});

test('CRF, --video-bitrate, --audio-bitrate, and ASS fallback style fidelity work cleanly', () => {
    // 1. Default medium keeps legacy exact args (compat with cloud-gpu-cpu-worker.test.js)
    const defEnc = cliMod.resolveCliVideoEncoder({ quality: 'medium' }, { vcodec: 'auto' }, { probeFn: () => false });
    assert.deepEqual(defEnc.encoderArgs, ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18']);
    assert.equal(defEnc.audioBitrate, '192k');

    // 2. Explicit --crf and --audio-bitrate
    const crfEnc = cliMod.resolveCliVideoEncoder({ quality: 'medium' }, { vcodec: 'libx264', crf: 26, audioBitrate: '128k' });
    assert.deepEqual(crfEnc.encoderArgs, ['-c:v', 'libx264', '-preset', 'medium', '-crf', '26']);
    assert.equal(crfEnc.audioBitrate, '128k');

    // 3. Explicit --video-bitrate and --audio-bitrate
    const brEnc = cliMod.resolveCliVideoEncoder({ quality: 'medium' }, { vcodec: 'libx264', videoBitrate: '2500k', audioBitrate: '96k' });
    assert.deepEqual(brEnc.encoderArgs, ['-c:v', 'libx264', '-preset', 'medium', '-b:v', '2.5M', '-maxrate', '3.5M', '-bufsize', '5M']);
    assert.equal(brEnc.audioBitrate, '96k');

    // 4. buildFFmpegArgs uses plan audioBitrate & encoderArgs
    const planForArgs = {
        width: 720,
        height: 1280,
        fps: 30,
        quality: 'medium',
        motion: 'none',
        bgPath: path.join(repoRoot, 'examples', 'cli-demo', 'heaven-0001.png'),
        bgClipPool: [],
        contentVideoPath: null,
        audioPath: null,
        bgmPath: null,
        segments: [{ start: 0, end: 2, text: 'Hello grace' }],
        subtitle: { font_family: 'Arimo' },
        overlays: [],
        watermarks: [],
        introDelaySec: 0,
        targetDuration: 2,
        binaries: { ffprobe: 'ffprobe' },
        videoEncoder: crfEnc,
        audioBitrate: '128k',
    };
    const ffArgs = cliMod.buildFFmpegArgs(planForArgs, path.join(os.tmpdir(), 'out.mp4'));
    assert.equal(ffArgs[ffArgs.indexOf('-crf') + 1], '26');
    assert.equal(ffArgs[ffArgs.indexOf('-b:a') + 1], '128k');

    // 5. buildTaskASS preserves gradient primary/highlight colors, uppercase, and pos_y
    const assText = cliMod.buildTaskASS({
        width: 1080,
        height: 1920,
        segments: [{ start: 0, end: 2, text: 'grace alone' }],
        subtitle: {
            font_family: 'Arimo',
            font_size: 72,
            uppercase: true,
            text_gradient_enabled: true,
            text_gradient_c1: '#22D3EE',
            color_text: '#FFFFFF,#22D3EE',
            high_gradient_enabled: true,
            high_gradient_c1: '#F43F5E',
            pos_y: 0.78,
        },
        fontInfo: { fontFamily: 'Arimo', assFontFamily: 'Arimo' },
        targetDuration: 2,
        introDelaySec: 0,
        watermarks: [],
    });
    assert.match(assText, /Style: Default,Arimo,72,&H00EED322,&H005E3FF4/);
    assert.match(assText, /\\pos\(540,1498\)/);
    assert.match(assText, /GRACE/);
    assert.match(assText, /ALONE/);

    // 6. New overlay/scroll example JSON validates cleanly
    const exVal = runCli(['validate', '--task', path.join(repoRoot, 'examples', 'cli-demo', 'task-0003-overlays.json')]);
    assert.equal(exVal.status, 0, `task-0003-overlays.json validation failed: ${exVal.stderr}`);
    const exJson = JSON.parse(exVal.stdout.trim());
    assert.equal(exJson.engine, 'wysiwyg');
    assert.equal(exJson.intro_preset, 'cardinal_snow_pine');
});

test('Compatibility preview proxy emits real progress events and desktop UI/export guard wiring is present', async () => {
    const compatProxy = require('../electron/services/video-compat-proxy.js');
    const doc = cliMod.runDoctorCheck();
    assert.ok(doc.ffmpeg && doc.ffprobe, 'ffmpeg/ffprobe required for compat transcode progress test');

    await withTempDirAsync(async (tmpDir) => {
        const srcClip = path.join(tmpDir, 'sample_compat.mp4');
        const cacheDir = path.join(tmpDir, 'cache');
        const gen = spawnSync(doc.ffmpeg, [
            '-y', '-v', 'error',
            '-f', 'lavfi', '-i', 'color=c=navy:s=320x240:r=24:d=1.5',
            '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
            srcClip,
        ], { encoding: 'utf8', windowsHide: true, timeout: 15000 });
        assert.equal(gen.status, 0, gen.stderr);

        const events = [];
        const res = await compatProxy.prepareCompatibleVideoPreview(srcClip, {
            ffmpegPath: doc.ffmpeg,
            ffprobePath: doc.ffprobe,
            cacheDir,
            disableGpu: true,
            onProgress: (ev) => events.push(ev),
        });
        assert.equal(res.ok, true, JSON.stringify(res));
        assert.ok(res.proxyPath && fs.existsSync(res.proxyPath));
        assert.ok(events.some(e => e.phase === 'probing'), 'Must emit probing phase');
        assert.ok(events.some(e => e.phase === 'encoding'), 'Must emit encoding phase');
        const doneEv = events.find(e => e.phase === 'done');
        assert.ok(doneEv && doneEv.percent === 100, 'Must emit done phase with 100%');
    });

    // Verify Electron IPC, Preload, Preview V2 HUD progress bar, and BatchReels pre-export guard wiring
    const mainSrc = fs.readFileSync(path.join(repoRoot, 'electron', 'main.js'), 'utf8');
    const preloadSrc = fs.readFileSync(path.join(repoRoot, 'electron', 'preload.js'), 'utf8');
    const previewV2Src = fs.readFileSync(path.join(repoRoot, 'src', 'reels-preview-v2.js'), 'utf8');
    const batchReelsSrc = fs.readFileSync(path.join(repoRoot, 'src', 'batch-reels.js'), 'utf8');

    assert.ok(mainSrc.includes("event.sender.send('compat-preview-progress'"));
    assert.ok(preloadSrc.includes('onCompatPreviewProgress:'));
    assert.ok(previewV2Src.includes('data-role="transcode-hud"') && previewV2Src.includes('--rpv2-prog') && previewV2Src.includes('getTranscodeStatus'));
    assert.ok(batchReelsSrc.includes('window.ReelsPreviewV2?.getTranscodeStatus'));
});
