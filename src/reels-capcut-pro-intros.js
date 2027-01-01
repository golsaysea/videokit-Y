// ═══════════════════════════════════════════════════════════════════════════
// 🎬 VideoKit 剪映风爆款高级开场引擎 (reels-capcut-pro-intros.js)
// 10 款零卡通感、电影级光学与生活 UI 交互开场 (intro_layout='capcut_pro_motion'):
//   1. capcut_01_focus_zoom_blur      — 呼吸对焦 · 模糊渐变清晰推镜
//   2. capcut_02_cinema_letterbox     — 电影宽银幕黑边退散 + 暖光复苏
//   3. capcut_03_beat_zoom_flash      — 重低音卡点三连急推闪帧
//   4. capcut_04_split3_assemble      — 三分屏错位滑入拼合开场
//   5. capcut_05_ios_notification     — 顶部毛玻璃 · 重要祝福通知弹窗
//   6. capcut_06_dslr_viewfinder      — 相机取景框 · 绿框合焦 + 咔嚓快门
//   7. capcut_07_voice_wave_bar       — 半透明毛玻璃语音消息波纹条
//   8. capcut_08_knockout_zoom_through— 巨型镂空大字「穿字而入」开场
//   9. capcut_09_volumetric_sunbeam   — 真实丁达尔圣光斜扫 + 镜头暖漏光
//  10. capcut_10_whip_swirl_zoom      — 动态模糊甩镜旋入开场
// ═══════════════════════════════════════════════════════════════════════════
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    }
    if (root && typeof root === 'object') {
        root.ReelsCapcutProIntros = api;
        root.CAPCUT_PRO_INTRO_PRESETS = api.CAPCUT_PRO_INTRO_PRESETS;
        root.drawCapcutProIntroOverlay = api.drawCapcutProIntroOverlay;
    }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
    'use strict';

    // ── Non-linear CapCut-grade Easing Curves ──
    function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function seg(p, a, b) { return b > a ? clamp01((p - a) / (b - a)) : (p >= b ? 1 : 0); }
    function easeOutCubic(t) { const x = clamp01(t); return 1 - Math.pow(1 - x, 3); }
    function easeOutQuart(t) { const x = clamp01(t); return 1 - Math.pow(1 - x, 4); }
    function easeOutExpo(t) { const x = clamp01(t); return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x); }
    function easeInOutCubic(t) { const x = clamp01(t); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
    function easeInExpo(t) { const x = clamp01(t); return x <= 0 ? 0 : Math.pow(2, 10 * (x - 1)); }
    function easeOutBack(t, s = 1.70158) {
        const x = clamp01(t);
        return 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
    }
    function hash1(n) {
        const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
        return s - Math.floor(s);
    }

    // ── Offscreen Reusable Buffers (Safe in Browser/Electron, Graceful No-Op in Headless Node) ──
    let _snapCvs = null;
    let _maskCvs = null;
    let _glassCvs = null;

    function _ensureOffscreen(slot, w, h) {
        if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
        const tw = Math.max(1, Math.round(w));
        const th = Math.max(1, Math.round(h));
        let cvs = slot === 'snap' ? _snapCvs : (slot === 'mask' ? _maskCvs : _glassCvs);
        if (!cvs) {
            cvs = document.createElement('canvas');
            if (slot === 'snap') _snapCvs = cvs;
            else if (slot === 'mask') _maskCvs = cvs;
            else _glassCvs = cvs;
        }
        if (cvs.width !== tw || cvs.height !== th) {
            cvs.width = tw;
            cvs.height = th;
        }
        return cvs;
    }

    /**
     * Capture the already-rendered underlying live video frame off ctx.canvas.
     * Works transparently for both live preview (V1/V2), thumbnail canvases, and Electron WYSIWYG export!
     */
    function _captureLiveFrame(ctx, w, h) {
        const src = ctx && ctx.canvas;
        if (!src || !(src.width > 0) || !(src.height > 0)) return null;
        const buf = _ensureOffscreen('snap', src.width, src.height);
        if (!buf) return null;
        const bctx = buf.getContext && buf.getContext('2d');
        if (!bctx) return null;
        try {
            bctx.setTransform(1, 0, 0, 1, 0, 0);
            bctx.clearRect(0, 0, buf.width, buf.height);
            bctx.drawImage(src, 0, 0);
            return { canvas: buf, srcW: src.width, srcH: src.height, scaleX: src.width / w, scaleY: src.height / h };
        } catch (_) {
            return null;
        }
    }

    function _drawRoundRect(ctx, x, y, w, h, r) {
        const rr = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(x, y, w, h, rr);
        } else {
            ctx.moveTo(x + rr, y);
            ctx.lineTo(x + w - rr, y);
            ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
            ctx.lineTo(x + w, y + h - rr);
            ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
            ctx.lineTo(x + rr, y + h);
            ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
            ctx.lineTo(x, y + rr);
            ctx.quadraticCurveTo(x, y, x + rr, y);
            ctx.closePath();
        }
    }

    function _drawSpark4(ctx, x, y, r, color, alpha, rot = 0) {
        if (!(r > 0.4) || alpha <= 0.01) return;
        ctx.save();
        ctx.globalAlpha = (ctx.globalAlpha ?? 1) * clamp01(alpha);
        ctx.translate(x, y);
        if (rot) ctx.rotate(rot);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0);
        ctx.quadraticCurveTo(r * 0.14, r * 0.14, 0, r);
        ctx.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0);
        ctx.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    function _wrapLines(ctx, text, maxW, maxLines = 2) {
        const clean = String(text || '').trim();
        if (!clean) return [];
        const hasSpaces = /\s/.test(clean);
        const tokens = hasSpaces ? clean.split(/\s+/) : Array.from(clean);
        const lines = [];
        let cur = '';
        for (let i = 0; i < tokens.length; i++) {
            const tok = tokens[i];
            const next = cur ? (hasSpaces ? `${cur} ${tok}` : `${cur}${tok}`) : tok;
            const mw = typeof ctx.measureText === 'function' ? ctx.measureText(next).width : next.length * 22;
            if (mw <= maxW || !cur) {
                cur = next;
            } else {
                lines.push(cur);
                cur = tok;
                if (lines.length >= maxLines - 1) break;
            }
        }
        if (cur && lines.length < maxLines) lines.push(cur);
        return lines;
    }

    function _setSafeFilter(ctx, filterStr) {
        try {
            if ('filter' in ctx) ctx.filter = filterStr || 'none';
        } catch (_) {}
    }

    // ═══════════════════════════════════════════════════════════════════════
    // 10 款剪映风爆款开场预设清单 (CAPCUT_PRO_INTRO_PRESETS)
    // ═══════════════════════════════════════════════════════════════════════
    const RAW_CAPCUT_INTROS = [
        [
            'capcut_15_prayer_cream_flash',
            '🌅 暖奶油柔光白闪开场 · 祈祷祝福温柔渐入 (FB同款)',
            'FB 1.2万赞祈祷同款开场：温柔暖奶油柔光轻闪渐散，伴随晨光香槟微芒，衔接左上角花体标题与正片丝滑过渡',
            'prayer_cream_flash',
            '#FFFDF5', '#FDE68A', 1.15, 'warm_piano_strings_atonement',
            '', '', '',
        ],
        [
            'capcut_01_focus_zoom_blur',
            '🎥 呼吸对焦 · 模糊渐清推镜',
            '剪映王牌电影开场：柔焦散景缓慢推近并清脆对焦拉清，零卡通感百搭实拍',
            'focus_zoom_blur',
            '#FDE68A', '#FFFFFF', 1.8, 'prism_glass_shimmer',
            '', '', '',
        ],
        [
            'capcut_02_cinema_letterbox',
            '🎬 电影宽银幕黑边退散 + 暖光复苏',
            '2.39:1 上下电影宽银幕黑边丝滑推开，画面同步冷调转暖亮，大片质感拉满',
            'cinema_letterbox',
            '#0B0F17', '#FDE047', 2.4, 'warm_piano_strings_atonement',
            'A SPECIAL MESSAGE', 'HOLD ON TO FAITH', '',
        ],
        [
            'capcut_03_beat_zoom_flash',
            '⚡ 重低音卡点三连急推闪帧',
            '剪映口播爆款钩子：踩鼓点三段式弹性急推缩放 + 暖金微闪帧，第一秒锁死眼球',
            'beat_zoom_flash',
            '#FACC15', '#FFFFFF', 1.4, 'viral_hook_punch',
            '', '', '',
        ],
        [
            'capcut_04_split3_assemble',
            '🎞️ 三分屏错位滑入拼合开场',
            '剪映网红高阶模板：实拍画面切分三层错位滑入、瞬间金光严丝合缝拼回全屏',
            'split3_assemble',
            '#0F172A', '#FDE047', 1.7, 'impact_whip_whoosh',
            '', '', '',
        ],
        [
            'capcut_05_ios_notification',
            '📱 顶部毛玻璃 · 重要祝福通知弹窗',
            '逼真 iOS 锁屏毛玻璃通知卡片从顶部弹落，支持自定义标题与正文，停留率神技',
            'ios_notification',
            '#F59E0B', '#FFFFFF', 2.8, 'winter_crystal_bells',
            "Today's Blessing", "Don't scroll past this — God has a message for you.", 'now',
        ],
        [
            'capcut_06_dslr_viewfinder',
            '📸 相机取景框 · 绿框合焦 + 咔嚓快门',
            '单反/DV 真实取景 HUD + 绿框 AF 合焦 + 柔和白闪快门定格，记录温情瞬间',
            'dslr_viewfinder',
            '#22C55E', '#FFFFFF', 2.2, 'impact_camera_flash_shutter',
            'DEC 2026', 'REC', '4K 30FPS',
        ],
        [
            'capcut_07_voice_wave_bar',
            '🎙️ 半透明毛玻璃语音消息波纹条',
            '苹果风毛玻璃语音条浮现画面中央，28 根实时跳动声波条，沉浸感极强',
            'voice_wave_bar',
            '#FDE047', '#FFFFFF', 2.6, 'morning_sheer_harp',
            'VOICE MESSAGE', 'Listen closely · A blessing for you', '0:45',
        ],
        [
            'capcut_08_knockout_zoom_through',
            '🔤 巨型镂空大字「穿字而入」开场',
            '剪映片头天花板：大字字孔直透背后实时视频，随后急速放大 18 倍穿字直入全屏',
            'knockout_zoom_through',
            '#0A0E18', '#FDE047', 2.2, 'impact_riser_slam',
            'A SPECIAL', 'BLESSING', '',
        ],
        [
            'capcut_09_volumetric_sunbeam',
            '☀️ 真实丁达尔圣光斜扫 + 暖漏光',
            '滤色真实暖金斜射圣光束 + 光学暖漏光 + 浮尘光粒缓缓唤醒画面，神圣治愈',
            'volumetric_sunbeam',
            '#FDE68A', '#F59E0B', 2.4, 'sacred_angelic_choir',
            '', '', '',
        ],
        [
            'capcut_10_whip_swirl_zoom',
            '🌀 动态模糊甩镜旋入开场',
            '剪映丝滑曲线运镜：带光学动态残影与 15° 微旋急速推入弹性回弹，节奏感极佳',
            'whip_swirl_zoom',
            '#FDE047', '#FFFFFF', 1.35, 'impact_whip_whoosh',
            '', '', '',
        ],
        [
            'capcut_11_bw_rise_2027_odometer',
            '🎬 2026→2027 黑白升彩扫幕+滚轮翻页 (IG同款)',
            'IG爆款跨年开场：实拍画面黑白自下而上水平扫幕唤醒彩色，同步 365/365 GOODBYE 2026 滚轮翻页为 001/365 WELCOME 2027',
            'bw_rise_2027_odometer',
            '#0B0F17', '#FFFFFF', 4.5, 'warm_piano_strings_atonement',
            '', '', '',
        ],
        [
            'capcut_12_bw_to_color_rise',
            '🎨 黑白升彩 · 底部上推扫幕变色 (纯画面无字)',
            '纯画面零文字变色开场：实拍画面先呈高级电影黑白，水平扫幕线自下而上平滑推进恢复鲜艳真彩，百搭所有视频',
            'bw_to_color_rise',
            '#111827', '#38BDF8', 3.2, 'prism_glass_shimmer',
            '', '', '',
        ],
        [
            'capcut_13_bw_to_color_bloom',
            '🎨 黑白渐彩 · 全屏柔和复苏 (纯画面无字)',
            '纯画面零文字渐彩开场：整屏由高对比黑白柔和渐变为鲜艳彩色，高级电影感氛围拉满',
            'bw_to_color_bloom',
            '#0F172A', '#FDE68A', 2.8, 'warm_piano_strings_atonement',
            '', '', '',
        ],
        [
            'capcut_14_cinema_slit_peel',
            '🎬 电影细缝双开 · 上下黑幕丝滑展开 (IG同款)',
            'IG极简大片开场：纯黑画幅先露出一道居中细缝预览正文，随后上下黑幕向两侧丝滑拉开至全屏',
            'cinema_slit_peel',
            '#000000', '#FFFFFF', 3.4, 'warm_piano_strings_atonement',
            '', '', '',
        ],
    ];

    const CAPCUT_PRO_INTRO_PRESETS = {};
    for (const [id, name, tag, variant, c1, c2, dur, audioId, topTxt, centerTxt, botTxt] of RAW_CAPCUT_INTROS) {
        CAPCUT_PRO_INTRO_PRESETS[id] = {
            id,
            name,
            tag,
            intro_style: id,
            intro_name: name,
            intro_desc: tag,
            intro_category: 'capcut_pro',
            intro_layout: 'capcut_pro_motion',
            intro_capcut_variant: variant,
            intro_transparent_bg: true,
            intro_backdrop_scrim: 0,
            intro_is_new: true,
            duration: dur,
            intro_duration: dur,
            intro_delay_body: false,
            intro_curtain_theme: 'midnight_star',
            intro_curtain_style: variant,
            intro_color1: c1,
            intro_color2: c2,
            intro_tail_color: c2,
            intro_top_text: topTxt,
            intro_center_mode: 'fixed',
            intro_center_text: centerTxt,
            intro_bottom_text: botTxt,
            intro_top_color: '#FFFFFF',
            intro_center_color: c2,
            intro_bottom_color: 'rgba(255,255,255,0.85)',
            intro_top_font_family: 'Montserrat',
            intro_center_font_family: 'Montserrat',
            intro_bottom_font_family: 'Montserrat',
            intro_snow_enabled: false,
            intro_audio_preset: audioId,
            intro_audio_volume: 82,
        };
    }

    function _drawTrackedText(ctx, text, x, y, tracking, align = 'left') {
        const str = String(text || '');
        if (!str) return 0;
        const chars = Array.from(str);
        if (!tracking || chars.length <= 1 || typeof ctx.measureText !== 'function') {
            ctx.textAlign = align;
            ctx.fillText(str, x, y);
            return typeof ctx.measureText === 'function' ? ctx.measureText(str).width : chars.length * 16;
        }
        const widths = chars.map(ch => ctx.measureText(ch).width);
        const totalW = widths.reduce((a, b) => a + b, 0) + tracking * (chars.length - 1);
        let cursorX = align === 'center' ? (x - totalW * 0.5) : (align === 'right' ? (x - totalW) : x);
        ctx.textAlign = 'left';
        for (let i = 0; i < chars.length; i++) {
            ctx.fillText(chars[i], cursorX, y);
            cursorX += widths[i] + tracking;
        }
        return totalW;
    }

    /**
     * Exact IG DhF_5mpNcrU 2026 -> 2027 odometer graphic:
     *   365/365 GOODBYE   ->  001/365 WELCOME
     *        2 0 2 [6->7]
     *   [THANK YOU FOR EVERYTHING] -> THE STORY CONTINUES
     */
    function _draw2026To2027OdometerGraphic(ctx, cx, cy, scalePx, p, opts = {}) {
        const u = Math.max(0.15, scalePx / 1080);
        // Roll starts gently from start (0.04) and locks cleanly into 2027 around p=0.72
        const rollP = easeInOutCubic(seg(p, 0.04, 0.72));
        // Clean sequential fade-out then fade-in (zero ghost text overlap at midpoint!)
        const oldCopyAlpha = 1 - easeInOutCubic(seg(p, 0.65, 0.72));
        const newCopyAlpha = easeInOutCubic(seg(p, 0.73, 0.81));

        const fromYear = String(opts.fromYear || '2026').trim() || '2026';
        const toYear = String(opts.toYear || '2027').trim() || '2027';
        let sharedPrefix = '202';
        let oldDigit = '6';
        let newDigit = '7';
        if (fromYear.length === toYear.length && fromYear.length >= 2) {
            let k = 0;
            while (k < fromYear.length - 1 && fromYear[k] === toYear[k]) k++;
            sharedPrefix = fromYear.slice(0, k) || '202';
            oldDigit = fromYear.slice(k) || '6';
            newDigit = toYear.slice(k) || '7';
        }

        const customTop = String(opts.topText || '').trim();
        const customBot = String(opts.bottomText || '').trim();
        const topBefore = customTop || '365/365   GOODBYE';
        const topAfter = customTop || '001/365   WELCOME';
        const botBefore = customBot || 'THANK YOU FOR EVERYTHING';
        const botAfter = customBot || 'THE STORY CONTINUES';

        const digitSize = 228 * u;
        const digitScaleX = 0.82;
        const digitScaleY = 1.08;
        const topFontSize = 36 * u;
        const botBeforeSize = 18 * u;
        const botAfterSize = 26 * u;

        ctx.save();
        ctx.translate(cx, cy);

        // Measure 202 and rolling digit in condensed space so alignment matches IG frame 1:1
        ctx.font = `900 ${digitSize}px "Impact","Oswald","Arial Narrow","Arial Black",sans-serif`;
        const prefixRawW = (typeof ctx.measureText === 'function' ? ctx.measureText(sharedPrefix).width : sharedPrefix.length * digitSize * 0.56);
        const digitRawW = (typeof ctx.measureText === 'function' ? Math.max(ctx.measureText(oldDigit).width, ctx.measureText(newDigit).width) : digitSize * 0.56);
        const prefixW = prefixRawW * digitScaleX;
        const digitW = digitRawW * digitScaleX;
        const digitGap = 10 * u;
        const totalW = prefixW + digitGap + digitW;
        const leftX = -totalW * 0.5;
        const digitCenterX = leftX + prefixW + digitGap + digitW * 0.5;
        const digitBaselineY = 0;
        const rollStepY = digitSize * digitScaleY * 0.94;

        // 1. Top Caption: "365/365  G O O D B Y E" -> "001/365  W E L C O M E"
        const topY = -digitSize * digitScaleY * 0.58;
        const drawTopCaption = (label, alpha) => {
            if (alpha <= 0.01) return;
            ctx.save();
            ctx.globalAlpha = (ctx.globalAlpha ?? 1) * clamp01(alpha);
            ctx.translate(leftX + 4 * u, topY);
            ctx.scale(0.84, 1.05);
            ctx.font = `800 ${topFontSize}px "Oswald","Impact","Arial Narrow","Montserrat",sans-serif`;
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#FFFFFF';
            ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
            ctx.shadowBlur = 10 * u;
            ctx.shadowOffsetY = 2 * u;
            const parts = label.split(/\s{2,}/);
            if (parts.length >= 2) {
                const w1 = _drawTrackedText(ctx, parts[0], 0, 0, 1.5 * u, 'left');
                _drawTrackedText(ctx, parts.slice(1).join(' '), w1 + 26 * u, 0, 7.5 * u, 'left');
            } else {
                _drawTrackedText(ctx, label, 0, 0, 4 * u, 'left');
            }
            ctx.restore();
        };
        drawTopCaption(topBefore, oldCopyAlpha);
        drawTopCaption(topAfter, newCopyAlpha);

        // 2. Giant Condensed White Prefix ("202")
        ctx.save();
        ctx.translate(leftX, digitBaselineY);
        ctx.scale(digitScaleX, digitScaleY);
        ctx.font = `900 ${digitSize}px "Impact","Oswald","Arial Narrow","Arial Black",sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.30)';
        ctx.shadowBlur = 14 * u;
        ctx.shadowOffsetY = 4 * u;
        ctx.fillText(sharedPrefix, 0, 0);
        ctx.restore();

        // 3. Rolling Old Digit ("6" in obsidian matte black rising upward & fading out)
        const oldAlpha = clamp01(1 - seg(p, 0.52, 0.78));
        if (oldAlpha > 0.01) {
            const oldY = digitBaselineY - rollP * rollStepY;
            ctx.save();
            ctx.globalAlpha = (ctx.globalAlpha ?? 1) * oldAlpha;
            ctx.translate(digitCenterX, oldY);
            ctx.scale(digitScaleX, digitScaleY);
            ctx.font = `900 ${digitSize}px "Impact","Oswald","Arial Narrow","Arial Black",sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#070709';
            ctx.fillText(oldDigit, 0, 0);
            ctx.restore();
        }

        // 4. Rolling New Digit ("7" in pure white gliding up from directly beneath "6" into alignment!)
        const newY = digitBaselineY + (1 - rollP) * rollStepY;
        ctx.save();
        ctx.translate(digitCenterX, newY);
        ctx.scale(digitScaleX, digitScaleY);
        ctx.font = `900 ${digitSize}px "Impact","Oswald","Arial Narrow","Arial Black",sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
        ctx.shadowBlur = 14 * u;
        ctx.shadowOffsetY = 4 * u;
        ctx.fillText(newDigit, 0, 0);
        ctx.restore();

        // 5. Bottom Caption: Dark charcoal bar "THANK YOU FOR EVERYTHING" -> clean pure white "THE STORY CONTINUES"
        const botY = digitSize * digitScaleY * 0.56;
        if (oldCopyAlpha > 0.01) {
            const barW = Math.max(prefixW * 0.98, 220 * u);
            const barH = 30 * u;
            const barX = leftX + (prefixW - barW) * 0.5;
            ctx.save();
            ctx.globalAlpha = (ctx.globalAlpha ?? 1) * clamp01(oldCopyAlpha);
            ctx.fillStyle = 'rgba(14, 18, 24, 0.86)';
            ctx.fillRect(barX, botY - barH * 0.5, barW, barH);
            ctx.font = `700 ${botBeforeSize}px "Montserrat","Segoe UI","Arial",sans-serif`;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
            ctx.textBaseline = 'middle';
            _drawTrackedText(ctx, botBefore, barX + barW * 0.5, botY + 0.5 * u, 1.4 * u, 'center');
            ctx.restore();
        }
        if (newCopyAlpha > 0.01) {
            ctx.save();
            ctx.globalAlpha = (ctx.globalAlpha ?? 1) * clamp01(newCopyAlpha);
            ctx.font = `700 ${botAfterSize}px "Montserrat","Segoe UI","Arial",sans-serif`;
            ctx.fillStyle = '#FFFFFF';
            ctx.textBaseline = 'middle';
            ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
            ctx.shadowBlur = 10 * u;
            ctx.shadowOffsetY = 2 * u;
            _drawTrackedText(ctx, botAfter, leftX + 4 * u, botY + 2 * u, 2.0 * u, 'left');
            ctx.restore();
        }

        ctx.restore();
    }

    function _drawBwToColorVerticalWipe(ctx, W, H, wipeP, masterAlpha) {
        const wipeY = H * (1 - clamp01(wipeP));
        if (wipeY <= 0.5) return wipeY;
        const snap = _captureLiveFrame(ctx, W, H);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W, wipeY);
        ctx.clip();
        if (snap) {
            _setSafeFilter(ctx, 'grayscale(100%) contrast(1.06) brightness(0.92)');
            ctx.drawImage(snap.canvas, 0, 0, snap.srcW, snap.srcH, 0, 0, W, H);
            _setSafeFilter(ctx, 'none');
        } else {
            // Headless / mock canvas fallback
            ctx.fillStyle = `rgba(18, 22, 28, ${(0.52 * masterAlpha).toFixed(3)})`;
            ctx.fillRect(0, 0, W, wipeY);
        }
        ctx.restore();

        // Subtle crisp optical transition hairline while sweeping across the frame
        if (wipeP > 0.01 && wipeP < 0.99) {
            ctx.save();
            ctx.globalAlpha = masterAlpha * 0.24 * Math.sin(clamp01(wipeP) * Math.PI);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, wipeY - 1, W, 2);
            ctx.restore();
        }
        return wipeY;
    }

    // ═══════════════════════════════════════════════════════════════════════
    // 14 款剪映 & IG 爆款开场实时渲染引擎 (drawCapcutProIntroOverlay)
    // ═══════════════════════════════════════════════════════════════════════
    function drawCapcutProIntroOverlay(ctx, ov, currentTime, start, end, dur, rawElapsed, isSnapshotPausedAtZero, baseOpacity, unitScale, canvasW, canvasH) {
        if (!ctx || !ov) return;
        const W = canvasW || 1080;
        const H = canvasH || 1920;
        const u = W / 1080;
        const safeDur = Math.max(0.5, Number(dur) || 2.0);
        const variant = String(ov.intro_capcut_variant || ov.intro_curtain_style || 'focus_zoom_blur');

        // When thumbnail / paused at 0s, pick the single most photogenic hero progress per effect!
        const heroSnapP = {
            focus_zoom_blur: 0.34,
            cinema_letterbox: 0.32,
            beat_zoom_flash: 0.34,
            split3_assemble: 0.34,
            ios_notification: 0.45,
            dslr_viewfinder: 0.50,
            voice_wave_bar: 0.46,
            knockout_zoom_through: 0.28,
            volumetric_sunbeam: 0.46,
            whip_swirl_zoom: 0.24,
            bw_rise_2027_odometer: 0.56,
            bw_to_color_rise: 0.52,
            bw_to_color_bloom: 0.42,
            cinema_slit_peel: 0.22,
            prayer_cream_flash: 0.24,
        };
        const p = isSnapshotPausedAtZero
            ? (heroSnapP[variant] ?? 0.36)
            : clamp01((Number(rawElapsed) || 0) / safeDur);

        if (!isSnapshotPausedAtZero && p >= 0.999) return;

        const c1 = ov.intro_color1 || '#FDE047';
        const c2 = ov.intro_color2 || '#FFFFFF';
        const topText = String(ov.intro_top_text ?? '').trim();
        const centerText = String(ov.intro_center_text ?? '').trim();
        const botText = String(ov.intro_bottom_text ?? '').trim();
        const masterAlpha = clamp01(baseOpacity ?? 1);

        ctx.save();
        ctx.globalAlpha = masterAlpha;

        switch (variant) {
            // ───────────────────────────────────────────────────────────────
            // 1. 🎥 呼吸对焦 · 模糊渐变清晰推镜 (Blur-to-Sharp Focus In)
            // ───────────────────────────────────────────────────────────────
            case 'focus_zoom_blur': {
                const focusP = easeOutQuart(seg(p, 0.0, 0.76));
                const settleP = easeOutCubic(seg(p, 0.0, 0.92));
                const blurPx = (1 - focusP) * 24 * u;
                const zoom = lerp(1.18, 1.0, settleP);
                const bright = lerp(0.74, 1.0, easeOutCubic(seg(p, 0.0, 0.68)));
                const snap = _captureLiveFrame(ctx, W, H);

                if (snap && (blurPx > 0.25 || zoom > 1.002 || bright < 0.995)) {
                    ctx.save();
                    ctx.translate(W * 0.5, H * 0.5);
                    ctx.scale(zoom, zoom);
                    ctx.translate(-W * 0.5, -H * 0.5);
                    const devBlur = Math.max(0, blurPx * (snap.scaleX || 1));
                    _setSafeFilter(ctx, `blur(${devBlur.toFixed(1)}px) brightness(${bright.toFixed(3)})`);
                    ctx.drawImage(snap.canvas, 0, 0, snap.srcW, snap.srcH, 0, 0, W, H);
                    _setSafeFilter(ctx, 'none');
                    ctx.restore();
                } else {
                    // Fallback subtle atmospheric veil for headless / no-canvas test
                    ctx.fillStyle = `rgba(12, 18, 34, ${((1 - focusP) * 0.42).toFixed(3)})`;
                    ctx.fillRect(0, 0, W, H);
                }

                // Soft out-of-focus warm cinema bokeh orbs fading out cleanly as lens locks focus
                const bokehAlpha = (1 - easeOutCubic(seg(p, 0.15, 0.85))) * 0.65;
                if (bokehAlpha > 0.01 && typeof ctx.createRadialGradient === 'function') {
                    ctx.save();
                    ctx.globalCompositeOperation = 'screen';
                    const orbs = [
                        [0.18, 0.24, 150, 'rgba(254, 240, 138, 0.45)'],
                        [0.84, 0.30, 180, 'rgba(253, 186, 116, 0.38)'],
                        [0.24, 0.72, 160, 'rgba(255, 255, 255, 0.32)'],
                        [0.78, 0.68, 140, 'rgba(254, 240, 138, 0.40)'],
                        [0.52, 0.42, 220, 'rgba(254, 249, 195, 0.26)'],
                    ];
                    for (let i = 0; i < orbs.length; i++) {
                        const [ox, oy, orad, col] = orbs[i];
                        const r = orad * u * (1.2 - focusP * 0.45);
                        const x = ox * W + Math.sin(p * 3 + i * 1.7) * 24 * u;
                        const y = oy * H + Math.cos(p * 2.5 + i * 1.3) * 18 * u;
                        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
                        g.addColorStop(0, col);
                        g.addColorStop(0.65, col.replace(/[\d.]+\)$/, '0.12)'));
                        g.addColorStop(1, 'rgba(255,255,255,0)');
                        ctx.globalAlpha = masterAlpha * bokehAlpha;
                        ctx.fillStyle = g;
                        ctx.beginPath();
                        ctx.arc(x, y, r, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.restore();
                }

                // Subtle lens focus lock ring briefly snapping sharp at p=0.45..0.82
                const lockIn = seg(p, 0.35, 0.56);
                const lockOut = 1 - seg(p, 0.68, 0.90);
                const ringA = Math.min(lockIn, lockOut) * 0.42;
                if (ringA > 0.01) {
                    const rad = lerp(220, 165, easeOutCubic(lockIn)) * u;
                    ctx.save();
                    ctx.globalAlpha = masterAlpha * ringA;
                    ctx.strokeStyle = '#FFFFFF';
                    ctx.lineWidth = 2.5 * u;
                    const gap = 0.35;
                    for (let k = 0; k < 4; k++) {
                        const a0 = k * (Math.PI / 2) + gap;
                        const a1 = (k + 1) * (Math.PI / 2) - gap;
                        ctx.beginPath();
                        ctx.arc(W * 0.5, H * 0.5, rad, a0, a1);
                        ctx.stroke();
                    }
                    ctx.restore();
                }

                // Optional minimal custom title if user fills intro_center_text
                if (centerText) {
                    const tA = Math.min(easeOutCubic(seg(p, 0.05, 0.25)), 1 - easeInOutCubic(seg(p, 0.65, 0.92)));
                    if (tA > 0.01) {
                        ctx.save();
                        ctx.globalAlpha = masterAlpha * tA;
                        ctx.fillStyle = '#FFFFFF';
                        ctx.font = `600 ${Math.round(52 * u)}px "Montserrat", "Microsoft YaHei", sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.shadowColor = 'rgba(0,0,0,0.65)';
                        ctx.shadowBlur = 18 * u;
                        ctx.fillText(centerText, W * 0.5, H * 0.5);
                        ctx.restore();
                    }
                }
                break;
            }

            // ───────────────────────────────────────────────────────────────
            // 2. 🎬 电影宽银幕黑边退散 + 暖光复苏 (Cinema Letterbox Reveal)
            // ───────────────────────────────────────────────────────────────
            case 'cinema_letterbox': {
                const openP = easeInOutCubic(seg(p, 0.46, 0.96));
                const warmP = easeOutCubic(seg(p, 0.25, 0.92));
                const pushZoom = lerp(1.07, 1.0, easeOutCubic(p));
                const snap = _captureLiveFrame(ctx, W, H);

                if (snap) {
                    const sat = lerp(0.45, 1.04, warmP);
                    const br = lerp(0.76, 1.0, warmP);
                    ctx.save();
                    ctx.translate(W * 0.5, H * 0.5);
                    ctx.scale(pushZoom, pushZoom);
                    ctx.translate(-W * 0.5, -H * 0.5);
                    _setSafeFilter(ctx, `saturate(${sat.toFixed(2)}) brightness(${br.toFixed(2)})`);
                    ctx.drawImage(snap.canvas, 0, 0, snap.srcW, snap.srcH, 0, 0, W, H);
                    _setSafeFilter(ctx, 'none');
                    ctx.restore();
                }

                // Subtle warm golden recovery wash as bars open
                const warmGlow = Math.sin(seg(p, 0.35, 0.95) * Math.PI) * 0.24;
                if (warmGlow > 0.01 && typeof ctx.createRadialGradient === 'function') {
                    ctx.save();
                    ctx.globalCompositeOperation = 'screen';
                    const wg = ctx.createRadialGradient(W * 0.5, H * 0.48, 0, W * 0.5, H * 0.48, W * 0.8);
                    wg.addColorStop(0, `rgba(253, 224, 71, ${warmGlow.toFixed(3)})`);
                    wg.addColorStop(1, 'rgba(253, 224, 71, 0)');
                    ctx.fillStyle = wg;
                    ctx.fillRect(0, 0, W, H);
                    ctx.restore();
                }

                // 2.39:1 matte cinema black bars sliding smoothly off top & bottom
                const barMaxH = H * 0.235;
                const barH = barMaxH * (1 - openP);
                if (barH > 0.5) {
                    ctx.save();
                    ctx.fillStyle = '#07090E';
                    ctx.fillRect(0, 0, W, barH);
                    ctx.fillRect(0, H - barH, W, barH);

                    // Razor-thin warm gold cinema hairline edges
                    const lineA = (1 - openP) * 0.55;
                    ctx.fillStyle = `rgba(253, 224, 71, ${lineA.toFixed(3)})`;
                    ctx.fillRect(0, barH - 2 * u, W, 2 * u);
                    ctx.fillRect(0, H - barH, W, 2 * u);
                    ctx.restore();
                }

                // Minimalist Film-Director Title centered cleanly while letterboxed
                const txtIn = easeOutCubic(seg(p, 0.04, 0.24));
                const txtOut = 1 - easeInOutCubic(seg(p, 0.50, 0.78));
                const txtA = Math.min(txtIn, txtOut);
                if (txtA > 0.01 && (topText || centerText)) {
                    ctx.save();
                    ctx.globalAlpha = masterAlpha * txtA;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
                    ctx.shadowBlur = 22 * u;

                    const riseY = (1 - txtIn) * 18 * u;
                    if (topText) {
                        ctx.fillStyle = c2 || '#FDE047';
                        ctx.font = `600 ${Math.round(28 * u)}px "Montserrat", "Microsoft YaHei", sans-serif`;
                        const spacedTop = topText.split('').join(' ');
                        ctx.fillText(spacedTop, W * 0.5, H * 0.455 + riseY);
                    }
                    if (centerText) {
                        ctx.fillStyle = '#FFFFFF';
                        ctx.font = `800 ${Math.round(64 * u)}px "Playfair Display", "Montserrat", "Microsoft YaHei", serif`;
                        ctx.fillText(centerText, W * 0.5, H * 0.515 + riseY);
                    }
                    // Subtle ornamental divider line
                    const lineW = lerp(40, 220, txtIn) * u;
                    ctx.fillStyle = 'rgba(253, 224, 71, 0.78)';
                    ctx.fillRect(W * 0.5 - lineW * 0.5, H * 0.558 + riseY, lineW, 2.5 * u);
                    ctx.restore();
                }
                break;
            }

            // ───────────────────────────────────────────────────────────────
            // 3. ⚡ 重低音卡点三连急推闪帧 (Beat Zoom & Flash Ramp)
            // ───────────────────────────────────────────────────────────────
            case 'beat_zoom_flash': {
                // 3 crisp rhythmic beat steps at p = 0.00, 0.30, 0.60
                let zoom = 1.0, flashA = 0, shakeX = 0, shakeY = 0, chromaShift = 0;
                if (p < 0.30) {
                    const b = seg(p, 0.0, 0.30);
                    zoom = lerp(1.38, 1.24, easeOutExpo(b));
                    flashA = Math.pow(1 - b, 2.6) * 0.62;
                    chromaShift = Math.pow(1 - b, 2.2) * 14 * u;
                    shakeX = Math.sin(b * 28) * (1 - b) * 10 * u;
                    shakeY = Math.cos(b * 22) * (1 - b) * 7 * u;
                } else if (p < 0.60) {
                    const b = seg(p, 0.30, 0.60);
                    zoom = lerp(1.24, 1.11, easeOutExpo(b));
                    flashA = Math.pow(1 - b, 2.8) * 0.48;
                    chromaShift = Math.pow(1 - b, 2.4) * 10 * u;
                    shakeX = -Math.sin(b * 26) * (1 - b) * 8 * u;
                    shakeY = Math.cos(b * 20) * (1 - b) * 6 * u;
                } else {
                    const b = seg(p, 0.60, 1.00);
                    zoom = lerp(1.11, 1.00, easeOutBack(b, 1.15));
                    flashA = Math.pow(1 - b, 3.0) * 0.42;
                    chromaShift = Math.pow(1 - b, 2.6) * 6 * u;
                }

                const snap = _captureLiveFrame(ctx, W, H);
                if (snap) {
                    ctx.save();
                    ctx.translate(W * 0.5 + shakeX, H * 0.5 + shakeY);
                    ctx.scale(zoom, zoom);
                    ctx.translate(-W * 0.5, -H * 0.5);
                    ctx.drawImage(snap.canvas, 0, 0, snap.srcW, snap.srcH, 0, 0, W, H);
                    // Subtle optical chromatic speed echo on impact peaks
                    if (chromaShift > 1.2) {
                        ctx.globalCompositeOperation = 'screen';
                        ctx.globalAlpha = masterAlpha * 0.22;
                        ctx.drawImage(snap.canvas, 0, 0, snap.srcW, snap.srcH, chromaShift, 0, W, H);
                        ctx.drawImage(snap.canvas, 0, 0, snap.srcW, snap.srcH, -chromaShift, 0, W, H);
                    }
                    ctx.restore();
                }

                // Warm cinema exposure flash & edge speed vignette on each beat hit
                if (flashA > 0.01) {
                    ctx.save();
                    ctx.globalCompositeOperation = 'screen';
                    const fg = typeof ctx.createRadialGradient === 'function'
                        ? (() => {
                            const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, H * 0.65);
                            g.addColorStop(0, `rgba(255, 252, 240, ${flashA.toFixed(3)})`);
                            g.addColorStop(0.6, `rgba(253, 224, 71, ${(flashA * 0.45).toFixed(3)})`);
                            g.addColorStop(1, 'rgba(253, 224, 71, 0)');
                            return g;
                        })()
                        : `rgba(255, 250, 230, ${flashA.toFixed(3)})`;
                    ctx.fillStyle = fg;
                    ctx.fillRect(0, 0, W, H);
                    ctx.restore();
                }

                // Dynamic outer beat vignette pulse
                const vigA = (1 - easeOutCubic(p)) * 0.42;
                if (vigA > 0.01 && typeof ctx.createRadialGradient === 'function') {
                    ctx.save();
                    const vg = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.28, W * 0.5, H * 0.5, H * 0.64);
                    vg.addColorStop(0, 'rgba(0,0,0,0)');
                    vg.addColorStop(1, `rgba(0,0,0,${vigA.toFixed(3)})`);
                    ctx.fillStyle = vg;
                    ctx.fillRect(0, 0, W, H);
                    ctx.restore();
                }
                break;
            }

            // ───────────────────────────────────────────────────────────────
            // 4. 🎞️ 三分屏错位滑入拼合开场 (3-Panel Split Slide-In)
            // ───────────────────────────────────────────────────────────────
            case 'split3_assemble': {
                const snap = _captureLiveFrame(ctx, W, H);
                const assembleDone = seg(p, 0.56, 0.78);
                const gapH = lerp(10 * u, 0, easeOutCubic(assembleDone));
                const bandH = H / 3;

                // Clean sleek cinema slate background behind sliding panels
                const bgFade = 1 - easeOutCubic(seg(p, 0.54, 0.76));
                if (bgFade > 0.01) {
                    ctx.fillStyle = `rgba(9, 13, 24, ${bgFade.toFixed(3)})`;
                    ctx.fillRect(0, 0, W, H);
                }

                const dirs = [-1, 1, -1];
                const delays = [0.0, 0.09, 0.18];
                for (let i = 0; i < 3; i++) {
                    const bp = easeOutExpo(seg(p, delays[i], delays[i] + 0.46));
                    const slideX = dirs[i] * (1 - bp) * W * 1.04;
                    const y0 = i * bandH + (i > 0 ? gapH * 0.5 : 0);
                    const bh = bandH - (i === 1 ? gapH : gapH * 0.5);

                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(0, y0, W, bh);
                    ctx.clip();

                    if (snap) {
                        const sy = (y0 / H) * snap.srcH;
                        const sh = (bh / H) * snap.srcH;
                        ctx.drawImage(snap.canvas, 0, sy, snap.srcW, sh, slideX, y0, W, bh);
                    } else {
                        ctx.fillStyle = i === 1 ? '#1E293B' : '#131C31';
                        ctx.fillRect(slideX, y0, W, bh);
                    }

                    // Crisp thin golden edge highlight on leading border while sliding
                    const edgeA = (1 - assembleDone) * 0.72;
                    if (edgeA > 0.02) {
                        ctx.fillStyle = `rgba(253, 224, 71, ${edgeA.toFixed(3)})`;
                        if (i > 0) ctx.fillRect(0, y0, W, 2.5 * u);
                        if (i < 2) ctx.fillRect(0, y0 + bh - 2.5 * u, W, 2.5 * u);
                    }
                    ctx.restore();
                }

                // Crisp horizontal seam fusion light flash when panels lock into full screen!
                const fuseP = seg(p, 0.54, 0.88);
                if (fuseP > 0 && fuseP < 1) {
                    const fa = Math.sin(fuseP * Math.PI) * 0.85;
                    ctx.save();
                    ctx.globalCompositeOperation = 'screen';
                    for (const sy of [bandH, bandH * 2]) {
                        const gx = lerp(-W * 0.2, W * 1.2, easeOutCubic(fuseP));
                        const g = typeof ctx.createRadialGradient === 'function'
                            ? (() => {
                                const rg = ctx.createRadialGradient(gx, sy, 0, gx, sy, W * 0.42);
                                rg.addColorStop(0, `rgba(255, 255, 255, ${fa.toFixed(3)})`);
                                rg.addColorStop(0.4, `rgba(253, 224, 71, ${(fa * 0.55).toFixed(3)})`);
                                rg.addColorStop(1, 'rgba(253, 224, 71, 0)');
                                return rg;
                            })()
                            : `rgba(253, 224, 71, ${fa.toFixed(3)})`;
                        ctx.fillStyle = g;
                        ctx.fillRect(0, sy - 22 * u, W, 44 * u);
                    }
                    ctx.restore();
                }
                break;
            }

            // ───────────────────────────────────────────────────────────────
            // 5. 📱 顶部毛玻璃 · 重要祝福通知弹窗 (iOS Notification Drop)
            // ───────────────────────────────────────────────────────────────
            case 'ios_notification': {
                const dropP = easeOutBack(seg(p, 0.0, 0.22), 1.35);
                const exitP = easeInOutCubic(seg(p, 0.78, 0.98));
                const cardW = W * 0.88;
                const cardH = 228 * u;
                const cardX = (W - cardW) * 0.5;
                const restY = 128 * u;
                const cardY = lerp(-cardH - 40 * u, restY, dropP) - exitP * (cardH + 190 * u);
                const cardA = clamp01(seg(p, 0.0, 0.12)) * (1 - seg(p, 0.84, 0.98));
                const radius = 44 * u;

                if (cardA > 0.01) {
                    const snap = _captureLiveFrame(ctx, W, H);
                    ctx.save();
                    ctx.globalAlpha = masterAlpha * cardA;

                    // Ambient iOS floating drop shadow
                    ctx.save();
                    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
                    ctx.shadowBlur = 42 * u;
                    ctx.shadowOffsetY = 16 * u;
                    _drawRoundRect(ctx, cardX, cardY, cardW, cardH, radius);
                    ctx.fillStyle = 'rgba(20, 24, 36, 0.55)';
                    ctx.fill();
                    ctx.restore();

                    // Genuine real-video frosted glass backdrop clipped inside pill!
                    ctx.save();
                    _drawRoundRect(ctx, cardX, cardY, cardW, cardH, radius);
                    ctx.clip();
                    if (snap) {
                        const devBlur = Math.max(1.5, 24 * u * (snap.scaleX || 1));
                        _setSafeFilter(ctx, `blur(${devBlur.toFixed(1)}px) saturate(1.45) brightness(0.76)`);
                        ctx.drawImage(snap.canvas, 0, 0, snap.srcW, snap.srcH, 0, 0, W, H);
                        _setSafeFilter(ctx, 'none');
                    }
                    // Translucent frosted overlay tint
                    const glassGrad = typeof ctx.createLinearGradient === 'function'
                        ? (() => {
                            const g = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
                            g.addColorStop(0, 'rgba(38, 44, 62, 0.76)');
                            g.addColorStop(1, 'rgba(18, 22, 34, 0.84)');
                            return g;
                        })()
                        : 'rgba(26, 32, 48, 0.82)';
                    ctx.fillStyle = glassGrad;
                    ctx.fillRect(cardX, cardY, cardW, cardH);

                    // Subtle diagonal glass specular sheen gliding across pill
                    const sheenP = seg(p, 0.18, 0.62);
                    if (sheenP > 0 && sheenP < 1) {
                        const sx = lerp(cardX - cardW * 0.4, cardX + cardW * 1.2, sheenP);
                        ctx.fillStyle = `rgba(255, 255, 255, ${(Math.sin(sheenP * Math.PI) * 0.14).toFixed(3)})`;
                        ctx.beginPath();
                        ctx.moveTo(sx, cardY);
                        ctx.lineTo(sx + 120 * u, cardY);
                        ctx.lineTo(sx + 40 * u, cardY + cardH);
                        ctx.lineTo(sx - 80 * u, cardY + cardH);
                        ctx.closePath();
                        ctx.fill();
                    }
                    ctx.restore();

                    // Crisp iOS specular glass hairline border
                    _drawRoundRect(ctx, cardX, cardY, cardW, cardH, radius);
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
                    ctx.lineWidth = 2 * u;
                    ctx.stroke();

                    // Left App Icon Badge (warm gold gradient squircle + radiant star)
                    const icoS = 104 * u;
                    const icoX = cardX + 34 * u;
                    const icoY = cardY + (cardH - icoS) * 0.5;
                    ctx.save();
                    _drawRoundRect(ctx, icoX, icoY, icoS, icoS, 26 * u);
                    const icoG = typeof ctx.createLinearGradient === 'function'
                        ? (() => {
                            const g = ctx.createLinearGradient(icoX, icoY, icoX + icoS, icoY + icoS);
                            g.addColorStop(0, '#FDE047');
                            g.addColorStop(0.55, c1 || '#F59E0B');
                            g.addColorStop(1, '#B45309');
                            return g;
                        })()
                        : (c1 || '#F59E0B');
                    ctx.fillStyle = icoG;
                    ctx.fill();
                    ctx.restore();
                    _drawSpark4(ctx, icoX + icoS * 0.5, icoY + icoS * 0.5, icoS * 0.34, '#FFFFFF', 0.96, p * 0.6);
                    _drawSpark4(ctx, icoX + icoS * 0.74, icoY + icoS * 0.28, icoS * 0.12, '#FEF9C3', 0.9);

                    // Notification Title, Timestamp & Message Text
                    const txtX = icoX + icoS + 28 * u;
                    const maxTxtW = cardX + cardW - txtX - 38 * u;
                    const appTitle = topText || "Today's Blessing";
                    const timeLbl = botText || 'now';
                    const bodyMsg = centerText || "Don't scroll past this — God has a message for you.";

                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'top';
                    ctx.fillStyle = '#FFFFFF';
                    ctx.font = `700 ${Math.round(34 * u)}px "Montserrat", "Microsoft YaHei", sans-serif`;
                    ctx.fillText(appTitle, txtX, cardY + 34 * u, maxTxtW - 95 * u);

                    ctx.textAlign = 'right';
                    ctx.fillStyle = 'rgba(203, 213, 225, 0.80)';
                    ctx.font = `500 ${Math.round(26 * u)}px "Montserrat", "Microsoft YaHei", sans-serif`;
                    ctx.fillText(timeLbl, cardX + cardW - 36 * u, cardY + 38 * u);

                    ctx.textAlign = 'left';
                    ctx.fillStyle = 'rgba(241, 245, 249, 0.94)';
                    ctx.font = `500 ${Math.round(31 * u)}px "Montserrat", "Microsoft YaHei", sans-serif`;
                    const lines = _wrapLines(ctx, bodyMsg, maxTxtW, 2);
                    for (let li = 0; li < lines.length; li++) {
                        ctx.fillText(lines[li], txtX, cardY + 90 * u + li * 42 * u, maxTxtW);
                    }
                    ctx.restore();
                }
                break;
            }

            // ───────────────────────────────────────────────────────────────
            // 6. 📸 相机取景框 · 绿框合焦 + 咔嚓快门 (DSLR / DV Viewfinder)
            // ───────────────────────────────────────────────────────────────
            case 'dslr_viewfinder': {
                const snap = _captureLiveFrame(ctx, W, H);
                // Realistic dual-step lens autofocus hunt -> razor lock at p=0.44!
                let blurPx = 0;
                if (p < 0.24) blurPx = lerp(10, 3.5, easeOutCubic(seg(p, 0, 0.24))) * u;
                else if (p < 0.44) blurPx = lerp(5.0, 0, easeOutQuart(seg(p, 0.24, 0.44))) * u;
                const shutterMicroZoom = p >= 0.58 ? lerp(1.035, 1.0, easeOutCubic(seg(p, 0.58, 0.85))) : 1.0;

                if (snap && (blurPx > 0.2 || shutterMicroZoom > 1.001)) {
                    ctx.save();
                    ctx.translate(W * 0.5, H * 0.5);
                    ctx.scale(shutterMicroZoom, shutterMicroZoom);
                    ctx.translate(-W * 0.5, -H * 0.5);
                    const devBlur = blurPx * (snap.scaleX || 1);
                    _setSafeFilter(ctx, devBlur > 0.2 ? `blur(${devBlur.toFixed(1)}px)` : 'none');
                    ctx.drawImage(snap.canvas, 0, 0, snap.srcW, snap.srcH, 0, 0, W, H);
                    _setSafeFilter(ctx, 'none');
                    ctx.restore();
                }

                const hudFade = 1 - easeInOutCubic(seg(p, 0.76, 0.98));
                if (hudFade > 0.01) {
                    ctx.save();
                    ctx.globalAlpha = masterAlpha * hudFade;
                    const pad = 56 * u;
                    const brk = 68 * u;
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
                    ctx.lineWidth = 4 * u;
                    ctx.lineCap = 'square';
                    // 4 crisp viewfinder corners
                    const corners = [
                        [pad, pad + brk, pad, pad, pad + brk, pad],
                        [W - pad - brk, pad, W - pad, pad, W - pad, pad + brk],
                        [pad, H - pad - brk, pad, H - pad, pad + brk, H - pad],
                        [W - pad - brk, H - pad, W - pad, H - pad, W - pad, H - pad - brk],
                    ];
                    for (const [x1, y1, x2, y2, x3, y3] of corners) {
                        ctx.beginPath();
                        ctx.moveTo(x1, y1);
                        ctx.lineTo(x2, y2);
                        ctx.lineTo(x3, y3);
                        ctx.stroke();
                    }

                    // Top-Left blinking red ● REC badge
                    const recBlink = isSnapshotPausedAtZero || Math.sin(p * 18) > -0.25;
                    if (recBlink) {
                        ctx.fillStyle = '#EF4444';
                        ctx.beginPath();
                        ctx.arc(pad + 34 * u, pad + 44 * u, 13 * u, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.fillStyle = '#FFFFFF';
                    ctx.font = `700 ${Math.round(30 * u)}px monospace`;
                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'middle';
                    const recLabel = centerText || 'REC';
                    const frameNum = String(Math.floor(p * 30)).padStart(2, '0');
                    ctx.fillText(`${recLabel}  00:00:01:${frameNum}`, pad + 62 * u, pad + 45 * u);

                    // Top-Right Battery + 4K badge
                    ctx.textAlign = 'right';
                    ctx.font = `600 ${Math.round(26 * u)}px monospace`;
                    ctx.fillStyle = 'rgba(255,255,255,0.88)';
                    ctx.fillText(botText || '4K 30FPS', W - pad - 86 * u, pad + 45 * u);
                    // Mini battery icon
                    const bx = W - pad - 68 * u, by = pad + 32 * u;
                    ctx.strokeStyle = '#FFFFFF';
                    ctx.lineWidth = 2.5 * u;
                    ctx.strokeRect(bx, by, 44 * u, 24 * u);
                    ctx.fillStyle = '#22C55E';
                    ctx.fillRect(bx + 4 * u, by + 4 * u, 30 * u, 16 * u);
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillRect(bx + 44 * u, by + 7 * u, 5 * u, 10 * u);

                    // Center AF Focus Square (White hunting -> Crisp Emerald Green AF LOCK!)
                    const isLocked = p >= 0.42;
                    const afScale = isLocked ? 0.90 : lerp(1.16, 0.96, seg(p, 0, 0.42));
                    const afS = 210 * u * afScale;
                    const afX = W * 0.5 - afS * 0.5;
                    const afY = H * 0.46 - afS * 0.5;
                    const afCol = isLocked ? (c1 || '#22C55E') : 'rgba(255, 255, 255, 0.86)';
                    ctx.strokeStyle = afCol;
                    ctx.lineWidth = (isLocked ? 5 : 3.5) * u;
                    const afLeg = 44 * u;
                    const afPts = [
                        [afX, afY + afLeg, afX, afY, afX + afLeg, afY],
                        [afX + afS - afLeg, afY, afX + afS, afY, afX + afS, afY + afLeg],
                        [afX, afY + afS - afLeg, afX, afY + afS, afX + afLeg, afY + afS],
                        [afX + afS - afLeg, afY + afS, afX + afS, afY + afS, afX + afS, afY + afS - afLeg],
                    ];
                    for (const [x1, y1, x2, y2, x3, y3] of afPts) {
                        ctx.beginPath();
                        ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3);
                        ctx.stroke();
                    }
                    // Center crosshair tick
                    ctx.beginPath();
                    ctx.moveTo(W * 0.5 - 14 * u, H * 0.46); ctx.lineTo(W * 0.5 + 14 * u, H * 0.46);
                    ctx.moveTo(W * 0.5, H * 0.46 - 14 * u); ctx.lineTo(W * 0.5, H * 0.46 + 14 * u);
                    ctx.stroke();

                    if (isLocked) {
                        ctx.fillStyle = afCol;
                        ctx.font = `700 ${Math.round(24 * u)}px monospace`;
                        ctx.textAlign = 'center';
                        ctx.fillText('● AF-S LOCK', W * 0.5, afY + afS + 32 * u);
                    }

                    // Bottom exposure bar + date stamp
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
                    ctx.font = `600 ${Math.round(26 * u)}px monospace`;
                    ctx.textAlign = 'left';
                    ctx.fillText('ISO 400   f/1.8   1/125', pad + 24 * u, H - pad - 42 * u);
                    ctx.textAlign = 'right';
                    ctx.fillStyle = '#FDE047';
                    ctx.fillText(topText || 'DEC 2026', W - pad - 24 * u, H - pad - 42 * u);
                    ctx.restore();
                }

                // Mechanical Shutter Flash right at p = 0.56..0.72!
                const flashP = seg(p, 0.56, 0.74);
                if (flashP > 0 && flashP < 1) {
                    const fa = Math.pow(Math.sin(flashP * Math.PI), 0.75) * 0.82;
                    ctx.fillStyle = `rgba(255, 255, 255, ${fa.toFixed(3)})`;
                    ctx.fillRect(0, 0, W, H);
                }
                break;
            }

            // ───────────────────────────────────────────────────────────────
            // 7. 🎙️ 半透明毛玻璃语音消息波纹条 (Voice Message Wave Bar)
            // ───────────────────────────────────────────────────────────────
            case 'voice_wave_bar': {
                const inP = easeOutBack(seg(p, 0.0, 0.22), 1.3);
                const outP = easeInOutCubic(seg(p, 0.78, 0.98));
                const cardA = clamp01(seg(p, 0.0, 0.14)) * (1 - outP);
                const sc = lerp(0.84, 1.0, inP) * lerp(1.0, 0.92, outP);

                if (cardA > 0.01) {
                    const pillW = W * 0.84;
                    const pillH = 224 * u;
                    const pillX = (W - pillW) * 0.5;
                    const pillY = H * 0.41;
                    const rad = 52 * u;
                    const snap = _captureLiveFrame(ctx, W, H);

                    ctx.save();
                    ctx.globalAlpha = masterAlpha * cardA;
                    ctx.translate(W * 0.5, pillY + pillH * 0.5);
                    ctx.scale(sc, sc);
                    ctx.translate(-W * 0.5, -(pillY + pillH * 0.5));

                    // Drop shadow
                    ctx.save();
                    ctx.shadowColor = 'rgba(0,0,0,0.45)';
                    ctx.shadowBlur = 44 * u;
                    ctx.shadowOffsetY = 18 * u;
                    _drawRoundRect(ctx, pillX, pillY, pillW, pillH, rad);
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
                    ctx.fill();
                    ctx.restore();

                    // Real blurred video backdrop inside glass pill
                    ctx.save();
                    _drawRoundRect(ctx, pillX, pillY, pillW, pillH, rad);
                    ctx.clip();
                    if (snap) {
                        const devBlur = Math.max(1.5, 24 * u * (snap.scaleX || 1));
                        _setSafeFilter(ctx, `blur(${devBlur.toFixed(1)}px) saturate(1.35) brightness(0.68)`);
                        ctx.drawImage(snap.canvas, 0, 0, snap.srcW, snap.srcH, 0, 0, W, H);
                        _setSafeFilter(ctx, 'none');
                    }
                    ctx.fillStyle = 'rgba(18, 26, 44, 0.76)';
                    ctx.fillRect(pillX, pillY, pillW, pillH);
                    ctx.restore();

                    // Specular glass border
                    _drawRoundRect(ctx, pillX, pillY, pillW, pillH, rad);
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
                    ctx.lineWidth = 2.2 * u;
                    ctx.stroke();

                    // Left glowing play circle button with soft pulsing ring
                    const btnR = 48 * u;
                    const btnCx = pillX + 82 * u;
                    const btnCy = pillY + pillH * 0.5;
                    const pulse = 0.5 + 0.5 * Math.sin(p * 14);
                    ctx.save();
                    ctx.strokeStyle = `rgba(253, 224, 71, ${(0.22 + 0.35 * pulse).toFixed(3)})`;
                    ctx.lineWidth = 4 * u;
                    ctx.beginPath();
                    ctx.arc(btnCx, btnCy, btnR + (6 + pulse * 10) * u, 0, Math.PI * 2);
                    ctx.stroke();

                    ctx.fillStyle = c1 || '#FDE047';
                    ctx.beginPath();
                    ctx.arc(btnCx, btnCy, btnR, 0, Math.PI * 2);
                    ctx.fill();
                    // Play triangle icon
                    ctx.fillStyle = '#0F172A';
                    ctx.beginPath();
                    ctx.moveTo(btnCx - 12 * u, btnCy - 18 * u);
                    ctx.lineTo(btnCx + 22 * u, btnCy);
                    ctx.lineTo(btnCx - 12 * u, btnCy + 18 * u);
                    ctx.closePath();
                    ctx.fill();
                    ctx.restore();

                    // Top micro label + Right timer
                    const waveX = btnCx + btnR + 30 * u;
                    const waveW = pillX + pillW - waveX - 42 * u;
                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'top';
                    ctx.fillStyle = c1 || '#FDE047';
                    ctx.font = `700 ${Math.round(22 * u)}px "Montserrat", "Microsoft YaHei", sans-serif`;
                    ctx.fillText(topText || 'VOICE MESSAGE', waveX, pillY + 26 * u);

                    ctx.textAlign = 'right';
                    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
                    ctx.font = `600 ${Math.round(24 * u)}px monospace`;
                    const secStr = `0:0${Math.min(9, Math.floor(p * safeDur) + 1)} / ${botText || '0:45'}`;
                    ctx.fillText(secStr, pillX + pillW - 40 * u, pillY + 26 * u);

                    // 28 Live Animated Voice Waveform Bars
                    const barCount = 28;
                    const barGap = waveW / barCount;
                    const barW = Math.max(4 * u, barGap * 0.56);
                    const waveMidY = pillY + 114 * u;
                    const prog = seg(p, 0.05, 0.90);
                    for (let i = 0; i < barCount; i++) {
                        const norm = i / (barCount - 1);
                        const env = Math.sin(norm * Math.PI);
                        const dyn = 0.35 + 0.65 * Math.abs(Math.sin(p * 11.5 + i * 0.72) * Math.cos(p * 6.3 - i * 0.45));
                        const bh = (14 + 58 * env * dyn) * u;
                        const bx = waveX + i * barGap;
                        const isPlayed = norm <= prog;
                        ctx.fillStyle = isPlayed ? (c1 || '#FDE047') : 'rgba(255, 255, 255, 0.34)';
                        _drawRoundRect(ctx, bx, waveMidY - bh * 0.5, barW, bh, barW * 0.5);
                        ctx.fill();
                    }

                    // Bottom caption line
                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'bottom';
                    ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
                    ctx.font = `600 ${Math.round(28 * u)}px "Montserrat", "Microsoft YaHei", sans-serif`;
                    ctx.fillText(centerText || 'Listen closely · A message for you', waveX, pillY + pillH - 22 * u, waveW);
                    ctx.restore();
                }
                break;
            }

            // ───────────────────────────────────────────────────────────────
            // 8. 🔤 巨型镂空大字「穿字而入」开场 (Knockout Text Zoom-Through)
            // ───────────────────────────────────────────────────────────────
            case 'knockout_zoom_through': {
                const word = (centerText || 'BLESSING').toUpperCase();
                const zoomP = seg(p, 0.36, 0.98);
                const introPunch = easeOutBack(seg(p, 0.0, 0.24), 1.15);
                // Exponential fly-through zoom: 0.86 -> 1.04 -> 18.5x!
                const wordScale = zoomP <= 0
                    ? lerp(0.84, 1.04, introPunch)
                    : 1.04 + Math.pow(zoomP, 3.1) * 18.0;
                const veilAlpha = (1 - easeInOutCubic(seg(p, 0.66, 0.98))) * 0.95;

                // Determine crisp font size that fills ~86% width cleanly for bold CapCut punch
                const baseFontPx = Math.round(Math.min(260, Math.max(118, 1140 / Math.max(3.2, word.length * 0.60))) * u);
                const fontSpec = `900 ${baseFontPx}px "Montserrat", "Impact", "Arial Black", "Microsoft YaHei", sans-serif`;

                const maskCvs = _ensureOffscreen('mask', W, H);
                const mctx = maskCvs && typeof maskCvs.getContext === 'function' ? maskCvs.getContext('2d') : null;
                if (mctx && veilAlpha > 0.01) {
                    mctx.save();
                    mctx.setTransform(1, 0, 0, 1, 0, 0);
                    mctx.clearRect(0, 0, W, H);

                    // 1. Sleek matte charcoal-navy veil
                    const bgG = mctx.createLinearGradient(0, 0, 0, H);
                    bgG.addColorStop(0, '#070B14');
                    bgG.addColorStop(0.5, c1 || '#0D1322');
                    bgG.addColorStop(1, '#050810');
                    mctx.fillStyle = bgG;
                    mctx.fillRect(0, 0, W, H);

                    // 2. Punch GIANT hollow letters straight through veil -> real video shines inside!!
                    mctx.globalCompositeOperation = 'destination-out';
                    mctx.translate(W * 0.5, H * 0.5);
                    mctx.scale(wordScale, wordScale);
                    mctx.font = fontSpec;
                    mctx.textAlign = 'center';
                    mctx.textBaseline = 'middle';
                    mctx.fillStyle = '#000000';
                    mctx.fillText(word, 0, 0);
                    mctx.restore();

                    // Composite punched mask directly over live video canvas!
                    ctx.save();
                    ctx.globalAlpha = masterAlpha * veilAlpha;
                    ctx.drawImage(maskCvs, 0, 0, W, H);
                    ctx.restore();
                } else if (veilAlpha > 0.01) {
                    // Graceful headless fallback (Node VM test without DOM canvas)
                    ctx.save();
                    ctx.globalAlpha = masterAlpha * veilAlpha;
                    ctx.fillStyle = c1 || '#0A0E18';
                    ctx.fillRect(0, 0, W, H);
                    ctx.restore();
                }

                // Golden hairline rim around the hollow letters + eyebrow caption (fades early on fly-through)
                const rimFade = 1 - easeOutCubic(seg(p, 0.42, 0.78));
                if (rimFade > 0.01) {
                    ctx.save();
                    ctx.globalAlpha = masterAlpha * rimFade;
                    ctx.translate(W * 0.5, H * 0.5);
                    ctx.scale(wordScale, wordScale);
                    ctx.font = fontSpec;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.strokeStyle = c2 || '#FDE047';
                    ctx.lineWidth = Math.max(2, 4.5 * u / Math.sqrt(Math.max(1, wordScale)));
                    ctx.shadowColor = 'rgba(253, 224, 71, 0.55)';
                    ctx.shadowBlur = 18 * u;
                    ctx.strokeText(word, 0, 0);
                    ctx.restore();

                    if (topText) {
                        const ebA = Math.min(easeOutCubic(seg(p, 0.05, 0.24)), 1 - easeOutCubic(seg(p, 0.36, 0.58)));
                        if (ebA > 0.01) {
                            ctx.save();
                            ctx.globalAlpha = masterAlpha * ebA;
                            ctx.fillStyle = c2 || '#FDE047';
                            ctx.font = `700 ${Math.round(32 * u)}px "Montserrat", "Microsoft YaHei", sans-serif`;
                            ctx.textAlign = 'center';
                            ctx.textBaseline = 'middle';
                            ctx.fillText(topText.split('').join(' '), W * 0.5, H * 0.5 - baseFontPx * 0.85);
                            ctx.restore();
                        }
                    }
                }
                break;
            }

            // ───────────────────────────────────────────────────────────────
            // 9. ☀️ 真实丁达尔圣光斜扫 + 镜头暖漏光 (Volumetric Sunbeam Sweep)
            // ───────────────────────────────────────────────────────────────
            case 'volumetric_sunbeam': {
                // Soft initial twilight awakening dim -> dissolves cleanly as sunbeams sweep
                const dimA = (1 - easeOutCubic(seg(p, 0.0, 0.72))) * 0.42;
                if (dimA > 0.01) {
                    ctx.fillStyle = `rgba(10, 14, 26, ${dimA.toFixed(3)})`;
                    ctx.fillRect(0, 0, W, H);
                }

                // Sweep volumetric diagonal Tyndall god-rays via screen blend (100% cinema optical!)
                const sweepP = easeInOutCubic(seg(p, 0.0, 0.96));
                const beamEnv = Math.sin(clamp01(p) * Math.PI);
                if (beamEnv > 0.01) {
                    ctx.save();
                    ctx.globalCompositeOperation = 'screen';

                    // Diagonal golden sunbeam shafts sweeping from top-left across frame
                    const originX = lerp(-W * 0.25, W * 0.55, sweepP);
                    const originY = -H * 0.14;
                    const rays = [
                        { ang: 0.72, spread: 0.14, len: H * 1.45, a: 0.34 },
                        { ang: 0.92, spread: 0.18, len: H * 1.55, a: 0.42 },
                        { ang: 1.12, spread: 0.11, len: H * 1.40, a: 0.30 },
                        { ang: 1.28, spread: 0.16, len: H * 1.50, a: 0.36 },
                        { ang: 1.46, spread: 0.10, len: H * 1.35, a: 0.24 },
                    ];
                    for (let i = 0; i < rays.length; i++) {
                        const r = rays[i];
                        const shimmer = 0.78 + 0.22 * Math.sin(p * 8 + i * 1.7);
                        const a = r.a * beamEnv * shimmer;
                        const x1 = originX + Math.cos(r.ang - r.spread * 0.5) * r.len;
                        const y1 = originY + Math.sin(r.ang - r.spread * 0.5) * r.len;
                        const x2 = originX + Math.cos(r.ang + r.spread * 0.5) * r.len;
                        const y2 = originY + Math.sin(r.ang + r.spread * 0.5) * r.len;
                        const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5;
                        const rg = typeof ctx.createLinearGradient === 'function'
                            ? (() => {
                                const g = ctx.createLinearGradient(originX, originY, mx, my);
                                g.addColorStop(0, `rgba(255, 252, 232, ${(a * 1.15).toFixed(3)})`);
                                g.addColorStop(0.45, `rgba(253, 224, 71, ${(a * 0.72).toFixed(3)})`);
                                g.addColorStop(1, 'rgba(245, 158, 11, 0)');
                                return g;
                            })()
                            : `rgba(253, 224, 71, ${a.toFixed(3)})`;
                        ctx.fillStyle = rg;
                        ctx.beginPath();
                        ctx.moveTo(originX, originY);
                        ctx.lineTo(x1, y1);
                        ctx.lineTo(x2, y2);
                        ctx.closePath();
                        ctx.fill();
                    }

                    // Warm anamorphic amber lens leak bloom sweeping across upper diagonal
                    const leakX = lerp(W * 0.05, W * 0.88, sweepP);
                    const leakY = lerp(H * 0.12, H * 0.42, sweepP);
                    if (typeof ctx.createRadialGradient === 'function') {
                        const lg = ctx.createRadialGradient(leakX, leakY, 0, leakX, leakY, W * 0.72);
                        lg.addColorStop(0, `rgba(255, 250, 220, ${(0.58 * beamEnv).toFixed(3)})`);
                        lg.addColorStop(0.35, `rgba(251, 191, 36, ${(0.34 * beamEnv).toFixed(3)})`);
                        lg.addColorStop(0.75, `rgba(249, 115, 22, ${(0.12 * beamEnv).toFixed(3)})`);
                        lg.addColorStop(1, 'rgba(249, 115, 22, 0)');
                        ctx.fillStyle = lg;
                        ctx.fillRect(0, 0, W, H);
                    }

                    // 20 softly glowing sunlit dust motes floating inside the volumetric beam
                    for (let m = 0; m < 20; m++) {
                        const h1 = hash1(m * 13.7), h2 = hash1(m * 29.3);
                        const mx = (h1 * 0.9 + 0.05) * W + Math.sin(p * 4 + m) * 28 * u;
                        const my = (h2 * 0.8 + 0.08) * H - p * 55 * u;
                        const mr = (3.5 + hash1(m * 7.1) * 7.5) * u;
                        const ma = beamEnv * (0.45 + 0.55 * Math.sin(p * 10 + m * 2.1));
                        ctx.fillStyle = `rgba(254, 249, 195, ${(ma * 0.85).toFixed(3)})`;
                        ctx.beginPath();
                        ctx.arc(mx, my, mr, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.restore();
                }
                break;
            }

            // ───────────────────────────────────────────────────────────────
            // 10. 🌀 动态模糊甩镜旋入开场 (Whip-Zoom & Motion Swirl)
            // ───────────────────────────────────────────────────────────────
            case 'whip_swirl_zoom': {
                // Fast exponential whip-in (0..0.68) with subtle elastic recoil settle (0.68..1.0)
                const mainP = easeOutExpo(seg(p, 0.0, 0.72));
                const recoil = Math.sin(seg(p, 0.52, 1.0) * Math.PI) * 0.022;
                const zoom = lerp(1.72, 1.0, mainP) + recoil * 0.6;
                const rotDeg = lerp(-15.5, 0, mainP) + recoil * 48;
                const velocity = Math.pow(1 - mainP, 1.4);
                const blurPx = velocity * 15 * u;
                const snap = _captureLiveFrame(ctx, W, H);

                if (snap) {
                    // Draw radial motion-streak ghost echoes behind main transformed video during peak whip velocity!
                    if (velocity > 0.06) {
                        for (let g = 2; g >= 1; g--) {
                            const gz = zoom + g * velocity * 0.14;
                            const gr = rotDeg - g * velocity * 4.2;
                            ctx.save();
                            ctx.globalAlpha = masterAlpha * (0.24 / g) * Math.min(1, velocity * 1.5);
                            ctx.translate(W * 0.5, H * 0.5);
                            ctx.rotate((gr * Math.PI) / 180);
                            ctx.scale(gz, gz);
                            ctx.translate(-W * 0.5, -H * 0.5);
                            ctx.drawImage(snap.canvas, 0, 0, snap.srcW, snap.srcH, 0, 0, W, H);
                            ctx.restore();
                        }
                    }

                    // Main video transformed with dynamic curve zoom + swirl + motion blur
                    ctx.save();
                    ctx.translate(W * 0.5, H * 0.5);
                    ctx.rotate((rotDeg * Math.PI) / 180);
                    ctx.scale(zoom, zoom);
                    ctx.translate(-W * 0.5, -H * 0.5);
                    const devBlur = blurPx * (snap.scaleX || 1);
                    _setSafeFilter(ctx, devBlur > 0.3 ? `blur(${devBlur.toFixed(1)}px)` : 'none');
                    ctx.drawImage(snap.canvas, 0, 0, snap.srcW, snap.srcH, 0, 0, W, H);
                    _setSafeFilter(ctx, 'none');
                    ctx.restore();
                }

                // Speed-streak edge vignette + subtle warm optical lens flash on arrival
                if (velocity > 0.03 && typeof ctx.createRadialGradient === 'function') {
                    ctx.save();
                    const vg = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.25, W * 0.5, H * 0.5, H * 0.65);
                    vg.addColorStop(0, 'rgba(0,0,0,0)');
                    vg.addColorStop(1, `rgba(6, 10, 20, ${(velocity * 0.52).toFixed(3)})`);
                    ctx.fillStyle = vg;
                    ctx.fillRect(0, 0, W, H);
                    ctx.restore();
                }
                const snapFlash = Math.sin(seg(p, 0.28, 0.72) * Math.PI) * 0.30;
                if (snapFlash > 0.01 && typeof ctx.createRadialGradient === 'function') {
                    ctx.save();
                    ctx.globalCompositeOperation = 'screen';
                    const fg = ctx.createRadialGradient(W * 0.82, H * 0.18, 0, W * 0.82, H * 0.18, W * 0.75);
                    fg.addColorStop(0, `rgba(255, 251, 235, ${snapFlash.toFixed(3)})`);
                    fg.addColorStop(0.5, `rgba(253, 224, 71, ${(snapFlash * 0.45).toFixed(3)})`);
                    fg.addColorStop(1, 'rgba(253, 224, 71, 0)');
                    ctx.fillStyle = fg;
                    ctx.fillRect(0, 0, W, H);
                    ctx.restore();
                }
                break;
            }

            // ───────────────────────────────────────────────────────────────
            // 11. 🎬 2026→2027 黑白升彩扫幕 + 滚轮翻页 (IG DhF_5mpNcrU 同款)
            // ───────────────────────────────────────────────────────────────
            case 'bw_rise_2027_odometer': {
                const wipeP = easeInOutCubic(seg(p, 0.04, 0.74));
                _drawBwToColorVerticalWipe(ctx, W, H, wipeP, masterAlpha);

                // Gentle fade-out ONLY at the very end of the intro (0.90..1.0) so 2027 holds proudly first
                const textFadeOut = isSnapshotPausedAtZero ? 1 : (1 - seg(p, 0.90, 1.0));
                if (textFadeOut > 0.01) {
                    ctx.save();
                    ctx.globalAlpha = masterAlpha * textFadeOut;
                    const customTop = String(ov.intro_top_text || '').trim();
                    const customBot = String(ov.intro_bottom_text || '').trim();
                    const customCenter = String(ov.intro_center_text || '').trim();
                    let fromY = '2026';
                    let toY = '2027';
                    const pairM = customCenter.match(/(\d{4})\s*(?:->|→|-|\/)\s*(\d{4})/);
                    if (pairM) {
                        fromY = pairM[1];
                        toY = pairM[2];
                    }
                    _draw2026To2027OdometerGraphic(ctx, W * 0.5, H * 0.265, Math.min(W, H * 0.72), p, {
                        fromYear: fromY,
                        toYear: toY,
                        topText: customTop,
                        bottomText: customBot,
                    });
                    ctx.restore();
                }
                break;
            }

            // ───────────────────────────────────────────────────────────────
            // 12. 🎨 黑白升彩 · 底部上推扫幕变色 (纯画面无字)
            // ───────────────────────────────────────────────────────────────
            case 'bw_to_color_rise': {
                const wipeP = easeInOutCubic(seg(p, 0.04, 0.94));
                _drawBwToColorVerticalWipe(ctx, W, H, wipeP, masterAlpha);
                break;
            }

            // ───────────────────────────────────────────────────────────────
            // 13. 🎨 黑白渐彩 · 全屏柔和复苏 (纯画面无字)
            // ───────────────────────────────────────────────────────────────
            case 'bw_to_color_bloom': {
                const colorP = easeInOutCubic(seg(p, 0.06, 0.94));
                const grayPct = Math.max(0, (1 - colorP) * 100);
                if (grayPct > 0.4) {
                    const snap = _captureLiveFrame(ctx, W, H);
                    ctx.save();
                    if (snap) {
                        const ctr = (1 + (1 - colorP) * 0.07).toFixed(3);
                        const brt = (1 - (1 - colorP) * 0.07).toFixed(3);
                        _setSafeFilter(ctx, `grayscale(${grayPct.toFixed(1)}%) contrast(${ctr}) brightness(${brt})`);
                        ctx.drawImage(snap.canvas, 0, 0, snap.srcW, snap.srcH, 0, 0, W, H);
                        _setSafeFilter(ctx, 'none');
                    } else if (typeof ctx.createRadialGradient === 'function') {
                        const rEnd = Math.max(W, H) * (0.45 + colorP * 0.65);
                        const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, rEnd);
                        g.addColorStop(0, `rgba(18, 22, 28, ${(0.35 * (1 - colorP) * masterAlpha).toFixed(3)})`);
                        g.addColorStop(1, `rgba(12, 16, 22, ${(0.62 * (1 - colorP) * masterAlpha).toFixed(3)})`);
                        ctx.fillStyle = g;
                        ctx.fillRect(0, 0, W, H);
                    }
                    ctx.restore();
                }
                // Subtle warm optical breath as full color awakens
                const warmBreath = Math.sin(colorP * Math.PI) * 0.14;
                if (warmBreath > 0.005 && typeof ctx.createRadialGradient === 'function') {
                    ctx.save();
                    ctx.globalCompositeOperation = 'screen';
                    const wg = ctx.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.42, H * (0.38 + colorP * 0.32));
                    wg.addColorStop(0, `rgba(255, 248, 225, ${(warmBreath * masterAlpha).toFixed(3)})`);
                    wg.addColorStop(1, 'rgba(255, 248, 225, 0)');
                    ctx.fillStyle = wg;
                    ctx.fillRect(0, 0, W, H);
                    ctx.restore();
                }
                break;
            }

            // ───────────────────────────────────────────────────────────────
            // 14. 🎬 电影细缝双开 · 上下黑幕丝滑展开 (IG DhEdbVLxYSm 同款)
            // ───────────────────────────────────────────────────────────────
            case 'cinema_slit_peel': {
                // Starts with an ultra-cinematic 3.6% horizontal center slit at p=0 and peels smoothly to full 100% open at p=1
                const openP = easeInOutCubic(seg(p, 0.0, 0.96));
                const slitHalfH = lerp(H * 0.018, H * 0.505, openP);
                const topBarH = Math.max(0, H * 0.5 - slitHalfH);
                const botBarY = Math.min(H, H * 0.5 + slitHalfH);
                const botBarH = Math.max(0, H - botBarY);

                if (topBarH > 0.5 || botBarH > 0.5) {
                    ctx.save();
                    ctx.globalAlpha = masterAlpha;
                    ctx.fillStyle = '#000000';
                    if (topBarH > 0.5) ctx.fillRect(0, 0, W, topBarH);
                    if (botBarH > 0.5) ctx.fillRect(0, botBarY, W, botBarH);
                    // Subtle filmic feather edge (2px) so bars glide like real cinema matte without jagged aliasing
                    if (openP > 0.01 && openP < 0.98) {
                        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
                        ctx.fillRect(0, topBarH, W, 2);
                        ctx.fillRect(0, botBarY - 2, W, 2);
                    }
                    ctx.restore();
                }

                // Optional editorial serif title ONLY if user explicitly sets intro_center_text
                const optCenter = String(ov.intro_center_text || '').trim();
                if (optCenter) {
                    const txtAlpha = clamp01(seg(p, 0.0, 0.14)) * (isSnapshotPausedAtZero ? 1 : (1 - seg(p, 0.84, 1.0)));
                    if (txtAlpha > 0.01) {
                        ctx.save();
                        ctx.globalAlpha = masterAlpha * txtAlpha;
                        ctx.font = `500 ${Math.round(44 * u)}px "Georgia","Times New Roman","Playfair Display",serif`;
                        ctx.fillStyle = '#FFFFFF';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
                        ctx.shadowBlur = 12 * u;
                        ctx.fillText(optCenter, W * 0.5, H * 0.49);
                        ctx.restore();
                    }
                }
                break;
            }

            // ───────────────────────────────────────────────────────────────
            // 15. 🌅 暖奶油柔光白闪开场 · 祈祷祝福温柔渐入 (FB Reel 2214116722802758 同款)
            // ───────────────────────────────────────────────────────────────
            case 'prayer_cream_flash': {
                // Soft sunlit cream flash peaks gently near p=0.07 then melts away smoothly via easeOutQuart
                const flashCurve = p < 0.08
                    ? lerp(0.76, 0.94, seg(p, 0, 0.08))
                    : (0.94 * Math.pow(1 - seg(p, 0.08, 0.96), 2.35));

                if (flashCurve > 0.005) {
                    ctx.save();
                    ctx.globalAlpha = masterAlpha * clamp01(flashCurve);
                    if (typeof ctx.createRadialGradient === 'function') {
                        const fg = ctx.createRadialGradient(W * 0.34, H * 0.22, 0, W * 0.48, H * 0.46, Math.max(W, H) * 0.88);
                        fg.addColorStop(0, c1 || '#FFFDF5');
                        fg.addColorStop(0.58, '#FAF3E0');
                        fg.addColorStop(1, '#F1E6CC');
                        ctx.fillStyle = fg;
                    } else {
                        ctx.fillStyle = c1 || '#FFFDF5';
                    }
                    ctx.fillRect(0, 0, W, H);
                    ctx.restore();
                }

                // Gentle golden-hour upper-left lens bloom + 3 delicate twinkling 4-point champagne sparkles
                const glowCurve = Math.sin(seg(p, 0.05, 0.98) * Math.PI) * 0.42;
                if (glowCurve > 0.005 && typeof ctx.createRadialGradient === 'function') {
                    ctx.save();
                    ctx.globalCompositeOperation = 'screen';
                    const lg = ctx.createRadialGradient(W * 0.24, H * 0.16, 0, W * 0.24, H * 0.16, W * 0.68);
                    lg.addColorStop(0, `rgba(255, 250, 224, ${(glowCurve * masterAlpha).toFixed(3)})`);
                    lg.addColorStop(0.5, `rgba(253, 230, 138, ${(glowCurve * 0.38 * masterAlpha).toFixed(3)})`);
                    lg.addColorStop(1, 'rgba(253, 230, 138, 0)');
                    ctx.fillStyle = lg;
                    ctx.fillRect(0, 0, W, H);
                    ctx.restore();
                }

                const spFade = Math.sin(seg(p, 0.08, 0.95) * Math.PI);
                if (spFade > 0.04) {
                    const sPts = [
                        [W * 0.28, H * 0.15, 20 * u, 0.3],
                        [W * 0.44, H * 0.19, 14 * u, 1.4],
                        [W * 0.15, H * 0.21, 12 * u, 2.5],
                    ];
                    for (const [sx, sy, sr, rot0] of sPts) {
                        _drawSpark4(ctx, sx, sy, sr * (0.75 + 0.35 * spFade), c2 || '#FDE68A', spFade * 0.85 * masterAlpha, rot0 + p * 0.9);
                    }
                }
                break;
            }

            default:
                break;
        }

        ctx.restore();
    }

    return {
        CAPCUT_PRO_INTRO_PRESETS,
        drawCapcutProIntroOverlay,
        draw2026To2027OdometerGraphic: _draw2026To2027OdometerGraphic,
    };
});
