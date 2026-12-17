'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const Planner = require('../src/reels-dev-batch-planner.js');

function makeAudioFolder(idx, rowCount = 4) {
    const folderName = `音频组_${idx + 1}`;
    const dirPath = `C:\\media\\audios\\${folderName}`;
    const mediaItems = Array.from({ length: rowCount }, (_, r) => ({
        baseName: `${folderName}_track_${r + 1}`,
        fileName: `${folderName}_track_${r + 1}.mp4`,
        visualFile: null,
        audioFile: { name: `${folderName}_track_${r + 1}.mp3`, path: `${dirPath}\\track_${r + 1}.mp3` },
        srtFile: null,
        txtFile: null,
    }));
    const rows = Array.from({ length: rowCount }, (_, r) => [`${folderName}_track_${r + 1}`, `Line ${r + 1} for ${folderName}`]);
    return {
        dirPath,
        folderName,
        mediaItems,
        csvFiles: [{
            name: `${folderName}.csv`,
            path: `${dirPath}\\${folderName}.csv`,
            rows: [['file', 'text'], ...rows],
            inspected: {
                hasHeader: true,
                headers: ['file', 'text'],
                dataRows: rows,
                colCount: 2,
                suggestedKeyCol: -1,
                suggestedFileCol: 0,
                suggestedTextCol: 1,
                suggestedTitleCol: -1,
            },
        }],
    };
}

function makeMaterialSet(idx, clipCount = 3) {
    const folderName = `圣诞素材_${idx + 1}`;
    const dirPath = `C:\\media\\materials\\${folderName}`;
    const visualFiles = Array.from({ length: clipCount }, (_, k) => ({
        name: `${folderName}_clip_${k + 1}.mp4`,
        path: `${dirPath}\\clip_${k + 1}.mp4`,
        isDirectory: false,
    }));
    return { dirPath, folderName, visualFiles, csvFiles: [] };
}

function fakeResolveFolderPlan(folderData) {
    const rows = (folderData.mediaItems || []).map((m, i) => ({
        media: m,
        text: `Copy line ${i + 1} (${folderData.folderName})`,
        title: `Title ${i + 1}`,
    }));
    return {
        dirPath: folderData.dirPath,
        folderName: folderData.folderName,
        mediaCount: rows.length,
        visualCount: rows.filter(r => r.media?.visualFile).length,
        audioCount: rows.filter(r => r.media?.audioFile).length,
        copyCount: rows.length,
        filledCount: rows.length,
        plannedRows: rows,
        usedSource: 'folder_csv',
        sourceLabel: `${folderData.folderName}.csv (${rows.length} 条)`,
        firstSnippet: rows[0]?.text || '',
    };
}

test('3 audio sets x 4 material sets & 3 audio sets x 5 material sets pairing modes cover every clip cleanly', () => {
    const audios3 = [0, 1, 2].map(i => makeAudioFolder(i, 6));
    const mats4 = [0, 1, 2, 3].map(i => makeMaterialSet(i, 4));
    const mats5 = [0, 1, 2, 3, 4].map(i => makeMaterialSet(i, 3));

    // 1) auto_smart with 3 audio x 4 mats -> 4 full tabs (all 4 material sets represented)
    const plansSmart4 = Planner.composeDevAudioMaterialPlans(audios3, mats4, fakeResolveFolderPlan, {}, { pairMode: 'auto_smart' });
    assert.equal(plansSmart4.length, 4);
    assert.equal(new Set(plansSmart4.map(p => p.folderName)).size, 4);
    for (let i = 0; i < 4; i++) {
        assert.equal(plansSmart4[i].visualCount, 6);
        assert.equal(plansSmart4[i].audioCount, 6);
        assert.ok(plansSmart4[i].materialDirPaths.includes(mats4[i].dirPath));
        assert.ok(plansSmart4[i].plannedRows.every(r => r.media.visualFile && r.media.audioFile));
    }

    // 2) auto_smart with 3 audio x 5 mats + mix_voices -> 5 tabs, tabs 4 & 5 mix across audio sets
    const plansSmart5Mix = Planner.composeDevAudioMaterialPlans(audios3, mats5, fakeResolveFolderPlan, {}, {
        pairMode: 'auto_smart',
        extraAudioStrategy: 'mix_voices',
    });
    assert.equal(plansSmart5Mix.length, 5);
    assert.ok(plansSmart5Mix[3].audioSourceLabel.includes('混音'));
    assert.ok(plansSmart5Mix[4].materialDirPaths.includes(mats5[4].dirPath));

    // 3) fit_audio_tabs with 3 audio x 5 mats -> strictly 3 tabs with mats [0,3], [1,4], [2] interleaved
    const plansFit3 = Planner.composeDevAudioMaterialPlans(audios3, mats5, fakeResolveFolderPlan, {}, { pairMode: 'fit_audio_tabs' });
    assert.equal(plansFit3.length, 3);
    assert.equal(plansFit3[0].materialDirPaths.length, 2);
    assert.equal(plansFit3[1].materialDirPaths.length, 2);
    assert.equal(plansFit3[2].materialDirPaths.length, 1);
    const matDirsOnTab0 = new Set(plansFit3[0].plannedRows.map(r => r.media.visualFile.dirPath));
    assert.equal(matDirsOnTab0.size, 2, 'Tab 0 should interleave material set 1 and set 4');

    // 4) cartesian_all with 3 audio x 4 mats -> 12 tabs
    const plansCart12 = Planner.composeDevAudioMaterialPlans(audios3, mats4, fakeResolveFolderPlan, {}, { pairMode: 'cartesian_all' });
    assert.equal(plansCart12.length, 12);
    assert.equal(new Set(plansCart12.map(p => p.folderName)).size, 12);

    // 5) Loose clips only (1 pack of 4 clips paired onto 3 audio tabs) -> keeps 3 tabs, cycles clips across all 6 rows
    const plansLoose1 = Planner.composeDevAudioMaterialPlans(audios3, [mats4[0]], fakeResolveFolderPlan, {}, { pairMode: 'auto_smart' });
    assert.equal(plansLoose1.length, 3);
    for (const p of plansLoose1) {
        assert.equal(p.visualCount, 6);
        assert.equal(p.plannedRows[4].media.visualFile.path, mats4[0].visualFiles[0].path, '5th row cycles back to clip 1');
    }
});

test('Conversational AI NLU planner understands pairing counts, explicit mappings, AE Christmas intros, and alignment intents', () => {
    const audios3 = [0, 1, 2].map(i => ({ folderName: `小恩_${i + 1}`, dirPath: `C:\\a\\${i}` }));
    const mats4 = [0, 1, 2, 3].map(i => ({ folderName: `圣诞_${i + 1}`, dirPath: `C:\\m\\${i}` }));
    const mats5 = [0, 1, 2, 3, 4].map(i => ({ folderName: `圣诞_${i + 1}`, dirPath: `C:\\m\\${i}` }));

    // Case 1: "我想要3套音频配4套素材，开场用AE高级圣诞随机，建好全部对齐字幕"
    const r1 = Planner.parseDevBatchAiPrompt(
        '我想要3套音频配4套素材，开场用AE高级圣诞随机，T字幕和滚动也随机，建好全部对齐字幕',
        { audioFolders: audios3, materialSets: mats4 }
    );
    assert.equal(r1.ok, true);
    assert.equal(r1.pairMode, 'auto_smart');
    assert.equal(r1.plannedTabEstimate, 4);
    assert.equal(r1.presetOverrides.introMode, 'random_per_tab');
    assert.equal(r1.presetOverrides.introCat, 'xmas_ae');
    assert.equal(r1.presetOverrides.subtitleMode, 'random_per_tab');
    assert.equal(r1.presetOverrides.scrollMode, 'random_per_tab');
    assert.equal(r1.autoAlign, true);
    assert.equal(r1.missingHints.length, 0);

    // Case 2: "3套音频配5套素材，只建3个标签页把素材穿插混配进去"
    const r2 = Planner.parseDevBatchAiPrompt(
        '3套音频配5套素材，只建3个标签页把素材穿插混配进去',
        { audioFolders: audios3, materialSets: mats5 }
    );
    assert.equal(r2.pairMode, 'fit_audio_tabs');
    assert.equal(r2.visualStrategy, 'interleave');
    assert.equal(r2.plannedTabEstimate, 3);

    // Case 3: Explicit per-audio binding "第1套音频配素材1和2，第2套配3和4，第3套配5"
    const r3 = Planner.parseDevBatchAiPrompt(
        '第1套音频配素材1和2，第2套配3和4，第3套配5',
        { audioFolders: audios3, materialSets: mats5 }
    );
    assert.equal(r3.pairMode, 'custom_ai');
    assert.equal(r3.customSlots.length, 3);
    assert.deepEqual(r3.customSlots[0].materialIndices, [0, 1]);
    assert.deepEqual(r3.customSlots[1].materialIndices, [2, 3]);
    assert.deepEqual(r3.customSlots[2].materialIndices, [4]);

    const composedCustom = Planner.composeDevAudioMaterialPlans(
        audios3.map((_, i) => makeAudioFolder(i, 4)),
        mats5.map((_, i) => makeMaterialSet(i, 3)),
        fakeResolveFolderPlan,
        {},
        { pairMode: r3.pairMode, customSlots: r3.customSlots }
    );
    assert.equal(composedCustom.length, 3);
    assert.equal(composedCustom[0].materialDirPaths.length, 2);
    assert.equal(composedCustom[1].materialDirPaths.length, 2);
    assert.equal(composedCustom[2].materialDirPaths.length, 1);

    // Case 4: Cartesian product "3套音频 × 4套素材全排列组合，生成12页"
    const r4 = Planner.parseDevBatchAiPrompt(
        '3套音频配4套素材全排列组合，生成12页',
        { audioFolders: audios3, materialSets: mats4 }
    );
    assert.equal(r4.pairMode, 'cartesian_all');
    assert.equal(r4.plannedTabEstimate, 12);

    // Case 5: Missing material reminder when user mentions 4 sets before dropping them
    const r5 = Planner.parseDevBatchAiPrompt(
        '我有3套音频配4套素材',
        { audioFolders: audios3, materialSets: mats4.slice(0, 2) }
    );
    assert.ok(r5.missingHints.some(h => h.includes('4 套素材') && h.includes('已放 2 套')));
});

test('End-to-end Dev Batch execution creates tabs with paired visual backgrounds, voices, copy, and HTML/package wiring', () => {
    const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const idxPlanner = html.indexOf('reels-dev-batch-planner.js');
    const idxBatch = html.indexOf('reels-batch-table.js');
    assert.ok(idxPlanner > 0 && idxBatch > idxPlanner, 'index.html must load reels-dev-batch-planner.js before reels-batch-table.js');

    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.ok(pkg.build.files.includes('src/reels-dev-batch-planner.js'), 'package.json must include reels-dev-batch-planner.js');

    const Module = require('node:module');
    const origLoad = Module._load;
    let copilotSvc;
    Module._load = function (request, parent, isMain) {
        if (request === 'archiver') return () => ({});
        if (request === '@google/genai') return { GoogleGenAI: class {} };
        try {
            return origLoad.apply(this, arguments);
        } catch (err) {
            if (err && err.code === 'MODULE_NOT_FOUND' && !request.startsWith('.') && !path.isAbsolute(request)) {
                return {};
            }
            throw err;
        }
    };
    try {
        copilotSvc = require('../electron/services/table-copilot.js');
    } finally {
        Module._load = origLoad;
    }
    const copilotPlan = copilotSvc.planOfflineTableCopilot('打开开发者建页按3套音频配4套素材规划');
    assert.equal(copilotPlan.actions[0].type, 'open_dev_builder');
    assert.ok(copilotPlan.actions[0].initialPrompt.includes('3套音频配4套素材'));

    // Full sandbox test combining ReelsDevBatchPlanner + ReelsBatchTable executeDeveloperBatchBuilder
    const noopEl = () => ({
        addEventListener() {},
        querySelector() { return null; },
        querySelectorAll() { return []; },
        style: {},
        classList: { add() {}, remove() {}, toggle() {} },
        appendChild() {},
        removeChild() {},
        innerHTML: '',
        textContent: '',
        value: '',
        options: [],
        dataset: {},
    });
    const sandbox = {
        window: {
            addEventListener() {},
            location: { hash: '' },
            _reelsState: {
                tasks: [{
                    id: 'tpl_1',
                    baseName: 'empty',
                    overlays: [{ type: 'scroll', scroll_title: '', content: '滚动文字内容', fixed_text: false, start: 0, end: 9999 }],
                }],
                selectedIdx: 0,
                outputDir: '',
            },
        },
        document: {
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => [],
            createElement: noopEl,
            body: noopEl(),
            addEventListener() {},
        },
        localStorage: {
            _m: new Map(),
            getItem(k) { return this._m.get(k) ?? null; },
            setItem(k, v) { this._m.set(k, String(v)); },
            removeItem(k) { this._m.delete(k); },
        },
        console,
        Math,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Set,
        Map,
        Date,
        RegExp,
        JSON,
        URL: { createObjectURL: () => '', revokeObjectURL: () => {} },
        showToast() {},
    };
    sandbox.self = sandbox.window;
    sandbox.globalThis = sandbox.window;
    sandbox.window.window = sandbox.window;
    sandbox.window.document = sandbox.document;
    sandbox.window.localStorage = sandbox.localStorage;
    vm.createContext(sandbox);

    for (const rel of [
        'src/reels-intro-audio.js',
        'src/reels-xmas-ae-intros.js',
        'src/reels-overlay.js',
        'src/reels-render-plan.js',
        'src/reels-dev-batch-planner.js',
        'src/reels-batch-table.js',
    ]) {
        const abs = path.join(ROOT, rel);
        vm.runInContext(fs.readFileSync(abs, 'utf8'), sandbox, { filename: abs });
    }

    const { _rbtDevBatchHelpers: H, ReelsDevBatchPlanner: P } = sandbox.window;
    assert.ok(H && P, 'Helpers and Planner must load cleanly');

    const audios3 = [0, 1, 2].map(i => makeAudioFolder(i, 3));
    const mats4 = [0, 1, 2, 3].map(i => makeMaterialSet(i, 2));
    const composed = P.composeDevAudioMaterialPlans(audios3, mats4, fakeResolveFolderPlan, {}, { pairMode: 'auto_smart' });
    assert.equal(composed.length, 4);

    return H.executeDeveloperBatchBuilder(composed, {
        targetCol: 'scroll_body',
        collisionPolicy: 'replace',
        removeEmptyTabs: true,
        inheritTemplate: true,
        introAssign: { mode: 'random_per_tab', category: 'xmas_ae' },
    }).then((res) => {
        assert.equal(res.createdTabIds.length, 4);
        assert.equal(res.totalTasks, 12);
        for (let tIdx = 0; tIdx < 4; tIdx++) {
            const tab = res.createdTabs[tIdx];
            assert.equal(tab.tasks.length, 3);
            assert.equal(tab.materialDir, mats4[tIdx].dirPath);
            for (let rIdx = 0; rIdx < 3; rIdx++) {
                const task = tab.tasks[rIdx];
                assert.ok(task.bgPath && task.bgPath.startsWith(mats4[tIdx].dirPath), `Tab ${tIdx} row ${rIdx} must have paired bgPath`);
                assert.ok(task.audioPath || task.voicePath, `Tab ${tIdx} row ${rIdx} must have paired voicePath`);
                assert.ok(String(task.overlays.find(o => o.type === 'scroll')?.content || '').includes('Copy line'), 'Scroll copy must be filled');
                const introOv = task.overlays.find(o => o.type === 'intro_countdown' || o.is_intro_countdown);
                assert.ok(introOv && String(introOv.intro_style || '').startsWith('xmas_ae_'), 'Must auto-assign distinct AE Christmas intro');
            }
        }
    });
});
