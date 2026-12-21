'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const ROOT = path.resolve(__dirname, '..');
const chroma = require(path.join(ROOT, 'src/reels-hook-chromakey.js'));
const ffmpegService = require(path.join(ROOT, 'electron/services/ffmpeg.js'));

test('normalizeHookOverlayConfig clamps values and defaults cleanly', () => {
    const def = chroma.normalizeHookOverlayConfig();
    assert.equal(def.hookMode, 'concat');
    assert.equal(def.hookKeyType, 'green');
    assert.equal(def.hookKeySimilarity, 0.26);
    assert.equal(def.hookKeyBlend, 0.10);
    assert.equal(def.hookKeyDespill, 85);
    assert.equal(def.hookOverlayOpacity, 1.0);
    assert.equal(def.hookAudioMix, true);

    const custom = chroma.normalizeHookOverlayConfig({
        hookMode: 'overlay',
        hookKeyType: 'blue',
        hookKeySimilarity: 99,
        hookKeyBlend: -1,
        hookKeyDespill: 150,
        hookOverlayOpacity: 0.01,
        hookAudioMix: false,
    });
    assert.equal(custom.hookMode, 'overlay');
    assert.equal(custom.hookKeyType, 'blue');
    assert.equal(custom.hookKeySimilarity, 0.65);
    assert.equal(custom.hookKeyBlend, 0);
    assert.equal(custom.hookKeyDespill, 100);
    assert.equal(custom.hookOverlayOpacity, 0.1);
    assert.equal(custom.hookAudioMix, false);
});

test('inferHookKeyPresetFromFilename detects green/blue/black_screen/alpha presets', () => {
    assert.deepEqual(chroma.inferHookKeyPresetFromFilename('D:\\hooks\\01_实拍红丝绒门帘_绿幕.mp4'), {
        hookMode: 'overlay',
        hookKeyType: 'green',
    });
    assert.deepEqual(chroma.inferHookKeyPresetFromFilename('sample_hooks/christmas_pine_door_bluescreen.mp4'), {
        hookMode: 'overlay',
        hookKeyType: 'blue',
    });
    assert.deepEqual(chroma.inferHookKeyPresetFromFilename('04_白纱水晶灯串_黑底滤色.mp4'), {
        hookMode: 'overlay',
        hookKeyType: 'black_screen',
    });
    assert.deepEqual(chroma.inferHookKeyPresetFromFilename('curtain_reveal.webm'), {
        hookMode: 'overlay',
        hookKeyType: 'alpha',
    });
    assert.equal(chroma.inferHookKeyPresetFromFilename('01_普通圣诞片头.mp4'), null);
});

test('processChromaKeyImageData removes green/blue key pixels, protects pine needles on bluescreen, and suppresses spill', () => {
    // 4 test pixels: [pure green, crimson velvet, dark pine needle, green-spilled warm edge]
    const data = new Uint8ClampedArray([
        0, 255, 0, 255,       // pixel 0: pure green screen
        140, 20, 30, 255,     // pixel 1: deep crimson velvet
        28, 72, 34, 255,      // pixel 2: dark pine green
        120, 195, 110, 255,   // pixel 3: green-spilled light edge
    ]);
    const imgData = { width: 4, height: 1, data };
    chroma.processChromaKeyImageData(imgData, {
        hookMode: 'overlay',
        hookKeyType: 'green',
        hookKeySimilarity: 0.26,
        hookKeyBlend: 0.08,
        hookKeyDespill: 90,
    });
    assert.equal(data[3], 0, 'pure green pixel must be keyed fully transparent');
    assert.equal(data[7], 255, 'crimson velvet pixel must remain fully opaque');
    assert.ok(data[13] < 195, 'despill must suppress excess green spill on edge pixel');

    // Now test blue screen with dark evergreen pine needle + pure blue key pixel
    const blueData = new Uint8ClampedArray([
        0, 0, 255, 255,       // pixel 0: pure blue screen
        28, 72, 34, 255,      // pixel 1: evergreen pine needle (MUST STAY OPAQUE!)
        105, 100, 195, 255,   // pixel 2: blue-spilled wooden door edge
    ]);
    chroma.processChromaKeyImageData({ width: 3, height: 1, data: blueData }, {
        hookMode: 'overlay',
        hookKeyType: 'blue',
        hookKeySimilarity: 0.26,
        hookKeyBlend: 0.08,
        hookKeyDespill: 90,
    });
    assert.equal(blueData[3], 0, 'pure blue pixel must be keyed fully transparent');
    assert.equal(blueData[7], 255, 'green pine needle must stay 100% opaque on blue screen');
    assert.ok(blueData[10] < 195, 'blue despill must suppress excess blue spill on edge pixel');
});

test('buildFfmpegHookOverlayFilterPlan generates valid filtergraphs for green, blue, black_screen, and alpha', () => {
    const greenPlan = chroma.buildFfmpegHookOverlayFilterPlan({
        targetWidth: 1080,
        targetHeight: 1920,
        fps: 30,
        hookKeyType: 'green',
        hookKeySimilarity: 0.26,
        hookKeyBlend: 0.10,
        hookKeyDespill: 85,
        hookAudioMix: true,
        hookHasAudio: true,
        mainHasAudio: true,
    });
    assert.match(greenPlan.filterComplex, /chromakey=color=0x00FF00:similarity=0\.260:blend=0\.100/);
    assert.match(greenPlan.filterComplex, /despill=type=green:mix=0\.5:expand=0:green=-0\.85:blue=0/);
    assert.match(greenPlan.filterComplex, /overlay=0:0:eof_action=pass:shortest=0/);
    assert.match(greenPlan.filterComplex, /amix=inputs=2:duration=first/);
    assert.equal(greenPlan.audioMap, '[aout]');

    const bluePlan = chroma.buildFfmpegHookOverlayFilterPlan({
        hookKeyType: 'blue',
        hookKeyDespill: 90,
        hookAudioMix: false,
        hookHasAudio: true,
        mainHasAudio: true,
    });
    assert.match(bluePlan.filterComplex, /chromakey=color=0x0000FF/);
    assert.match(bluePlan.filterComplex, /despill=type=blue:mix=0\.5:expand=0:green=0:blue=-0\.90/);
    assert.equal(bluePlan.audioMap, '0:a');
    assert.equal(bluePlan.copyMainAudio, true);

    const blackPlan = chroma.buildFfmpegHookOverlayFilterPlan({
        hookKeyType: 'black_screen',
        hookOverlayOpacity: 0.9,
        mainHasAudio: false,
        hookHasAudio: false,
    });
    assert.match(blackPlan.filterComplex, /blend=all_mode=screen:all_opacity=0\.900:eof_action=pass:shortest=0/);
    assert.equal(blackPlan.audioMap, null);

    const alphaPlan = chroma.buildFfmpegHookOverlayFilterPlan({
        hookKeyType: 'alpha',
        mainHasAudio: true,
        hookHasAudio: false,
    });
    assert.doesNotMatch(alphaPlan.filterComplex, /chromakey=/);
    assert.match(alphaPlan.filterComplex, /overlay=0:0:eof_action=pass:shortest=0/);
});

test('non-Christian stickers (faith_gold_lotus & ph_jesus_gold_medallion) are removed from catalog and faith matcher', () => {
    const rendererSrc = fs.readFileSync(path.join(ROOT, 'src/reels-canvas-renderer.js'), 'utf8');
    assert.doesNotMatch(rendererSrc, /label:\s*['"]圣洁鎏金莲花['"]/, 'faith_gold_lotus must not be in sticker catalog');
    assert.doesNotMatch(rendererSrc, /label:\s*['"]金边耶稣素描圣像/, 'ph_jesus_gold_medallion must not be in sticker catalog');
    assert.doesNotMatch(rendererSrc, /if \(hasSufferHeal\) return \['faith_gold_lotus'\]/, 'matcher must not auto-pick lotus');

    const presetsSrc = fs.readFileSync(path.join(ROOT, 'src/reels-presets-init.js'), 'utf8');
    assert.doesNotMatch(presetsSrc, /sticker_kind:\s*["']ph_jesus_gold_medallion["']/, 'PH-06 preset must not use removed medallion sticker');
});

test('end-to-end FFmpeg overlayHookVideo succeeds for green, blue, and black_screen modes', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-hook-chroma-'));
    try {
        const mainMp4 = path.join(tmpDir, 'main.mp4');
        const greenHook = path.join(tmpDir, 'hook_green.mp4');
        const blueHook = path.join(tmpDir, 'hook_blue.mp4');
        const blackHook = path.join(tmpDir, 'hook_black.mp4');

        // Create tiny 360x640 test clips: 3s main warm amber video, 1.5s green/blue/black-screen hooks
        await ffmpegService.runCommand('ffmpeg', [
            '-y', '-f', 'lavfi', '-i', 'color=c=0xD97706:s=360x640:d=3:r=30',
            '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3',
            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', mainMp4,
        ]);
        // Green screen hook with red left/right bars and pure #00FF00 center
        await ffmpegService.runCommand('ffmpeg', [
            '-y', '-f', 'lavfi', '-i', 'color=c=0x00FF00:s=360x640:d=1.5:r=30',
            '-vf', 'drawbox=x=0:y=0:w=90:h=640:color=0x8B0000:t=fill,drawbox=x=270:y=0:w=90:h=640:color=0x8B0000:t=fill',
            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', greenHook,
        ]);
        // Blue screen hook with green pine-colored bars and pure #0000FF center
        await ffmpegService.runCommand('ffmpeg', [
            '-y', '-f', 'lavfi', '-i', 'color=c=0x0000FF:s=360x640:d=1.5:r=30',
            '-vf', 'drawbox=x=0:y=0:w=90:h=640:color=0x1B4D2E:t=fill,drawbox=x=270:y=0:w=90:h=640:color=0x1B4D2E:t=fill',
            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', blueHook,
        ]);
        // Black screen hook with warm glowing top/bottom lights
        await ffmpegService.runCommand('ffmpeg', [
            '-y', '-f', 'lavfi', '-i', 'color=c=0x000000:s=360x640:d=1.5:r=30',
            '-vf', 'drawbox=x=0:y=0:w=360:h=80:color=0xFFF3B0:t=fill',
            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', blackHook,
        ]);

        const outGreen = path.join(tmpDir, 'out_green.mp4');
        const outBlue = path.join(tmpDir, 'out_blue.mp4');
        const outBlack = path.join(tmpDir, 'out_black.mp4');

        await ffmpegService.overlayHookVideo({
            introPath: greenHook, mainPath: mainMp4, outputPath: outGreen,
            targetWidth: 360, targetHeight: 640, fps: 30, hookKeyType: 'green',
        });
        await ffmpegService.overlayHookVideo({
            introPath: blueHook, mainPath: mainMp4, outputPath: outBlue,
            targetWidth: 360, targetHeight: 640, fps: 30, hookKeyType: 'blue',
        });
        await ffmpegService.overlayHookVideo({
            introPath: blackHook, mainPath: mainMp4, outputPath: outBlack,
            targetWidth: 360, targetHeight: 640, fps: 30, hookKeyType: 'black_screen',
        });

        for (const f of [outGreen, outBlue, outBlack]) {
            assert.ok(fs.existsSync(f) && fs.statSync(f).size > 2000, `Output must exist and be non-empty: ${f}`);
            const dur = await ffmpegService.getDuration(f);
            assert.ok(dur >= 2.8 && dur <= 3.3, `Overlay output duration must match main ~3.0s, got ${dur}`);
        }
    } finally {
        try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
    }
});
