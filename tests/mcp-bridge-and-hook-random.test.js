'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');

const ROOT = path.resolve(__dirname, '..');
const planner = require('../src/reels-dev-batch-planner.js');
const mcpBridge = require('../electron/services/mcp-bridge.js');
const mcpServer = require('../bin/videokit-mcp-server.cjs');
const aiDirector = require('../electron/services/ai-director.js');

function httpReq(urlStr, method = 'GET', bodyObj = null, headers = {}) {
    return new Promise((resolve, reject) => {
        const u = new URL(urlStr);
        const body = bodyObj !== null ? JSON.stringify(bodyObj) : '';
        const req = http.request({
            hostname: u.hostname,
            port: Number(u.port),
            path: u.pathname + u.search,
            method,
            timeout: 8000,
            headers: {
                ...(body ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } : {}),
                ...headers,
            },
        }, (res) => {
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => {
                const text = Buffer.concat(chunks).toString('utf8');
                try { resolve({ statusCode: res.statusCode, headers: res.headers, data: JSON.parse(text) }); }
                catch (_) { resolve({ statusCode: res.statusCode, headers: res.headers, data: text }); }
            });
        });
        req.on('error', reject);
        if (body) req.write(body);
        req.end();
    });
}

test('Developer Batch Builder AI NLU planner parses random hook intents (per-row, per-tab, series, clear)', () => {
    const r1 = planner.parseDevBatchAiPrompt('3套音频配4套素材，每行随机不重样萌宠钩子并对齐字幕', {
        audioFolders: [{ folderName: 'A1' }, { folderName: 'A2' }, { folderName: 'A3' }],
        materialSets: [{ folderName: 'M1' }, { folderName: 'M2' }, { folderName: 'M3' }, { folderName: 'M4' }],
    });
    assert.equal(r1.ok, true);
    assert.equal(r1.presetOverrides.hookMode, 'random_per_row');
    assert.equal(r1.presetOverrides.hookSeries, '01_2027跨年萌宠与红雀');

    const r2 = planner.parseDevBatchAiPrompt('每标签页随机圣诞钩子', {
        audioFolders: [{ folderName: 'A1' }],
        materialSets: [],
    });
    assert.equal(r2.presetOverrides.hookMode, 'random_per_tab');
    assert.equal(r2.presetOverrides.hookSeries, '03_圣诞奇观与2027烟花');

    const r3 = planner.parseDevBatchAiPrompt('不要钩子，只用T字幕随机', {
        audioFolders: [{ folderName: 'A1' }],
        materialSets: [],
    });
    assert.equal(r3.presetOverrides.hookMode, 'clear');
});

test('Batch Table & Developer Builder expose one-click random hook controls, MCP live listener, and CLI hook rendering', () => {
    const tableSrc = fs.readFileSync(path.join(ROOT, 'src/reels-batch-table.js'), 'utf8');
    const aiDirUiSrc = fs.readFileSync(path.join(ROOT, 'src/reels-ai-director.js'), 'utf8');
    const cliSrc = fs.readFileSync(path.join(ROOT, 'bin/videokit-cli.cjs'), 'utf8');
    const projBatchSrc = fs.readFileSync(path.join(ROOT, 'electron/services/projectBatch.js'), 'utf8');
    const mainSrc = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

    assert.ok(tableSrc.includes('id="rbt-th-random-hook-btn"'), 'Batch table Hook header must have 🎲随机 button');
    assert.ok(tableSrc.includes('id="rbt-th-random-hook-menu-btn"'), 'Batch table Hook header must have series dropdown trigger');
    assert.ok(tableSrc.includes('id="rbt-dev-hook-mode"') && tableSrc.includes('id="rbt-dev-hook-series"'), 'Developer Batch Builder must expose hook random controls');
    assert.ok(tableSrc.includes('id="rbt-mcp-connect-btn"') && tableSrc.includes('onMcpLiveWorkspaceReq'), 'Batch table must expose MCP Connect button and live workspace listener');
    assert.ok(aiDirUiSrc.includes('window.openVideoKitMcpConnectCenter'), 'MCP & ChatGPT Connect Center UI must be exported globally');
    assert.ok(cliSrc.includes('async function applyHookToRenderedOutput'), 'CLI renderer must support attaching opening hook videos');
    assert.ok(projBatchSrc.includes("field: 'hookPath'") && projBatchSrc.includes("'前置钩子'"), 'projectBatch must support hook CSV column & random hooks');
    assert.ok(mainSrc.includes("'mcp_bridge_settings.json'") && mainSrc.includes("'mcp_bridge_runtime.json'"), 'local-media:// must block sensitive MCP bridge token files');
    assert.ok(Array.isArray(pkg.build?.asarUnpack) && pkg.build.asarUnpack.includes('bin/**'), 'package.json must unpack bin/** for packaged MCP execution');
});

test('aiDirector.assignHooksToTasks shuffles distinct hooks across rows without premature duplicates', () => {
    const tmpHookDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-assign-hooks-'));
    try {
        const sDir = path.join(tmpHookDir, '云端钩子', '01_2027跨年萌宠与红雀');
        fs.mkdirSync(sDir, { recursive: true });
        for (let i = 1; i <= 5; i++) {
            fs.writeFileSync(path.join(sDir, `hook_${i}.mp4`), Buffer.alloc(1024, i));
        }
        const tasks = Array.from({ length: 5 }, (_, i) => ({ id: `t${i}`, baseName: `video_${i + 1}` }));
        const res = aiDirector.assignHooksToTasks(tasks, {
            mode: 'random_per_row',
            series: '01_2027跨年萌宠与红雀',
            customCacheDir: tmpHookDir,
        });
        assert.equal(res.ok, true);
        assert.equal(res.count, 5);
        const uniq = new Set(tasks.map(t => t.hookFile));
        assert.equal(uniq.size, 5, '5 tasks with 5 hooks must receive 5 distinct hooks');

        const clearRes = aiDirector.assignHooksToTasks(tasks, { mode: 'clear' });
        assert.equal(clearRes.ok, true);
        assert.ok(tasks.every(t => t.hookFile === ''));
    } finally {
        fs.rmSync(tmpHookDir, { recursive: true, force: true });
    }
});

test('MCP Bridge Server: Auth guard, Streamable HTTP /mcp, ChatGPT OpenAPI + /api/tools, live workspace relay, safe client config merge, and full self-test', async () => {
    const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-mcp-bridge-qa-'));
    const liveActions = [];
    mcpBridge.setCustomDataDir(tmpDataDir);
    mcpBridge.setLiveWorkspaceDispatcher(async (action, payload) => {
        liveActions.push({ action, payload });
        if (action === 'status') {
            return { ok: true, desktopConnected: true, activeTabName: 'QA测试标签', tabCount: 2, activeTaskCount: 6, activeHookedCount: 6 };
        }
        if (action === 'assign-hooks') {
            return { ok: true, count: 6, mode: payload.mode, series: payload.series };
        }
        return { ok: false, reason: 'unknown' };
    });

    try {
        const st = await mcpBridge.startServer({ port: 18788 });
        assert.equal(st.running, true);
        assert.ok(st.port >= 18788);
        assert.ok(st.token && st.token.startsWith('vk_'));
        assert.ok(st.toolCount >= 14);

        // 1. Health endpoint works without auth
        const health = await httpReq(st.healthUrl, 'GET');
        assert.equal(health.statusCode, 200);
        assert.equal(health.data.ok, true);

        // 2. Auth guard blocks unauthenticated /mcp & /api/tools
        const unauthMcp = await httpReq(st.mcpUrl, 'POST', { jsonrpc: '2.0', id: 1, method: 'tools/list' });
        assert.equal(unauthMcp.statusCode, 401);
        const unauthRest = await httpReq(`${st.localBase}/api/tools/videokit_list_hook_videos`, 'POST', {});
        assert.equal(unauthRest.statusCode, 401);

        const authHeaders = { Authorization: `Bearer ${st.token}` };

        // 3. Streamable HTTP MCP tools/list & videokit_assign_hooks_to_batch -> live workspace relay
        const listRes = await httpReq(st.mcpUrl, 'POST', { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }, authHeaders);
        assert.equal(listRes.statusCode, 200);
        const toolNames = (listRes.data?.result?.tools || []).map(t => t.name);
        assert.ok(toolNames.includes('videokit_list_hook_videos'));
        assert.ok(toolNames.includes('videokit_assign_hooks_to_batch'));
        assert.ok(toolNames.includes('videokit_live_workspace_status'));

        const assignRes = await httpReq(st.mcpUrl, 'POST', {
            jsonrpc: '2.0',
            id: 3,
            method: 'tools/call',
            params: { name: 'videokit_assign_hooks_to_batch', arguments: { target: 'live_workspace', mode: 'random_per_row', series: 'ALL' } },
        }, authHeaders);
        assert.equal(assignRes.statusCode, 200);
        const assignData = JSON.parse(assignRes.data.result.content[0].text);
        assert.equal(assignData.ok, true);
        assert.equal(assignData.count, 6);
        assert.equal(liveActions.some(a => a.action === 'assign-hooks'), true);

        // 4. ChatGPT OpenAPI 3.1 + REST endpoint
        const oaRes = await httpReq(st.openapiUrl, 'GET', null, authHeaders);
        assert.equal(oaRes.statusCode, 200);
        assert.equal(oaRes.data.openapi, '3.1.0');
        assert.ok(oaRes.data.paths['/api/tools/videokit_list_hook_videos']);
        assert.ok(oaRes.data.paths['/api/tools/videokit_assign_hooks_to_batch']);

        const restStatus = await httpReq(`${st.localBase}/api/tools/videokit_live_workspace_status`, 'POST', {}, authHeaders);
        assert.equal(restStatus.statusCode, 200);
        assert.equal(restStatus.data.ok, true);
        assert.equal(restStatus.data.desktopConnected, true);
        assert.equal(restStatus.data.liveWorkspace.activeTabName, 'QA测试标签');

        // 5. Safe client config merger preserves existing flowcue server and writes backup
        const fakeCfgPath = path.join(tmpDataDir, 'mock_antigravity_mcp.json');
        fs.writeFileSync(fakeCfgPath, JSON.stringify({
            mcpServers: {
                flowcue: { command: 'node', args: ['/existing/flowcue.js'] },
            },
        }, null, 2), 'utf8');
        const installRes = mcpBridge.installClientMcpConfig({
            client: 'antigravity',
            transport: 'http',
            targetPathOverride: fakeCfgPath,
        });
        assert.equal(installRes.ok, true);
        assert.deepEqual(installRes.preservedServers, ['flowcue']);
        assert.ok(fs.existsSync(installRes.backupPath));
        const merged = JSON.parse(fs.readFileSync(fakeCfgPath, 'utf8'));
        assert.ok(merged.mcpServers.flowcue, 'Existing flowcue server must be preserved untouched');
        assert.ok(String(merged.mcpServers.videokit.url || '').startsWith(st.mcpUrl), 'HTTP entry must use standard url key');
        assert.equal(merged.mcpServers.videokit.headers.Authorization, `Bearer ${st.token}`);

        // Claude Desktop automatically writes Stdio config (claude_desktop_config.json only supports command/args)
        const fakeClaudePath = path.join(tmpDataDir, 'mock_claude_desktop_config.json');
        const claudeRes = mcpBridge.installClientMcpConfig({
            client: 'claude',
            transport: 'http',
            targetPathOverride: fakeClaudePath,
        });
        assert.equal(claudeRes.ok, true);
        assert.equal(claudeRes.transport, 'stdio');
        const claudeCfg = JSON.parse(fs.readFileSync(fakeClaudePath, 'utf8'));
        assert.ok(claudeCfg.mcpServers.videokit.command, 'Claude Desktop config must use Stdio command');
        assert.ok(Array.isArray(claudeCfg.mcpServers.videokit.args));

        // 6. Full built-in Self-Test (HTTP MCP + OpenAPI GPT + real Stdio child process handshake)
        const selfTest = await mcpBridge.runSelfTest();
        assert.equal(selfTest.ok, true, `Self-test failed: ${JSON.stringify(selfTest.checks)}`);
        assert.equal(selfTest.checks.length, 3);
        assert.ok(selfTest.checks.every(c => c.ok));

        // 7. Mandatory videokit-Y enforcement across MCP, AI Director, and CLI cloud deploy
        const mcpServerMod = require('../bin/videokit-mcp-server.cjs');
        const cliTaskWithLegacyWm = mcpServerMod.convertDirectorTaskToCliTaskJson(
            { id: 't1', bgPath: 'bg.mp4', overlays: [] },
            'out.mp4',
            [{ type: 'text', text: 'videokit', position: 'bottom-right', enabled: false }]
        );
        assert.equal(cliTaskWithLegacyWm.watermarks.length, 1);
        assert.equal(cliTaskWithLegacyWm.watermarks[0].text, 'videokit-Y');
        assert.equal(cliTaskWithLegacyWm.watermarks[0].enabled, true);

        const cliTaskWithCustomWm = mcpServerMod.convertDirectorTaskToCliTaskJson(
            { id: 't2', bgPath: 'bg.mp4', overlays: [] },
            'out2.mp4',
            [{ type: 'text', text: '@CustomAuthor', position: 'top-left', enabled: true }]
        );
        assert.ok(cliTaskWithCustomWm.watermarks.some(w => w.text === '@CustomAuthor'));
        assert.ok(cliTaskWithCustomWm.watermarks.some(w => w.text === 'videokit-Y' && w.position === 'bottom-right' && w.enabled === true));
    } finally {
        await mcpBridge.stopServer();
        mcpBridge.setLiveWorkspaceDispatcher(null);
        mcpBridge.setCustomDataDir('');
        fs.rmSync(tmpDataDir, { recursive: true, force: true });
    }
});
