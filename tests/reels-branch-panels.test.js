'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const branchMod = require('../src/reels-branch-panels');

test('💬 小话视频 and 🙏 Reels branch tabs, preview toggles & batch-table columns are cleanly unmounted while keeping 🖼️ 覆层 and archived preset engine intact', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.html'), 'utf8');
    const batchReelsSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'batch-reels.js'), 'utf8');
    const previewV2Src = fs.readFileSync(path.join(__dirname, '..', 'src', 'reels-preview-v2.js'), 'utf8');
    const ovPanelSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'reels-overlay-panel.js'), 'utf8');
    const batchTableSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'reels-batch-table.js'), 'utf8');

    assert.ok(html.includes(`data-tab="overlay"`), 'Original 🖼️ 覆层 tab must remain');
    assert.ok(!html.includes(`data-tab="xiaohua"`), '💬 小话视频 tab must be unmounted from top inspector bar');
    assert.ok(!html.includes(`data-tab="prayer"`), '🙏 Reels tab must be unmounted from top inspector bar');
    assert.ok(!html.includes(`id="reels-xiaohua-toggle"`), '#reels-xiaohua-toggle must be removed from preview bar');
    assert.ok(!html.includes(`id="reels-prayer-toggle"`), '#reels-prayer-toggle must be removed from preview bar');
    assert.ok(!/<input[^>]*data-role="xiaohua"/i.test(previewV2Src), 'PreviewV2 xiaohua toggle must be removed');
    assert.ok(!/<input[^>]*data-role="prayer"/i.test(previewV2Src), 'PreviewV2 prayer toggle must be removed');

    // Archived branch layers remain strictly suppressed in preview/export & hidden from 🖼️ 覆层 list
    assert.ok(
        batchReelsSrc.includes(`if (ov._branch_kind === 'xiaohua') return !ov.disabled && Boolean(showXiaohua);`) &&
        batchReelsSrc.includes(`if (ov._branch_kind === 'reels_prayer') return !ov.disabled && Boolean(showPrayer);`),
        '_getTaskRenderOverlays must keep branch overlays gated off'
    );
    assert.ok(
        ovPanelSrc.includes(`ov._branch_kind !== 'xiaohua' && ov._branch_kind !== 'reels_prayer'`),
        'ReelsOverlayPanel._refreshList must keep archived branch overlays hidden from 🖼️ 覆层 list'
    );

    // Batch Table headers, cells & scene presets no longer render the 4 archived branch columns
    for (const removedToken of [
        '<th class="rbt-col-xiaohua-body',
        '<th class="rbt-col-prayer-title',
        '<th class="rbt-col-prayer-body',
        '<th class="rbt-col-prayer-footer',
        '<td class="rbt-col-xiaohua-body',
        '<td class="rbt-col-prayer-body',
        `name: '💬 小话视频'`,
        `name: '🙏 Reels祷告卡'`,
    ]) {
        assert.ok(!batchTableSrc.includes(removedToken), `reels-batch-table.js must not render removed branch column/preset: ${removedToken}`);
    }
});

test('Branch 1 (💬 小话视频) default preset reproduces inline-joined cream pill + deep red God keyword highlight & preserves per-task text on template swap', () => {
    const presetNames = Object.keys(branchMod.BUILTIN_XIAOHUA_PRESETS);
    assert.ok(presetNames.length >= 6, `Expected >= 6 built-in Xiaohua presets, got ${presetNames.length}`);

    const defaultPreset = branchMod.BUILTIN_XIAOHUA_PRESETS['01-FB爆款同款_奶油紧贴连体框+关键词深红'];
    assert.ok(defaultPreset, 'Default FB screenshot-matched Xiaohua preset must exist');
    assert.equal(defaultPreset._branch_kind, 'xiaohua');
    assert.equal(defaultPreset.type, 'textcard');
    assert.equal(defaultPreset.card_enabled, false);
    assert.equal(defaultPreset.body_bg_enabled, true);
    assert.equal(defaultPreset.body_bg_mode, 'inline-joined');
    assert.equal(defaultPreset.body_bg_color, '#EFECE6');
    assert.equal(defaultPreset.body_color, '#111111');
    assert.ok(defaultPreset.body_text.includes('God is protecting you'), 'Default sample text should match screenshot');
    assert.ok(
        Array.isArray(defaultPreset.auto_color_rules) &&
        defaultPreset.auto_color_rules[0].color === '#8B1A1A' &&
        defaultPreset.auto_color_rules[0].keywords.includes('God'),
        'Default preset must highlight "God" in deep crimson #8B1A1A'
    );

    // Template swap across tasks MUST preserve each task's individual quote text
    const taskOverlay = {
        id: 'ov_custom_1',
        type: 'textcard',
        _branch_kind: 'xiaohua',
        title_text: '',
        body_text: 'Custom quote for Task #2.\nGod never fails. Amen.',
        footer_text: '',
        body_bg_color: '#EFECE6',
        body_color: '#111111',
    };
    const darkPreset = branchMod.BUILTIN_XIAOHUA_PRESETS['03-暗夜黑透连体胶囊_纯白字+金黄重点词'];
    branchMod._applyTemplateStylePreservingText(taskOverlay, darkPreset);
    assert.equal(taskOverlay.id, 'ov_custom_1');
    assert.equal(taskOverlay.body_text, 'Custom quote for Task #2.\nGod never fails. Amen.', 'Existing quote text must never be overwritten when applying a visual template');
    assert.equal(taskOverlay.body_bg_color, '#111318', 'Visual style must update to dark capsule');
    assert.equal(taskOverlay.body_color, '#FFFFFF', 'Text color must update to white');
});

test('Branch 2 (🙏 Reels) preset catalog inherits pure Title+Body prayer cards while strictly excluding scrolling subtitles (kept in 🖼️ 覆层)', () => {
    const sandbox = { window: {} };
    sandbox.globalThis = sandbox;
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'reels-presets-init.js'), 'utf8'), sandbox);
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'reels-branch-panels.js'), 'utf8'), sandbox);

    const groupPresets = sandbox.REELS_BUILTIN_OVERLAY_GROUP_PRESETS || sandbox.window.REELS_BUILTIN_OVERLAY_GROUP_PRESETS;
    assert.ok(groupPresets && Object.keys(groupPresets).length > 20, 'Legacy REELS_BUILTIN_OVERLAY_GROUP_PRESETS in 🖼️ 覆层 must remain intact');

    // Verify scrolling presets still exist in BUILTIN_OVERLAY_GROUP_PRESETS for 🖼️ 覆层
    const scrollGroupEntries = Object.entries(groupPresets).filter(([, layers]) => Array.isArray(layers) && layers.some(l => l && l.type === 'scroll'));
    assert.ok(scrollGroupEntries.length > 0, 'Scrolling subtitle presets must remain intact in BUILTIN_OVERLAY_GROUP_PRESETS');

    // Verify ReelsPrayerCardPanel excludes all scrolling presets and keeps only pure Title+Body textcards
    const PrayerCls = sandbox.window.ReelsPrayerCardPanel || sandbox.ReelsPrayerCardPanel;
    const panelProto = PrayerCls.prototype;
    const allPrayerPresets = panelProto.getAllPresets.call({});
    const prayerKeys = Object.keys(allPrayerPresets);
    assert.ok(prayerKeys.length >= 15, `Expected >= 15 pure Title+Body prayer card presets, got ${prayerKeys.length}`);

    for (const [scrollName] of scrollGroupEntries) {
        assert.equal(
            Object.prototype.hasOwnProperty.call(allPrayerPresets, `📦 ${scrollName}`),
            false,
            `Scrolling preset "${scrollName}" must NOT leak into 🙏 Reels prayer card catalog`
        );
    }

    for (const [name, spec] of Object.entries(allPrayerPresets)) {
        assert.equal(spec.type, 'textcard', `Preset "${name}" in 🙏 Reels must be a textcard`);
        assert.equal(spec._branch_kind, 'reels_prayer');
    }

    // Applying a Prayer Card template preserves each task's Title, Body & Footer
    const prayerOv = {
        id: 'ov_prayer_7',
        type: 'textcard',
        _branch_kind: 'reels_prayer',
        title_text: 'MY EVENING PRAYER',
        body_text: 'Lord, watch over our home tonight. Amen.',
        footer_text: 'Share in faith',
    };
    const parchmentSpec = branchMod.BUILTIN_REELS_PRAYER_PRESETS['🙏 03-圣经羊皮宣纸金框_古典衬线祷告卡'];
    branchMod._applyTemplateStylePreservingText(prayerOv, parchmentSpec);
    assert.equal(prayerOv.title_text, 'MY EVENING PRAYER');
    assert.equal(prayerOv.body_text, 'Lord, watch over our home tonight. Amen.');
    assert.equal(prayerOv.footer_text, 'Share in faith');
    assert.equal(prayerOv.card_color, '#F7EEDB');
    assert.equal(prayerOv.title_font_family, 'Cinzel');
});

test('ReelsOverlay renders Xiaohua inline-joined cream pill with deep red God keyword highlight on Canvas', () => {
    const fillCalls = [];
    const mockCtx = {
        font: '700 58px sans-serif',
        fillStyle: '#000',
        strokeStyle: '#000',
        globalAlpha: 1,
        textAlign: 'left',
        textBaseline: 'alphabetic',
        letterSpacing: '0px',
        save() {},
        restore() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        arcTo() {},
        quadraticCurveTo() {},
        bezierCurveTo() {},
        rect() {},
        roundRect() {},
        fill() {},
        stroke() {},
        clip() {},
        translate() {},
        rotate() {},
        scale() {},
        setLineDash() {},
        clearRect() {},
        createLinearGradient: () => ({ addColorStop() {} }),
        measureText: (txt) => ({
            width: String(txt || '').length * 24,
            actualBoundingBoxAscent: 42,
            actualBoundingBoxDescent: 12,
        }),
        fillText(text, x, y) {
            fillCalls.push({ text: String(text), fillStyle: String(this.fillStyle), x, y });
        },
        strokeText() {},
    };

    const sandbox = {
        window: {},
        document: {
            createElement: () => ({ width: 1080, height: 1920, getContext: () => mockCtx }),
        },
    };
    sandbox.globalThis = sandbox;
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'reels-rich-text.js'), 'utf8'), sandbox);
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'reels-overlay.js'), 'utf8'), sandbox);

    const ReelsOverlay = sandbox.ReelsOverlay || sandbox.window.ReelsOverlay;
    const spec = JSON.parse(JSON.stringify(branchMod.BUILTIN_XIAOHUA_PRESETS['01-FB爆款同款_奶油紧贴连体框+关键词深红']));
    const ov = ReelsOverlay.createTextCardOverlay(spec);
    ov.auto_color_rules = spec.auto_color_rules;
    ov.auto_color_targets = spec.auto_color_targets;

    ReelsOverlay.drawOverlay(mockCtx, ov, 1.0, 1080, 1920);

    const godDraw = fillCalls.find(c => c.text.includes('God'));
    assert.ok(godDraw, `Expected "God" chunk to be drawn, got: ${JSON.stringify(fillCalls.map(c => c.text))}`);
    assert.equal(godDraw.fillStyle.toUpperCase(), '#8B1A1A', 'Keyword "God" must render in deep crimson #8B1A1A');

    const bodyDraw = fillCalls.find(c => c.text.includes('Death') || c.text.includes('protecting'));
    assert.ok(bodyDraw, 'Surrounding sentence chunks must be drawn');
    assert.equal(bodyDraw.fillStyle.toUpperCase(), '#111111', 'Non-keyword text must render in #111111');
});
