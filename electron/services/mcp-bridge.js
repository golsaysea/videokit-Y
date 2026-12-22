'use strict';

/**
 * VideoKit All-Platform MCP & ChatGPT Live Bridge Service (electron/services/mcp-bridge.js)
 *
 * Runs inside the Electron main process (bound strictly to 127.0.0.1 with Bearer Token auth) to connect:
 *   1. Antigravity / Claude Desktop / Cursor / Codex — via Stdio (zero Node.js dependency via ELECTRON_RUN_AS_NODE=1)
 *      OR Streamable HTTP MCP (`POST http://127.0.0.1:17888/mcp`) / SSE (`GET /sse`).
 *   2. ChatGPT (Remote MCP Connector & Custom GPT Actions) — via `/mcp` + auto-generated OpenAPI 3.1 (`/openapi.json`)
 *      + REST tool endpoints (`/api/tools/:toolName`) + optional official Cloudflare Quick Tunnel (`cloudflared`).
 *   3. Live Desktop Workspace — bidirectional IPC relay into the active VideoKit Batch Table & Hook Library so AI
 *      changes appear immediately in the open desktop window!
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { URL } = require('url');

const sharedProfile = require('./sharedProfile');

const DEFAULT_PORT = 17888;
const MAX_PORT_TRIES = 15;
const SETTINGS_FILENAME = 'mcp_bridge_settings.json';
const RUNTIME_FILENAME = 'mcp_bridge_runtime.json';

let _server = null;
let _boundPort = 0;
let _startedAt = '';
let _liveDispatchFn = null;
let _sseSessions = new Map(); // sessionId -> { res, heartbeat }
let _tunnelProc = null;
let _tunnelUrl = '';
let _tunnelError = '';
let _tunnelStarting = false;
let _customDataDir = '';

function setCustomDataDir(dir) {
    _customDataDir = dir ? path.resolve(dir) : '';
}

function getDataDir() {
    if (_customDataDir) {
        try { fs.mkdirSync(_customDataDir, { recursive: true }); } catch (_) {}
        return _customDataDir;
    }
    let dir = '';
    try {
        const electron = require('electron');
        if (electron?.app && typeof electron.app.getPath === 'function') {
            dir = electron.app.getPath('userData');
        }
    } catch (_) {}
    if (!dir) {
        dir = process.env.VIDEOKIT_DATA_DIR
            || sharedProfile.getPrimarySharedProfileDir()
            || path.join(os.homedir(), '.videokit');
    }
    try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {}
    return dir;
}

function getSettingsPath() {
    return path.join(getDataDir(), SETTINGS_FILENAME);
}

function getRuntimePath() {
    return path.join(getDataDir(), RUNTIME_FILENAME);
}

function generateToken() {
    return 'vk_' + crypto.randomBytes(20).toString('hex');
}

function loadSettings() {
    const p = getSettingsPath();
    let cfg = { enabled: true, port: DEFAULT_PORT, token: '' };
    try {
        if (fs.existsSync(p)) {
            const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
            if (parsed && typeof parsed === 'object') {
                cfg = {
                    enabled: parsed.enabled !== false,
                    port: Number(parsed.port) >= 1024 && Number(parsed.port) <= 65535 ? Number(parsed.port) : DEFAULT_PORT,
                    token: typeof parsed.token === 'string' ? parsed.token.trim() : '',
                };
            }
        }
    } catch (_) {}
    if (!cfg.token) {
        cfg.token = generateToken();
        saveSettings(cfg);
    }
    return cfg;
}

function saveSettings(patch = {}) {
    const cur = (() => {
        try {
            if (fs.existsSync(getSettingsPath())) {
                return JSON.parse(fs.readFileSync(getSettingsPath(), 'utf8'));
            }
        } catch (_) {}
        return { enabled: true, port: DEFAULT_PORT, token: generateToken() };
    })();
    const next = {
        enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : (cur.enabled !== false),
        port: (patch.port && Number(patch.port) >= 1024 && Number(patch.port) <= 65535)
            ? Number(patch.port)
            : (Number(cur.port) || DEFAULT_PORT),
        token: (typeof patch.token === 'string' && patch.token.trim())
            ? patch.token.trim()
            : (cur.token || generateToken()),
        updatedAt: new Date().toISOString(),
    };
    try {
        fs.writeFileSync(getSettingsPath(), JSON.stringify(next, null, 2), 'utf8');
    } catch (_) {}
    return next;
}

function getMcpModule() {
    const repoRoot = path.resolve(__dirname, '..', '..');
    const modPath = path.join(repoRoot, 'bin', 'videokit-mcp-server.cjs');
    return require(modPath);
}

function setLiveWorkspaceDispatcher(fn) {
    _liveDispatchFn = typeof fn === 'function' ? fn : null;
    try {
        const mcpMod = getMcpModule();
        if (typeof mcpMod.setLiveWorkspaceHandler === 'function') {
            mcpMod.setLiveWorkspaceHandler(_liveDispatchFn);
        }
    } catch (_) {}
}

function constantTimeEquals(a, b) {
    const bufA = Buffer.from(String(a || ''), 'utf8');
    const bufB = Buffer.from(String(b || ''), 'utf8');
    if (bufA.length !== bufB.length || bufA.length === 0) return false;
    try {
        return crypto.timingSafeEqual(bufA, bufB);
    } catch (_) {
        return false;
    }
}

function isRequestAuthorized(req, parsedUrl, token) {
    if (!token) return false;
    const authHeader = String(req.headers.authorization || '').trim();
    if (authHeader.toLowerCase().startsWith('bearer ')) {
        const supplied = authHeader.slice(7).trim();
        if (constantTimeEquals(supplied, token)) return true;
    }
    const xToken = String(req.headers['x-videokit-token'] || req.headers['x-api-key'] || '').trim();
    if (xToken && constantTimeEquals(xToken, token)) return true;
    const queryToken = String(parsedUrl.searchParams.get('token') || '').trim();
    if (queryToken && constantTimeEquals(queryToken, token)) return true;
    return false;
}

function readJsonBody(req, maxBytes = 8 * 1024 * 1024) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let total = 0;
        req.on('data', (chunk) => {
            total += chunk.length;
            if (total > maxBytes) {
                reject(new Error('Request body too large'));
                try { req.destroy(); } catch (_) {}
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8').trim();
            if (!raw) return resolve({});
            try {
                resolve(JSON.parse(raw));
            } catch (_) {
                reject(new Error('Invalid JSON payload'));
            }
        });
        req.on('error', reject);
    });
}

function sendJson(res, statusCode, data, extraHeaders = {}) {
    const body = JSON.stringify(data, null, 2);
    res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-VideoKit-Token, X-Api-Key, Mcp-Session-Id',
        'Access-Control-Expose-Headers': 'Mcp-Session-Id',
        'Cache-Control': 'no-store',
        ...extraHeaders,
    });
    res.end(body);
}

/**
 * Generate an OpenAPI 3.1.0 schema covering every VideoKit MCP tool so ChatGPT Custom GPT Actions
 * can import `/openapi.json` directly and invoke tools with Bearer Token authentication.
 */
function buildOpenApiSchema(baseUrlOverride = '') {
    const mcpMod = getMcpModule();
    const tools = Array.isArray(mcpMod.MCP_TOOLS) ? mcpMod.MCP_TOOLS : [];
    const serverUrl = baseUrlOverride
        || _tunnelUrl
        || (_boundPort ? `http://127.0.0.1:${_boundPort}` : `http://127.0.0.1:${DEFAULT_PORT}`);

    const paths = {};
    for (const tool of tools) {
        const toolPath = `/api/tools/${tool.name}`;
        paths[toolPath] = {
            post: {
                operationId: tool.name,
                summary: String(tool.description || tool.name).slice(0, 110),
                description: String(tool.description || tool.name),
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: false,
                    content: {
                        'application/json': {
                            schema: tool.inputSchema || { type: 'object', properties: {} },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Tool execution result',
                        content: {
                            'application/json': {
                                schema: { type: 'object', additionalProperties: true },
                            },
                        },
                    },
                },
            },
        };
    }

    let version = '4.8.8-beta';
    try {
        version = require('../../package.json').version || version;
    } catch (_) {}

    return {
        openapi: '3.1.0',
        info: {
            title: 'VideoKit AI Director & Hook Studio API',
            version,
            description: 'Connect ChatGPT / Custom GPT Actions / AI Agents directly to your local VideoKit desktop app to inspect hook videos, randomize batch table hooks, create differentiated prayer video batches, run QA, and render MP4s. Mandatory AI/Cloud deployment signature: every AI-created or cloud-rendered video enforces bottom-right "videokit-Y" attribution (plus top-right "AI-Generated (Audio & Visuals)" and bottom-left "elevenlabs.io" when ElevenLabs audio is used).',
        },
        servers: [{ url: serverUrl }],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                },
            },
        },
        paths,
    };
}

function writeRuntimeDiscoveryFile() {
    if (!_boundPort) return;
    const cfg = loadSettings();
    const payload = {
        pid: process.pid,
        port: _boundPort,
        token: cfg.token,
        startedAt: _startedAt,
        mcpUrl: `http://127.0.0.1:${_boundPort}/mcp`,
        sseUrl: `http://127.0.0.1:${_boundPort}/sse`,
        openapiUrl: `http://127.0.0.1:${_boundPort}/openapi.json`,
        tunnelUrl: _tunnelUrl || '',
    };
    try {
        fs.writeFileSync(getRuntimePath(), JSON.stringify(payload, null, 2), 'utf8');
    } catch (_) {}
}

function removeRuntimeDiscoveryFile() {
    try {
        if (fs.existsSync(getRuntimePath())) fs.unlinkSync(getRuntimePath());
    } catch (_) {}
}

function getStatus() {
    const cfg = loadSettings();
    const running = Boolean(_server && _boundPort > 0);
    const localBase = running ? `http://127.0.0.1:${_boundPort}` : `http://127.0.0.1:${cfg.port}`;
    const mcpMod = getMcpModule();
    const aiDirector = require('./ai-director');
    const snippets = aiDirector.getMcpClientConfigSnippet({
        mcpUrl: `${localBase}/mcp`,
        sseUrl: `${localBase}/sse`,
        openapiUrl: `${localBase}/openapi.json`,
        token: cfg.token,
    });
    const publicBase = _tunnelUrl || '';
    return {
        ok: true,
        running,
        enabled: cfg.enabled,
        port: running ? _boundPort : cfg.port,
        token: cfg.token,
        startedAt: _startedAt,
        toolCount: Array.isArray(mcpMod.MCP_TOOLS) ? mcpMod.MCP_TOOLS.length : 0,
        tools: (mcpMod.MCP_TOOLS || []).map(t => ({ name: t.name, description: t.description })),
        localBase,
        mcpUrl: `${localBase}/mcp`,
        sseUrl: `${localBase}/sse`,
        openapiUrl: `${localBase}/openapi.json`,
        healthUrl: `${localBase}/health`,
        tunnel: {
            running: Boolean(_tunnelProc && _tunnelUrl),
            starting: _tunnelStarting,
            url: publicBase,
            mcpUrl: publicBase ? `${publicBase}/mcp` : '',
            sseUrl: publicBase ? `${publicBase}/sse` : '',
            openapiUrl: publicBase ? `${publicBase}/openapi.json` : '',
            error: _tunnelError || '',
            cloudflaredBin: findCloudflaredBinary() || '',
        },
        clients: getClientConfigPaths(),
        snippets,
    };
}

async function handleHttpRequest(req, res) {
    if (req.method === 'OPTIONS') {
        res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-VideoKit-Token, X-Api-Key, Mcp-Session-Id',
            'Access-Control-Expose-Headers': 'Mcp-Session-Id',
        });
        res.end();
        return;
    }

    const hostHeader = req.headers.host || `127.0.0.1:${_boundPort || DEFAULT_PORT}`;
    const parsedUrl = new URL(req.url || '/', `http://${hostHeader}`);
    const pathname = parsedUrl.pathname;

    // 1. Minimal unauthenticated health check
    if (pathname === '/health' && req.method === 'GET') {
        let version = '4.8.8-beta';
        try { version = require('../../package.json').version || version; } catch (_) {}
        return sendJson(res, 200, {
            ok: true,
            service: 'videokit-mcp-bridge',
            version,
            protocol: 'mcp-streamable-http',
            authRequired: true,
            port: _boundPort,
        });
    }

    // 2. OpenAPI schema (authorized OR local unauthenticated read for GPT import convenience when token matches or local)
    const cfg = loadSettings();
    const authorized = isRequestAuthorized(req, parsedUrl, cfg.token);

    if (pathname === '/openapi.json' && req.method === 'GET') {
        if (!authorized && parsedUrl.searchParams.get('public') !== '1') {
            return sendJson(res, 401, { ok: false, error: 'Unauthorized: missing or invalid Bearer token' });
        }
        const proto = req.headers['x-forwarded-proto'] || (req.headers.host?.includes('trycloudflare.com') ? 'https' : 'http');
        const inferredBase = req.headers.host ? `${proto}://${req.headers.host}` : (_tunnelUrl || `http://127.0.0.1:${_boundPort}`);
        return sendJson(res, 200, buildOpenApiSchema(inferredBase));
    }

    if (!authorized) {
        return sendJson(res, 401, { ok: false, error: 'Unauthorized: provide Authorization: Bearer <token>' });
    }

    const mcpMod = getMcpModule();

    // 3. Streamable HTTP MCP Endpoint (`POST /mcp`, `GET /mcp`, `DELETE /mcp`)
    if (pathname === '/mcp') {
        if (req.method === 'DELETE') {
            const sid = String(req.headers['mcp-session-id'] || '').trim();
            if (sid && _sseSessions.has(sid)) {
                const entry = _sseSessions.get(sid);
                clearInterval(entry.heartbeat);
                try { entry.res.end(); } catch (_) {}
                _sseSessions.delete(sid);
            }
            return sendJson(res, 200, { ok: true });
        }
        if (req.method === 'GET') {
            // Optional server-initiated SSE stream per MCP Streamable HTTP spec
            res.writeHead(200, {
                'Content-Type': 'text/event-stream; charset=utf-8',
                'Cache-Control': 'no-cache, no-transform',
                Connection: 'keep-alive',
                'Access-Control-Allow-Origin': '*',
            });
            res.write(': videokit-mcp-stream-ready\n\n');
            const hb = setInterval(() => {
                try { res.write(': ping\n\n'); } catch (_) {}
            }, 25000);
            req.on('close', () => clearInterval(hb));
            return;
        }
        if (req.method === 'POST') {
            let body;
            try {
                body = await readJsonBody(req);
            } catch (err) {
                return sendJson(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: err.message } });
            }
            const sid = String(req.headers['mcp-session-id'] || '').trim() || ('vk_mcp_' + crypto.randomBytes(8).toString('hex'));
            if (Array.isArray(body)) {
                const responses = [];
                for (const item of body) {
                    const out = await mcpMod.handleMcpJsonRpcMessage(item);
                    if (out) responses.push(out);
                }
                if (responses.length === 0) {
                    res.writeHead(202, { 'Mcp-Session-Id': sid, 'Access-Control-Allow-Origin': '*' });
                    return res.end();
                }
                return sendJson(res, 200, responses, { 'Mcp-Session-Id': sid });
            }
            const out = await mcpMod.handleMcpJsonRpcMessage(body);
            if (!out) {
                res.writeHead(202, { 'Mcp-Session-Id': sid, 'Access-Control-Allow-Origin': '*' });
                return res.end();
            }
            return sendJson(res, 200, out, { 'Mcp-Session-Id': sid });
        }
    }

    // 4. Legacy MCP SSE transport (`GET /sse` + `POST /messages?sessionId=...`)
    if (pathname === '/sse' && req.method === 'GET') {
        const sessionId = 'sse_' + crypto.randomBytes(8).toString('hex');
        res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'Access-Control-Allow-Origin': '*',
        });
        const msgEndpoint = `/messages?sessionId=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(cfg.token)}`;
        res.write(`event: endpoint\ndata: ${msgEndpoint}\n\n`);
        const heartbeat = setInterval(() => {
            try { res.write(': ping\n\n'); } catch (_) {}
        }, 25000);
        _sseSessions.set(sessionId, { res, heartbeat });
        req.on('close', () => {
            clearInterval(heartbeat);
            _sseSessions.delete(sessionId);
        });
        return;
    }

    if (pathname === '/messages' && req.method === 'POST') {
        const sessionId = String(parsedUrl.searchParams.get('sessionId') || '').trim();
        const session = _sseSessions.get(sessionId);
        let body;
        try {
            body = await readJsonBody(req);
        } catch (err) {
            return sendJson(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: err.message } });
        }
        const out = await mcpMod.handleMcpJsonRpcMessage(body);
        if (session && out) {
            try {
                session.res.write(`event: message\ndata: ${JSON.stringify(out)}\n\n`);
            } catch (_) {}
            res.writeHead(202, { 'Access-Control-Allow-Origin': '*' });
            return res.end('Accepted');
        }
        return sendJson(res, 200, out || { ok: true });
    }

    // 5. ChatGPT Custom GPT Actions REST endpoints (`POST /api/tools/:toolName`)
    if (pathname.startsWith('/api/tools/') && req.method === 'POST') {
        const toolName = decodeURIComponent(pathname.slice('/api/tools/'.length)).trim();
        let body;
        try {
            body = await readJsonBody(req);
        } catch (err) {
            return sendJson(res, 400, { ok: false, error: err.message });
        }
        try {
            const result = await mcpMod.executeMcpTool(toolName, body || {});
            return sendJson(res, 200, result);
        } catch (err) {
            return sendJson(res, 400, { ok: false, error: err?.message || String(err) });
        }
    }

    // 6. Live Desktop Workspace IPC Relay (`POST /api/live-workspace/:action`)
    if (pathname.startsWith('/api/live-workspace/') && req.method === 'POST') {
        const action = decodeURIComponent(pathname.slice('/api/live-workspace/'.length)).trim();
        let body = {};
        try { body = await readJsonBody(req); } catch (_) {}
        if (!_liveDispatchFn) {
            return sendJson(res, 200, { ok: false, desktopConnected: false, reason: '桌面主窗口尚未就绪' });
        }
        try {
            const result = await _liveDispatchFn(action, body);
            return sendJson(res, 200, result || { ok: true });
        } catch (err) {
            return sendJson(res, 500, { ok: false, error: err?.message || String(err) });
        }
    }

    return sendJson(res, 404, { ok: false, error: `Not Found: ${pathname}` });
}

async function startServer(options = {}) {
    if (_server && _boundPort > 0) {
        return getStatus();
    }
    const cfg = loadSettings();
    const startPort = Number(options.port) || cfg.port || DEFAULT_PORT;

    const tryListen = (port) => new Promise((resolve, reject) => {
        const srv = http.createServer((req, res) => {
            Promise.resolve(handleHttpRequest(req, res)).catch((err) => {
                try { sendJson(res, 500, { ok: false, error: err?.message || String(err) }); } catch (_) {}
            });
        });
        srv.once('error', (err) => reject(err));
        srv.listen(port, '127.0.0.1', () => resolve(srv));
    });

    let lastErr = null;
    for (let offset = 0; offset < MAX_PORT_TRIES; offset++) {
        const candidate = startPort + offset;
        try {
            _server = await tryListen(candidate);
            _boundPort = candidate;
            _startedAt = new Date().toISOString();
            if (_liveDispatchFn) {
                setLiveWorkspaceDispatcher(_liveDispatchFn);
            }
            writeRuntimeDiscoveryFile();
            return getStatus();
        } catch (err) {
            lastErr = err;
            if (err && err.code !== 'EADDRINUSE') break;
        }
    }
    throw new Error(`无法启动本地 MCP 桥接服务: ${lastErr?.message || '端口被占用'}`);
}

async function stopServer() {
    stopTunnel();
    for (const [, entry] of _sseSessions.entries()) {
        clearInterval(entry.heartbeat);
        try { entry.res.end(); } catch (_) {}
    }
    _sseSessions.clear();
    if (_server) {
        const srv = _server;
        _server = null;
        _boundPort = 0;
        await new Promise((resolve) => {
            try { srv.close(() => resolve()); } catch (_) { resolve(); }
        });
    }
    removeRuntimeDiscoveryFile();
    return getStatus();
}

function resetToken() {
    const next = saveSettings({ token: generateToken() });
    writeRuntimeDiscoveryFile();
    return { ...getStatus(), token: next.token };
}

function findCloudflaredBinary() {
    const candidates = process.platform === 'win32'
        ? [
            'cloudflared',
            'cloudflared.exe',
            'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe',
            'C:\\Program Files\\cloudflared\\cloudflared.exe',
            path.join(os.homedir(), 'scoop', 'shims', 'cloudflared.exe'),
        ]
        : [
            'cloudflared',
            '/opt/homebrew/bin/cloudflared',
            '/usr/local/bin/cloudflared',
            '/usr/bin/cloudflared',
        ];
    const { spawnSync } = require('child_process');
    for (const bin of candidates) {
        try {
            if (bin.includes(path.sep) && !fs.existsSync(bin)) continue;
            const probe = spawnSync(bin, ['--version'], { encoding: 'utf8', timeout: 2500, windowsHide: true });
            if (!probe.error && probe.status === 0) return bin;
        } catch (_) {}
    }
    return '';
}

async function startTunnel() {
    if (_tunnelProc && _tunnelUrl) {
        return { ok: true, ...getStatus().tunnel };
    }
    if (!_server || !_boundPort) {
        await startServer();
    }
    const bin = findCloudflaredBinary();
    if (!bin) {
        const installCmd = process.platform === 'win32'
            ? 'winget install --id Cloudflare.cloudflared'
            : (process.platform === 'darwin' ? 'brew install cloudflared' : 'curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o /usr/local/bin/cloudflared && chmod +x /usr/local/bin/cloudflared');
        _tunnelError = `未检测到官方 cloudflared 工具。请先运行「${installCmd}」安装后再点一键开启（或直接在您的 Cloudflare Zero Trust 中映射 http://127.0.0.1:${_boundPort}）。`;
        return { ok: false, needInstall: true, installCmd, reason: _tunnelError };
    }
    stopTunnel();
    _tunnelStarting = true;
    _tunnelError = '';
    _tunnelUrl = '';

    return await new Promise((resolve) => {
        let settled = false;
        const finish = (res) => {
            if (settled) return;
            settled = true;
            _tunnelStarting = false;
            resolve(res);
        };
        const proc = spawn(bin, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${_boundPort}`], {
            stdio: ['ignore', 'pipe', 'pipe'],
            windowsHide: true,
        });
        _tunnelProc = proc;
        const urlRe = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;
        const onChunk = (buf) => {
            const text = String(buf || '');
            const m = text.match(urlRe);
            if (m && m[0]) {
                _tunnelUrl = m[0];
                writeRuntimeDiscoveryFile();
                finish({ ok: true, ...getStatus().tunnel });
            }
        };
        proc.stdout?.on('data', onChunk);
        proc.stderr?.on('data', onChunk);
        proc.on('error', (err) => {
            _tunnelError = err?.message || String(err);
            _tunnelProc = null;
            finish({ ok: false, reason: _tunnelError });
        });
        proc.on('exit', (code) => {
            if (_tunnelProc === proc) _tunnelProc = null;
            if (!settled) {
                _tunnelError = `cloudflared 隧道意外退出 (code ${code})`;
                finish({ ok: false, reason: _tunnelError });
            } else {
                _tunnelUrl = '';
                writeRuntimeDiscoveryFile();
            }
        });
        setTimeout(() => {
            if (!settled) {
                _tunnelError = '等待 Cloudflare 公网隧道地址超时（请检查网络后重试）';
                stopTunnel();
                finish({ ok: false, reason: _tunnelError });
            }
        }, 18000);
    });
}

function stopTunnel() {
    if (_tunnelProc) {
        try { _tunnelProc.kill(); } catch (_) {}
        _tunnelProc = null;
    }
    _tunnelUrl = '';
    _tunnelStarting = false;
    writeRuntimeDiscoveryFile();
    return { ok: true, running: false };
}

function getClientConfigPaths() {
    const home = os.homedir();
    const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    const claudePath = process.platform === 'win32'
        ? path.join(appData, 'Claude', 'claude_desktop_config.json')
        : (process.platform === 'darwin'
            ? path.join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json')
            : path.join(home, '.config', 'Claude', 'claude_desktop_config.json'));
    // Antigravity 2.0 official global path is ~/.gemini/config/mcp_config.json;
    // older IDE installs also read ~/.gemini/antigravity/mcp_config.json.
    const antigravityPath = path.join(home, '.gemini', 'config', 'mcp_config.json');
    const antigravityLegacyPath = path.join(home, '.gemini', 'antigravity', 'mcp_config.json');
    const cursorPath = path.join(home, '.cursor', 'mcp.json');
    return {
        antigravity: {
            label: 'Antigravity',
            path: antigravityPath,
            legacyPath: antigravityLegacyPath,
            exists: fs.existsSync(antigravityPath) || fs.existsSync(antigravityLegacyPath),
        },
        claude: { label: 'Claude Desktop', path: claudePath, exists: fs.existsSync(claudePath) },
        cursor: { label: 'Cursor', path: cursorPath, exists: fs.existsSync(cursorPath) },
    };
}

function _mergeMcpEntryIntoJsonFile(filePath, serverName, entry) {
    let existing = {};
    let backupPath = '';
    if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        try {
            existing = raw.trim() ? JSON.parse(raw) : {};
        } catch (err) {
            return { ok: false, reason: `现有配置文件 JSON 格式损坏，已中止写入以保护原配置 (${filePath}): ${err.message}` };
        }
        backupPath = `${filePath}.videokit.bak`;
        try { fs.writeFileSync(backupPath, raw, 'utf8'); } catch (_) {}
    } else {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
    }

    if (!existing || typeof existing !== 'object' || Array.isArray(existing)) existing = {};
    if (!existing.mcpServers || typeof existing.mcpServers !== 'object' || Array.isArray(existing.mcpServers)) {
        existing.mcpServers = {};
    }
    const preservedServers = Object.keys(existing.mcpServers).filter(k => k !== serverName);
    existing.mcpServers[serverName] = entry;
    fs.writeFileSync(filePath, JSON.stringify(existing, null, 2) + '\n', 'utf8');
    return { ok: true, configPath: filePath, backupPath, preservedServers };
}

/**
 * Safely merge VideoKit MCP server entry into an AI client's config file (never overwriting other MCP servers).
 */
function installClientMcpConfig(options = {}) {
    const client = String(options.client || 'antigravity').trim().toLowerCase();
    const requestedTransport = String(options.transport || 'http').trim().toLowerCase(); // 'http' | 'stdio'
    // Claude Desktop's claude_desktop_config.json only supports Stdio entries (which still auto-bridge live Desktop state via mcp_bridge_runtime.json)
    const effectiveTransport = client === 'claude' ? 'stdio' : requestedTransport;
    const serverName = String(options.serverName || 'videokit').trim() || 'videokit';
    const paths = getClientConfigPaths();
    const targetPath = options.targetPathOverride
        ? path.resolve(options.targetPathOverride)
        : (paths[client]?.path || '');
    if (!targetPath) {
        return { ok: false, reason: `不支持的客户端类型: ${client}` };
    }

    const st = getStatus();
    let entry;
    if (effectiveTransport === 'stdio') {
        entry = st.snippets?.configObj?.mcpServers?.['videokit']
            || st.snippets?.configObj?.mcpServers?.['videokit-ai-director'];
    } else {
        const urlWithToken = st.token
            ? `${st.mcpUrl}?token=${encodeURIComponent(st.token)}`
            : st.mcpUrl;
        entry = {
            url: urlWithToken,
            ...(st.token ? { headers: { Authorization: `Bearer ${st.token}` } } : {}),
        };
    }

    const primaryRes = _mergeMcpEntryIntoJsonFile(targetPath, serverName, entry);
    if (!primaryRes.ok) return primaryRes;

    const extraUpdatedPaths = [];
    if (client === 'antigravity' && !options.targetPathOverride) {
        const legacyPath = paths.antigravity?.legacyPath;
        if (legacyPath && legacyPath !== targetPath && fs.existsSync(legacyPath)) {
            const legacyRes = _mergeMcpEntryIntoJsonFile(legacyPath, serverName, entry);
            if (legacyRes.ok) extraUpdatedPaths.push(legacyPath);
        }
    }

    return {
        ok: true,
        client,
        transport: effectiveTransport,
        requestedTransport,
        serverName,
        configPath: primaryRes.configPath,
        extraUpdatedPaths,
        backupPath: primaryRes.backupPath,
        preservedServers: primaryRes.preservedServers,
        entry,
    };
}

function httpRequestJson(urlStr, method = 'GET', bodyObj = null, headers = {}) {
    return new Promise((resolve, reject) => {
        const u = new URL(urlStr);
        const body = bodyObj !== null ? JSON.stringify(bodyObj) : '';
        const req = http.request({
            hostname: u.hostname,
            port: Number(u.port) || 80,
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
                try {
                    resolve({ statusCode: res.statusCode, data: JSON.parse(text) });
                } catch (_) {
                    resolve({ statusCode: res.statusCode, data: text });
                }
            });
        });
        req.on('error', reject);
        req.on('timeout', () => {
            try { req.destroy(); } catch (_) {}
            reject(new Error('Request timed out'));
        });
        if (body) req.write(body);
        req.end();
    });
}

/**
 * Run a real end-to-end connectivity self-test across HTTP MCP, OpenAPI GPT Actions, Stdio MCP, and Live Workspace.
 */
async function runSelfTest() {
    if (!_server || !_boundPort) {
        await startServer();
    }
    const st = getStatus();
    const checks = [];
    const authHeaders = { Authorization: `Bearer ${st.token}` };

    // 1. Streamable HTTP MCP initialize + tools/list + videokit_list_hook_videos
    const t0 = Date.now();
    try {
        const initRes = await httpRequestJson(st.mcpUrl, 'POST', {
            jsonrpc: '2.0',
            id: 1,
            method: 'initialize',
            params: { protocolVersion: '2024-11-05', clientInfo: { name: 'videokit-selftest', version: '1.0' } },
        }, authHeaders);
        const listRes = await httpRequestJson(st.mcpUrl, 'POST', {
            jsonrpc: '2.0',
            id: 2,
            method: 'tools/list',
            params: {},
        }, authHeaders);
        const hooksRes = await httpRequestJson(st.mcpUrl, 'POST', {
            jsonrpc: '2.0',
            id: 3,
            method: 'tools/call',
            params: { name: 'videokit_list_hook_videos', arguments: { limit: 5 } },
        }, authHeaders);
        const tools = listRes.data?.result?.tools || [];
        const hooksPayload = JSON.parse(hooksRes.data?.result?.content?.[0]?.text || '{}');
        checks.push({
            id: 'http_mcp',
            label: 'Streamable HTTP MCP (/mcp · Antigravity/ChatGPT/Cursor)',
            ok: initRes.statusCode === 200 && tools.length >= 14 && hooksPayload.ok === true,
            latencyMs: Date.now() - t0,
            detail: `握手成功 · ${tools.length} 个工具 · 钩子库 ${hooksPayload.totalCount ?? 0} 条`,
        });
    } catch (err) {
        checks.push({ id: 'http_mcp', label: 'Streamable HTTP MCP (/mcp)', ok: false, latencyMs: Date.now() - t0, detail: err?.message || String(err) });
    }

    // 2. ChatGPT Custom GPT Actions OpenAPI 3.1 + REST Tool execution
    const t1 = Date.now();
    try {
        const oaRes = await httpRequestJson(st.openapiUrl, 'GET', null, authHeaders);
        const restRes = await httpRequestJson(`${st.localBase}/api/tools/videokit_live_workspace_status`, 'POST', {}, authHeaders);
        const pathCount = Object.keys(oaRes.data?.paths || {}).length;
        checks.push({
            id: 'openapi_gpt',
            label: 'ChatGPT Custom GPT Actions (/openapi.json & /api/tools)',
            ok: oaRes.statusCode === 200 && pathCount >= 14 && restRes.statusCode === 200 && restRes.data?.ok === true,
            latencyMs: Date.now() - t1,
            detail: `OpenAPI 3.1 就绪 (${pathCount} 个接口) · 桌面实时态 ${restRes.data?.desktopConnected ? '已连通' : '离线模式'}`,
        });
    } catch (err) {
        checks.push({ id: 'openapi_gpt', label: 'ChatGPT Custom GPT Actions', ok: false, latencyMs: Date.now() - t1, detail: err?.message || String(err) });
    }

    // 3. Stdio MCP Child Process Handshake
    const t2 = Date.now();
    try {
        const stdioCfg = st.snippets?.configObj?.mcpServers?.['videokit']
            || st.snippets?.configObj?.mcpServers?.['videokit-ai-director'];
        const stdioOk = await new Promise((resolve, reject) => {
            const env = { ...process.env, ...(stdioCfg?.env || {}), VIDEOKIT_DATA_DIR: getDataDir() };
            const child = spawn(stdioCfg.command, stdioCfg.args, { env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
            let outBuf = '';
            const timer = setTimeout(() => {
                try { child.kill(); } catch (_) {}
                reject(new Error('Stdio 握手超时'));
            }, 6000);
            child.on('error', (err) => { clearTimeout(timer); reject(err); });
            child.stdout.on('data', (d) => {
                outBuf += d.toString('utf8');
                const lines = outBuf.split(/\r?\n/).filter(Boolean);
                if (lines.length >= 2) {
                    clearTimeout(timer);
                    try { child.kill(); } catch (_) {}
                    try {
                        const r1 = JSON.parse(lines[0]);
                        const r2 = JSON.parse(lines[1]);
                        resolve({ ok: Boolean(r1?.result?.serverInfo && Array.isArray(r2?.result?.tools)), toolCount: (r2?.result?.tools || []).length });
                    } catch (e) {
                        reject(e);
                    }
                }
            });
            child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } }) + '\n');
            child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }) + '\n');
        });
        checks.push({
            id: 'stdio_mcp',
            label: '标准 Stdio MCP 进程 (Claude Desktop / Antigravity 本地直连)',
            ok: Boolean(stdioOk.ok),
            latencyMs: Date.now() - t2,
            detail: `子进程握手通过 · ${stdioOk.toolCount} 个工具 (${stdioCfg.command})`,
        });
    } catch (err) {
        checks.push({ id: 'stdio_mcp', label: '标准 Stdio MCP 进程', ok: false, latencyMs: Date.now() - t2, detail: err?.message || String(err) });
    }

    return {
        ok: checks.every(c => c.ok),
        testedAt: new Date().toISOString(),
        checks,
        status: st,
    };
}

module.exports = {
    DEFAULT_PORT,
    SETTINGS_FILENAME,
    RUNTIME_FILENAME,
    setCustomDataDir,
    getDataDir,
    loadSettings,
    saveSettings,
    setLiveWorkspaceDispatcher,
    buildOpenApiSchema,
    getStatus,
    startServer,
    stopServer,
    resetToken,
    findCloudflaredBinary,
    startTunnel,
    stopTunnel,
    getClientConfigPaths,
    installClientMcpConfig,
    runSelfTest,
};
