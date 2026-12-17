const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const aiAgentSettings = require('../electron/services/aiAgentSettings');
const aiAgentLlm = require('../electron/services/aiAgentLlm');
const aiAgentEngine = require('../electron/services/aiAgentEngine');
const aiAgentVoice = require('../electron/services/aiAgentVoice');

async function withTempDir(fn) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-ai-agent-test-'));
    try {
        return await fn(dir);
    } finally {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
}

test('aiAgentSettings encrypts secrets via safeStorage, validates URLs, and masks summary', async () => {
    await withTempDir((backendDir) => {
        const fakeSafeStorage = {
            isEncryptionAvailable: () => true,
            encryptString: (str) => Buffer.from(`MOCKENC:${str}`, 'utf8'),
            decryptString: (buf) => {
                const text = buf.toString('utf8');
                assert.ok(text.startsWith('MOCKENC:'));
                return text.slice('MOCKENC:'.length);
            },
        };

        const saved = aiAgentSettings.saveAiAgentConfig({
            providerPreset: 'openai_relay',
            baseUrl: 'https://relay.example.com/v1/chat/completions',
            apiKey: 'sk-super-secret-relay-key-123456',
            model: 'claude-sonnet-4-5',
            startupMode: 'remember',
        }, { backendDir, safeStorage: fakeSafeStorage });

        assert.equal(saved.baseUrl, 'https://relay.example.com/v1');
        assert.equal(saved.protocol, 'openai');

        const rawJson = JSON.parse(fs.readFileSync(path.join(backendDir, aiAgentSettings.SETTINGS_FILENAME), 'utf8'));
        assert.ok(String(rawJson.apiKeyEncrypted).startsWith('enc:v1:'));
        assert.equal(rawJson.apiKey, undefined);

        const loaded = aiAgentSettings.loadAiAgentConfig({ backendDir, safeStorage: fakeSafeStorage });
        assert.equal(loaded.apiKey, 'sk-super-secret-relay-key-123456');

        const summary = aiAgentSettings.getAiAgentPublicSummary(loaded, { settingsService: { loadGeminiKeys: () => ({ keys: [] }) } });
        assert.equal(summary.configured, true);
        assert.ok(!JSON.stringify(summary).includes('sk-super-secret-relay-key-123456'));
        assert.ok(summary.keyPreview.includes('...'));

        // Local Ollama allowed without API Key
        const ollamaCfg = aiAgentSettings.normalizeAiAgentConfig({
            providerPreset: 'ollama',
            baseUrl: 'http://127.0.0.1:11434/v1/',
            model: 'qwen2.5:14b',
            apiKey: '',
        });
        assert.equal(ollamaCfg.baseUrl, 'http://127.0.0.1:11434/v1');

        // Reject unsafe protocols or credentials in URL
        assert.throws(() => aiAgentSettings.normalizeBaseUrl('file:///etc/passwd'));
        assert.throws(() => aiAgentSettings.normalizeBaseUrl('https://user:pass@api.openai.com/v1'));

        // Redact secrets in error messages
        const redacted = aiAgentSettings.redactSecrets('Auth failed with Bearer sk-super-secret-relay-key-123456!', ['sk-super-secret-relay-key-123456']);
        assert.ok(!redacted.includes('sk-super-secret-relay-key-123456'));
        assert.ok(redacted.includes('[REDACTED_KEY]'));
    });
});

test('aiAgentLlm supports OpenAI-compatible tool calls, Anthropic adapter, model fetch, and key redaction', async () => {
    const requests = [];
    const mockFetch = async (url, init = {}) => {
        requests.push({ url, init, body: init.body ? JSON.parse(init.body) : null });
        if (url.endsWith('/models')) {
            return new Response(JSON.stringify({ data: [{ id: 'gpt-4.1-mini' }, { id: 'deepseek-chat' }] }), { status: 200 });
        }
        if (url.includes('fail-auth')) {
            return new Response(JSON.stringify({ error: { message: 'Invalid Bearer sk-failsecret-999999' } }), { status: 401 });
        }
        if (url.endsWith('/messages')) {
            return new Response(JSON.stringify({
                content: [
                    { type: 'text', text: '我来查看当前工程状态' },
                    { type: 'tool_use', id: 'tu_1', name: 'inspect_workspace', input: { includeTasks: true } },
                ],
                stop_reason: 'tool_use',
            }), { status: 200 });
        }
        return new Response(JSON.stringify({
            choices: [{
                message: {
                    content: '',
                    tool_calls: [{
                        id: 'call_1',
                        type: 'function',
                        function: { name: 'apply_card_preset', arguments: '{"category":"xiaohua","query":"奶油"}' },
                    }],
                },
                finish_reason: 'tool_calls',
            }],
        }), { status: 200 });
    };

    const modelsRes = await aiAgentLlm.listAvailableModels({
        providerPreset: 'openai_relay',
        baseUrl: 'https://relay.test/v1',
        apiKey: 'sk-test-key-123456',
        model: 'gpt-4.1-mini',
    }, { fetchImpl: mockFetch });
    assert.deepEqual(modelsRes.models, ['gpt-4.1-mini', 'deepseek-chat']);

    const turnOpenAi = await aiAgentLlm.generateAgentTurn({
        config: {
            providerPreset: 'openai_relay',
            protocol: 'openai',
            baseUrl: 'https://relay.test/v1',
            apiKey: 'sk-test-key-123456',
            model: 'gpt-4.1-mini',
            effectiveKeys: ['sk-test-key-123456'],
            isConfigured: true,
        },
        messages: [{ role: 'user', content: '换成奶油小话卡片' }],
        tools: aiAgentEngine.AGENT_TOOLS,
        deps: { fetchImpl: mockFetch },
    });
    assert.equal(turnOpenAi.toolCalls.length, 1);
    assert.equal(turnOpenAi.toolCalls[0].name, 'apply_card_preset');
    assert.deepEqual(turnOpenAi.toolCalls[0].arguments, { category: 'xiaohua', query: '奶油' });

    const turnAnthropic = await aiAgentLlm.generateAgentTurn({
        config: {
            providerPreset: 'anthropic',
            protocol: 'anthropic',
            baseUrl: 'https://api.anthropic.com/v1',
            apiKey: 'sk-ant-test-key-123456',
            model: 'claude-sonnet-4-5',
            effectiveKeys: ['sk-ant-test-key-123456'],
            isConfigured: true,
        },
        messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: '体检一下' }],
        tools: aiAgentEngine.AGENT_TOOLS,
        deps: { fetchImpl: mockFetch },
    });
    assert.equal(turnAnthropic.toolCalls[0].name, 'inspect_workspace');

    const failTest = await aiAgentLlm.testAiAgentConnection({
        providerPreset: 'openai_relay',
        baseUrl: 'https://fail-auth.test/v1',
        apiKey: 'sk-failsecret-999999',
        model: 'gpt-4.1-mini',
    }, { fetchImpl: mockFetch });
    assert.equal(failTest.ok, false);
    assert.ok(!failTest.error.includes('sk-failsecret-999999'));
});

test('aiAgentEngine runs multi-step tool loop, enforces high-risk confirm gates, and supports zero-config fallback', async () => {
    let llmStep = 0;
    const mockFetch = async (_url, init) => {
        const body = JSON.parse(init.body);
        llmStep += 1;
        if (llmStep === 1) {
            return new Response(JSON.stringify({
                choices: [{
                    message: {
                        content: '',
                        tool_calls: [
                            { id: 'tc_inspect', type: 'function', function: { name: 'inspect_workspace', arguments: '{"includeTasks":true}' } },
                        ],
                    },
                }],
            }), { status: 200 });
        }
        if (llmStep === 2) {
            // Confirm tool result from inspect_workspace is present in conversation
            const toolMsg = body.messages.find(m => m.role === 'tool' && m.tool_call_id === 'tc_inspect');
            assert.ok(toolMsg && toolMsg.content.includes('晨间祷告'));
            return new Response(JSON.stringify({
                choices: [{
                    message: {
                        content: '',
                        tool_calls: [
                            { id: 'tc_export', type: 'function', function: { name: 'run_project_action', arguments: '{"action":"export_batch","scope":"all_tasks"}' } },
                        ],
                    },
                }],
            }), { status: 200 });
        }
        return new Response(JSON.stringify({
            choices: [{
                message: { content: '已经为你发起批量导出队列！' },
            }],
        }), { status: 200 });
    };

    const configured = {
        providerPreset: 'openai',
        protocol: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        apiKey: 'sk-loop-key-123456',
        model: 'gpt-4.1-mini',
        maxToolSteps: 6,
    };

    // 1. Start turn -> asks client to run inspect_workspace
    const r1 = await aiAgentEngine.startOrContinueTurn({
        message: '检查当前工程并帮我导出全部视频',
        workspaceSnapshot: { taskCount: 1 },
    }, null, { agentConfig: configured, fetchImpl: mockFetch });

    assert.equal(r1.status, 'tool_requests');
    assert.equal(r1.toolCalls[0].name, 'inspect_workspace');

    // 2. Submit client inspection result -> LLM asks for export_batch -> Engine gates on confirm_required
    const r2 = await aiAgentEngine.submitClientToolResults({
        sessionId: r1.sessionId,
        results: [{ toolCallId: 'tc_inspect', name: 'inspect_workspace', result: { ok: true, tasks: [{ title: '晨间祷告' }] } }],
    }, null, { agentConfig: configured, fetchImpl: mockFetch });

    assert.equal(r2.status, 'confirm_required');
    assert.equal(r2.riskLevel, 'high');
    assert.ok(r2.confirmToken);

    // 3. Approve confirmation -> yields client tool request for export_batch
    const r3 = await aiAgentEngine.startOrContinueTurn({
        sessionId: r2.sessionId,
        confirmToken: r2.confirmToken,
        confirmed: true,
    }, null, { agentConfig: configured, fetchImpl: mockFetch });
    assert.equal(r3.status, 'tool_requests');
    assert.equal(r3.toolCalls[0].name, 'run_project_action');

    // 4. Return export result -> final assistant response
    const r4 = await aiAgentEngine.submitClientToolResults({
        sessionId: r3.sessionId,
        results: [{ toolCallId: 'tc_export', name: 'run_project_action', result: { ok: true } }],
    }, null, { agentConfig: configured, fetchImpl: mockFetch });
    assert.equal(r4.status, 'final');
    assert.ok(r4.reply.includes('导出'));

    // 5. Cancel confirmation token rejects high-risk action cleanly
    let cancelStep = 0;
    const cancelMockFetch = async () => {
        cancelStep += 1;
        if (cancelStep === 1) {
            return new Response(JSON.stringify({
                choices: [{
                    message: {
                        content: '',
                        tool_calls: [{ id: 'tc_clear', type: 'function', function: { name: 'manage_batch_tasks', arguments: '{"operation":"clear_all"}' } }],
                    },
                }],
            }), { status: 200 });
        }
        return new Response(JSON.stringify({
            choices: [{ message: { content: '好的，已取消清空操作。' } }],
        }), { status: 200 });
    };
    const c1 = await aiAgentEngine.startOrContinueTurn({
        message: '清空全部任务',
        workspaceSnapshot: { taskCount: 3 },
    }, null, { agentConfig: configured, fetchImpl: cancelMockFetch });
    assert.equal(c1.status, 'confirm_required');
    const c2 = await aiAgentEngine.startOrContinueTurn({
        sessionId: c1.sessionId,
        confirmToken: c1.confirmToken,
        confirmed: false,
    }, null, { agentConfig: configured, fetchImpl: cancelMockFetch });
    assert.equal(c2.status, 'final');
    assert.ok(c2.reply.includes('取消'));

    // 6. Zero-config deterministic fallback & needs_config
    const mockCopilot = {
        planDeterministicWorkspaceActions: (msg) => (
            msg.includes('奶油')
                ? { reply: '已切换到奶油小话卡片', actions: [{ type: 'apply_card_preset', query: '奶油' }], summarySteps: ['套用奶油卡片'], riskLevel: 'low', requiresConfirm: false }
                : { reply: 'fallback', actions: [], summarySteps: [], riskLevel: 'none' }
        ),
    };
    const rFallback = await aiAgentEngine.startOrContinueTurn({
        message: '换成奶油小话卡片',
        workspaceSnapshot: { taskCount: 2 },
    }, null, {
        agentConfig: { providerPreset: 'openai_relay', protocol: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4.1-mini' },
        settingsService: { loadGeminiKeys: () => ({ keys: [] }) },
        workspaceCopilotService: mockCopilot,
    });
    assert.equal(rFallback.status, 'deterministic_fallback');
    assert.ok(rFallback.actions.some(a => a.type === 'apply_card_preset'));

    const rNeedsConfig = await aiAgentEngine.startOrContinueTurn({
        message: '帮我自由发挥写一段圣诞祝祷故事',
        workspaceSnapshot: { taskCount: 2 },
    }, null, {
        agentConfig: { providerPreset: 'openai_relay', protocol: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4.1-mini' },
        settingsService: { loadGeminiKeys: () => ({ keys: [] }) },
        workspaceCopilotService: mockCopilot,
    });
    assert.equal(rNeedsConfig.status, 'needs_config');
});

test('aiAgentVoice transcribes uploaded audio via Whisper endpoint and cleans up temp files', async () => {
    await withTempDir(async (tmpRoot) => {
        const res = await aiAgentVoice.transcribeVoiceBuffer({
            fileBuffer: Buffer.from('FAKE_WEBM_AUDIO_BYTES'),
            fileName: 'voice.webm',
            mimeType: 'audio/webm',
            language: 'zh',
            deps: {
                settingsService: {
                    getSecureTmpDir: () => tmpRoot,
                    loadTranscriptionProviders: () => ({ providers: {} }),
                },
                localFasterWhisper: { isLocalWhisperInstalledSync: () => false },
                agentConfig: {
                    providerPreset: 'openai',
                    protocol: 'openai',
                    baseUrl: 'https://api.openai.com/v1',
                    apiKey: 'sk-voice-test-123456',
                    model: 'gpt-4.1-mini',
                    voiceEngine: 'openai_whisper',
                    voiceLanguage: 'zh',
                    whisperModel: 'whisper-1',
                },
                fetchImpl: async (url) => {
                    assert.ok(url.endsWith('/audio/transcriptions'));
                    return new Response(JSON.stringify({ text: '换成奶油小话卡片加圣诞边框' }), { status: 200 });
                },
            },
        });
        assert.equal(res.ok, true);
        assert.equal(res.text, '换成奶油小话卡片加圣诞边框');
        // Verify temp directory cleanup
        assert.deepEqual(fs.readdirSync(tmpRoot), []);
    });
});

test('Frontend HTML & AiAgentStudio support dual-mode persistence, onboarding guide, preview docking, and XSS escaping', async () => {
    const html = fs.readFileSync(path.join(__dirname, '../src/index.html'), 'utf8');
    assert.ok(html.includes('id="vk-mode-switcher"'));
    assert.ok(html.includes('id="ai-agent-settings-section"'));
    assert.ok(html.includes('src="ai-agent-studio.js"'));

    // Minimal DOM harness for src/ai-agent-studio.js
    const storageMap = new Map();
    const previewCol = { id: 'reels-col-preview', parentNode: null, parentElement: null };
    const workspaceCols = {
        id: 'reels-workspace-columns',
        children: [previewCol],
        insertBefore(node, ref) {
            const idx = this.children.indexOf(ref);
            if (idx >= 0) this.children.splice(idx, 0, node);
            else this.children.push(node);
            node.parentNode = this;
            node.parentElement = this;
        },
        appendChild(node) {
            this.children.push(node);
            node.parentNode = this;
            node.parentElement = this;
        },
        removeChild(node) {
            const idx = this.children.indexOf(node);
            if (idx >= 0) this.children.splice(idx, 1);
            node.parentNode = null;
        },
    };
    previewCol.parentNode = workspaceCols;
    previewCol.parentElement = workspaceCols;

    const elementsById = new Map();
    const makeEl = (id, tag = 'div') => ({
        id,
        tagName: tag.toUpperCase(),
        style: {},
        dataset: {},
        children: [],
        innerHTML: '',
        textContent: '',
        value: '',
        checked: true,
        classList: {
            _set: new Set(),
            add(...cls) { cls.forEach(c => this._set.add(c)); },
            remove(...cls) { cls.forEach(c => this._set.delete(c)); },
            toggle(c, force) {
                if (force === true) this._set.add(c);
                else if (force === false) this._set.delete(c);
                else if (this._set.has(c)) this._set.delete(c);
                else this._set.add(c);
            },
            contains(c) { return this._set.has(c); },
        },
        _listeners: {},
        addEventListener(ev, fn) { (this._listeners[ev] ||= []).push(fn); },
        click() { (this._listeners.click || []).forEach(fn => fn({ target: this })); },
        querySelector(sel) { return sel.startsWith('#') ? elementsById.get(sel.slice(1)) || makeEl(sel.slice(1)) : null; },
        prepend(child) { this.children.unshift(child); child.parentNode = this; child.parentElement = this; },
        appendChild(child) {
            if (child.parentNode && typeof child.parentNode.removeChild === 'function') {
                child.parentNode.removeChild(child);
            }
            this.children.push(child);
            child.parentNode = this;
            child.parentElement = this;
            if (child.id) elementsById.set(child.id, child);
        },
        removeChild(child) {
            const idx = this.children.indexOf(child);
            if (idx >= 0) this.children.splice(idx, 1);
            child.parentNode = null;
        },
        remove() { elementsById.delete(this.id); },
    });

    const contentEl = makeEl('main-content', 'main');
    const bodyEl = makeEl('body', 'body');
    const btnAgent = makeEl('vk-mode-btn-agent', 'button');
    const btnLocal = makeEl('vk-mode-btn-local', 'button');
    elementsById.set('reels-col-preview', previewCol);
    elementsById.set('vk-mode-btn-agent', btnAgent);
    elementsById.set('vk-mode-btn-local', btnLocal);

    const sandbox = {
        console,
        requestAnimationFrame: (cb) => cb(),
        setTimeout,
        clearTimeout,
        localStorage: {
            getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
            setItem: (k, v) => storageMap.set(k, String(v)),
        },
        document: {
            readyState: 'complete',
            body: bodyEl,
            createComment: (text) => ({ nodeType: 8, textContent: text, parentNode: null }),
            createElement: (tag) => makeEl('', tag),
            getElementById: (id) => {
                if (elementsById.has(id)) return elementsById.get(id);
                if (id === 'vk-ai-agent-studio' || id === 'vk-mode-onboarding-modal') return null;
                return makeEl(id);
            },
            querySelector: (sel) => (sel === 'main.content' || sel === '.content' ? contentEl : null),
            querySelectorAll: () => [],
            addEventListener: () => {},
        },
        window: null,
    };
    sandbox.window = sandbox;
    sandbox.window.addEventListener = () => {};
    sandbox.window.API_BASE = '/api';
    sandbox.window.apiFetch = async () => ({ ok: true, json: async () => ({ startupMode: 'remember', summary: { configured: false } }) });

    const code = fs.readFileSync(path.join(__dirname, '../src/ai-agent-studio.js'), 'utf8');
    vm.runInNewContext(code, sandbox);

    // XSS safety check
    const rendered = sandbox.window.AiAgentStudio._test._renderRichText('<script>alert(1)</script> **安全加粗** `code`');
    assert.ok(!rendered.includes('<script>'));
    assert.ok(rendered.includes('&lt;script&gt;'));
    assert.ok(rendered.includes('<strong>安全加粗</strong>'));

    // Mode switch & preview docking round-trip check
    const dock = makeEl('vk-agent-preview-dock');
    elementsById.set('vk-agent-preview-dock', dock);
    elementsById.set('vk-ai-agent-studio', makeEl('vk-ai-agent-studio', 'section'));

    sandbox.window.AiAgentStudio.setMode('agent', { persist: true });
    assert.equal(storageMap.get('videokit_app_mode_v1'), 'agent');
    assert.ok(bodyEl.classList.contains('vk-mode-ai-agent'));
    assert.equal(previewCol.parentElement, dock);

    sandbox.window.AiAgentStudio.setMode('local', { persist: true });
    assert.equal(storageMap.get('videokit_app_mode_v1'), 'local');
    assert.ok(!bodyEl.classList.contains('vk-mode-ai-agent'));
    assert.equal(previewCol.parentElement, workspaceCols);
});
