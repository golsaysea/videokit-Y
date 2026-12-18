const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('local-media protocol blocks sensitive AI/Hub/env files and checks realpath symlinks', () => {
    const src = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
    for (const fname of [
        'gladia_keys.json',
        'gemini_keys.json',
        'elevenlabs_settings.json',
        'transcription_providers.json',
        'ai_agent_settings.json',
        'cloud_hub_settings.json',
        'ai_director_memory.json',
        'agent_memory_v2.json',
        '.env.development',
    ]) {
        assert.ok(src.includes(`'${fname}'`), `blockedBasenames should include ${fname}`);
    }
    assert.match(src, /fs\.realpathSync\(resolved\)/, 'local-media protocol should resolve symlinks before basename blocking');
});

test('packaging filters and .gitignore exclude local AI/Hub secret files', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    for (const platformKey of ['mac', 'win', 'linux']) {
        const backendRes = pkg.build[platformKey].extraResources.find(r => r.from === 'backend');
        assert.ok(backendRes && Array.isArray(backendRes.filter), `${platformKey} backend extraResources filter missing`);
        for (const item of [
            '!ai_agent_settings.json',
            '!cloud_hub_settings.json',
            '!ai_director_memory.json',
            '!agent_memory_v2.json',
            '!.env',
            '!.env.*',
        ]) {
            assert.ok(backendRes.filter.includes(item), `${platformKey} filter missing ${item}`);
        }
    }
    const gi = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
    for (const item of ['ai_agent_settings.json', 'cloud_hub_settings.json', '!.env.example']) {
        assert.ok(gi.includes(item), `.gitignore missing ${item}`);
    }
});

test('Python backend enforces download_token even when query param omitted and keeps Gemini key out of URL', () => {
    const py = fs.readFileSync(path.join(ROOT, 'backend/server.py'), 'utf8');
    assert.ok(!py.includes('supports_credentials=True'), 'Wildcard CORS must not enable supports_credentials=True');
    assert.ok(py.includes('supports_credentials=False'), 'Wildcard CORS should set supports_credentials=False');
    assert.ok(py.includes('_is_blocked_sensitive_path'), 'Python download routes must block sensitive credential files');
    assert.ok(py.includes('_get_cors_allowed_origins'), 'Python CORS should default to loopback origins');
    assert.match(py, /if expected_dl_token and \(not req_token or not hmac\.compare_digest/, 'download endpoint must reject missing token');
    assert.ok(!py.includes(':generateContent?key='), 'Gemini API key must not be sent in query string URL');
    assert.ok(py.includes('"x-goog-api-key"'), 'Gemini API key should be sent via x-goog-api-key header');
});

test('Electron apiRouter tolerates pure-Node require and passes Gemini API key in header', () => {
    const routerSrc = fs.readFileSync(path.join(ROOT, 'electron/apiRouter.js'), 'utf8');
    assert.match(routerSrc, /try\s*\{\s*\(\{\s*ipcMain\s*\}\s*=\s*require\('electron'\)/, 'apiRouter should guard require("electron") for pure-Node web/CLI usage');
    assert.ok(!routerSrc.includes(':generateContent?key='), 'apiRouter must not pass Gemini key in query string');
    assert.ok(routerSrc.includes("'x-goog-api-key'"), 'apiRouter should pass Gemini key via x-goog-api-key header');
});

test('Web server blocks sensitive credential/env files and restricts unauthenticated CORS, cloud-hub blocks metadata IPs', () => {
    const webSrc = fs.readFileSync(path.join(ROOT, 'bin/videokit-web-server.cjs'), 'utf8');
    assert.ok(webSrc.includes('isBlockedSensitiveFile'), 'Web server must block sensitive credential/env files');
    assert.ok(webSrc.includes('resolveCorsOrigin'), 'Web server must restrict cross-origin access when no token is configured');
    const hubSrc = fs.readFileSync(path.join(ROOT, 'electron/services/cloud-hub.js'), 'utf8');
    assert.ok(hubSrc.includes('169.254.169.254') && hubSrc.includes('metadata.google.internal'), 'cloud-hub must always block cloud metadata endpoints');
});

test('DOM sinks in UI modules properly escape file paths, folders, preset names, and error strings', () => {
    const appJs = fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8');
    assert.ok(appJs.includes('data-output-path="${escapeHtml(r.output)}"'), 'app.js output card should use data attribute instead of inline JS string');
    assert.ok(appJs.includes('${escapeHtml(result.output_dir || \'\')}'), 'app.js output dir link text should be escaped');
    assert.ok(appJs.includes('📁 ${escapeHtml(group.folder)}'), 'app.js classify group folder name should be escaped');
    assert.ok(appJs.includes('错误: ${escapeHtml(result.error || \'未知\')}'), 'app.js error detail should be escaped');

    const ropJs = fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8');
    assert.ok(ropJs.includes('${escAttr(this._presetGalleryPreviewBackground ?'), 'gallery preview bg label should be escaped');
    assert.ok(ropJs.includes('<span data-lib-label>${safePreviewBackgroundName}</span>'), 'library preview bg label should be escaped');

    const suJs = fs.readFileSync(path.join(ROOT, 'src/sort-upload.js'), 'utf8');
    assert.ok(suJs.includes('>${esc(folder.name)}</strong>'), 'sort-upload folder order card should escape folder.name');
    assert.ok(suJs.includes('📁 <strong>${esc(folderPath.split(/[\\\\/]/).pop() || folderPath)}</strong>'), 'sort-upload folder path should be escaped');

    const rbtJs = fs.readFileSync(path.join(ROOT, 'src/reels-batch-table.js'), 'utf8');
    assert.ok(!rbtJs.includes("直接编辑「${String(name).replace(/</g, '&lt;')}」"), 'batch-table editor title should not use incomplete escape');
});
