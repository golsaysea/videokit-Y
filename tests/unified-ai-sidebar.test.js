'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const Module = require('node:module');

const repoRoot = path.resolve(__dirname, '..');

function loadWorkspaceCopilot() {
    const origLoad = Module._load;
    try {
        Module._load = function patchedLoad(request, parent, isMain) {
            if (request === 'electron') {
                return {
                    ipcMain: { handle() {}, on() {}, removeHandler() {} },
                    app: { getPath: () => os.tmpdir(), isPackaged: false, getAppPath: () => repoRoot },
                    BrowserWindow: { getAllWindows: () => [] },
                    safeStorage: { isEncryptionAvailable: () => false, encryptString: s => Buffer.from(s), decryptString: b => b.toString() },
                    shell: { openPath: async () => '' },
                    dialog: {},
                };
            }
            return origLoad.apply(this, arguments);
        };
        return require('../electron/services/workspace-copilot.js');
    } finally {
        Module._load = origLoad;
    }
}

const workspaceCopilot = loadWorkspaceCopilot();

test('workspace-copilot generates CLI commands synced to current workspace parameters', () => {
    const cliGuide = workspaceCopilot.buildWorkspaceCliGuide({
        activeTabName: '1217 圣诞早祷',
        projectName: 'xmas_prayer',
        materialDir: 'D:\\materials\\snow',
        aspectRatio: '16:9',
        resolution: '1920x1080',
        quality: 'medium',
    });

    assert.equal(cliGuide.requiresConfirm, false);
    assert.equal(cliGuide.riskLevel, 'none');
    assert.ok(Array.isArray(cliGuide.cliCommands) && cliGuide.cliCommands.length >= 4);
    assert.equal(cliGuide.cliCommands[0].cmd, 'videokit-cli doctor');
    assert.ok(cliGuide.cliCommands[1].cmd.includes('table-init') && cliGuide.cliCommands[1].cmd.includes('--dir "D:\\materials\\snow"'));
    assert.ok(cliGuide.cliCommands[2].cmd.includes('project-batch') && cliGuide.cliCommands[2].cmd.includes('--engine wysiwyg') && cliGuide.cliCommands[2].cmd.includes('--quality medium --crf 18'));
    assert.ok(cliGuide.cliCommands[3].cmd.includes('--allow-ass-fallback'));
});

test('workspace-copilot combines parameter tuning with live CLI generation in one turn', async () => {
    const combined = workspaceCopilot.planDeterministicWorkspaceActions(
        '把画质调成 high 再生成 CLI 命令',
        { activeTabName: 'Tab1', aspectRatio: '9:16', resolution: '1080x1920', quality: 'low' },
        {}
    );
    assert.ok(combined);
    assert.ok(combined.actions.some(a => a.type === 'set_quality' && a.quality === 'high'));
    assert.ok(Array.isArray(combined.cliCommands) && combined.cliCommands.length >= 4);
    assert.ok(combined.cliCommands[2].cmd.includes('--quality high --crf 15'), 'CLI output should reflect updated quality=high immediately');

    const chatCli = await workspaceCopilot.chatWithWorkspaceCopilot({
        message: '结合当前参数生成 videokit-cli 命令',
        workspaceSnapshot: { activeTabName: 'Tab1', aspectRatio: '1:1', resolution: '1080x1080', quality: 'custom', customBitrate: 4.5 },
    });
    assert.equal(chatCli.ok, true);
    assert.ok(chatCli.cliCommands.some(c => c.cmd.includes('--video-bitrate 4500k')));
});

test('Unified sidebar frontend exposes dev notice, Director, CLI, voice mic, and Agent mode integration cleanly', () => {
    const rwcSrc = fs.readFileSync(path.join(repoRoot, 'src/reels-workspace-copilot.js'), 'utf8');
    const htmlSrc = fs.readFileSync(path.join(repoRoot, 'src/index.html'), 'utf8');
    const agentSrc = fs.readFileSync(path.join(repoRoot, 'src/ai-agent-studio.js'), 'utf8');
    const tableCopilotSrc = fs.readFileSync(path.join(repoRoot, 'src/reels-table-copilot.js'), 'utf8');
    const cssSrc = fs.readFileSync(path.join(repoRoot, 'src/styles.css'), 'utf8');

    // Explicit experimental / R&D warning wording requested by user
    assert.ok(rwcSrc.includes('功能开发中 · 技术难度高，研究周期长'), 'Sidebar banner must mark experimental R&D status');
    assert.ok(rwcSrc.includes('侧边栏辅助调参'), 'Sidebar must communicate parameter-tuning positioning');
    assert.ok(rwcSrc.includes('id="rwc-director-btn"') && rwcSrc.includes('id="rwc-cli-btn"') && rwcSrc.includes('id="rwc-agent-cfg-btn"') && rwcSrc.includes('id="rwc-mic-btn"'));

    // HTML toolbar keeps required IDs for backwards compatibility & highlights unified dev badge
    assert.ok(htmlSrc.includes('id="reels-workspace-copilot-toggle-btn"') && htmlSrc.includes('id="reels-ai-director-btn"') && htmlSrc.includes('id="vk-mode-btn-agent"'));
    assert.ok(htmlSrc.includes('调参/导演/CLI'));
    assert.ok(agentSrc.includes('功能开发中') && agentSrc.includes('toggleUnified'));
    assert.ok(tableCopilotSrc.includes('功能开发中'));
    assert.ok(cssSrc.includes('.rwc-dev-banner') && cssSrc.includes('.rwc-cli-card') && cssSrc.includes('.rwc-tool-strip'));

    // Execute controller in VM sandbox cleanly
    const ctx = {
        window: {},
        document: { readyState: 'complete', getElementById: () => null, querySelector: () => null, addEventListener: () => {} },
        localStorage: { getItem: () => null, setItem: () => {} },
        setTimeout: () => 0,
        console,
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInNewContext(rwcSrc, ctx);
    for (const fn of ['open', 'close', 'toggle', 'isOpen', 'sendMessage', 'generateCli', 'toggleUnified']) {
        assert.equal(typeof ctx.ReelsWorkspaceCopilot[fn], 'function', `ReelsWorkspaceCopilot.${fn} should exist`);
    }
});
