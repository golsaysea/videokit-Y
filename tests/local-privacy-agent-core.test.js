'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('node:module');

const ROOT = path.resolve(__dirname, '..');
const origModuleLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
    if (request === 'electron') {
        return {
            ipcMain: { handle() {}, on() {}, removeHandler() {} },
            app: { getPath: () => os.tmpdir(), isPackaged: false, getAppPath: () => ROOT },
            BrowserWindow: { getAllWindows: () => [] },
            safeStorage: { isEncryptionAvailable: () => false, encryptString: s => Buffer.from(s), decryptString: b => b.toString() },
            shell: { openPath: async () => '' },
            dialog: {},
        };
    }
    return origModuleLoad.apply(this, arguments);
};

const aiAgentSettings = require('../electron/services/aiAgentSettings');
const aiAgentLlm = require('../electron/services/aiAgentLlm');
const aiAgentEngine = require('../electron/services/aiAgentEngine');
const aiPrivacyGuard = require('../electron/services/aiPrivacyGuard');
const agentSkills = require('../electron/services/agentSkills');
const agentMemory = require('../electron/services/agentMemory');
const agentEvaluator = require('../electron/services/agentEvaluator');
require('../electron/services/ai-director');

Module._load = origModuleLoad;

async function withTempDir(fn) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-privacy-core-'));
    try {
        return await fn(dir);
    } finally {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
}

test('Default AI config enforces strict local privacy (local_strict + Ollama) and blocks external cloud requests', async () => {
    await withTempDir(async (backendDir) => {
        const defCfg = aiAgentSettings.getDefaultAiAgentConfig();
        assert.equal(defCfg.privacyMode, 'local_strict');
        assert.equal(defCfg.providerPreset, 'ollama');
        assert.ok(aiPrivacyGuard.isLoopbackUrl(defCfg.baseUrl));

        const summary = aiAgentSettings.getAiAgentPublicSummary(defCfg, {
            settingsService: { loadGeminiKeys: () => ({ keys: ['AIzaFakeKeyShouldNeverAutoSend123456'] }) },
        });
        assert.equal(summary.isLocalStrict, true);

        // Even if a remote OpenAI URL is passed with privacyMode=local_strict, LLM layer hard-blocks outbound fetch
        let externalCalled = false;
        await assert.rejects(
            () => aiAgentLlm.generateAgentTurn({
                config: {
                    providerPreset: 'openai',
                    protocol: 'openai',
                    baseUrl: 'https://api.openai.com/v1',
                    apiKey: 'sk-test-should-not-send-12345',
                    model: 'gpt-4.1-mini',
                    privacyMode: 'local_strict',
                    effectiveKeys: ['sk-test-should-not-send-12345'],
                    isConfigured: true,
                },
                messages: [{ role: 'user', content: 'hello' }],
                deps: { fetchImpl: async () => { externalCalled = true; return new Response('{}'); } },
            }),
            /纯本地隐私模式/
        );
        assert.equal(externalCalled, false, 'External API must never be called in local_strict mode');

        // Engine blocks remote endpoint cleanly without leakage & still handles deterministic workspace commands locally
        const resDet = await aiAgentEngine.startOrContinueTurn({
            message: '换成奶油小话卡片',
            workspaceSnapshot: { taskCount: 2, activeTabName: 'C:\\Users\\secretuser\\Desktop\\my_videos' },
        }, null, {
            backendDir,
            agentConfig: {
                providerPreset: 'gemini_native',
                protocol: 'gemini',
                privacyMode: 'local_strict',
                model: 'gemini-2.5-flash',
            },
            settingsService: { loadGeminiKeys: () => ({ keys: ['AIzaFakeKeyShouldNeverAutoSend123456'] }) },
        });
        assert.equal(resDet.status, 'deterministic_fallback');
        assert.equal(resDet.privacyMode, 'local_strict');
        assert.ok(resDet.reply.includes('纯本地隐私模式'));
    });
});

test('Path redaction guard anonymizes Windows/POSIX computer paths & usernames before cloud calls and restores aliases locally', () => {
    const pSession = aiPrivacyGuard.createPathRedactionSession();
    const rawMsg = '帮我扫描 C:\\Users\\AliceDemo\\Videos\\圣诞素材\\clip_01.mp4 并内网回调 192.168.1.45';
    const sanitized = pSession.sanitizeText(rawMsg);
    assert.ok(!sanitized.includes('AliceDemo'), 'User folder must be stripped before leaving PC');
    assert.ok(!sanitized.includes('192.168.1.45'), 'LAN IP must be stripped');
    assert.ok(sanitized.includes('[LOCAL_DIR_1]/clip_01.mp4'));
    assert.ok(sanitized.includes('[LOCAL_LAN_IP]'));

    const restoredArgs = pSession.restoreAliasesInArgs({ folderPath: '[LOCAL_DIR_1]' });
    assert.equal(restoredArgs.folderPath, 'C:\\Users\\AliceDemo\\Videos\\圣诞素材');

    const restoredText = pSession.restoreAliasesInText('已定位 [LOCAL_DIR_1]/clip_01.mp4');
    assert.ok(restoredText.includes('C:\\Users\\AliceDemo\\Videos\\圣诞素材'));
});

test('Local Markdown Skills, Persistent Memory Ledger, and Self-Healing Evaluator Loop operate 100% locally', async () => {
    await withTempDir(async (backendDir) => {
        // 1. Skills Library (04)
        const seeded = agentSkills.listSkills({ backendDir });
        assert.ok(seeded.length >= 3);
        const matched = agentSkills.matchSkillsForText('帮我做圣诞 2026改2027 小兔子动画并保证本地隐私', { backendDir });
        assert.ok(matched.some(s => s.id === 'xmas-2027-creative'));
        agentSkills.saveSkill({
            id: 'heaven-clouds-test',
            name: '天堂圣城测试规范',
            triggers: '天堂, 彩云, 圣城',
            goal: '明亮通透金色云层',
            steps: '先配明亮底框\n再加温暖配乐',
        }, { backendDir });
        assert.ok(agentSkills.matchSkillsForText('生成5条天堂圣城视频', { backendDir }).some(s => s.id === 'heaven-clouds-test'));

        // 2. Evaluator + Feedback Loop (06 & 08) writing into Memory Ledger (03 & 07)
        const dummyVideo = path.join(backendDir, 'sample.mp4');
        fs.writeFileSync(dummyVideo, 'fake-mp4-bytes');
        const evalRes = agentEvaluator.evaluateAndHealTasksLocal([
            {
                id: 't1',
                title: '亮底测试任务',
                videoPath: dummyVideo,
                _aiDirectorMeta: { materialBrightness: 'bright', materialCenterLuma: 195 },
                overlays: [
                    { type: 'scroll', content: 'May God bless you in 2027. Amen.', bg_enabled: false, use_stroke: false },
                ],
            },
        ], { goal: '天堂主题 10 条质检', maxLoops: 2 }, { backendDir });

        assert.equal(evalRes.localOnly, true);
        assert.equal(evalRes.tasks[0].overlays[0].bg_enabled, true, 'Bright scene scroll overlay should self-heal with dark protective backing');
        assert.ok(evalRes.runRecord && evalRes.runRecord.runId);

        // 3. Verify experience lessons & task run persisted on local disk
        agentMemory.addPreferenceRule('永远不把电脑路径发往外网', 'privacy', { backendDir });
        const memSummary = agentMemory.queryRelevantMemory('亮色背景 电脑路径', { backendDir });
        assert.ok(memSummary.rulesCount >= 1);
        assert.ok(memSummary.lessonsCount >= 1, 'Evaluator self-heal must record reusable lesson into local memory');
        assert.ok(memSummary.runsCount >= 1, 'Task ledger must persist batch run');
    });
});
