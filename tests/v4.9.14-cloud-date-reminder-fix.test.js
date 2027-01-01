'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const cloudHub = require(path.join(ROOT, 'electron/services/cloud-hub.js'));
const settingsMod = require(path.join(ROOT, 'electron/services/settings.js'));
const templatesMod = require(path.join(ROOT, 'electron/services/templates.js'));

function createBatchTableSandbox(overrides = {}) {
    const store = new Map();
    let mountedBanner = null;
    const btSrc = fs.readFileSync(path.join(ROOT, 'src/reels-batch-table.js'), 'utf8');
    const taskDerivSrc = fs.readFileSync(path.join(ROOT, 'src/reels-task-derivation.js'), 'utf8');

    const sandbox = {
        console, Math, Date, JSON, Set, Map, Array, Object, String, Number, Boolean, RegExp, Error, Promise,
        setTimeout: overrides.setTimeout || setTimeout,
        clearTimeout: overrides.clearTimeout || clearTimeout,
        setInterval: overrides.setInterval || (() => 0),
        clearInterval: overrides.clearInterval || (() => {}),
        requestAnimationFrame: () => 0,
        localStorage: {
            getItem: (k) => (store.has(k) ? store.get(k) : null),
            setItem: (k, v) => { store.set(k, String(v)); },
            removeItem: (k) => { store.delete(k); },
        },
        apiFetch: overrides.apiFetch || (async () => ({ ok: true, json: async () => ({}) })),
        showToast: overrides.showToast || (() => {}),
        confirm: () => true,
        alert: () => {},
        getComputedStyle: () => ({ display: 'flex', paddingTop: '0px', paddingBottom: '0px', top: '0px' }),
        document: {
            head: { appendChild() {} },
            body: {
                appendChild(el) { mountedBanner = el; },
                contains(el) { return mountedBanner === el; },
                querySelectorAll: () => [],
            },
            documentElement: { clientHeight: 800 },
            createElement: () => ({
                id: '',
                style: {},
                innerHTML: '',
                classList: { add() {}, remove() {} },
                querySelector: () => null,
                querySelectorAll: () => [],
                addEventListener() {},
                remove() { mountedBanner = null; },
            }),
            getElementById: (id) => (id === 'vk-cloud-update-banner' ? mountedBanner : null),
            querySelector: () => null,
            querySelectorAll: () => [],
            addEventListener() {},
            removeEventListener() {},
        },
        window: {
            innerWidth: 1280,
            innerHeight: 800,
            location: { hash: '' },
            addEventListener() {},
            removeEventListener() {},
            _reelsState: { tasks: [], globalSubtitleStyle: {}, watermarks: [] },
            electronAPI: { toFileUrl: (p) => `file:///${p}`, getDefaultProjectDir: () => '' },
        },
        _renderTaskList: () => {},
        reelsSelectTask: () => {},
        reelsUpdatePreview: () => {},
        _reelsRefreshPresetList: () => {},
    };
    sandbox.window.window = sandbox.window;
    sandbox.window.localStorage = sandbox.localStorage;
    sandbox._reelsState = sandbox.window._reelsState;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(taskDerivSrc, sandbox);
    vm.runInContext(btSrc, sandbox);
    return {
        sandbox,
        store,
        getBanner: () => mountedBanner,
        clearBanner: () => { mountedBanner = null; },
    };
}

test('v4.9.14 backend extractDateFromText & healCrossYearDate fix Dec<->Jan rollover and V8 Dec-31=2001 corruption', () => {
    const dec30 = new Date(2026, 11, 30, 10, 0, 0);
    const jan01 = new Date(2027, 0, 1, 9, 30, 0);

    // Late Dec 2026 advance posts for Jan 1-2 2027 must resolve to 2027, NOT 2026!
    assert.equal(cloudHub.extractDateFromText('0101 跨年日期贴', '12月30日', dec30), '2027-01-01');
    assert.equal(cloudHub.extractDateFromText('0102 日期贴', 'Dec 30, 2026', dec30), '2027-01-02');
    assert.equal(cloudHub.extractDateFromText('1月1日 祷告词', '', dec30), '2027-01-01');

    // Early Jan 2027 reading Dec 2026 folders must resolve to 2026, NOT 2027 or 2001!
    assert.equal(cloudHub.extractDateFromText('1231 日期贴', '12月31日', jan01), '2026-12-31');
    assert.equal(cloudHub.extractDateFromText('1230 日期贴', 'Dec 30', jan01), '2026-12-30');
    assert.equal(cloudHub.extractDateFromText('圣诞特辑', 'Dec 31', jan01), '2026-12-31');
    assert.equal(cloudHub.extractDateFromText('新年特辑', 'Jan 1', jan01), '2027-01-01');
    assert.equal(cloudHub.extractDateFromText('圣诞特辑', '12月3日', jan01), '2026-12-03');

    // healCrossYearDate recovers already-corrupted persisted entries without harming valid old/explicit dates
    assert.equal(cloudHub.healCrossYearDate('2026-01-01', '0101 日期贴', dec30), '2027-01-01');
    assert.equal(cloudHub.healCrossYearDate('2026-01-01', '0101 日期贴', jan01), '2027-01-01');
    assert.equal(cloudHub.healCrossYearDate('2027-12-31', '1231 日期贴', jan01), '2026-12-31');
    assert.equal(cloudHub.healCrossYearDate('2001-12-31', '无年份日期贴', jan01), '2026-12-31');
    assert.equal(cloudHub.healCrossYearDate('2026-12-06', '1206 日期贴', new Date(2026, 11, 14)), '2026-12-06');
    assert.equal(cloudHub.healCrossYearDate('2025-12-14', '2025-12-14 历史工程', jan01), '2025-12-14');

    // Discovery crawler skips hook video folders and .thumbs
    assert.equal(cloudHub.shouldSkipDiscoverySubfolder('钩子视频'), true);
    assert.equal(cloudHub.shouldSkipDiscoverySubfolder('.thumbs'), true);
    assert.equal(cloudHub.shouldSkipDiscoverySubfolder('0101 日期贴'), false);
});

test('v4.9.14 backend _getUserOwnedLiveProjectsIndex ignores child subfolders under ☁️ 云端同步工程', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-v414-cloud-sub-'));
    const origGetBackendDir = settingsMod.getBackendDir;
    const origStoreList = templatesMod.liveProjectStore.list;
    const origStoreReadFolders = templatesMod.liveProjectStore.readFolders;
    const origStoreGet = templatesMod.liveProjectStore.get;
    try {
        const backendDir = path.join(tmpRoot, 'backend');
        fs.mkdirSync(backendDir, { recursive: true });
        settingsMod.getBackendDir = () => backendDir;
        cloudHub._resetUserLiveProjectsIndexCache();

        const projDir = cloudHub.getCloudProjectsCacheDir();
        const jsonA = path.join(projDir, 'gdrive_FILE_0101_AUTO.json');
        const jsonB = path.join(projDir, 'gdrive_FILE_1231_USER.json');
        fs.writeFileSync(jsonA, JSON.stringify({
            name: '0101 日期贴',
            tabs: [{ name: '0101组', tasks: [{ audioPath: 'C:/audio/Unique_0101_AutoPrefetch.mp3', ttsText: 'Happy New Year 2027 prayer blessing for every family' }] }],
        }), 'utf8');
        fs.writeFileSync(jsonB, JSON.stringify({
            name: '1231 日期贴',
            tabs: [{ name: '1231组', tasks: [{ audioPath: 'C:/audio/Unique_1231_UserCopied.mp3', ttsText: 'New Year Eve 2026 thanksgiving and grace prayer' }] }],
        }), 'utf8');

        settingsMod.writeJSON(path.join(backendDir, 'cloud_projects_registry.json'), {
            version: 1,
            items: {
                gdrive_FILE_0101_AUTO: {
                    key: 'gdrive_FILE_0101_AUTO',
                    url: 'https://drive.google.com/file/d/FILE_0101_AUTO/view',
                    date: '2027-01-01',
                    title: '0101 日期贴',
                    local_json_path: jsonA,
                    last_action: 'auto_prefetched',
                },
                gdrive_FILE_1231_USER: {
                    key: 'gdrive_FILE_1231_USER',
                    url: 'https://drive.google.com/file/d/FILE_1231_USER/view',
                    date: '2026-12-31',
                    title: '1231 日期贴',
                    local_json_path: jsonB,
                    last_action: 'auto_prefetched',
                },
            },
        });

        // Live project store has root "☁️ 云端同步工程" -> child subfolder "0101 · 日期贴" (auto-prefetched!)
        // AND a separate user folder "我的工程" containing a user-saved copy of 1231.
        templatesMod.liveProjectStore.readFolders = () => ({
            folders: [
                { id: 'fld_cloud_root', name: '☁️ 云端同步工程', parentId: '' },
                { id: 'fld_cloud_child_0101', name: '0101 · 日期贴', parentId: 'fld_cloud_root' },
                { id: 'fld_cloud_grandchild', name: '批次A', parentId: 'fld_cloud_child_0101' },
                { id: 'fld_user_own', name: '我的工程', parentId: '' },
            ],
            assignments: {
                lp_auto_0101: 'fld_cloud_child_0101',
                lp_auto_nested: 'fld_cloud_grandchild',
                lp_user_1231: 'fld_user_own',
            },
        });
        templatesMod.liveProjectStore.list = () => [
            { id: 'lp_auto_0101', name: '0101组', cloudKey: 'gdrive_FILE_0101_AUTO', updatedAt: '2027-01-01T08:00:00Z' },
            { id: 'lp_auto_nested', name: '0101子组', cloudKey: 'gdrive_FILE_0101_AUTO', updatedAt: '2027-01-01T08:00:01Z' },
            { id: 'lp_user_1231', name: '1231组', cloudKey: 'gdrive_FILE_1231_USER', updatedAt: '2026-12-31T08:00:00Z' },
        ];
        templatesMod.liveProjectStore.get = (id) => {
            if (id === 'lp_user_1231') {
                return { projectData: { copiedFromCloudMeta: { cloudKey: 'gdrive_FILE_1231_USER' }, tabs: [] } };
            }
            return { projectData: { cloudMeta: { cloudKey: 'gdrive_FILE_0101_AUTO' }, tabs: [] } };
        };

        const reg = cloudHub.loadLocalCloudProjectsRegistry();
        const item0101 = reg.by_key.gdrive_FILE_0101_AUTO;
        const item1231 = reg.by_key.gdrive_FILE_1231_USER;
        assert.equal(item0101.user_has_in_live_projects, false, 'Auto-prefetched item in child subfolder of ☁️ 云端同步工程 must NOT be marked user-owned');
        assert.equal(item1231.user_has_in_live_projects, true, 'Item saved in user own folder must still be marked user-owned');
    } finally {
        settingsMod.getBackendDir = origGetBackendDir;
        templatesMod.liveProjectStore.list = origStoreList;
        templatesMod.liveProjectStore.readFolders = origStoreReadFolders;
        templatesMod.liveProjectStore.get = origStoreGet;
        cloudHub._resetUserLiveProjectsIndexCache();
        try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch (_) {}
    }
});

test('v4.9.14 frontend heals cross-year persisted dates, breaks 1h snooze for NEW posts, and falls back on Hub sync failure', async () => {
    const jan01 = new Date(2027, 0, 1, 10, 0, 0);
    let expandCalled = false;
    let scheduledRetryDelay = 0;

    const { sandbox, getBanner, clearBanner } = createBatchTableSandbox({
        setTimeout: (fn, ms) => {
            if (ms === 15000) scheduledRetryDelay = ms;
            return 1;
        },
        apiFetch: async (url, opts) => {
            if (url === 'settings/cloud-hub') {
                return {
                    ok: true,
                    json: async () => ({
                        hub_url: 'https://example-hub.workers.dev',
                        single_google_drive_url: 'https://drive.google.com/drive/folders/ROOT_FALLBACK_ID',
                        auto_check_updates: true,
                        auto_sync_on_startup: true,
                        daily_projects: [],
                    }),
                };
            }
            if (url === 'settings/cloud-hub/sync') {
                throw new Error('simulated transient worker outage');
            }
            if (url === 'settings/cloud-hub/download-project') {
                expandCalled = true;
                return {
                    ok: true,
                    json: async () => ({
                        status: 'folder_listed',
                        discovery_root_id: 'ROOT_FALLBACK_ID',
                        projects: [
                            {
                                id: 'p_0101',
                                date: '2026-01-01', // deliberately corrupted year from pre-fix cache!
                                title: '0101 跨年日期贴',
                                url: 'https://drive.google.com/file/d/FILE_0101_LIVE/view',
                            },
                            {
                                id: 'p_1231',
                                date: '2027-12-31', // deliberately corrupted future year!
                                title: '1231 日期贴',
                                url: 'https://drive.google.com/file/d/FILE_1231_OLD/view',
                            },
                        ],
                    }),
                };
            }
            if (url === 'settings/cloud-hub/local-list') {
                return { ok: true, json: async () => ({ items: [] }) };
            }
            return { ok: true, json: async () => ({}) };
        },
    });

    // 1. Cross-year date healing & sorting on Jan 1, 2027
    const summary = await sandbox.window.reelsRefreshCloudUpdateBadgeFromState(
        {
            daily_projects: [
                { id: 'p_1231', date: '2027-12-31', title: '1231 日期贴', url: 'https://drive.google.com/file/d/FILE_1231_OLD/view' },
                { id: 'p_0101', date: '2026-01-01', title: '0101 日期贴', url: 'https://drive.google.com/file/d/FILE_0101_LIVE/view' },
            ],
        },
        {
            items: [
                { key: 'gdrive_FILE_1231_OLD', url: 'https://drive.google.com/file/d/FILE_1231_OLD/view', date: '2026-12-31', user_opened_at: '2026-12-31T09:00:00Z' },
            ],
        },
        { nowDate: jan01 }
    );
    assert.equal(summary.pendingCount, 1, 'Corrupted 2026-01-01 must heal to 2027-01-01 and remain pending');
    assert.equal(summary.newestEntry?.id, 'p_0101', 'Healed 2027-01-01 must sort ahead of healed 2026-12-31');

    // 2. Snooze suppresses repeat of SAME sig within 1h, but IMMEDIATELY pops for a BRAND-NEW date post!
    const postOld = {
        id: 'dp_1231',
        date: new Date().toISOString().slice(0, 10),
        title: '1231 日期贴',
        url: 'https://drive.google.com/file/d/CLOUD_POST_A/view',
        content_hash: 'hash_A',
    };
    const postBrandNew = {
        id: 'dp_0101',
        date: new Date().toISOString().slice(0, 10),
        title: '0101 新日期贴',
        url: 'https://drive.google.com/file/d/CLOUD_POST_B/view',
        content_hash: 'hash_B',
    };

    const show1 = vm.runInContext(`_showCloudUpdateNotificationBanner({
        newestEntry: ${JSON.stringify(postOld)},
        unsyncedEntries: [${JSON.stringify(postOld)}],
        unsyncedCount: 1,
        isStartup: true,
    })`, sandbox);
    assert.equal(show1, true, 'First startup prompt must show');

    clearBanner();
    const showSameAgain = vm.runInContext(`_showCloudUpdateNotificationBanner({
        newestEntry: ${JSON.stringify(postOld)},
        unsyncedEntries: [${JSON.stringify(postOld)}],
        unsyncedCount: 1,
        isStartup: false,
    })`, sandbox);
    assert.equal(showSameAgain, false, 'Same batch during 1h snooze must stay muted');

    const showBrandNewDuringSnooze = vm.runInContext(`_showCloudUpdateNotificationBanner({
        newestEntry: ${JSON.stringify(postBrandNew)},
        unsyncedEntries: [${JSON.stringify(postBrandNew)}],
        unsyncedCount: 1,
        isStartup: false,
    })`, sandbox);
    assert.equal(showBrandNewDuringSnooze, true, 'Brand-new date post arriving during 1h snooze must alert immediately');
    assert.ok(getBanner(), 'Banner must be mounted for brand-new date post');

    // 3. Startup check falls back to direct Drive folder expansion if Cloudflare Hub sync fails transiently
    clearBanner();
    const checkRes = await sandbox.window.reelsCheckCloudProjectUpdates({ reason: 'startup', force: true });
    assert.equal(expandCalled, true, 'Must fall back to direct Drive expansion when Hub sync throws');
    assert.equal(checkRes.ok, true);
    assert.ok(checkRes.pendingCount >= 1, 'Fallback expansion must populate pending count');
    assert.equal(scheduledRetryDelay, 0, 'No retry needed once direct fallback succeeded');
});
