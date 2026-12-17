'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const projectBatch = require('../electron/services/projectBatch');

const repoRoot = path.resolve(__dirname, '..');
const cliScript = path.join(repoRoot, 'bin', 'videokit-cli.cjs');

function withTempDir(fn) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-proj-batch-test-'));
    try {
        return fn(dir);
    } finally {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
}

function createSampleDailyProject(dir) {
    const proj = {
        version: '2.0.0',
        name: '12-17_日期贴_感恩祷告母版',
        exportOpts: {
            fps: 30,
            quality: 'high',
            resolution: '1080x1920',
        },
        watermarks: [
            { type: 'text', text: 'AI-Generated (Audio & Visuals)', position: 'top-right', enabled: true },
            { type: 'text', text: 'videokit', position: 'bottom-right', enabled: true },
        ],
        tabs: [
            {
                id: 'tab_1',
                name: '日期贴样式A',
                tasks: [
                    {
                        title: '模板1_卡片风格',
                        targetWidth: 1080,
                        targetHeight: 1440, // 3:4 -> should snap cleanly to 1080x1350 for CLI
                        bgPath: 'C:\\OriginalAuthor\\old_bg_1.mp4',
                        audioPath: 'C:\\OriginalAuthor\\old_audio_1.mp3',
                        bgmPath: 'C:\\OriginalAuthor\\missing_bgm.mp3',
                        bgmVolume: 20, // desktop percentage -> 0.2
                        bgVideoVolume: 0,
                        voiceVolume: 120, // desktop percentage -> 1.2
                        customDuration: 12,
                        style: {
                            font_family: 'FakeDesktopOnlyFont',
                            fontsize: 60,
                            bold: true,
                            italic: true,
                            uppercase: true,
                            color_text: '#FFFFFF',
                            color_high: '#38BDF8',
                            use_box: true,
                            box_connected: true,
                            color_bg: '#0B132B',
                            box_border_width: 4,
                            box_border_color: '#38BDF8',
                        },
                        overlays: [
                            {
                                id: 'ov_card_1',
                                type: 'textcard',
                                title: 'OLD TITLE',
                                body: 'OLD BODY TEXT',
                                footer: 'Amen.',
                                x: 60, y: 120, w: 960, h: 300,
                                font_family: 'Arimo',
                            },
                            {
                                id: 'ov_scroll_1',
                                type: 'scroll',
                                scroll_title: 'OLD SCROLL TITLE',
                                content: 'OLD SCROLL CONTENT',
                                font_family: 'Kalam',
                                start: 0,
                                end: 9999,
                            },
                        ],
                    },
                    {
                        title: '模板2_滚动纯字',
                        targetWidth: 1080,
                        targetHeight: 1920,
                        bgmVolume: 15,
                        bgVideoVolume: 0,
                        style: {
                            font_family: 'Arimo',
                            fontsize: 58,
                            color_text: '#FFFBEB',
                            color_high: '#F59E0B',
                        },
                        overlays: [],
                    },
                ],
            },
        ],
    };
    const projPath = path.join(dir, 'daily_project.json');
    fs.writeFileSync(projPath, JSON.stringify(proj, null, 2), 'utf8');
    return projPath;
}

test('projectBatch initBatchTableFromProject scans materials naturally and builds UTF-8 BOM CSV', () => {
    withTempDir((root) => {
        const projPath = createSampleDailyProject(root);
        const mediaDir = path.join(root, 'materials');
        const videosDir = path.join(mediaDir, 'videos');
        const audiosDir = path.join(mediaDir, 'audios');
        const srtsDir = path.join(mediaDir, 'srts');
        const txtsDir = path.join(mediaDir, 'txts');
        fs.mkdirSync(videosDir, { recursive: true });
        fs.mkdirSync(audiosDir, { recursive: true });
        fs.mkdirSync(srtsDir, { recursive: true });
        fs.mkdirSync(txtsDir, { recursive: true });

        fs.writeFileSync(path.join(videosDir, '01.mp4'), 'FAKE_MP4_1');
        fs.writeFileSync(path.join(videosDir, '02.mp4'), 'FAKE_MP4_2');
        fs.writeFileSync(path.join(audiosDir, '01.mp3'), 'FAKE_MP3_1');
        fs.writeFileSync(path.join(audiosDir, '02.mp3'), 'FAKE_MP3_2');
        fs.writeFileSync(path.join(audiosDir, '10.mp3'), 'FAKE_MP3_10');
        fs.writeFileSync(path.join(srtsDir, '01.srt'), '1\n00:00:00,000 --> 00:00:02,000\nHello world\n');
        fs.writeFileSync(path.join(txtsDir, '02.txt'), 'Line one\nLine two', 'utf8');

        const outCsv = path.join(root, 'batch.csv');
        const initRes = projectBatch.initBatchTableFromProject({
            projectPath: projPath,
            dir: mediaDir,
            outCsvPath: outCsv,
        });

        assert.equal(initRes.ok, true);
        assert.equal(initRes.rowCount, 3);
        assert.equal(initRes.templateRowsCount, 2);

        const rawCsv = fs.readFileSync(outCsv, 'utf8');
        assert.ok(rawCsv.startsWith('\uFEFF'), 'CSV should contain UTF-8 BOM for Excel/AI compatibility');
        const parsed = projectBatch.parseBatchTableFile(outCsv);
        assert.equal(parsed.rows.length, 3);
        assert.equal(parsed.rows[0].exportName, '01');
        assert.equal(parsed.rows[0].templateRow, '1');
        assert.ok(parsed.rows[0].videoPath.endsWith('01.mp4'));
        assert.ok(parsed.rows[0].srtPath.endsWith('01.srt'));
        assert.equal(parsed.rows[1].exportName, '02');
        assert.equal(parsed.rows[1].templateRow, '2');
        // Natural sort keeps 10 after 02 and reuses video 01 modulo when reuseVideos is enabled
        assert.equal(parsed.rows[2].exportName, '10');
        assert.equal(parsed.rows[2].templateRow, '1');
        assert.ok(parsed.rows[2].videoPath.endsWith('01.mp4'));
    });
});

test('projectBatch buildCliTasksFromProjectAndTable clones styles, converts % volumes, strips stale host paths, and handles multi-clip pools', () => {
    withTempDir((root) => {
        const projPath = createSampleDailyProject(root);
        const clipPoolDir = path.join(root, 'clip_pool');
        fs.mkdirSync(clipPoolDir, { recursive: true });
        const img1 = path.join(clipPoolDir, 'c1.png');
        const img2 = path.join(clipPoolDir, 'c2.png');
        // Tiny valid 1x1 PNG header bytes
        const fakePng = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
        fs.writeFileSync(img1, fakePng);
        fs.writeFileSync(img2, fakePng);

        const audio1 = path.join(root, 'v1.mp3');
        fs.writeFileSync(audio1, 'FAKE_AUDIO');
        const srt1 = path.join(root, 's1.srt');
        fs.writeFileSync(srt1, '1\n00:00:00,000 --> 00:00:03,000\nJesus loves you\n');

        const csvPath = path.join(root, 'custom_batch.csv');
        fs.writeFileSync(csvPath, [
            '母版行,导出命名,视频路径,音频路径,SRT路径,字幕文案,卡片标题,卡片正文,滚动正文',
            `1,感恩晨祷,${clipPoolDir},${audio1},${srt1},,NEW MORNING PRAYER,Trust in God today.,New scrolling line`,
            `1,感恩晨祷,${img1},,,First line\\nSecond line,PRAYER TWO,Body two,`,
        ].join('\n'), 'utf8');

        const tasksDir = path.join(root, 'tasks');
        const outDir = path.join(root, 'out');
        const buildRes = projectBatch.buildCliTasksFromProjectAndTable({
            projectPath: projPath,
            tablePath: csvPath,
            tasksDir,
            outputDir: outDir,
            fallbackFont: 'Arimo',
            probeDurationFn: () => 8,
        });

        assert.equal(buildRes.ok, true);
        assert.equal(buildRes.taskCount, 2);
        assert.ok(fs.existsSync(buildRes.manifestPath));
        assert.ok(buildRes.warnings.some(w => w.includes('missing_bgm.mp3')));
        assert.ok(buildRes.warnings.some(w => w.includes('1080x1350')));

        const t1 = JSON.parse(fs.readFileSync(buildRes.tasks[0].taskFile, 'utf8'));
        assert.equal(t1.width, 1080);
        assert.equal(t1.height, 1350);
        assert.equal(t1.fps, 30);
        assert.equal(t1.quality, 'high');
        assert.equal(t1.bgmVolume, 0.2);
        assert.equal(t1.bgVolume, 0);
        assert.equal(t1.voiceVolume, 1.2);
        assert.equal(t1.bgmPath, undefined); // stale missing bgm stripped
        assert.equal(t1.bgClipPool.length, 2); // expanded subfolder into bgClipPool!
        assert.equal(t1.subtitle.font_family, 'FakeDesktopOnlyFont, Arimo');
        assert.equal(t1.subtitle.box_border_color, '#38BDF8');
        assert.equal(t1.overlays[0].title, 'NEW MORNING PRAYER');
        assert.equal(t1.overlays[0].body, 'Trust in God today.');
        assert.equal(t1.overlays[0].x, 60); // styling geometry preserved!
        assert.equal(t1.overlays[1].content, 'New scrolling line');
        assert.equal(t1.overlays[1].font_family, 'Kalam, Arimo');

        const t2 = JSON.parse(fs.readFileSync(buildRes.tasks[1].taskFile, 'utf8'));
        assert.equal(t2.id, '感恩晨祷_2'); // deduplicated export name
        assert.equal(t2.noVoiceDuration, 12); // inherited customDuration cleanly
        assert.equal(t2.segments.length, 2);
        assert.equal(t2.segments[0].text, 'First line');
        assert.equal(t2.segments[1].text, 'Second line');
    });
});

test('videokit-cli --help exposes cloud-pull, table-init, and project-batch, and runs table-init + project-batch end-to-end', () => {
    const helpRes = spawnSync(process.execPath, [cliScript, '--help'], {
        cwd: repoRoot,
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        encoding: 'utf8',
        windowsHide: true,
    });
    assert.equal(helpRes.status, 0);
    assert.match(helpRes.stdout, /videokit-cli table-init/);
    assert.match(helpRes.stdout, /videokit-cli project-batch/);
    assert.match(helpRes.stdout, /videokit-cli cloud-pull/);

    withTempDir((root) => {
        const projPath = createSampleDailyProject(root);
        const mediaDir = path.join(root, 'media');
        fs.mkdirSync(mediaDir, { recursive: true });
        fs.writeFileSync(path.join(mediaDir, 'clip01.png'), Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'));
        fs.writeFileSync(path.join(mediaDir, 'clip01.txt'), 'Grace and peace');

        const csvOut = path.join(root, 'cli_batch.csv');
        const initCmd = spawnSync(process.execPath, [cliScript, 'table-init', '--project', projPath, '--dir', mediaDir, '--out', csvOut], {
            cwd: repoRoot,
            env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
            encoding: 'utf8',
            windowsHide: true,
        });
        assert.equal(initCmd.status, 0, initCmd.stderr);
        const initJson = JSON.parse(initCmd.stdout.trim().split(/\r?\n/).pop());
        assert.equal(initJson.ok, true);
        assert.equal(initJson.rowCount, 1);

        const tasksDir = path.join(root, 'tasks');
        const batchCmd = spawnSync(process.execPath, [cliScript, 'project-batch', '--project', projPath, '--table', csvOut, '--tasks-dir', tasksDir, '--output-dir', path.join(root, 'out'), '--fallback-font', 'Arimo', '--dry-run'], {
            cwd: repoRoot,
            env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
            encoding: 'utf8',
            windowsHide: true,
        });
        assert.equal(batchCmd.status, 0, batchCmd.stderr);
        const batchJson = JSON.parse(batchCmd.stdout.trim().split(/\r?\n/).pop());
        assert.equal(batchJson.ok, true);
        assert.equal(batchJson.mode, 'dry_run');
        assert.equal(batchJson.taskCount, 1);
        assert.equal(batchJson.validCount, 1);
        assert.equal(batchJson.invalidCount, 0);
        assert.ok(fs.existsSync(batchJson.manifestPath));
    });
});

test('projectBatch normalizeVolumeGain safely separates percentages from multipliers', () => {
    assert.equal(projectBatch.normalizeVolumeGain(0), 0);
    assert.equal(projectBatch.normalizeVolumeGain(20), 0.2);
    assert.equal(projectBatch.normalizeVolumeGain(100), 1);
    assert.equal(projectBatch.normalizeVolumeGain(150), 1.5);
    assert.equal(projectBatch.normalizeVolumeGain(0.35), 0.35);
    assert.equal(projectBatch.normalizeVolumeGain(undefined, 0.25), 0.25);
});

test('MCP server defines and parses videokit_project_table_init and videokit_project_batch_render tools', () => {
    const mcpSrc = fs.readFileSync(path.join(repoRoot, 'bin', 'videokit-mcp-server.cjs'), 'utf8');
    assert.ok(mcpSrc.includes("name: 'videokit_project_table_init'"));
    assert.ok(mcpSrc.includes("name: 'videokit_project_batch_render'"));
    assert.ok(mcpSrc.includes("case 'videokit_project_table_init':"));
    assert.ok(mcpSrc.includes("case 'videokit_project_batch_render':"));
});
