const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

test('v4.9.18: Inspector merges 卡片与小话 into 滚动字幕 with clean 3-tab top bar & full legacy routing compatibility', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
    const batchSrc = fs.readFileSync(path.join(ROOT, 'src/batch-reels.js'), 'utf8');
    const catalogSrc = fs.readFileSync(path.join(ROOT, 'src/reels-card-preset-catalog.js'), 'utf8');

    const topTabsMatch = indexHtml.match(/<div class="inspector-tabs inspector-tabs-sleek"[\s\S]*?<\/div>/);
    assert.ok(topTabsMatch, 'Sleek inspector top tab bar must exist');
    const topTabBtns = topTabsMatch[0].match(/class="inspector-tab(?:\s+active)?"/g) || [];
    assert.equal(topTabBtns.length, 3, 'Top bar must have exactly 3 tabs after merging 卡片与小话 into 滚动字幕');
    assert.ok(!topTabsMatch[0].includes('data-tab="overlay"'), 'Standalone overlay top tab must be removed');
    assert.ok(indexHtml.includes('data-subtab="scroll"') && indexHtml.includes('📜 滚动·卡片与小话'), 'Scroll subtab must clearly indicate merged 滚动·卡片与小话');

    assert.ok(
        batchSrc.includes("new ReelsOverlayPanel(ovPanelRoot, _reelsState.overlayProxy, { viewMode: 'unified' })"),
        'batch-reels.js must initialize main ReelsOverlayPanel in unified mode'
    );
    assert.ok(
        catalogSrc.includes("panel.setViewMode('unified'"),
        'ReelsCardPresetCatalog.applyPresetToWorkspace must upgrade scroll view to unified instead of forcing split card mode'
    );

    // Verify reelsInspectorSwitch backward compatibility for 'overlay', 'cards_hub', 'cards', 'scroll'
    const switchFnMatch = indexHtml.match(/window\._reelsInspectorLastSub[\s\S]*?function reelsInspectorSwitch\(tab, btn, opts\)[\s\S]*?\n          \}/);
    assert.ok(switchFnMatch, 'reelsInspectorSwitch must exist');
    const makeEl = (id, attrs = {}) => {
        const cls = new Set((attrs.className || '').split(/\s+/).filter(Boolean));
        return {
            id,
            dataset: { ...(attrs.dataset || {}) },
            style: { display: attrs.display ?? '', borderBottomColor: '' },
            classList: {
                add: (c) => cls.add(c),
                remove: (c) => cls.delete(c),
                toggle: (c, f) => (f === undefined ? (cls.has(c) ? cls.delete(c) : cls.add(c)) : (f ? cls.add(c) : cls.delete(c))),
                contains: (c) => cls.has(c),
            },
            querySelectorAll(sel) {
                return (attrs.children || []).filter(ch => sel.split(',').some(s => ch.classList.contains(s.trim().replace(/^\./, ''))));
            },
        };
    };
    const topBtns = ['subtitles_hub', 'studio_hub', 'bg_watermark_hub'].map(t => makeEl(t, { className: 'inspector-tab', dataset: { tab: t } }));
    const topBar = makeEl('top-bar', { children: topBtns });
    const subBtns = ['subtitle', 'scroll'].map(t => makeEl(t, { className: 'inspector-subtab', dataset: { tab: t, subtab: t } }));
    const subSubtitles = makeEl('inspector-subbar-subtitles', { display: 'flex', children: subBtns });
    const subStudio = makeEl('inspector-subbar-studio', { display: 'none', children: [] });
    const subBg = makeEl('inspector-subbar-bg-watermark', { display: 'none', children: [] });
    const panes = Object.fromEntries(['subtitle', 'overlay', 'decor', 'sticker', 'intro', 'hook', 'bgm', 'cta', 'watermark', 'background'].map(t => [`inspector-tab-${t}`, makeEl(t, { display: 'none' })]));
    const byId = { ...panes, 'inspector-subbar-subtitles': subSubtitles, 'inspector-subbar-studio': subStudio, 'inspector-subbar-bg-watermark': subBg };

    const viewModes = [];
    const drawerCalls = [];
    let isOpen = false;
    const ctx = {
        window: {},
        document: {
            getElementById: (id) => byId[id] || null,
            querySelector: (sel) => (sel.includes('.inspector-tabs') ? topBar : null),
        },
        _reelsState: { overlayPanel: { setViewMode: (m) => viewModes.push(m) } },
        ReelsEffectDrawer: {
            isOpen: () => isOpen,
            open: (m, o) => { isOpen = true; drawerCalls.push({ action: 'open', m, o }); },
            setMode: (m, o) => { drawerCalls.push({ action: 'setMode', m, o }); },
            close: () => { isOpen = false; drawerCalls.push({ action: 'close' }); },
        },
    };
    ctx.window = ctx;
    vm.runInNewContext(switchFnMatch[0], ctx);

    for (const alias of ['overlay', 'cards_hub', 'cards']) {
        ctx.reelsInspectorSwitch(alias);
        assert.equal(ctx._reelsInspectorActiveTab, 'scroll', `Alias '${alias}' must resolve to 'scroll'`);
        assert.equal(panes['inspector-tab-overlay'].style.display, '', `Alias '${alias}' must show #inspector-tab-overlay`);
        assert.equal(subSubtitles.style.display, 'flex', `Alias '${alias}' must show subtitles subbar`);
        assert.equal(viewModes[viewModes.length - 1], 'unified', `Alias '${alias}' must put overlayPanel into unified mode`);
        assert.equal(drawerCalls[drawerCalls.length - 1].m, 'card', `Alias '${alias}' must route drawer to card filter inside unified scroll drawer`);
    }

    ctx.reelsInspectorSwitch('scroll');
    assert.equal(ctx._reelsInspectorActiveTab, 'scroll');
    assert.equal(viewModes[viewModes.length - 1], 'unified');
    assert.equal(drawerCalls[drawerCalls.length - 1].m, 'scroll');
});

test('v4.9.18: ReelsOverlayPanel unified mode keeps scroll, xiaohua cards, prayer cards, masks, and media in one shared list & toolbar', () => {
    const panelSrc = fs.readFileSync(path.join(ROOT, 'src/reels-overlay-panel.js'), 'utf8');
    assert.ok(panelSrc.includes("id=\"rop-unified-library-actions\""), 'Unified banner actions container must exist');
    assert.ok(panelSrc.includes("id=\"rop-unified-open-drawer-btn\""), 'Unified drawer shortcut button must exist');
    assert.ok(panelSrc.includes("id=\"rop-unified-open-scroll-gallery-btn\""), 'Unified scroll gallery shortcut button must exist');
    assert.ok(panelSrc.includes("id=\"rop-unified-open-card-gallery-btn\""), 'Unified card gallery shortcut button must exist');
    assert.ok(panelSrc.includes("bannerTitle.textContent = '📜 滚动字幕 · 卡片与小话';"), 'Unified banner title must reflect merged workbench');
    assert.ok(
        panelSrc.includes("window.ReelsEffectDrawer?.getMode?.() === 'card' || window.ReelsEffectDrawer?.getMode?.() === 'scroll'"),
        'Saving or deleting a card template must also refresh Side Preview Library when in unified scroll mode'
    );

    const managedMatch = panelSrc.match(/_isManagedOverlay\(ov\)[\s\S]*?\r?\n    \}\r?\n\r?\n    _isOverlayInView\(ov, mode = this\._viewMode\)[\s\S]*?\r?\n    \}/);
    assert.ok(managedMatch, '_isManagedOverlay and _isOverlayInView must exist');
    const helperCtx = {};
    vm.runInNewContext(`class MockPanel { ${managedMatch[0]} } this.MockPanel = MockPanel;`, helperCtx);
    const mp = new helperCtx.MockPanel();
    for (const t of ['scroll', 'textcard', 'text', 'solid_mask', 'image', 'video', 'gif']) {
        assert.equal(mp._isOverlayInView({ id: t, type: t }, 'unified'), true, `Unified mode must include ${t}`);
    }
    for (const excluded of [{ type: 'decor' }, { type: 'sticker' }, { type: 'intro_countdown' }, { type: 'textcard', is_phone_cta: true }]) {
        assert.equal(mp._isOverlayInView(excluded, 'unified'), false, `Unified mode must exclude ${JSON.stringify(excluded)}`);
    }
});

test('v4.9.18: ReelsEffectDrawer merges Scroll + Card/Xiaohua presets into unified scroll library and aliases open("card")', () => {
    const drawerSrc = fs.readFileSync(path.join(ROOT, 'src/reels-effect-drawer.js'), 'utf8');
    assert.ok(drawerSrc.includes("scroll: '📜 滚动 · 卡片与小话'"), 'Drawer header label must show unified 滚动 · 卡片与小话');
    assert.ok(drawerSrc.includes("['card_all', `🃏 卡片与小话"), 'Unified scroll drawer must expose merged Card & Xiaohua chip row');
    assert.ok(drawerSrc.includes("['card_xiaohua', `💬 小话"), 'Unified scroll drawer must expose Xiaohua sub-chip');
    assert.ok(drawerSrc.includes("id=\"red-scroll-open-card-win-btn\""), 'Unified scroll drawer toolbar must expose 🃏 卡片大窗 button');
    assert.ok(drawerSrc.includes("id=\"red-scroll-add-xh-btn\""), 'Unified scroll drawer toolbar must expose 💬 +小话 quick-add button');
    assert.ok(drawerSrc.includes('_appendCardPresetCards('), 'Card rendering helper must be shared cleanly inside drawer');

    // Execute controller open('card') / setMode('card') / _isCardScrollCat() logic in isolated VM
    const ctx = {
        window: {},
        document: {
            body: { contains: () => false, appendChild: () => {} },
            getElementById: () => null,
            createElement: () => ({
                style: {},
                dataset: {},
                classList: { add: () => {}, remove: () => {}, toggle: () => {} },
                setAttribute: () => {},
                querySelector: () => null,
                querySelectorAll: () => [],
                appendChild: () => {},
                addEventListener: () => {},
            }),
            createDocumentFragment: () => ({ appendChild: () => {} }),
        },
        localStorage: { getItem: () => null, setItem: () => {} },
        requestAnimationFrame: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
    };
    ctx.window = ctx;
    vm.runInNewContext(drawerSrc, ctx);
    const d = ctx.ReelsEffectDrawer;

    d.open('card', { skipTabSwitch: true });
    assert.equal(d.getMode(), 'scroll', 'open("card") must normalize drawer mode to unified "scroll"');
    assert.equal(d._scrollCat, 'card_all', 'open("card") must pre-select card_all chip');
    assert.equal(d._isCardScrollCat(), true, '_isCardScrollCat() must be true for card_all');

    // Calling toggle('card') while open on card_all must close cleanly
    d.toggle('card', { skipTabSwitch: true });
    assert.equal(d.isOpen(), false, 'toggle("card") while open on card category must close drawer');

    // Opening 'scroll' with scrollCat='all' switches back to scroll presets cleanly
    d.open('scroll', { scrollCat: 'all', skipTabSwitch: true });
    assert.equal(d.getMode(), 'scroll');
    assert.equal(d._isCardScrollCat(), false);

    // Calling toggle('card') while open on scroll presets switches to card_all without closing
    d.toggle('card', { skipTabSwitch: true });
    assert.equal(d.isOpen(), true);
    assert.equal(d._scrollCat, 'card_all');
});

test('v4.9.18: Version consistency (>= 4.9.18) across package.json, package-lock.json, and src/index.html', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');

    const parseVer = (v) => String(v || '').split('.').map(n => parseInt(n, 10) || 0);
    const cmp = (a, b) => {
        const pa = parseVer(a), pb = parseVer(b);
        for (let i = 0; i < 3; i++) {
            if (pa[i] !== pb[i]) return pa[i] - pb[i];
        }
        return 0;
    };
    assert.ok(cmp(pkg.version, '4.9.18') >= 0, `package.json version must be >= 4.9.18, got ${pkg.version}`);
    assert.equal(lock.version, pkg.version, 'package-lock.json root version must match package.json');
    assert.equal(lock.packages?.['']?.version, pkg.version, 'package-lock.json packages[""] version must match package.json');
    assert.ok(html.includes(`>v${pkg.version}<`), `src/index.html must display v${pkg.version}`);
});
