/**
 * VideoKit 60-Style 2027 Neon Word & Fireworks Pack (`src/reels-2027-neon-word-pack.js`)
 *
 * v4.9.15 (40 classic 2027 neon words) + v4.9.16 (20 festive NYE fireworks-backdrop neon words):
 *   - 20× Festive Fireworks-Backdrop Neon Word Designs (`neon2027_41_*`..`neon2027_60_*`):
 *       willow gold rain, crimson-gold peony bursts, 3-salvo rocket launches, warm candlelight bokeh,
 *       glowing red lanterns + fireworks, silver-gold waterfall cascade, starburst rings & crackles,
 *       with silky word-by-word neon ignition reveal & zero dark box!
 *   - 14× Dual-Stage Cross-Year Transformations: "Goodbye 2026 → Hello 2027" (+ Bye 2026 / 365→001 / Blessed 2027)
 *   - 10× "Hello 2027" Illuminated Neon Word Designs
 *   - 10× "New Year 2027" & "Happy New Year 2027" Celebration Neon Designs
 *   -  6× "Welcome 2027" / "Blessed 2027" / "Cheers to 2027" / "2026→2027" / "告别2026→你好2027"
 *
 * Exports:
 *   - NEON_2027_WORD_SPECS (60 curated presets = 40 classic + 20 fireworks atmosphere)
 *   - NEON_2027_FIREWORK_SPECS (20 fireworks-backdrop presets)
 *   - NEON_2027_WORD_MAP
 *   - NEON_2027_INTRO_PRESET_SPECS (20 flagship openers = 8 fireworks + 12 classic for 🎬 开场 → 💡 霓虹数字)
 *   - NEON_2027_QUICK_PHRASES (one-click phrase presets for both Sticker & Intro panels)
 *   - drawNeon2027WordSticker(ctx, spec, opts, t, drawSize)
 *   - drawNeon2027IntroOverlay(ctx, ov, currentTime, start, end, dur, rawElapsed, isSnapshotPausedAtZero, baseOpacity, unitScale, canvasW, canvasH)
 */
(function (root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
    if (typeof root !== 'undefined' && root) {
        root.NEON_2027_WORD_SPECS = api.NEON_2027_WORD_SPECS;
        root.NEON_2027_FIREWORK_SPECS = api.NEON_2027_FIREWORK_SPECS;
        root.NEON_2027_JAN_DIAMOND_SPECS = api.NEON_2027_JAN_DIAMOND_SPECS;
        root.NEON_2027_WORD_MAP = api.NEON_2027_WORD_MAP;
        root.NEON_2027_INTRO_PRESET_SPECS = api.NEON_2027_INTRO_PRESET_SPECS;
        root.NEON_2027_QUICK_PHRASES = api.NEON_2027_QUICK_PHRASES;
        root.drawNeon2027WordSticker = api.drawNeon2027WordSticker;
        root.drawNeon2027IntroOverlay = api.drawNeon2027IntroOverlay;
        root.ReelsNeon2027Pack = api;
    }
})(typeof window !== 'undefined' ? window : globalThis, function () {
    'use strict';

    // ═══════════════════════════════════════════════════════════════════════
    // 1. 40 Curated 2027 Neon Word Presets (Zero-Box Floating Optical Neon)
    // ═══════════════════════════════════════════════════════════════════════
    const NEON_2027_WORD_SPECS = [
        // ── Group A: Goodbye 2026 → Hello 2027 双幕跨年变字霓虹系列（14 款）──
        {
            id: 'neon2027_01_goodbye_hello_bulb',
            emoji: '🎆',
            label: '跑马灯泡双幕 · Goodbye 2026→Hello 2027',
            subGroup: 'Goodbye 2026 → Hello 2027',
            engine: 'marquee_bulb',
            transMode: 'flip_up',
            accentMotif: 'fireworks',
            dualStage: true,
            stage1Lead: 'Goodbye',
            stage1Tail: '2026',
            lead: 'Hello',
            tail: '2027',
            stage1Glow: '#38BDF8',
            stage1TailGlow: '#93C5FD',
            glow: '#F59E0B',
            tailGlow: '#EF4444',
            bulb: '#FFFBEB',
            leadFont: 'Georgia',
            font: 'Georgia',
            keywords: 'goodbye 2026 hello 2027 neon marquee bulb 跨年 霓虹 跑马灯 变字',
        },
        {
            id: 'neon2027_02_goodbye_hello_script',
            emoji: '✒️',
            label: '花体玻璃霓虹 · Goodbye 2026→Hello 2027',
            subGroup: 'Goodbye 2026 → Hello 2027',
            engine: 'script_glass',
            transMode: 'wipe_spark',
            accentMotif: 'starburst',
            dualStage: true,
            stage1Lead: 'Goodbye',
            stage1Tail: '2026',
            lead: 'Hello',
            tail: '2027',
            stage1Glow: '#C084FC',
            stage1TailGlow: '#38BDF8',
            glow: '#F472B6',
            tailGlow: '#FDE047',
            bulb: '#FFFDF5',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'goodbye 2026 hello 2027 script glass neon 花体 玻璃管 霓虹',
        },
        {
            id: 'neon2027_03_goodbye_hello_broadway',
            emoji: '🎭',
            label: '百老汇金红招牌 · Goodbye 2026→Hello 2027',
            subGroup: 'Goodbye 2026 → Hello 2027',
            engine: 'broadway_rail',
            transMode: 'flip_up',
            accentMotif: 'starburst',
            dualStage: true,
            stage1Lead: 'GOODBYE',
            stage1Tail: '2026',
            lead: 'HELLO',
            tail: '2027',
            stage1Glow: '#FB923C',
            stage1TailGlow: '#FDE68A',
            glow: '#FBBF24',
            tailGlow: '#FF2A5F',
            bulb: '#FFFBEB',
            leadFont: 'Cinzel',
            font: 'Georgia',
            keywords: 'goodbye 2026 hello 2027 broadway marquee 百老汇 剧场 霓虹灯牌',
        },
        {
            id: 'neon2027_04_goodbye_hello_flicker',
            emoji: '⚡',
            label: '真实通电闪烁 · Goodbye 2026→Hello 2027',
            subGroup: 'Goodbye 2026 → Hello 2027',
            engine: 'flicker_ignite',
            transMode: 'flicker_swap',
            accentMotif: 'none',
            dualStage: true,
            stage1Lead: 'Goodbye',
            stage1Tail: '2026',
            lead: 'Hello',
            tail: '2027',
            stage1Glow: '#60A5FA',
            stage1TailGlow: '#CBD5E1',
            glow: '#FDE047',
            tailGlow: '#F59E0B',
            bulb: '#FFFFFF',
            leadFont: 'Playfair Display',
            font: 'Cinzel',
            keywords: 'goodbye 2026 hello 2027 flicker ignite 通电 闪烁 点亮 玻璃霓虹',
        },
        {
            id: 'neon2027_05_goodbye_hello_arch',
            emoji: '🏛️',
            label: '霓虹双拱星门 · Goodbye 2026→Hello 2027',
            subGroup: 'Goodbye 2026 → Hello 2027',
            engine: 'arch_gate',
            transMode: 'zoom_burst',
            accentMotif: 'starburst',
            dualStage: true,
            stage1Lead: 'Goodbye',
            stage1Tail: '2026',
            lead: 'Hello',
            tail: '2027',
            stage1Glow: '#818CF8',
            stage1TailGlow: '#E0E7FF',
            glow: '#FBBF24',
            tailGlow: '#FDE047',
            bulb: '#FFFBEB',
            leadFont: 'Cinzel',
            font: 'Cinzel',
            keywords: 'goodbye 2026 hello 2027 arch halo 拱门 星门 鎏金霓虹',
        },
        {
            id: 'neon2027_06_goodbye_hello_cyber',
            emoji: '🌆',
            label: '迈阿密赛博双管 · Goodbye 2026→Hello 2027',
            subGroup: 'Goodbye 2026 → Hello 2027',
            engine: 'cyber_dual',
            transMode: 'flicker_swap',
            accentMotif: 'none',
            dualStage: true,
            stage1Lead: 'GOODBYE',
            stage1Tail: '2026',
            lead: 'HELLO',
            tail: '2027',
            stage1Glow: '#06B6D4',
            stage1TailGlow: '#3B82F6',
            glow: '#22D3EE',
            tailGlow: '#EC4899',
            bulb: '#E0F2FE',
            leadFont: 'Montserrat',
            font: 'Montserrat',
            keywords: 'goodbye 2026 hello 2027 cyber miami neon 赛博 迈阿密 青粉霓虹',
        },
        {
            id: 'neon2027_07_goodbye_hello_champagne',
            emoji: '🥂',
            label: '香槟白金高定 · Goodbye 2026→Hello 2027',
            subGroup: 'Goodbye 2026 → Hello 2027',
            engine: 'script_glass',
            transMode: 'zoom_burst',
            accentMotif: 'champagne',
            dualStage: true,
            stage1Lead: 'Goodbye',
            stage1Tail: '2026',
            lead: 'Hello',
            tail: '2027',
            stage1Glow: '#E2E8F0',
            stage1TailGlow: '#94A3B8',
            glow: '#FEF3C7',
            tailGlow: '#F59E0B',
            bulb: '#FFFDF7',
            leadFont: 'Dancing Script',
            font: 'Cinzel',
            keywords: 'goodbye 2026 hello 2027 champagne gold 香槟 气泡 白金霓虹',
        },
        {
            id: 'neon2027_08_goodbye_hello_sparkler',
            emoji: '🎇',
            label: '仙女棒火花霓虹 · Goodbye 2026→Hello 2027',
            subGroup: 'Goodbye 2026 → Hello 2027',
            engine: 'sparkler_gold',
            transMode: 'wipe_spark',
            accentMotif: 'fireworks',
            dualStage: true,
            stage1Lead: 'Goodbye',
            stage1Tail: '2026',
            lead: 'Hello',
            tail: '2027',
            stage1Glow: '#FB923C',
            stage1TailGlow: '#FED7AA',
            glow: '#FDE047',
            tailGlow: '#F97316',
            bulb: '#FFFBEB',
            leadFont: 'Dancing Script',
            font: 'Georgia',
            keywords: 'goodbye 2026 hello 2027 sparkler cold firework 仙女棒 冷烟花 霓虹',
        },
        {
            id: 'neon2027_09_goodbye_hello_crimson',
            emoji: '❤️',
            label: '皇家红金跑马灯 · Goodbye 2026→Hello 2027',
            subGroup: 'Goodbye 2026 → Hello 2027',
            engine: 'marquee_bulb',
            transMode: 'zoom_burst',
            accentMotif: 'crown',
            dualStage: true,
            stage1Lead: 'Goodbye',
            stage1Tail: '2026',
            lead: 'Hello',
            tail: '2027',
            stage1Glow: '#FDA4AF',
            stage1TailGlow: '#FB7185',
            glow: '#FDE68A',
            tailGlow: '#E11D48',
            bulb: '#FFFBEB',
            leadFont: 'Playfair Display',
            font: 'Georgia',
            keywords: 'goodbye 2026 hello 2027 crimson ruby gold 皇家 红金 霓虹',
        },
        {
            id: 'neon2027_10_goodbye_hello_emerald',
            emoji: '🌲',
            label: '祖母绿金玻璃管 · Goodbye 2026→Hello 2027',
            subGroup: 'Goodbye 2026 → Hello 2027',
            engine: 'glass_tube',
            transMode: 'flip_up',
            accentMotif: 'starburst',
            dualStage: true,
            stage1Lead: 'Goodbye',
            stage1Tail: '2026',
            lead: 'Hello',
            tail: '2027',
            stage1Glow: '#6EE7B7',
            stage1TailGlow: '#10B981',
            glow: '#34D399',
            tailGlow: '#FACC15',
            bulb: '#ECFDF5',
            leadFont: 'Playfair Display',
            font: 'Georgia',
            keywords: 'goodbye 2026 hello 2027 emerald green gold 祖母绿 翠绿金 霓虹',
        },
        {
            id: 'neon2027_11_bye26_hi27_ribbon',
            emoji: '🎀',
            label: '极速翻牌 · Bye 2026→Hi 2027',
            subGroup: 'Goodbye 2026 → Hello 2027',
            engine: 'vegas_diamond',
            transMode: 'flip_up',
            accentMotif: 'heart',
            dualStage: true,
            stage1Lead: 'Bye',
            stage1Tail: '2026',
            lead: 'Hi',
            tail: '2027',
            stage1Glow: '#A855F7',
            stage1TailGlow: '#F472B6',
            glow: '#EC4899',
            tailGlow: '#FDE047',
            bulb: '#FFF1F2',
            leadFont: 'Dancing Script',
            font: 'Georgia',
            keywords: 'bye 2026 hi 2027 neon diamond 极速 翻牌 粉金 霓虹',
        },
        {
            id: 'neon2027_12_365_goodbye_hello',
            emoji: '📅',
            label: '365/365 打卡霓虹 · Goodbye 2026→Hello 2027',
            subGroup: 'Goodbye 2026 → Hello 2027',
            engine: 'glass_tube',
            transMode: 'flip_up',
            accentMotif: 'day_counter',
            dualStage: true,
            stage1Lead: 'GOODBYE',
            stage1Tail: '2026',
            lead: 'HELLO',
            tail: '2027',
            stage1Glow: '#38BDF8',
            stage1TailGlow: '#7DD3FC',
            glow: '#FDE047',
            tailGlow: '#FB923C',
            bulb: '#FFFBEB',
            leadFont: 'Montserrat',
            font: 'Montserrat',
            keywords: '365 001 goodbye 2026 hello 2027 calendar neon 打卡 跨年 霓虹',
        },
        {
            id: 'neon2027_13_goodbye26_blessed27_faith',
            emoji: '✝️',
            label: '信仰恩典霓虹 · Goodbye 2026→Blessed 2027',
            subGroup: 'Goodbye 2026 → Hello 2027',
            engine: 'marquee_bulb',
            transMode: 'wipe_spark',
            accentMotif: 'cross',
            dualStage: true,
            stage1Lead: 'Goodbye',
            stage1Tail: '2026',
            lead: 'Blessed',
            tail: '2027',
            stage1Glow: '#BAE6FD',
            stage1TailGlow: '#93C5FD',
            glow: '#FEF08A',
            tailGlow: '#F59E0B',
            bulb: '#FFFBEB',
            leadFont: 'Playfair Display',
            font: 'Cinzel',
            keywords: 'goodbye 2026 blessed 2027 faith cross neon 信仰 蒙福 十字架 霓虹',
        },
        {
            id: 'neon2027_14_goodbye_hello_aurora',
            emoji: '🌈',
            label: '幻彩极光流光 · Goodbye 2026→Hello 2027',
            subGroup: 'Goodbye 2026 → Hello 2027',
            engine: 'aurora_prism',
            transMode: 'wipe_spark',
            accentMotif: 'starburst',
            dualStage: true,
            stage1Lead: 'Goodbye',
            stage1Tail: '2026',
            lead: 'Hello',
            tail: '2027',
            stage1Glow: '#38BDF8',
            stage1TailGlow: '#A855F7',
            glow: '#22D3EE',
            tailGlow: '#FDE047',
            bulb: '#FFFFFF',
            leadFont: 'Dancing Script',
            font: 'Georgia',
            keywords: 'goodbye 2026 hello 2027 rainbow aurora prism 幻彩 极光 彩虹霓虹',
        },

        // ── Group B: Hello 2027 焕新点亮霓虹系列（10 款）──
        {
            id: 'neon2027_15_hello_2027_gold_bulb',
            emoji: '💡',
            label: '第一版同款跑马金灯 · Hello 2027',
            subGroup: 'Hello 2027',
            engine: 'marquee_bulb',
            transMode: 'static_pop',
            accentMotif: 'fireworks',
            dualStage: false,
            lead: 'Hello',
            tail: '2027',
            glow: '#F59E0B',
            tailGlow: '#FACC15',
            bulb: '#FFFBEB',
            leadFont: 'Georgia',
            font: 'Georgia',
            keywords: 'hello 2027 marquee bulb gold 第一版 跑马灯 暖金 霓虹',
        },
        {
            id: 'neon2027_16_hello_2027_rose_script',
            emoji: '🌹',
            label: '玫瑰粉金花体霓虹 · Hello 2027',
            subGroup: 'Hello 2027',
            engine: 'script_glass',
            transMode: 'static_pop',
            accentMotif: 'heart',
            dualStage: false,
            lead: 'Hello',
            tail: '2027',
            glow: '#FB7185',
            tailGlow: '#FDE047',
            bulb: '#FFF1F2',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'hello 2027 rose pink gold script 玫瑰粉金 花体霓虹',
        },
        {
            id: 'neon2027_17_hello_2027_ice_gold',
            emoji: '❄️',
            label: '冰钻蓝金双管霓虹 · Hello 2027',
            subGroup: 'Hello 2027',
            engine: 'glass_tube',
            transMode: 'static_pop',
            accentMotif: 'starburst',
            dualStage: false,
            lead: 'Hello',
            tail: '2027',
            glow: '#38BDF8',
            tailGlow: '#FDE047',
            bulb: '#F0F9FF',
            leadFont: 'Playfair Display',
            font: 'Cinzel',
            keywords: 'hello 2027 ice blue gold glass neon 冰钻 蓝金 玻璃管 霓虹',
        },
        {
            id: 'neon2027_18_hello_2027_vegas_diamond',
            emoji: '💎',
            label: '维加斯钻石星框 · Hello 2027',
            subGroup: 'Hello 2027',
            engine: 'vegas_diamond',
            transMode: 'static_pop',
            accentMotif: 'starburst',
            dualStage: false,
            lead: 'HELLO',
            tail: '2027',
            glow: '#FBBF24',
            tailGlow: '#FF2A5F',
            bulb: '#FFFBEB',
            leadFont: 'Cinzel',
            font: 'Georgia',
            keywords: 'hello 2027 vegas diamond marquee 维加斯 钻石框 跑马灯',
        },
        {
            id: 'neon2027_19_hello_2027_neon_pink',
            emoji: '💖',
            label: '电光洋红双层灯管 · Hello 2027',
            subGroup: 'Hello 2027',
            engine: 'cyber_dual',
            transMode: 'static_pop',
            accentMotif: 'heart',
            dualStage: false,
            lead: 'Hello',
            tail: '2027',
            glow: '#EC4899',
            tailGlow: '#38BDF8',
            bulb: '#FDF2F8',
            leadFont: 'Dancing Script',
            font: 'Montserrat',
            keywords: 'hello 2027 hot pink magenta cyber neon 洋红 粉蓝 电光霓虹',
        },
        {
            id: 'neon2027_20_hello_2027_crown_gold',
            emoji: '👑',
            label: '皇冠24K鎏金跑马 · Hello 2027',
            subGroup: 'Hello 2027',
            engine: 'marquee_bulb',
            transMode: 'static_pop',
            accentMotif: 'crown',
            dualStage: false,
            lead: 'Hello',
            tail: '2027',
            glow: '#FDE68A',
            tailGlow: '#F59E0B',
            bulb: '#FFFFFF',
            leadFont: 'Cinzel',
            font: 'Cinzel',
            keywords: 'hello 2027 crown royal 24k gold 皇冠 鎏金 跑马灯泡',
        },
        {
            id: 'neon2027_21_hello_2027_arch_amber',
            emoji: '🌟',
            label: '星门暖琥珀霓虹 · Hello 2027',
            subGroup: 'Hello 2027',
            engine: 'arch_gate',
            transMode: 'static_pop',
            accentMotif: 'starburst',
            dualStage: false,
            lead: 'Hello',
            tail: '2027',
            glow: '#F97316',
            tailGlow: '#FDE047',
            bulb: '#FFFBEB',
            leadFont: 'Playfair Display',
            font: 'Georgia',
            keywords: 'hello 2027 arch star amber gold 星门 琥珀金 霓虹',
        },
        {
            id: 'neon2027_22_hello_2027_rainbow_aurora',
            emoji: '✨',
            label: '极光幻彩流光管 · Hello 2027',
            subGroup: 'Hello 2027',
            engine: 'aurora_prism',
            transMode: 'static_pop',
            accentMotif: 'starburst',
            dualStage: false,
            lead: 'Hello',
            tail: '2027',
            glow: '#22D3EE',
            tailGlow: '#F472B6',
            bulb: '#FFFFFF',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'hello 2027 aurora rainbow prism neon 极光 幻彩 彩虹霓虹',
        },
        {
            id: 'neon2027_23_hello_2027_flicker_bar',
            emoji: '🏮',
            label: '复古酒馆暖橙灯管 · Hello 2027',
            subGroup: 'Hello 2027',
            engine: 'flicker_ignite',
            transMode: 'static_pop',
            accentMotif: 'none',
            dualStage: false,
            lead: 'HELLO',
            tail: '2027',
            glow: '#FB923C',
            tailGlow: '#EF4444',
            bulb: '#FEF3C7',
            leadFont: 'Georgia',
            font: 'Georgia',
            keywords: 'hello 2027 vintage amber bar neon 复古 暖橙 酒馆霓虹',
        },
        {
            id: 'neon2027_24_hello_2027_champagne_pure',
            emoji: '🕊️',
            label: '圣洁白金香槟霓虹 · Hello 2027',
            subGroup: 'Hello 2027',
            engine: 'sparkler_gold',
            transMode: 'static_pop',
            accentMotif: 'champagne',
            dualStage: false,
            lead: 'Hello',
            tail: '2027',
            glow: '#F8FAFC',
            tailGlow: '#FDE68A',
            bulb: '#FFFFFF',
            leadFont: 'Dancing Script',
            font: 'Cinzel',
            keywords: 'hello 2027 pure white champagne sparkler 白金 香槟 仙女棒 霓虹',
        },

        // ── Group C: New Year 2027 & Happy New Year 2027 新年庆典霓虹系列（10 款）──
        {
            id: 'neon2027_25_new_year_2027_bulb',
            emoji: '🎆',
            label: '经典跑马金红灯 · New Year 2027',
            subGroup: 'New Year 2027',
            engine: 'marquee_bulb',
            transMode: 'static_pop',
            accentMotif: 'fireworks',
            dualStage: false,
            lead: 'New Year',
            tail: '2027',
            glow: '#F59E0B',
            tailGlow: '#EF4444',
            bulb: '#FFFBEB',
            leadFont: 'Georgia',
            font: 'Georgia',
            keywords: 'new year 2027 marquee bulb gold red 新年 跑马灯 金红霓虹',
        },
        {
            id: 'neon2027_26_happy_new_year_2027_royal',
            emoji: '🎊',
            label: '皇家鎏金庆典灯 · Happy New Year 2027',
            subGroup: 'New Year 2027',
            engine: 'broadway_rail',
            transMode: 'static_pop',
            accentMotif: 'crown',
            dualStage: false,
            lead: 'Happy New Year',
            tail: '2027',
            glow: '#FDE047',
            tailGlow: '#F97316',
            bulb: '#FFFBEB',
            leadFont: 'Playfair Display',
            font: 'Cinzel',
            keywords: 'happy new year 2027 royal broadway 新年快乐 皇家 百老汇 霓虹',
        },
        {
            id: 'neon2027_27_new_year_2027_firework',
            emoji: '🎇',
            label: '双烟花盛放霓虹 · New Year 2027',
            subGroup: 'New Year 2027',
            engine: 'sparkler_gold',
            transMode: 'static_pop',
            accentMotif: 'fireworks',
            dualStage: false,
            lead: 'New Year',
            tail: '2027',
            glow: '#FBBF24',
            tailGlow: '#EC4899',
            bulb: '#FFFBEB',
            leadFont: 'Playfair Display',
            font: 'Georgia',
            keywords: 'new year 2027 fireworks sparkler 烟花 盛放 霓虹字',
        },
        {
            id: 'neon2027_28_new_year_2027_script_gold',
            emoji: '✒️',
            label: '流金连笔花体管 · New Year 2027',
            subGroup: 'New Year 2027',
            engine: 'script_glass',
            transMode: 'static_pop',
            accentMotif: 'starburst',
            dualStage: false,
            lead: 'New Year',
            tail: '2027',
            glow: '#FDE047',
            tailGlow: '#FB7185',
            bulb: '#FFFDF5',
            leadFont: 'Dancing Script',
            font: 'Cinzel',
            keywords: 'new year 2027 cursive script gold neon 花体 手写 鎏金霓虹',
        },
        {
            id: 'neon2027_29_new_year_2027_times_sq',
            emoji: '🪩',
            label: '时代广场水晶球 · New Year 2027',
            subGroup: 'New Year 2027',
            engine: 'arch_gate',
            transMode: 'static_pop',
            accentMotif: 'times_ball',
            dualStage: false,
            lead: 'NEW YEAR',
            tail: '2027',
            glow: '#38BDF8',
            tailGlow: '#FDE047',
            bulb: '#F0F9FF',
            leadFont: 'Montserrat',
            font: 'Cinzel',
            keywords: 'new year 2027 times square ball crystal 时代广场 水晶球 霓虹',
        },
        {
            id: 'neon2027_30_new_year_2027_emerald_gold',
            emoji: '🍀',
            label: '幸运翡翠金双管 · New Year 2027',
            subGroup: 'New Year 2027',
            engine: 'marquee_bulb',
            transMode: 'static_pop',
            accentMotif: 'starburst',
            dualStage: false,
            lead: 'New Year',
            tail: '2027',
            glow: '#10B981',
            tailGlow: '#FACC15',
            bulb: '#ECFDF5',
            leadFont: 'Playfair Display',
            font: 'Georgia',
            keywords: 'new year 2027 emerald green gold lucky 翡翠绿 鎏金 跑马灯',
        },
        {
            id: 'neon2027_31_new_year_2027_aurora_cyan',
            emoji: '🌌',
            label: '极光冰蓝撞金管 · New Year 2027',
            subGroup: 'New Year 2027',
            engine: 'cyber_dual',
            transMode: 'static_pop',
            accentMotif: 'starburst',
            dualStage: false,
            lead: 'NEW YEAR',
            tail: '2027',
            glow: '#22D3EE',
            tailGlow: '#FDE047',
            bulb: '#ECFEFF',
            leadFont: 'Montserrat',
            font: 'Montserrat',
            keywords: 'new year 2027 aurora cyan gold neon 极光 冰蓝 撞色霓虹',
        },
        {
            id: 'neon2027_32_new_year_2027_ruby_velvet',
            emoji: '🍷',
            label: '红宝石丝绒霓虹 · New Year 2027',
            subGroup: 'New Year 2027',
            engine: 'glass_tube',
            transMode: 'static_pop',
            accentMotif: 'champagne',
            dualStage: false,
            lead: 'New Year',
            tail: '2027',
            glow: '#F43F5E',
            tailGlow: '#FDE68A',
            bulb: '#FFF1F2',
            leadFont: 'Playfair Display',
            font: 'Playfair Display',
            keywords: 'new year 2027 ruby velvet red gold 红宝石 丝绒 玻璃霓虹',
        },
        {
            id: 'neon2027_33_new_year_2027_violet_star',
            emoji: '🔮',
            label: '紫罗兰星辉霓虹 · New Year 2027',
            subGroup: 'New Year 2027',
            engine: 'vegas_diamond',
            transMode: 'static_pop',
            accentMotif: 'starburst',
            dualStage: false,
            lead: 'New Year',
            tail: '2027',
            glow: '#C084FC',
            tailGlow: '#FDE047',
            bulb: '#FAF5FF',
            leadFont: 'Dancing Script',
            font: 'Cinzel',
            keywords: 'new year 2027 violet purple star diamond 紫罗兰 星辉 钻石霓虹',
        },
        {
            id: 'neon2027_34_happy_ny_2027_marquee',
            emoji: '🎬',
            label: '美式剧场灯排 · HAPPY NEW YEAR 2027',
            subGroup: 'New Year 2027',
            engine: 'broadway_rail',
            transMode: 'static_pop',
            accentMotif: 'fireworks',
            dualStage: false,
            lead: 'HAPPY NEW YEAR',
            tail: '2027',
            glow: '#F59E0B',
            tailGlow: '#FDE047',
            bulb: '#FFFBEB',
            leadFont: 'Montserrat',
            font: 'Georgia',
            keywords: 'happy new year 2027 broadway theater marquee 剧场 灯排 跑马灯',
        },

        // ── Group D: Welcome 2027 / Blessed 2027 / 2026→2027 高频祈福变体（6 款）──
        {
            id: 'neon2027_35_welcome_2027_bulb',
            emoji: '🌟',
            label: '琥珀迎新跑马灯 · Welcome 2027',
            subGroup: 'Welcome & Blessed 2027',
            engine: 'marquee_bulb',
            transMode: 'static_pop',
            accentMotif: 'fireworks',
            dualStage: false,
            lead: 'Welcome',
            tail: '2027',
            glow: '#FBBF24',
            tailGlow: '#FB7185',
            bulb: '#FFFBEB',
            leadFont: 'Playfair Display',
            font: 'Georgia',
            keywords: 'welcome 2027 neon marquee bulb 迎新 欢迎 跑马灯',
        },
        {
            id: 'neon2027_36_blessed_2027_cross',
            emoji: '🙏',
            label: '圣殿蒙福金霓虹 · Blessed 2027',
            subGroup: 'Welcome & Blessed 2027',
            engine: 'arch_gate',
            transMode: 'static_pop',
            accentMotif: 'cross',
            dualStage: false,
            lead: 'Blessed',
            tail: '2027',
            glow: '#FEF08A',
            tailGlow: '#F59E0B',
            bulb: '#FFFBEB',
            leadFont: 'Dancing Script',
            font: 'Cinzel',
            keywords: 'blessed 2027 faith prayer cross neon 蒙福 圣殿 十字架 霓虹',
        },
        {
            id: 'neon2027_37_new_year_new_blessings',
            emoji: '🕊️',
            label: '新年新恩典花体 · New Year · New Blessings',
            subGroup: 'Welcome & Blessed 2027',
            engine: 'script_glass',
            transMode: 'static_pop',
            accentMotif: 'cross',
            dualStage: false,
            lead: 'New Year 2027',
            tail: 'New Blessings',
            glow: '#7DD3FC',
            tailGlow: '#FDE047',
            bulb: '#F0F9FF',
            leadFont: 'Cinzel',
            font: 'Dancing Script',
            keywords: 'new year new blessings 2027 grace prayer 新年新恩典 祝福 霓虹',
        },
        {
            id: 'neon2027_38_cheers_2027_champagne',
            emoji: '🥂',
            label: '香槟干杯霓虹灯 · Cheers to 2027',
            subGroup: 'Welcome & Blessed 2027',
            engine: 'aurora_prism',
            transMode: 'static_pop',
            accentMotif: 'champagne',
            dualStage: false,
            lead: 'Cheers to',
            tail: '2027',
            glow: '#FDE68A',
            tailGlow: '#F472B6',
            bulb: '#FFFBEB',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'cheers to 2027 champagne gold pink 干杯 香槟 霓虹',
        },
        {
            id: 'neon2027_39_2026_to_2027_mega_flip',
            emoji: '🔥',
            label: '超大翻牌跑马灯 · 2026→2027',
            subGroup: 'Welcome & Blessed 2027',
            engine: 'marquee_bulb',
            transMode: 'flip_up',
            accentMotif: 'fireworks',
            dualStage: true,
            stage1Lead: 'FAREWELL',
            stage1Tail: '2026',
            lead: 'WELCOME',
            tail: '2027',
            stage1Glow: '#F43F5E',
            stage1TailGlow: '#FB923C',
            glow: '#FDE047',
            tailGlow: '#F59E0B',
            bulb: '#FFFBEB',
            leadFont: 'Cinzel',
            font: 'Georgia',
            keywords: '2026 2027 farewell welcome flip marquee 跨年 翻牌 超大跑马灯',
        },
        {
            id: 'neon2027_40_cn_goodbye26_hello27',
            emoji: '🧧',
            label: '中文红金跨年灯 · 告别2026→你好2027',
            subGroup: 'Welcome & Blessed 2027',
            engine: 'marquee_bulb',
            transMode: 'flip_up',
            accentMotif: 'fireworks',
            dualStage: true,
            stage1Lead: '告别',
            stage1Tail: '2026',
            lead: '你好',
            tail: '2027',
            stage1Glow: '#38BDF8',
            stage1TailGlow: '#FDE68A',
            glow: '#FDE047',
            tailGlow: '#EF4444',
            bulb: '#FFFBEB',
            leadFont: 'Microsoft YaHei',
            font: 'Georgia',
            keywords: '告别2026 你好2027 新年快乐 中文 跨年 红金 跑马灯 霓虹',
        },
    ];

    // ── Group E (v4.9.16): 20 款「2027 跨年烟花氛围霓虹字」（字逐行浮现 + 背景烟花/垂柳/灯笼/烛光氛围）──
    const NEON_2027_FIREWORK_SPECS = [
        // 1) Goodbye 2026 → Hello 2027 跨年烟花双幕切字（6 款，41–46）
        {
            id: 'neon2027_41_fw_willow_goodbye_hello',
            emoji: '🎆',
            label: '垂柳金雨烟花 · Goodbye 2026→Hello 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'willow_gold',
            fwPrimary: '#FDE047',
            fwSecondary: '#FB923C',
            engine: 'marquee_bulb',
            transMode: 'flip_up',
            accentMotif: 'none',
            dualStage: true,
            stage1Lead: 'Goodbye',
            stage1Tail: '2026',
            lead: 'Hello',
            tail: '2027',
            stage1Glow: '#60A5FA',
            stage1TailGlow: '#BAE6FD',
            glow: '#FDE047',
            tailGlow: '#F59E0B',
            bulb: '#FFFBEB',
            leadFont: 'Playfair Display',
            font: 'Georgia',
            keywords: 'firework willow gold goodbye 2026 hello 2027 烟花 垂柳 金雨 跨年 霓虹字',
        },
        {
            id: 'neon2027_42_fw_peony_crimson_goodbye_hello',
            emoji: '🎇',
            label: '红金牡丹礼花 · Goodbye 2026→Hello 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'peony_crimson',
            fwPrimary: '#FF2A5F',
            fwSecondary: '#FDE047',
            engine: 'script_glass',
            transMode: 'wipe_spark',
            accentMotif: 'none',
            dualStage: true,
            stage1Lead: 'Goodbye',
            stage1Tail: '2026',
            lead: 'Hello',
            tail: '2027',
            stage1Glow: '#FDA4AF',
            stage1TailGlow: '#FDE68A',
            glow: '#FB7185',
            tailGlow: '#FACC15',
            bulb: '#FFFBEB',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'firework peony crimson red gold goodbye 2026 hello 2027 牡丹 礼花 烟花 霓虹',
        },
        {
            id: 'neon2027_43_fw_rocket_salvo_goodbye_hello',
            emoji: '🚀',
            label: '三连冲天礼花 · Goodbye 2026→Hello 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'rocket_salvo',
            fwPrimary: '#F59E0B',
            fwSecondary: '#EC4899',
            engine: 'broadway_rail',
            transMode: 'zoom_burst',
            accentMotif: 'starburst',
            dualStage: true,
            stage1Lead: 'GOODBYE',
            stage1Tail: '2026',
            lead: 'HELLO',
            tail: '2027',
            stage1Glow: '#38BDF8',
            stage1TailGlow: '#93C5FD',
            glow: '#FDE047',
            tailGlow: '#EF4444',
            bulb: '#FFFBEB',
            leadFont: 'Cinzel',
            font: 'Georgia',
            keywords: 'firework rocket salvo launch goodbye 2026 hello 2027 冲天 礼花 三连 烟花 霓虹',
        },
        {
            id: 'neon2027_44_fw_candle_bokeh_goodbye_hello',
            emoji: '🕯️',
            label: '烛光星雨烟花 · Goodbye 2026→Hello 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'candle_bokeh',
            fwPrimary: '#FBBF24',
            fwSecondary: '#FB923C',
            engine: 'script_glass',
            transMode: 'wipe_spark',
            accentMotif: 'none',
            dualStage: true,
            stage1Lead: 'Goodbye',
            stage1Tail: '2026',
            lead: 'Hello',
            tail: '2027',
            stage1Glow: '#FED7AA',
            stage1TailGlow: '#FDBA74',
            glow: '#FEF08A',
            tailGlow: '#F59E0B',
            bulb: '#FFFDF5',
            leadFont: 'Dancing Script',
            font: 'Cinzel',
            keywords: 'candle bokeh warm spark firework goodbye 2026 hello 2027 烛光 散景 暖金 烟花 霓虹',
        },
        {
            id: 'neon2027_45_fw_aurora_crackle_goodbye_hello',
            emoji: '🌌',
            label: '极光爆闪烟花 · Goodbye 2026→Hello 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'aurora_crackle',
            fwPrimary: '#38BDF8',
            fwSecondary: '#F472B6',
            engine: 'aurora_prism',
            transMode: 'flicker_swap',
            accentMotif: 'starburst',
            dualStage: true,
            stage1Lead: 'Goodbye',
            stage1Tail: '2026',
            lead: 'Hello',
            tail: '2027',
            stage1Glow: '#38BDF8',
            stage1TailGlow: '#C084FC',
            glow: '#22D3EE',
            tailGlow: '#FDE047',
            bulb: '#FFFFFF',
            leadFont: 'Dancing Script',
            font: 'Montserrat',
            keywords: 'aurora crackle neon firework goodbye 2026 hello 2027 极光 爆闪 星空 烟花 霓虹',
        },
        {
            id: 'neon2027_46_fw_lantern_cn_goodbye_hello',
            emoji: '🏮',
            label: '红灯笼烟花夜 · 告别2026→你好2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'lantern_gala',
            fwPrimary: '#EF4444',
            fwSecondary: '#FDE047',
            engine: 'marquee_bulb',
            transMode: 'flip_up',
            accentMotif: 'none',
            dualStage: true,
            stage1Lead: '告别',
            stage1Tail: '2026',
            lead: '你好',
            tail: '2027',
            stage1Glow: '#FCA5A5',
            stage1TailGlow: '#FDE68A',
            glow: '#FDE047',
            tailGlow: '#EF4444',
            bulb: '#FFFBEB',
            leadFont: 'Microsoft YaHei',
            font: 'Georgia',
            keywords: 'red lantern firework chinese 告别 2026 你好 2027 红灯笼 烟花 跨年 中文 霓虹',
        },

        // 2) Hello 2027 / Hello JANUARY 2027 实拍天空烟花字（5 款，47–51）
        {
            id: 'neon2027_47_fw_fb_sky_january_2027',
            emoji: '🎆',
            label: 'FB同款实拍天空烟花 · Hello JANUARY 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'fb_real_sky',
            fwPrimary: '#FDE8B0',
            fwSecondary: '#8CD3FF',
            fwTertiary: '#FFB8CE',
            engine: 'editorial_sky_glow',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Hello',
            tail: 'JANUARY 2027',
            subCaption: 'New Chapter Begins',
            glow: '#FFFFFF',
            tailGlow: '#FFEE22',
            bulb: '#FFFBEB',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'fb reel sky fireworks hello january 2027 new chapter begins 同款 实拍 天空 烟花',
        },
        {
            id: 'neon2027_48_fw_gold_chrysanthemum_hello',
            emoji: '🎇',
            label: '实拍垂柳金雨烟花 · Hello 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'willow_gold',
            fwPrimary: '#FDE6A8',
            fwSecondary: '#F6B868',
            engine: 'marquee_bulb',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Hello',
            tail: '2027',
            glow: '#FDE047',
            tailGlow: '#F59E0B',
            bulb: '#FFFBEB',
            leadFont: 'Georgia',
            font: 'Georgia',
            keywords: 'firework chrysanthemum gold willow hello 2027 鎏金 垂柳 实拍 烟花 霓虹',
        },
        {
            id: 'neon2027_49_fw_rose_champagne_hello',
            emoji: '🌸',
            label: '玫瑰香槟烛光烟花 · Hello 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'candle_bokeh',
            fwPrimary: '#FFC2D4',
            fwSecondary: '#FDE6B0',
            engine: 'script_glass',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Hello',
            tail: '2027',
            glow: '#F9A8D4',
            tailGlow: '#FDE047',
            bulb: '#FFF1F2',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'rose pink champagne bokeh firework hello 2027 玫瑰 香槟 烛光 烟花 霓虹',
        },
        {
            id: 'neon2027_50_fw_waterfall_spark_hello',
            emoji: '✨',
            label: '银蓝星雨烟花瀑布 · Hello 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'waterfall_spark',
            fwPrimary: '#DDF2FF',
            fwSecondary: '#FDE8B0',
            engine: 'glass_tube',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Hello',
            tail: '2027',
            glow: '#7DD3FC',
            tailGlow: '#FDE047',
            bulb: '#FFFFFF',
            leadFont: 'Playfair Display',
            font: 'Cinzel',
            keywords: 'waterfall cascade spark firework hello 2027 烟花瀑布 银蓝 星雨 霓虹',
        },
        {
            id: 'neon2027_51_fw_lantern_warm_hello',
            emoji: '🏮',
            label: '红灯笼暖光烟花 · Hello 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'lantern_gala',
            fwPrimary: '#F05252',
            fwSecondary: '#FDE6A8',
            engine: 'marquee_bulb',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Hello',
            tail: '2027',
            glow: '#FDE68A',
            tailGlow: '#EF4444',
            bulb: '#FFFBEB',
            leadFont: 'Playfair Display',
            font: 'Georgia',
            keywords: 'red lantern warm firework hello 2027 红灯笼 暖光 烟花 跑马灯 霓虹',
        },

        // 3) New Year 2027 & Happy New Year 2027 跨年盛典烟花霓虹（6 款，52–57）
        {
            id: 'neon2027_52_fw_grand_gala_newyear',
            emoji: '🎆',
            label: '跨年盛典金雨 · New Year 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'peony_crimson',
            fwPrimary: '#F59E0B',
            fwSecondary: '#EF4444',
            engine: 'marquee_bulb',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'New Year',
            tail: '2027',
            glow: '#FDE047',
            tailGlow: '#EF4444',
            bulb: '#FFFBEB',
            leadFont: 'Georgia',
            font: 'Georgia',
            keywords: 'grand gala firework new year 2027 跨年 盛典 金红 烟花 跑马灯 霓虹',
        },
        {
            id: 'neon2027_53_fw_happy_newyear_willow',
            emoji: '👑',
            label: '鎏金瀑布烟花 · Happy New Year 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'willow_gold',
            fwPrimary: '#FEF08A',
            fwSecondary: '#F97316',
            engine: 'sparkler_gold',
            transMode: 'word_reveal',
            accentMotif: 'crown',
            dualStage: false,
            lead: 'Happy New Year',
            tail: '2027',
            glow: '#FDE047',
            tailGlow: '#FB923C',
            bulb: '#FFFBEB',
            leadFont: 'Playfair Display',
            font: 'Cinzel',
            keywords: 'willow gold firework happy new year 2027 皇冠 鎏金 垂柳 烟花 新年快乐 霓虹',
        },
        {
            id: 'neon2027_54_fw_times_sq_skyline_newyear',
            emoji: '🪩',
            label: '时代广场礼花夜 · New Year 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'rocket_salvo',
            fwPrimary: '#38BDF8',
            fwSecondary: '#FDE047',
            engine: 'cyber_dual',
            transMode: 'word_reveal',
            accentMotif: 'times_ball',
            dualStage: false,
            lead: 'NEW YEAR',
            tail: '2027',
            glow: '#38BDF8',
            tailGlow: '#FDE047',
            bulb: '#F0F9FF',
            leadFont: 'Montserrat',
            font: 'Cinzel',
            keywords: 'times square firework crystal ball new year 2027 时代广场 水晶球 礼花 烟花 霓虹',
        },
        {
            id: 'neon2027_55_fw_candle_blessing_newyear',
            emoji: '🕯️',
            label: '烛光圣洁礼花 · Happy New Year 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'candle_bokeh',
            fwPrimary: '#FDE68A',
            fwSecondary: '#F59E0B',
            engine: 'script_glass',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Happy New Year',
            tail: '2027',
            glow: '#FDE68A',
            tailGlow: '#FACC15',
            bulb: '#FFFFFF',
            leadFont: 'Playfair Display',
            font: 'Cinzel',
            keywords: 'candlelight bokeh warm blessing firework happy new year 2027 烛光 圣洁 香槟 烟花 霓虹',
        },
        {
            id: 'neon2027_56_fw_ruby_lantern_newyear',
            emoji: '🏮',
            label: '绯红灯笼礼花 · New Year 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'lantern_gala',
            fwPrimary: '#E11D48',
            fwSecondary: '#FDE047',
            engine: 'glass_tube',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'New Year',
            tail: '2027',
            glow: '#FB7185',
            tailGlow: '#FDE047',
            bulb: '#FFF1F2',
            leadFont: 'Playfair Display',
            font: 'Georgia',
            keywords: 'ruby red lantern firework new year 2027 绯红 红灯笼 礼花 烟花 霓虹',
        },
        {
            id: 'neon2027_57_fw_emerald_gold_newyear',
            emoji: '🍀',
            label: '翠金星雨礼花 · New Year 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'ring_salvo',
            fwPrimary: '#34D399',
            fwSecondary: '#FACC15',
            engine: 'marquee_bulb',
            transMode: 'word_reveal',
            accentMotif: 'starburst',
            dualStage: false,
            lead: 'New Year',
            tail: '2027',
            glow: '#34D399',
            tailGlow: '#FACC15',
            bulb: '#ECFDF5',
            leadFont: 'Playfair Display',
            font: 'Georgia',
            keywords: 'emerald green gold firework new year 2027 翡翠 翠金 星雨 礼花 烟花 霓虹',
        },

        // 4) 跨年祝福 / 信仰蒙福 / 中文灯笼烟花霓虹（3 款，58–60）
        {
            id: 'neon2027_58_fw_blessed_2027_gold',
            emoji: '✝️',
            label: '恩典圣光烟花 · Blessed 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'candle_bokeh',
            fwPrimary: '#FEF08A',
            fwSecondary: '#F59E0B',
            engine: 'glass_tube',
            transMode: 'word_reveal',
            accentMotif: 'cross',
            dualStage: false,
            lead: 'Blessed',
            tail: '2027',
            glow: '#FEF08A',
            tailGlow: '#F59E0B',
            bulb: '#FFFBEB',
            leadFont: 'Dancing Script',
            font: 'Cinzel',
            keywords: 'blessed 2027 cross candle gold firework faith 恩典 蒙福 十字架 烛光 烟花 霓虹',
        },
        {
            id: 'neon2027_59_fw_cheers_2027_champagne',
            emoji: '🥂',
            label: '香槟烟花之夜 · Cheers to 2027',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'waterfall_spark',
            fwPrimary: '#FDE68A',
            fwSecondary: '#F472B6',
            engine: 'script_glass',
            transMode: 'word_reveal',
            accentMotif: 'champagne',
            dualStage: false,
            lead: 'Cheers to',
            tail: '2027',
            glow: '#FDE68A',
            tailGlow: '#F472B6',
            bulb: '#FFFBEB',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'cheers 2027 champagne firework waterfall 干杯 香槟 烟花之夜 霓虹',
        },
        {
            id: 'neon2027_60_fw_happy_2027_cn_lantern',
            emoji: '🧨',
            label: '灯火烟花跨年 · 2027 新年快乐',
            subGroup: '烟花氛围霓虹',
            fireworkScene: 'lantern_gala',
            fwPrimary: '#EF4444',
            fwSecondary: '#FDE047',
            engine: 'marquee_bulb',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: '2027',
            tail: '新年快乐',
            glow: '#FDE047',
            tailGlow: '#EF4444',
            bulb: '#FFFBEB',
            leadFont: 'Georgia',
            font: 'Microsoft YaHei',
            keywords: '2027 新年快乐 红灯笼 烟花 跨年 中文 喜庆 灯火 跑马灯 霓虹',
        },
    ];

    NEON_2027_WORD_SPECS.push(...NEON_2027_FIREWORK_SPECS);

    // ── Group F (v4.9.17): 24 款「2027一月三行排版 + 碎钻星芒字体 + 极简美式倒计时（时代广场/美国农场/红雀鸟）」──
    const NEON_2027_JAN_DIAMOND_SPECS = [
        // 1) Hello January 2027 三行高定迎新出字系列（8 款，#61–#68）
        {
            id: 'neon2027_61_jan_hello_january_gold',
            emoji: '✨',
            label: '一月迎新三行 · Hello JANUARY 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'editorial_jan',
            fireworkScene: 'fb_real_sky',
            fwPrimary: '#FDE8B0',
            fwSecondary: '#8CD3FF',
            fwTertiary: '#FFB8CE',
            engine: 'editorial_sky_glow',
            transMode: 'jan_shimmer_dissolve',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Hello',
            tail: 'JANUARY 2027',
            subCaption: 'New Chapter Begins',
            glow: '#FFFFFF',
            tailGlow: '#FFEE22',
            bulb: '#FFFBEB',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'hello january 2027 new chapter begins 一月 迎新 三行排版 手写出字 烟花',
        },
        {
            id: 'neon2027_62_jan_welcome_january_rose',
            emoji: '🌸',
            label: '玫瑰香槟一月 · Welcome JANUARY 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'editorial_jan',
            fireworkScene: 'peony_crimson',
            fwPrimary: '#F9A8D4',
            fwSecondary: '#FDE6B0',
            engine: 'editorial_sky_glow',
            transMode: 'jan_editorial_wipe',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Welcome',
            tail: 'JANUARY 2027',
            subCaption: 'Fresh Start · New Blessings',
            glow: '#FFF5F7',
            tailGlow: '#FBCFE8',
            bulb: '#FFF1F2',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'welcome january 2027 fresh start new blessings 玫瑰香槟 一月 迎新 烟花',
        },
        {
            id: 'neon2027_63_jan_hello_january_ice',
            emoji: '❄️',
            label: '冰钻银白一月 · Hello JANUARY 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'editorial_jan',
            fireworkScene: 'waterfall_spark',
            fwPrimary: '#E0F2FE',
            fwSecondary: '#BAE6FD',
            engine: 'editorial_sky_glow',
            transMode: 'jan_shimmer_dissolve',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Hello',
            tail: 'JANUARY 2027',
            subCaption: 'Peace, Joy & Grace',
            glow: '#FFFFFF',
            tailGlow: '#BAE6FD',
            bulb: '#FFFFFF',
            leadFont: 'Dancing Script',
            font: 'Cinzel',
            keywords: 'hello january 2027 peace joy grace 冰钻 银白 一月 迎新 烟花',
        },
        {
            id: 'neon2027_64_jan_blessed_january_faith',
            emoji: '🕯️',
            label: '蒙福一月祷告 · Blessed JANUARY 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'editorial_jan',
            fireworkScene: 'candle_bokeh',
            fwPrimary: '#FDE68A',
            fwSecondary: '#F59E0B',
            engine: 'editorial_sky_glow',
            transMode: 'jan_editorial_wipe',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Blessed',
            tail: 'JANUARY 2027',
            subCaption: 'New Mercies Every Morning',
            glow: '#FFFDF5',
            tailGlow: '#FDE047',
            bulb: '#FFFBEB',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'blessed january 2027 new mercies every morning 蒙福 一月 烛光 祷告 烟花',
        },
        {
            id: 'neon2027_65_jan_dear_january_dawn',
            emoji: '🌅',
            label: '晨光序章一月 · Dear JANUARY 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'editorial_jan',
            fireworkScene: 'willow_gold',
            fwPrimary: '#FEF08A',
            fwSecondary: '#FBBF24',
            engine: 'editorial_sky_glow',
            transMode: 'jan_editorial_wipe',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Dear',
            tail: 'JANUARY 2027',
            subCaption: 'May Every Dream Come True',
            glow: '#FFFBEB',
            tailGlow: '#FDE68A',
            bulb: '#FFFBEB',
            leadFont: 'Dancing Script',
            font: 'Cinzel',
            keywords: 'dear january 2027 dreams come true 晨光 序章 一月 迎新 垂柳烟花',
        },
        {
            id: 'neon2027_66_jan_welcome_2027_chapter',
            emoji: '📖',
            label: '新年新篇章 · Welcome 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'editorial_jan',
            fireworkScene: 'fb_real_sky',
            fwPrimary: '#FDE8B0',
            fwSecondary: '#93C5FD',
            fwTertiary: '#FBCFE8',
            engine: 'editorial_sky_glow',
            transMode: 'jan_shimmer_dissolve',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Welcome',
            tail: '2027',
            subCaption: 'A Brand New Chapter Begins',
            glow: '#FFFFFF',
            tailGlow: '#FFEE33',
            bulb: '#FFFBEB',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'welcome 2027 brand new chapter begins 新篇章 迎新 三行 烟花',
        },
        {
            id: 'neon2027_67_jan_hello_2027_grace',
            emoji: '🕊️',
            label: '恩典迎新三行 · Hello 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'editorial_jan',
            fireworkScene: 'candle_bokeh',
            fwPrimary: '#FEF08A',
            fwSecondary: '#FDBA74',
            engine: 'editorial_sky_glow',
            transMode: 'jan_editorial_wipe',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Hello',
            tail: '2027',
            subCaption: 'Faith · Hope · Love',
            glow: '#FFFFFF',
            tailGlow: '#FDE047',
            bulb: '#FFFBEB',
            leadFont: 'Dancing Script',
            font: 'Cinzel',
            keywords: 'hello 2027 faith hope love 恩典 迎新 烛光 三行排版 烟花',
        },
        {
            id: 'neon2027_68_jan_cn_hello_january',
            emoji: '🏮',
            label: '中文一月迎新 · 你好 2027 一月',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'editorial_jan',
            fireworkScene: 'lantern_gala',
            fwPrimary: '#EF4444',
            fwSecondary: '#FDE047',
            engine: 'editorial_sky_glow',
            transMode: 'jan_shimmer_dissolve',
            accentMotif: 'none',
            dualStage: false,
            lead: '你好 · 一月',
            tail: '2027',
            subCaption: '新篇章由此开启',
            glow: '#FFFBEB',
            tailGlow: '#FDE047',
            bulb: '#FFFBEB',
            leadFont: 'Microsoft YaHei',
            font: 'Playfair Display',
            keywords: '你好 2027 一月 新篇章 红灯笼 中文 迎新 烟花',
        },

        // 2) 碎钻星芒高奢字体系列（8 款，#69–#76，参考 FB 1163856793183109 碎钻纹理 + 字角十字星芒）
        {
            id: 'neon2027_69_dia_rose_blessing_2027',
            emoji: '💎',
            label: '粉钻碎钻爆款 · Happy New Year! 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'diamond_glitter',
            diamondPalette: 'rose_diamond',
            fireworkScene: 'peony_crimson',
            fwPrimary: '#F4A6BA',
            fwSecondary: '#FFFFFF',
            engine: 'diamond_glitter',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            preLead: 'Wishing you a',
            lead: 'Happy New Year!',
            tail: '2027',
            subCaption: 'May God fill your year with',
            subCaption2: 'hope, joy & peace.',
            glow: '#FFFFFF',
            tailGlow: '#F2B8C6',
            bulb: '#FFFFFF',
            leadFont: 'Playfair Display',
            font: 'Playfair Display',
            keywords: 'diamond glitter rose pink 2027 happy new year blessing 粉钻 碎钻 钻石质感 星芒',
        },
        {
            id: 'neon2027_70_dia_platinum_january_2027',
            emoji: '💍',
            label: '白金碎钻一月 · Hello JANUARY 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'diamond_glitter',
            diamondPalette: 'platinum_silver',
            fireworkScene: 'fb_real_sky',
            fwPrimary: '#F1F5F9',
            fwSecondary: '#BAE6FD',
            fwTertiary: '#FDE8B0',
            engine: 'diamond_glitter',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Hello',
            tail: 'JANUARY 2027',
            subCaption: 'New Chapter Begins',
            glow: '#FFFFFF',
            tailGlow: '#E2E8F0',
            bulb: '#FFFFFF',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'platinum silver diamond glitter hello january 2027 白金 碎钻 一月 星芒',
        },
        {
            id: 'neon2027_71_dia_champagne_gold_2027',
            emoji: '👑',
            label: '香槟金钻尊享 · Happy New Year 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'diamond_glitter',
            diamondPalette: 'champagne_gold',
            fireworkScene: 'willow_gold',
            fwPrimary: '#FDE6A8',
            fwSecondary: '#F59E0B',
            engine: 'diamond_glitter',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Happy New Year',
            tail: '2027',
            subCaption: 'May Your Year Shine Bright',
            glow: '#FFFDF5',
            tailGlow: '#F5CE72',
            bulb: '#FFFBEB',
            leadFont: 'Playfair Display',
            font: 'Playfair Display',
            keywords: 'champagne gold diamond glitter happy new year 2027 香槟金 碎钻 星芒 烟花',
        },
        {
            id: 'neon2027_72_dia_rose_hello_2027',
            emoji: '🌷',
            label: '玫瑰粉钻焕新 · Hello 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'diamond_glitter',
            diamondPalette: 'rose_diamond',
            fireworkScene: 'candle_bokeh',
            fwPrimary: '#F9A8D4',
            fwSecondary: '#FFFDF5',
            engine: 'diamond_glitter',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Hello',
            tail: '2027',
            subCaption: 'Welcome New Beginnings',
            glow: '#FFF5F7',
            tailGlow: '#F4A6BA',
            bulb: '#FFFFFF',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'rose pink diamond hello 2027 new beginnings 玫瑰粉钻 碎钻 星芒',
        },
        {
            id: 'neon2027_73_dia_ice_blue_2027',
            emoji: '🧊',
            label: '冰蓝海钻星芒 · Hello January 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'diamond_glitter',
            diamondPalette: 'ice_sapphire',
            fireworkScene: 'waterfall_spark',
            fwPrimary: '#BAE6FD',
            fwSecondary: '#FFFFFF',
            engine: 'diamond_glitter',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Hello',
            tail: 'JANUARY 2027',
            subCaption: 'Peace · Grace · Wonder',
            glow: '#FFFFFF',
            tailGlow: '#93C5FD',
            bulb: '#FFFFFF',
            leadFont: 'Dancing Script',
            font: 'Cinzel',
            keywords: 'ice blue sapphire diamond hello january 2027 冰蓝 碎钻 星芒 烟花',
        },
        {
            id: 'neon2027_74_dia_blessed_faith_2027',
            emoji: '✝️',
            label: '圣光金钻祝福 · Blessed 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'diamond_glitter',
            diamondPalette: 'champagne_gold',
            fireworkScene: 'candle_bokeh',
            fwPrimary: '#FEF08A',
            fwSecondary: '#F59E0B',
            engine: 'diamond_glitter',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Blessed',
            tail: '2027',
            subCaption: 'Walking in God’s Grace',
            glow: '#FFFDF5',
            tailGlow: '#F5CE72',
            bulb: '#FFFBEB',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'blessed 2027 gold diamond glitter faith grace 圣光 金钻 碎钻 信仰',
        },
        {
            id: 'neon2027_75_dia_ruby_gold_2027',
            emoji: '❤️',
            label: '红宝石金钻夜 · New Year 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'diamond_glitter',
            diamondPalette: 'ruby_rose',
            fireworkScene: 'peony_crimson',
            fwPrimary: '#FB7185',
            fwSecondary: '#FDE6B0',
            engine: 'diamond_glitter',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'New Year',
            tail: '2027',
            subCaption: 'Filled With Joy & Abundance',
            glow: '#FFF5F5',
            tailGlow: '#F472B6',
            bulb: '#FFFFFF',
            leadFont: 'Playfair Display',
            font: 'Playfair Display',
            keywords: 'ruby red diamond glitter new year 2027 红宝石 碎钻 星芒 烟花',
        },
        {
            id: 'neon2027_76_dia_emerald_crown_2027',
            emoji: '💚',
            label: '祖母绿钻星辉 · Welcome 2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'diamond_glitter',
            diamondPalette: 'emerald_diamond',
            fireworkScene: 'willow_gold',
            fwPrimary: '#6EE7B7',
            fwSecondary: '#FDE68A',
            engine: 'diamond_glitter',
            transMode: 'word_reveal',
            accentMotif: 'none',
            dualStage: false,
            lead: 'Welcome',
            tail: '2027',
            subCaption: 'A Year of Peace & Miracles',
            glow: '#ECFDF5',
            tailGlow: '#6EE7B7',
            bulb: '#FFFFFF',
            leadFont: 'Dancing Script',
            font: 'Playfair Display',
            keywords: 'emerald green diamond glitter welcome 2027 祖母绿 碎钻 星芒 烟花',
        },

        // 3) 极简美式地标倒计时 5→4→3→2→1→2027 + 出字后烟花绽放（8 款，#77–#84）
        {
            id: 'neon2027_77_cd_times_square_gold',
            emoji: '🗽',
            label: '极简倒计时 · 时代广场水晶球 5→1→2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'minimal_countdown',
            countdownLandmark: 'times_square',
            fireworkScene: 'fb_real_sky',
            fwPrimary: '#FDE8B0',
            fwSecondary: '#8CD3FF',
            fwTertiary: '#FFB8CE',
            engine: 'editorial_sky_glow',
            transMode: 'minimal_countdown',
            accentMotif: 'none',
            dualStage: false,
            lead: 'HAPPY NEW YEAR',
            tail: '2027',
            subCaption: 'Times Square · New York',
            glow: '#FFFDF5',
            tailGlow: '#FDE047',
            bulb: '#FFFBEB',
            leadFont: 'Montserrat',
            font: 'Playfair Display',
            keywords: 'countdown 5 4 3 2 1 2027 times square new york ball 时代广场 水晶球 倒计时 简约 烟花',
        },
        {
            id: 'neon2027_78_cd_american_farm_barn',
            emoji: '🏡',
            label: '极简倒计时 · 美国农场红谷仓 5→1→2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'minimal_countdown',
            countdownLandmark: 'american_farm',
            fireworkScene: 'willow_gold',
            fwPrimary: '#FDE6A8',
            fwSecondary: '#F59E0B',
            engine: 'editorial_sky_glow',
            transMode: 'minimal_countdown',
            accentMotif: 'none',
            dualStage: false,
            lead: 'HELLO',
            tail: '2027',
            subCaption: 'Peace & Blessings Home',
            glow: '#FFFBEB',
            tailGlow: '#FDE047',
            bulb: '#FFFBEB',
            leadFont: 'Montserrat',
            font: 'Playfair Display',
            keywords: 'countdown 5 4 3 2 1 2027 american farm red barn usa 美国农场 红谷仓 倒计时 简约 烟花',
        },
        {
            id: 'neon2027_79_cd_winter_cardinal_pine',
            emoji: '🐦',
            label: '极简倒计时 · 冬日红雀鸟松枝 5→1→2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'minimal_countdown',
            countdownLandmark: 'winter_cardinal',
            fireworkScene: 'candle_bokeh',
            fwPrimary: '#FDE68A',
            fwSecondary: '#FCA5A5',
            engine: 'editorial_sky_glow',
            transMode: 'minimal_countdown',
            accentMotif: 'none',
            dualStage: false,
            lead: 'BLESSED',
            tail: '2027',
            subCaption: 'Hope Arrives With Dawn',
            glow: '#FFFDF5',
            tailGlow: '#FDE68A',
            bulb: '#FFFBEB',
            leadFont: 'Montserrat',
            font: 'Playfair Display',
            keywords: 'countdown 5 4 3 2 1 2027 red cardinal bird winter pine 红雀鸟 松枝 倒计时 简约 烟花',
        },
        {
            id: 'neon2027_80_cd_cardinal_diamond_2027',
            emoji: '💎',
            label: '碎钻倒计时 · 红雀鸟碎钻 5→1→2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'minimal_countdown',
            countdownLandmark: 'winter_cardinal',
            diamondPalette: 'rose_diamond',
            fireworkScene: 'peony_crimson',
            fwPrimary: '#F4A6BA',
            fwSecondary: '#FFFFFF',
            engine: 'diamond_glitter',
            transMode: 'minimal_countdown',
            accentMotif: 'none',
            dualStage: false,
            lead: 'WELCOME',
            tail: '2027',
            subCaption: 'New Chapter Begins',
            glow: '#FFFFFF',
            tailGlow: '#F4A6BA',
            bulb: '#FFFFFF',
            leadFont: 'Montserrat',
            font: 'Playfair Display',
            keywords: 'countdown 5 4 3 2 1 2027 red cardinal diamond glitter 红雀鸟 碎钻 倒计时 烟花',
        },
        {
            id: 'neon2027_81_cd_times_square_diamond',
            emoji: '🪩',
            label: '碎钻倒计时 · 时代广场冰钻 5→1→2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'minimal_countdown',
            countdownLandmark: 'times_square',
            diamondPalette: 'platinum_silver',
            fireworkScene: 'waterfall_spark',
            fwPrimary: '#E0F2FE',
            fwSecondary: '#FDE8B0',
            engine: 'diamond_glitter',
            transMode: 'minimal_countdown',
            accentMotif: 'none',
            dualStage: false,
            lead: 'HELLO',
            tail: '2027',
            subCaption: 'Midnight Crystal Drop',
            glow: '#FFFFFF',
            tailGlow: '#E2E8F0',
            bulb: '#FFFFFF',
            leadFont: 'Montserrat',
            font: 'Playfair Display',
            keywords: 'countdown 5 4 3 2 1 2027 times square platinum diamond 时代广场 冰钻 碎钻 倒计时 烟花',
        },
        {
            id: 'neon2027_82_cd_country_chapel_faith',
            emoji: '⛪',
            label: '极简倒计时 · 美国乡村教堂 5→1→2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'minimal_countdown',
            countdownLandmark: 'country_chapel',
            fireworkScene: 'candle_bokeh',
            fwPrimary: '#FEF08A',
            fwSecondary: '#F59E0B',
            engine: 'editorial_sky_glow',
            transMode: 'minimal_countdown',
            accentMotif: 'none',
            dualStage: false,
            lead: 'GOD BLESS',
            tail: '2027',
            subCaption: 'Grace & Peace Always',
            glow: '#FFFDF5',
            tailGlow: '#FDE047',
            bulb: '#FFFBEB',
            leadFont: 'Montserrat',
            font: 'Playfair Display',
            keywords: 'countdown 5 4 3 2 1 2027 country chapel church faith 美国 乡村教堂 十字架 倒计时 烟花',
        },
        {
            id: 'neon2027_83_cd_nyc_skyline_minimal',
            emoji: '🏙️',
            label: '极简倒计时 · 曼哈顿金线天际线 5→1→2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'minimal_countdown',
            countdownLandmark: 'nyc_skyline',
            fireworkScene: 'fb_real_sky',
            fwPrimary: '#FDE8B0',
            fwSecondary: '#8CD3FF',
            fwTertiary: '#FBCFE8',
            engine: 'editorial_sky_glow',
            transMode: 'minimal_countdown',
            accentMotif: 'none',
            dualStage: false,
            lead: 'NEW YEAR',
            tail: '2027',
            subCaption: 'Shine Into 2027',
            glow: '#FFFDF5',
            tailGlow: '#FDE68A',
            bulb: '#FFFBEB',
            leadFont: 'Montserrat',
            font: 'Cinzel',
            keywords: 'countdown 5 4 3 2 1 2027 manhattan nyc skyline minimalist 曼哈顿 极简天际线 倒计时 烟花',
        },
        {
            id: 'neon2027_84_cd_midnight_clock_minimal',
            emoji: '🕰️',
            label: '极简倒计时 · 午夜金表 5→1→2027',
            subGroup: '一月迎新·碎钻·倒计时',
            packTier: 'jan_diamond_2027',
            styleFamily: 'minimal_countdown',
            countdownLandmark: 'minimal_clock',
            diamondPalette: 'champagne_gold',
            fireworkScene: 'willow_gold',
            fwPrimary: '#FDE6A8',
            fwSecondary: '#F59E0B',
            engine: 'diamond_glitter',
            transMode: 'minimal_countdown',
            accentMotif: 'none',
            dualStage: false,
            lead: 'HAPPY NEW YEAR',
            tail: '2027',
            subCaption: 'Strike of Midnight',
            glow: '#FFFDF5',
            tailGlow: '#F5CE72',
            bulb: '#FFFBEB',
            leadFont: 'Montserrat',
            font: 'Playfair Display',
            keywords: 'countdown 5 4 3 2 1 2027 midnight clock watch gold 午夜时钟 金表 极简 倒计时 烟花',
        },
    ];

    NEON_2027_WORD_SPECS.push(...NEON_2027_JAN_DIAMOND_SPECS);

    const NEON_2027_WORD_MAP = Object.fromEntries(NEON_2027_WORD_SPECS.map((s) => [s.id, s]));

    // Quick phrase switcher presets (prepended to UNIVERSAL_HOLIDAY_PHRASE_PRESETS)
    const NEON_2027_QUICK_PHRASES = [
        { id: 'hello_jan_2027', label: '✨ 一月迎新：Hello JANUARY 2027', lead: 'Hello', tail: 'JANUARY 2027', c1: '#FFFFFF', c2: '#FFEE22' },
        { id: 'welcome_jan_2027', label: '🌸 一月祝福：Welcome JANUARY 2027', lead: 'Welcome', tail: 'JANUARY 2027', c1: '#FFF5F7', c2: '#FBCFE8' },
        { id: 'diamond_2027', label: '💎 碎钻祝福：Happy New Year! 2027', lead: 'Happy New Year!', tail: '2027', c1: '#FFFFFF', c2: '#F4A6BA' },
        { id: 'goodbye26_hello27', label: '🎆 跨年双幕：Goodbye 2026 → Hello 2027', lead: 'Goodbye 2026', tail: 'Hello 2027', c1: '#38BDF8', c2: '#FDE047' },
        { id: 'hello_2027', label: '✨ 焕新霓虹：Hello 2027', lead: 'Hello', tail: '2027', c1: '#F59E0B', c2: '#FACC15' },
        { id: 'new_year_2027', label: '🎊 新年霓虹：New Year 2027', lead: 'New Year', tail: '2027', c1: '#F59E0B', c2: '#EF4444' },
        { id: 'happy_ny_2027', label: '🎇 庆典霓虹：Happy New Year 2027', lead: 'Happy New Year', tail: '2027', c1: '#FDE047', c2: '#EC4899' },
        { id: 'welcome_2027', label: '🌟 迎新霓虹：Welcome 2027', lead: 'Welcome', tail: '2027', c1: '#FBBF24', c2: '#FB7185' },
        { id: 'blessed_2027', label: '🙏 蒙福新年：Blessed 2027', lead: 'Blessed', tail: '2027', c1: '#FEF08A', c2: '#F59E0B' },
        { id: 'cheers_2027', label: '🥂 干杯跨年：Cheers to 2027', lead: 'Cheers to', tail: '2027', c1: '#FDE68A', c2: '#F472B6' },
        { id: 'cn_goodbye26_hello27', label: '🧧 中文跨年：告别2026 → 你好2027', lead: '告别 2026', tail: '你好 2027', c1: '#FDE047', c2: '#EF4444' },
        { id: 'cn_happy_2027', label: '🏮 红灯笼跨年：2027 新年快乐', lead: '2027', tail: '新年快乐', c1: '#FDE047', c2: '#EF4444' },
    ];

    // 30 Flagship Openers (10 NEW Jan/Diamond/Minimal Countdown Openers pinned FIRST + 8 Fireworks + 12 Classic)
    const NEON_2027_INTRO_PRESET_SPECS = [
        // 10 NEW v4.9.17 Flagship Openers (pinned at very top!)
        'neon2027_61_jan_hello_january_gold',
        'neon2027_62_jan_welcome_january_rose',
        'neon2027_69_dia_rose_blessing_2027',
        'neon2027_70_dia_platinum_january_2027',
        'neon2027_77_cd_times_square_gold',
        'neon2027_78_cd_american_farm_barn',
        'neon2027_79_cd_winter_cardinal_pine',
        'neon2027_80_cd_cardinal_diamond_2027',
        'neon2027_82_cd_country_chapel_faith',
        'neon2027_84_cd_midnight_clock_minimal',
        // 8 Photorealistic Fireworks-Backdrop Word-Reveal Openers
        'neon2027_47_fw_fb_sky_january_2027',
        'neon2027_41_fw_willow_goodbye_hello',
        'neon2027_42_fw_peony_crimson_goodbye_hello',
        'neon2027_44_fw_candle_bokeh_goodbye_hello',
        'neon2027_46_fw_lantern_cn_goodbye_hello',
        'neon2027_48_fw_gold_chrysanthemum_hello',
        'neon2027_52_fw_grand_gala_newyear',
        'neon2027_60_fw_happy_2027_cn_lantern',
        // 12 Classic 2027 Neon Openers
        'neon2027_01_goodbye_hello_bulb',
        'neon2027_02_goodbye_hello_script',
        'neon2027_03_goodbye_hello_broadway',
        'neon2027_04_goodbye_hello_flicker',
        'neon2027_06_goodbye_hello_cyber',
        'neon2027_08_goodbye_hello_sparkler',
        'neon2027_12_365_goodbye_hello',
        'neon2027_15_hello_2027_gold_bulb',
        'neon2027_16_hello_2027_rose_script',
        'neon2027_25_new_year_2027_bulb',
        'neon2027_29_new_year_2027_times_sq',
        'neon2027_36_blessed_2027_cross',
    ].map((specId) => {
        const spec = NEON_2027_WORD_MAP[specId];
        const isCountdown = spec.styleFamily === 'minimal_countdown';
        const isDiamond = spec.styleFamily === 'diamond_glitter';
        const isJan = spec.styleFamily === 'editorial_jan';
        return {
            id: `intro_${specId}`,
            specId,
            name: `${spec.emoji} ${spec.label}`,
            tag: isCountdown
                ? `极简美式倒计时开场：5→4→3→2→1 干净倒数后定版 ${spec.tail}，出字瞬间绽放实拍天空烟花（文字/配色可改）`
                : (isDiamond
                    ? `碎钻星芒高奢开场：锐利高对比衬线内嵌动态碎钻纹理 + 字角十字星芒点缀（文字/配色可改）`
                    : (isJan
                        ? `2027 一月三行迎新开场：首行手写体左向右轻拭出字 + 耀金衬线定版 + 实拍天空烟花（文字/配色可改）`
                        : (spec.fireworkScene
                            ? (spec.dualStage
                                ? `烟花氛围双幕开场：背景绽放跨年烟花与暖光散景，${spec.stage1Lead} ${spec.stage1Tail} 过渡燃亮 ${spec.lead} ${spec.tail}（文字/配色可改）`
                                : `烟花氛围字现开场：背景绽放跨年烟花与暖光氛围，${spec.lead} ${spec.tail} 霓虹逐行点亮浮现（文字/配色可改）`)
                            : (spec.dualStage
                                ? `双幕霓虹开场：${spec.stage1Lead} ${spec.stage1Tail} 过渡燃放烟花点亮 ${spec.lead} ${spec.tail}（文字/配色可改）`
                                : `悬浮零底框霓虹开场：${spec.lead} ${spec.tail} 立体灯管与跑马灯珠呼吸闪烁（文字/配色可改）`)))),
            duration: isCountdown ? 6.5 : (spec.dualStage ? 4.4 : 4.2),
            audioId: (isCountdown || spec.dualStage) ? 'countdown_321_tension' : 'curtain_grand_fanfare',
            spec,
        };
    });

    // ═══════════════════════════════════════════════════════════════════════
    // 2. Color, Math & Glyph-Contour Bulb Sampling Utilities
    // ═══════════════════════════════════════════════════════════════════════
    function _hexToRgb(hex, fallback = [245, 158, 11]) {
        const clean = String(hex || '').replace('#', '').trim();
        if (clean.length === 3) {
            const r = parseInt(clean[0] + clean[0], 16);
            const g = parseInt(clean[1] + clean[1], 16);
            const b = parseInt(clean[2] + clean[2], 16);
            if (!Number.isNaN(r)) return [r, g, b];
        } else if (clean.length >= 6) {
            const r = parseInt(clean.slice(0, 2), 16);
            const g = parseInt(clean.slice(2, 4), 16);
            const b = parseInt(clean.slice(4, 6), 16);
            if (!Number.isNaN(r)) return [r, g, b];
        }
        return fallback;
    }

    function _rgba(hex, alpha, fallback) {
        const [r, g, b] = _hexToRgb(hex, fallback);
        return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, Number(alpha) || 0)).toFixed(3)})`;
    }

    function _mixHex(hexA, hexB, t) {
        const k = Math.max(0, Math.min(1, Number(t) || 0));
        const [r1, g1, b1] = _hexToRgb(hexA);
        const [r2, g2, b2] = _hexToRgb(hexB);
        const r = Math.round(r1 + (r2 - r1) * k);
        const g = Math.round(g1 + (g2 - g1) * k);
        const b = Math.round(b1 + (b2 - b1) * k);
        return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    }

    function _shadeHex(hex, mul) {
        const [r, g, b] = _hexToRgb(hex);
        const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
        const nr = mul >= 1 ? clamp(r + (255 - r) * (mul - 1)) : clamp(r * mul);
        const ng = mul >= 1 ? clamp(g + (255 - g) * (mul - 1)) : clamp(g * mul);
        const nb = mul >= 1 ? clamp(b + (255 - b) * (mul - 1)) : clamp(b * mul);
        return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
    }

    function _measureWidth(ctx, str, fontPx) {
        if (!str) return 0;
        if (typeof ctx.measureText === 'function') {
            try {
                const w = Number(ctx.measureText(str)?.width);
                if (w > 0) return w;
            } catch (_) {}
        }
        return str.length * fontPx * 0.56;
    }

    function _fontStackFor(family, isItalic = false, weight = 900, fontPx = 24) {
        const fam = String(family || 'Georgia').trim();
        const isScript = /dancing|vibes|pacifico|script/i.test(fam);
        const fallback = isScript
            ? '"Dancing Script", "Great Vibes", "Segoe Script", "Brush Script MT", Georgia, cursive'
            : (/montserrat|inter|sans/i.test(fam)
                ? `"${fam}", "Arial Black", "Segoe UI", sans-serif`
                : (/yahei|noto|pingfang/i.test(fam)
                    ? `"${fam}", "PingFang SC", "Noto Sans SC", sans-serif`
                    : `"${fam}", "Times New Roman", Georgia, serif`));
        const italicStr = (isItalic || isScript) ? 'italic ' : '';
        const w = isScript ? 700 : weight;
        return `${italicStr}${w} ${fontPx.toFixed(1)}px ${fallback}`;
    }

    function _easeOutBack(x) {
        const t = Math.max(0, Math.min(1, x));
        const c1 = 1.70158;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }

    function _easeInOutCubic(x) {
        const t = Math.max(0, Math.min(1, x));
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    // Cached offscreen glyph-stroke bulb sampler (in 100x100 design units)
    const _bulbPointCache = new Map();
    function _sampleNeon2027BulbPoints(text, fontStr, fontPx) {
        const str = String(text || '').trim();
        if (!str) return [];
        const key = `${str}|${fontStr}`;
        if (_bulbPointCache.has(key)) return _bulbPointCache.get(key);

        let pts = [];
        if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
            try {
                const scale = 2.0;
                const w = 220;
                const h = 84;
                const c = document.createElement('canvas');
                c.width = w;
                c.height = h;
                const cctx = c.getContext && c.getContext('2d');
                if (cctx && typeof cctx.getImageData === 'function' && typeof cctx.fillText === 'function') {
                    cctx.clearRect(0, 0, w, h);
                    cctx.save();
                    cctx.translate(w * 0.5, h * 0.5);
                    cctx.scale(scale, scale);
                    cctx.font = fontStr;
                    cctx.textAlign = 'center';
                    cctx.textBaseline = 'middle';
                    cctx.fillStyle = '#FFFFFF';
                    cctx.fillText(str, 0, 0);
                    cctx.restore();

                    const img = cctx.getImageData(0, 0, w, h).data;
                    const cands = [];
                    for (let py = 2; py < h - 2; py += 2) {
                        for (let px = 2; px < w - 2; px += 2) {
                            const a = img[(py * w + px) * 4 + 3];
                            if (a < 180) continue;
                            // Prefer center-line / interior pixels so bulbs sit squarely inside bold strokes
                            const aL = img[(py * w + (px - 2)) * 4 + 3];
                            const aR = img[(py * w + (px + 2)) * 4 + 3];
                            const aU = img[((py - 2) * w + px) * 4 + 3];
                            const aD = img[((py + 2) * w + px) * 4 + 3];
                            const isCore = aL >= 140 && aR >= 140 && aU >= 140 && aD >= 140;
                            cands.push({
                                dx: (px - w * 0.5) / scale,
                                dy: (py - h * 0.5) / scale,
                                core: isCore ? 1 : 0,
                            });
                        }
                    }
                    // Sort core points first, ordered left-to-right for smooth bulb chase
                    cands.sort((a, b) => (b.core - a.core) || (a.dx - b.dx) || (a.dy - b.dy));
                    const minGap = Math.max(3.6, Math.min(6.4, fontPx * 0.22));
                    const maxPts = str.length >= 9 ? 44 : (str.length >= 5 ? 36 : 28);
                    const picked = [];
                    for (const p of cands) {
                        if (picked.every((q) => Math.hypot(q[0] - p.dx, q[1] - p.dy) >= minGap)) {
                            picked.push([p.dx, p.dy]);
                            if (picked.length >= maxPts) break;
                        }
                    }
                    picked.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
                    pts = picked;
                }
            } catch (_) {
                pts = [];
            }
        }

        if (pts.length < 4) {
            const count = Math.min(28, Math.max(6, str.length * 4));
            const approxW = Math.min(82, str.length * fontPx * 0.52);
            for (let i = 0; i < count; i++) {
                const u = count > 1 ? i / (count - 1) : 0.5;
                pts.push([(u - 0.5) * approxW, Math.sin(i * 1.9) * fontPx * 0.22]);
            }
        }

        if (_bulbPointCache.size > 160) {
            const oldest = _bulbPointCache.keys().next().value;
            _bulbPointCache.delete(oldest);
        }
        _bulbPointCache.set(key, pts);
        return pts;
    }

    // ═══════════════════════════════════════════════════════════════════════
    // 3. Optical Neon Primitives (100x100 normalized design coordinate space)
    // ═══════════════════════════════════════════════════════════════════════
    function _drawStarGlint(ctx, x, y, r, colorHex, alpha, rot = 0) {
        if (r <= 0.35 || alpha <= 0.02) return;
        ctx.save();
        ctx.translate(x, y);
        if (rot) ctx.rotate(rot);
        ctx.fillStyle = _rgba(colorHex, Math.min(1, alpha));
        const inner = r * 0.20;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.quadraticCurveTo(inner * 0.4, -inner * 0.4, r, 0);
        ctx.quadraticCurveTo(inner * 0.4, inner * 0.4, 0, r);
        ctx.quadraticCurveTo(-inner * 0.4, inner * 0.4, -r, 0);
        ctx.quadraticCurveTo(-inner * 0.4, -inner * 0.4, 0, -r);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = _rgba('#FFFFFF', Math.min(1, alpha * 1.1));
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0.5, r * 0.16), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    function _drawFireworkBurst(ctx, cx, cy, spanR, burstP, glowHex, accentHex = '#FDE047') {
        if (!(burstP > 0 && burstP < 1)) return;
        const fade = Math.sin(Math.min(1, burstP) * Math.PI);
        ctx.save();
        if (burstP < 0.45 && typeof ctx.createRadialGradient === 'function') {
            const rf = 1 - burstP / 0.45;
            const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, spanR * 0.92);
            g.addColorStop(0, _rgba('#FFFBEB', 0.55 * rf));
            g.addColorStop(0.45, _rgba(glowHex, 0.28 * rf));
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, spanR * 0.92, 0, Math.PI * 2);
            ctx.fill();
        }
        const rays = 18;
        for (let i = 0; i < rays; i++) {
            const ang = (i / rays) * Math.PI * 2 + (i % 2 ? 0.15 : -0.09);
            const spd = i % 3 === 0 ? 1.18 : (i % 2 === 0 ? 0.86 : 1.0);
            const dist = spanR * (0.26 + 1.06 * Math.pow(burstP, 0.65) * spd);
            const prevDist = Math.max(0, dist - spanR * 0.16 * (1 - burstP * 0.5));
            const px = cx + Math.cos(ang) * dist;
            const py = cy + Math.sin(ang) * dist + spanR * 0.18 * burstP * burstP;
            const tx = cx + Math.cos(ang) * prevDist;
            const ty = cy + Math.sin(ang) * prevDist + spanR * 0.12 * burstP * burstP;
            const col = i % 3 === 0 ? '#FFFFFF' : (i % 2 === 0 ? accentHex : glowHex);
            ctx.strokeStyle = _rgba(col, 0.72 * fade);
            ctx.lineWidth = Math.max(0.7, spanR * 0.025 * fade);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(px, py);
            ctx.stroke();

            ctx.fillStyle = _rgba(col, 0.95 * fade);
            ctx.beginPath();
            ctx.arc(px, py, Math.max(0.9, spanR * (i % 2 === 0 ? 0.042 : 0.028) * fade), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // ═══════════════════════════════════════════════════════════════════════
    // 3B. Photorealistic 3D Sky Fireworks, Candlelight Bokeh & Red Lantern FX (v4.9.16)
    //     Modeled on real CMOS dusk/night pyrotechnic photography:
    //       - 3D Fibonacci-sphere ray projection (true foreshortening, never flat 2D pinwheels)
    //       - Exponential air-drag expansion + parabolic gravity droop
    //       - Hair-thin linearGradient tapering filaments under optical 'screen' blending
    //       - Milky photographic core flash + subtle smoke haze
    //       - Late-phase vertical motion-blurred falling ember rain (`|`)
    //       - Zero dark card on live video (100% transparent optical sky compositing)
    // ═══════════════════════════════════════════════════════════════════════
    const _sphereRayCache = new Map();
    function _get3DSphereRays(count, seed = 1) {
        const key = `${count}_${seed}`;
        if (_sphereRayCache.has(key)) return _sphereRayCache.get(key);
        const rays = [];
        const golden = Math.PI * (3 - Math.sqrt(5));
        for (let i = 0; i < count; i++) {
            const y0 = 1 - ((i + 0.5) / count) * 2;
            const rSlice = Math.sqrt(Math.max(0, 1 - y0 * y0));
            const theta = golden * i + seed * 1.73;
            const h1 = Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453;
            const frac1 = h1 - Math.floor(h1);
            const h2 = Math.sin((i + 7) * 93.9898 + seed * 31.415) * 24634.6345;
            const frac2 = h2 - Math.floor(h2);
            const jitter = 0.78 + frac1 * 0.36;
            const vx = Math.cos(theta) * rSlice * jitter;
            const vy = y0 * jitter;
            const vz = Math.sin(theta) * rSlice;
            const depth = 0.48 + 0.52 * ((vz + 1) * 0.5); // brighter & crisper in front hemisphere
            rays.push({ vx, vy, depth, frac1, frac2 });
        }
        _sphereRayCache.set(key, rays);
        return rays;
    }

    function _drawPhotoFirework3D(ctx, cx, cy, spanR, p, opts = {}) {
        if (!(p > 0.01 && p < 0.995)) return;
        const {
            archetype = 'brocade_willow', // 'brocade_willow' | 'chrysanthemum' | 'soft_flash'
            coreHex = '#FFFDF5',
            midHex = '#FDE6B0',
            tipHex = '#D99B4E',
            raysCount = 68,
            seed = 1,
            opacity = 1.0,
        } = opts;

        const isWillow = archetype === 'brocade_willow';
        const isFlash = archetype === 'soft_flash';
        const dragK = isWillow ? 2.6 : (isFlash ? 3.8 : 3.2);
        const dragNorm = 1 - Math.exp(-dragK);
        const dragR = (u) => (u <= 0 ? 0 : spanR * (1 - Math.exp(-dragK * u)) / dragNorm);
        const gravScale = isWillow ? 0.88 : (isFlash ? 0.18 : 0.30);

        // Long-exposure camera shutter persistence: trails stay continuous from near the bright core out to drooping tips!
        const pTail = isWillow
            ? Math.max(0.015, p * (p < 0.55 ? 0.18 : (0.18 + (p - 0.55) * 0.95)))
            : (isFlash ? 0.01 : Math.max(0.015, p * (p < 0.52 ? 0.12 : (0.12 + (p - 0.52) * 1.05))));

        // Natural photographic envelope: explosive ignition flash -> lush sweeping hold -> soft ember fade
        const envAlpha = (p < 0.07 ? (p / 0.07) : Math.pow(Math.max(0, 1 - (p - 0.07) / 0.93), isWillow ? 1.05 : 1.25)) * opacity;
        if (envAlpha <= 0.015) return;

        ctx.save();
        try { ctx.globalCompositeOperation = 'screen'; } catch (_) {}

        // 1. Milky photographic core bloom & atmospheric pyrotechnic smoke haze (real camera sensor halation)
        if (typeof ctx.createRadialGradient === 'function') {
            const flashPhase = isFlash ? Math.max(0.15, 1 - p * 0.88) : Math.max(0.08, 1 - p * 1.35);
            const haloR = spanR * (isFlash ? (0.62 + p * 0.44) : (0.42 + p * 0.45));
            const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
            g.addColorStop(0, _rgba(coreHex, (isFlash ? 0.78 : 0.46) * flashPhase * opacity));
            g.addColorStop(0.28, _rgba(midHex, (isFlash ? 0.48 : 0.28) * flashPhase * opacity));
            g.addColorStop(0.62, _rgba(tipHex, (isFlash ? 0.22 : 0.12) * flashPhase * opacity));
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
            ctx.fill();

            // Wide soft ambient sky illumination around the explosion
            const skyA = Math.sin(p * Math.PI) * (isFlash ? 0.26 : 0.18) * opacity;
            if (skyA > 0.01) {
                const hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, spanR * 1.08);
                hg.addColorStop(0, _rgba(midHex, skyA));
                hg.addColorStop(0.50, _rgba(tipHex, skyA * 0.42));
                hg.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = hg;
                ctx.beginPath();
                ctx.arc(cx, cy, spanR * 1.08, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 2. 3D spherical organic long-exposure filaments with 2-PASS OPTICAL HALATION (soft glow + razor white core)
        const rays = _get3DSphereRays(raysCount, seed);
        const rHead = dragR(p);
        const rTail = dragR(pTail);
        const pMid = pTail + (p - pTail) * 0.56;
        const rMid = dragR(pMid);
        const dropHead = spanR * gravScale * p * p;
        const dropTail = spanR * gravScale * pTail * pTail;
        const dropMid = spanR * gravScale * pMid * pMid;
        const hasLinGrad = typeof ctx.createLinearGradient === 'function';

        ctx.lineCap = 'round';
        for (let i = 0; i < rays.length; i++) {
            const ray = rays[i];
            // Break mathematical symmetry with natural gunpowder radial velocity scatter & subtle breeze curl
            const radialSpread = 0.56 + ray.frac1 * 0.62;
            const breezeX = (ray.frac2 - 0.5) * spanR * (isWillow ? 0.18 : 0.08) * p * p;
            const gravJitter = 0.72 + ray.frac2 * 0.56;

            const ex = cx + ray.vx * rHead * radialSpread + breezeX;
            const ey = cy + ray.vy * rHead * radialSpread + dropHead * gravJitter;
            const sx = cx + ray.vx * rTail * radialSpread + breezeX * 0.18;
            const sy = cy + ray.vy * rTail * radialSpread + dropTail * gravJitter;
            const mx = cx + ray.vx * rMid * radialSpread + breezeX * 0.42;
            const my = cy + ray.vy * rMid * radialSpread + dropMid * gravJitter * (isWillow ? 0.58 : 0.72);

            const shimmer = (p > 0.44) ? (0.48 + 0.52 * Math.sin(p * 30 + i * 2.91)) : 1.0;
            const rayA = Math.min(1, envAlpha * ray.depth * shimmer);
            if (rayA <= 0.025) continue;

            const trailCol = (i % 5 === 0) ? coreHex : ((i % 2 === 0) ? midHex : tipHex);
            const coreLw = Math.max(0.24, (isWillow ? 0.54 : (isFlash ? 0.62 : 0.58)) * ray.depth * (1 - p * 0.30));

            // PASS A: Soft photographic lens halation bloom along the entire sweeping arc
            if (hasLinGrad) {
                const hg = ctx.createLinearGradient(sx, sy, ex, ey);
                hg.addColorStop(0, _rgba(midHex, rayA * 0.06));
                hg.addColorStop(0.45, _rgba(trailCol, rayA * 0.28));
                hg.addColorStop(0.88, _rgba(midHex, rayA * 0.36));
                hg.addColorStop(1, _rgba(coreHex, rayA * 0.12));
                ctx.strokeStyle = hg;
            } else {
                ctx.strokeStyle = _rgba(trailCol, rayA * 0.24);
            }
            ctx.lineWidth = coreLw * (isFlash ? 4.4 : 3.4);
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.quadraticCurveTo(mx, my, ex, ey);
            ctx.stroke();

            // PASS B: Razor-thin incandescent filament core (smoothly tapering at ends — NO cartoon balls!)
            if (hasLinGrad) {
                const lg = ctx.createLinearGradient(sx, sy, ex, ey);
                lg.addColorStop(0, _rgba(tipHex, 0));
                lg.addColorStop(0.32, _rgba(trailCol, rayA * 0.52));
                lg.addColorStop(0.76, _rgba(midHex, rayA * 0.90));
                lg.addColorStop(0.95, _rgba(coreHex, rayA * 0.98));
                lg.addColorStop(1, _rgba(coreHex, rayA * 0.38));
                ctx.strokeStyle = lg;
            } else {
                ctx.strokeStyle = _rgba(coreHex, rayA * 0.78);
            }
            ctx.lineWidth = coreLw;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.quadraticCurveTo(mx, my, ex, ey);
            ctx.stroke();

            // PASS C: Delicate feathered titanium glitter flecks along outer willow plumes
            if (isWillow && i % 3 === 0 && p > 0.24) {
                const g1x = mx + (ex - mx) * 0.55;
                const g1y = my + (ey - my) * 0.55 + 0.5;
                const twinkle = 0.4 + 0.6 * Math.sin(p * 42 + i * 5.1);
                ctx.fillStyle = _rgba('#FFFDF5', rayA * 0.85 * twinkle);
                ctx.beginPath();
                ctx.arc(g1x, g1y, Math.max(0.26, coreLw * 0.82), 0, Math.PI * 2);
                ctx.fill();
            }

            // Late-phase vertical falling motion-blurred ember streaks (authentic shot_8 trailing dissolve!)
            if (p > 0.46 && i % 2 === 0) {
                const fallP = (p - 0.46) / 0.54;
                const fallDy = fallP * spanR * (0.28 + ray.frac1 * 0.32);
                const streakLen = (2.8 + ray.frac2 * 4.8) * (1 - fallP * 0.30);
                const fx = ex + Math.sin(i * 1.7 + fallP * 3) * 0.8;
                const fy = ey + fallDy;
                const fa = Math.sin(fallP * Math.PI) * ray.depth * 0.80 * opacity;
                if (fa > 0.03) {
                    if (hasLinGrad) {
                        const fg = ctx.createLinearGradient(fx, fy - streakLen, fx, fy);
                        fg.addColorStop(0, _rgba(midHex, 0));
                        fg.addColorStop(0.62, _rgba(midHex, fa * 0.62));
                        fg.addColorStop(1, _rgba('#FFFFFF', fa));
                        ctx.strokeStyle = fg;
                    } else {
                        ctx.strokeStyle = _rgba('#FFFDF5', fa * 0.8);
                    }
                    ctx.lineWidth = Math.max(0.30, 0.54 * ray.depth);
                    ctx.beginPath();
                    ctx.moveTo(fx, fy - streakLen);
                    ctx.lineTo(fx, fy);
                    ctx.stroke();
                }
            }
        }

        // Dense bright feathery inner chrysanthemum burst core (adds photographic fullness)
        if (archetype === 'chrysanthemum' && p < 0.82) {
            const pInner = Math.min(1, p * 1.22);
            const rIn = dragR(pInner) * 0.52;
            const rInTail = dragR(Math.max(0.01, pInner * 0.16)) * 0.52;
            const inFade = Math.sin(pInner * Math.PI) * 0.86 * opacity;
            for (let j = 0; j < Math.min(44, rays.length); j++) {
                const ray = rays[j];
                const mul = 0.68 + ray.frac2 * 0.48;
                const ix = cx + ray.vx * rIn * mul;
                const iy = cy + ray.vy * rIn * mul + dropHead * 0.40;
                const itx = cx + ray.vx * rInTail * mul;
                const ity = cy + ray.vy * rInTail * mul + dropTail * 0.40;
                ctx.strokeStyle = _rgba(j % 2 === 0 ? coreHex : midHex, inFade * ray.depth * 0.72);
                ctx.lineWidth = 0.48;
                ctx.beginPath();
                ctx.moveTo(itx, ity);
                ctx.lineTo(ix, iy);
                ctx.stroke();
            }
        }

        ctx.restore();
    }

    // Persistent real-camera falling vertical ember streaks (`shot_8` / `final_step_6` vibe!)
    function _drawFallingEmberRain(ctx, t, colA, colB, isThumb, count = 26, spreadX = 56) {
        ctx.save();
        try { ctx.globalCompositeOperation = 'screen'; } catch (_) {}
        ctx.lineCap = 'round';
        const hasLinGrad = typeof ctx.createLinearGradient === 'function';
        for (let i = 0; i < count; i++) {
            const h1 = Math.sin((i + 3) * 19.31) * 43758.5453;
            const f1 = h1 - Math.floor(h1);
            const h2 = Math.sin((i + 11) * 47.17) * 24634.6345;
            const f2 = h2 - Math.floor(h2);
            const phase = isThumb ? ((i * 0.19 + f1) % 1) : ((t * (0.28 + f2 * 0.18) + f1) % 1);
            const x = (f1 * 2 - 1) * spreadX + Math.sin(t * 0.8 + i) * 1.4;
            const y = -48 + phase * 82;
            const streakLen = 3.2 + f2 * 6.4;
            const alpha = Math.sin(phase * Math.PI) * (0.34 + f2 * 0.44);
            if (alpha <= 0.03) continue;
            const col = i % 3 === 0 ? '#FFFFFF' : (i % 2 === 0 ? colA : colB);
            if (hasLinGrad) {
                const g = ctx.createLinearGradient(x, y - streakLen, x, y);
                g.addColorStop(0, _rgba(col, 0));
                g.addColorStop(0.55, _rgba(col, alpha * 0.55));
                g.addColorStop(1, _rgba('#FFFFFF', alpha));
                ctx.strokeStyle = g;
            } else {
                ctx.strokeStyle = _rgba(col, alpha);
            }
            ctx.lineWidth = 0.42 + f2 * 0.46;
            ctx.beginPath();
            ctx.moveTo(x, y - streakLen);
            ctx.lineTo(x, y);
            ctx.stroke();

            ctx.fillStyle = _rgba('#FFFDF5', Math.min(1, alpha * 1.2));
            ctx.beginPath();
            ctx.arc(x, y, 0.45 + f2 * 0.42, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    function _drawRocketLaunchTrail(ctx, x0, y0, cx, cy, cycleP, primaryHex, secondaryHex, seed = 1) {
        const launchSplit = 0.22;
        if (cycleP < launchSplit) {
            const lp = cycleP / launchSplit;
            const e = 1 - Math.pow(1 - lp, 2.2);
            const curX = x0 + (cx - x0) * e;
            const curY = y0 + (cy - y0) * e;
            const prevE = Math.max(0, e - 0.30);
            const tailX = x0 + (cx - x0) * prevE;
            const tailY = y0 + (cy - y0) * prevE;
            ctx.save();
            try { ctx.globalCompositeOperation = 'screen'; } catch (_) {}
            ctx.lineCap = 'round';
            if (typeof ctx.createLinearGradient === 'function') {
                const lg = ctx.createLinearGradient(tailX, tailY, curX, curY);
                lg.addColorStop(0, 'rgba(255,248,220,0)');
                lg.addColorStop(0.6, _rgba('#FDE6B0', 0.65));
                lg.addColorStop(1, '#FFFFFF');
                ctx.strokeStyle = lg;
            } else {
                ctx.strokeStyle = _rgba('#FEF08A', 0.85);
            }
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(curX, curY);
            ctx.stroke();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(curX, curY, 1.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else {
            const bp = (cycleP - launchSplit) / (1 - launchSplit);
            _drawPhotoFirework3D(ctx, cx, cy, 32, bp, {
                archetype: seed % 2 === 0 ? 'brocade_willow' : 'chrysanthemum',
                coreHex: '#FFFDF5',
                midHex: primaryHex,
                tipHex: secondaryHex,
                raysCount: 64,
                seed,
                opacity: 0.94,
            });
        }
    }

    function _drawCandleBokehBackdrop(ctx, t, primaryHex, warmHex, isThumb) {
        ctx.save();
        try { ctx.globalCompositeOperation = 'screen'; } catch (_) {}
        // Soft natural photographic lens bokeh orbs (feathered warm candlelight depth)
        const orbs = [
            [-40, -24, 11.5, 0.0], [38, -22, 10.5, 1.3], [-44, 14, 12.0, 2.4],
            [43, 16, 10.8, 3.7], [-20, -34, 8.8, 0.8], [22, -32, 9.2, 4.5],
            [-26, 28, 9.8, 1.9], [28, 29, 9.2, 5.1], [0, -37, 8.0, 2.9],
            [-46, -4, 8.4, 3.3], [46, -3, 8.2, 0.5], [0, 34, 8.5, 4.2],
        ];
        for (let i = 0; i < orbs.length; i++) {
            const [bx0, by0, br, ph] = orbs[i];
            const drift = isThumb ? 0 : Math.sin(t * 0.85 + ph) * 2.2;
            const rise = isThumb ? 0 : (((t * 2.2 + ph * 4) % 12) - 6) * 0.42;
            const bx = bx0 + drift;
            const by = by0 - rise;
            const breathe = 0.48 + 0.52 * Math.sin(t * 2.1 + ph * 1.7);
            const col = i % 3 === 0 ? '#FFFBEB' : (i % 2 === 0 ? primaryHex : warmHex);
            if (typeof ctx.createRadialGradient === 'function') {
                const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
                g.addColorStop(0, _rgba('#FFFDF0', 0.28 * breathe));
                g.addColorStop(0.50, _rgba(col, 0.18 * breathe));
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(bx, by, br, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.fillStyle = _rgba(col, 0.18 * breathe);
                ctx.beginPath();
                ctx.arc(bx, by, br * 0.6, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        // Delicate rising candlelight golden motes
        for (let k = 0; k < 16; k++) {
            const p = isThumb ? ((k * 0.19) % 1) : ((t * 0.34 + k * 0.17) % 1);
            const sx = ((k * 21.3) % 94) - 47 + Math.sin(t * 1.5 + k) * 2.0;
            const sy = 38 - p * 78;
            const a = Math.sin(p * Math.PI) * 0.72;
            ctx.fillStyle = _rgba(k % 2 === 0 ? '#FFFBEB' : warmHex, a);
            ctx.beginPath();
            ctx.arc(sx, sy, 0.55 + (k % 3) * 0.28, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    function _drawFestiveLanternGlow(ctx, t, redHex, goldHex, isThumb) {
        // Softly backlit glowing red-gold festival lanterns flanking far upper corners (natural warm lens aura)
        const lanterns = [
            { x: -41.5, y: -27.5, scale: 0.92, ph: 0.3 },
            { x: 41.5, y: -26.5, scale: 0.88, ph: 2.1 },
        ];
        ctx.save();
        for (const lt of lanterns) {
            const sway = isThumb ? 0 : Math.sin(t * 1.6 + lt.ph) * 0.075;
            const pulse = 0.86 + 0.14 * Math.sin(t * 3.4 + lt.ph);
            ctx.save();
            ctx.translate(lt.x, lt.y - 8);
            ctx.rotate(sway);
            ctx.scale(lt.scale, lt.scale);

            // Soft additive warm atmospheric crimson-amber lens halo
            ctx.save();
            try { ctx.globalCompositeOperation = 'screen'; } catch (_) {}
            if (typeof ctx.createRadialGradient === 'function') {
                const halo = ctx.createRadialGradient(0, 8, 1, 0, 8, 22);
                halo.addColorStop(0, _rgba('#FEF08A', 0.62 * pulse));
                halo.addColorStop(0.38, _rgba(redHex, 0.38 * pulse));
                halo.addColorStop(0.75, _rgba('#F97316', 0.12 * pulse));
                halo.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = halo;
                ctx.beginPath();
                ctx.arc(0, 8, 22, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();

            // Hanging gold cord
            ctx.strokeStyle = _rgba(goldHex, 0.72);
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(0, -8);
            ctx.lineTo(0, 1.8);
            ctx.stroke();

            // Backlit silk red lantern body with glowing candle core
            if (typeof ctx.createRadialGradient === 'function') {
                const bodyGrad = ctx.createRadialGradient(0, 8.2, 0.5, 0, 8, 7.6);
                bodyGrad.addColorStop(0, '#FFFBEB');
                bodyGrad.addColorStop(0.35, '#FDBA74');
                bodyGrad.addColorStop(0.68, _mixHex(redHex, '#DC2626', 0.35));
                bodyGrad.addColorStop(1, _shadeHex(redHex, 0.52));
                ctx.fillStyle = bodyGrad;
            } else {
                ctx.fillStyle = redHex;
            }
            ctx.beginPath();
            if (typeof ctx.ellipse === 'function') ctx.ellipse(0, 8, 6.6, 5.7, 0, 0, Math.PI * 2);
            else ctx.arc(0, 8, 6.0, 0, Math.PI * 2);
            ctx.fill();

            // Subtle silk ribs & top/bottom brass caps
            ctx.strokeStyle = _rgba(goldHex, 0.42);
            ctx.lineWidth = 0.45;
            if (typeof ctx.ellipse === 'function') {
                ctx.beginPath(); ctx.ellipse(0, 8, 3.0, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.fillStyle = _rgba(goldHex, 0.92);
            ctx.fillRect(-3.0, 1.7, 6.0, 1.3);
            ctx.fillRect(-2.7, 13.0, 5.4, 1.2);

            // Delicate glowing silk tassel
            ctx.strokeStyle = _rgba(goldHex, 0.80);
            ctx.lineWidth = 0.72;
            ctx.beginPath();
            ctx.moveTo(0, 14.2);
            ctx.quadraticCurveTo(sway * 10, 18.0, sway * 16, 21.6);
            ctx.stroke();
            ctx.strokeStyle = _rgba(redHex, 0.76);
            ctx.lineWidth = 0.58;
            ctx.beginPath();
            ctx.moveTo(-0.9, 15.2); ctx.lineTo(-1.5 + sway * 12, 20.6);
            ctx.moveTo(0.9, 15.2); ctx.lineTo(1.5 + sway * 12, 20.6);
            ctx.stroke();

            ctx.restore();
        }
        ctx.restore();
    }

    function _drawFireworkSceneBackdrop(ctx, spec, glowHex, tailHex, t, isThumb, isIntroSpread) {
        const scene = spec && spec.fireworkScene;
        if (!scene) return;
        const fw1 = spec.fwPrimary || glowHex || '#FDE8B0';
        const fw2 = spec.fwSecondary || tailHex || '#8CD3FF';
        const fw3 = spec.fwTertiary || '#FFB8CE';

        ctx.save();
        if (isIntroSpread && !isThumb) {
            // Wide natural sky canopy spread in opener mode (matching full-sky Reel atmosphere)
            ctx.scale(1.32, 1.24);
        } else if (!isThumb) {
            ctx.scale(1.16, 1.12);
        }

        // Organic wave pacing: staggered bursts so the sky always carries lush, natural, non-empty celebration!
        const cyc = (offset, speed = 0.30, thumbP = null) => {
            if (isThumb) return thumbP !== null ? thumbP : offset;
            return (t * speed + offset) % 1.0;
        };

        if (scene === 'fb_real_sky') {
            // Faithful optical recreation of Facebook Reel 1038144898816165:
            // Huge sweeping pale champagne-silver willow canopy arching overhead + left lush rose-white chrysanthemum
            // + right ice-blue starburst + high-corner warm exposure flash + vertical falling ember streaks!
            _drawFallingEmberRain(ctx, t, '#FDE8B0', '#B8E2FF', isThumb, 28, 60);
            _drawPhotoFirework3D(ctx, 2, -26, 56, cyc(0.18, 0.25, 0.42), {
                archetype: 'brocade_willow', coreHex: '#FFFFFF', midHex: fw1, tipHex: '#C7B8A0', raysCount: 92, seed: 7, opacity: 0.94,
            });
            _drawPhotoFirework3D(ctx, -40, -6, 38, cyc(0.46, 0.29, 0.38), {
                archetype: 'chrysanthemum', coreHex: '#FFFFFF', midHex: fw3, tipHex: '#E07A9A', raysCount: 82, seed: 13, opacity: 0.94,
            });
            _drawPhotoFirework3D(ctx, 41, -14, 34, cyc(0.76, 0.29, 0.35), {
                archetype: 'chrysanthemum', coreHex: '#FFFFFF', midHex: fw2, tipHex: '#60A5FA', raysCount: 78, seed: 19, opacity: 0.92,
            });
            _drawPhotoFirework3D(ctx, 37, -34, 24, cyc(0.32, 0.34, 0.24), {
                archetype: 'soft_flash', coreHex: '#FFFDF5', midHex: '#FDE6B0', tipHex: '#F59E0B', raysCount: 82, seed: 23, opacity: 0.88,
            });
        } else if (scene === 'willow_gold') {
            _drawFallingEmberRain(ctx, t, fw1, '#FFFDF5', isThumb, 24, 58);
            _drawPhotoFirework3D(ctx, -4, -26, 58, cyc(0.22, 0.25, 0.44), {
                archetype: 'brocade_willow', coreHex: '#FFFDF5', midHex: fw1, tipHex: fw2, raysCount: 94, seed: 3, opacity: 0.96,
            });
            _drawPhotoFirework3D(ctx, 40, -12, 38, cyc(0.56, 0.28, 0.38), {
                archetype: 'brocade_willow', coreHex: '#FFFFFF', midHex: '#FEF3C7', tipHex: fw1, raysCount: 76, seed: 11, opacity: 0.90,
            });
            _drawPhotoFirework3D(ctx, -39, -18, 28, cyc(0.84, 0.31, 0.26), {
                archetype: 'soft_flash', coreHex: '#FFFBEB', midHex: fw1, tipHex: fw2, raysCount: 78, seed: 17, opacity: 0.86,
            });
        } else if (scene === 'peony_crimson') {
            _drawFallingEmberRain(ctx, t, fw2, '#FFE4E6', isThumb, 22, 58);
            _drawPhotoFirework3D(ctx, -38, -12, 42, cyc(0.24, 0.28, 0.40), {
                archetype: 'chrysanthemum', coreHex: '#FFFDF8', midHex: '#FF9EB5', tipHex: fw1, raysCount: 86, seed: 5, opacity: 0.95,
            });
            _drawPhotoFirework3D(ctx, 8, -28, 54, cyc(0.52, 0.26, 0.45), {
                archetype: 'brocade_willow', coreHex: '#FFFBEB', midHex: fw2, tipHex: '#E09040', raysCount: 88, seed: 9, opacity: 0.92,
            });
            _drawPhotoFirework3D(ctx, 41, -16, 30, cyc(0.80, 0.31, 0.28), {
                archetype: 'soft_flash', coreHex: '#FFFFFF', midHex: fw2, tipHex: fw1, raysCount: 76, seed: 15, opacity: 0.88,
            });
        } else if (scene === 'rocket_salvo') {
            _drawFallingEmberRain(ctx, t, '#FDE8B0', '#D8EEFF', isThumb, 22, 58);
            _drawRocketLaunchTrail(ctx, -38, 36, -34, -18, cyc(0.32, 0.32, 0.56), fw1, '#F59E0B', 2);
            _drawRocketLaunchTrail(ctx, 38, 36, 36, -15, cyc(0.66, 0.32, 0.62), fw2, '#FDE6B0', 3);
            _drawPhotoFirework3D(ctx, 2, -28, 48, cyc(0.08, 0.27, 0.44), {
                archetype: 'brocade_willow', coreHex: '#FFFDF5', midHex: fw1, tipHex: fw2, raysCount: 82, seed: 4, opacity: 0.88,
            });
        } else if (scene === 'candle_bokeh') {
            _drawCandleBokehBackdrop(ctx, t, fw1, fw2, isThumb);
            _drawFallingEmberRain(ctx, t, fw1, '#FFFBEB', isThumb, 22, 56);
            _drawPhotoFirework3D(ctx, -34, -18, 42, cyc(0.24, 0.26, 0.44), {
                archetype: 'brocade_willow', coreHex: '#FFFDF5', midHex: fw1, tipHex: fw2, raysCount: 82, seed: 21, opacity: 0.92,
            });
            _drawPhotoFirework3D(ctx, 34, -22, 34, cyc(0.60, 0.28, 0.34), {
                archetype: 'soft_flash', coreHex: '#FFFBEB', midHex: fw2, tipHex: fw1, raysCount: 80, seed: 27, opacity: 0.88,
            });
            _drawPhotoFirework3D(ctx, 4, -30, 46, cyc(0.84, 0.25, 0.48), {
                archetype: 'brocade_willow', coreHex: '#FFFFFF', midHex: '#FEF3C7', tipHex: fw1, raysCount: 74, seed: 29, opacity: 0.82,
            });
        } else if (scene === 'aurora_crackle') {
            _drawFallingEmberRain(ctx, t, '#BAE6FD', '#FBCFE8', isThumb, 28, 58);
            _drawPhotoFirework3D(ctx, -36, -16, 42, cyc(0.18, 0.28, 0.40), {
                archetype: 'chrysanthemum', coreHex: '#FFFFFF', midHex: fw1, tipHex: '#3B82F6', raysCount: 84, seed: 31, opacity: 0.94,
            });
            _drawPhotoFirework3D(ctx, 38, -14, 38, cyc(0.52, 0.28, 0.42), {
                archetype: 'chrysanthemum', coreHex: '#FFFFFF', midHex: fw2, tipHex: '#C084FC', raysCount: 80, seed: 35, opacity: 0.92,
            });
            _drawPhotoFirework3D(ctx, 0, -29, 50, cyc(0.82, 0.25, 0.46), {
                archetype: 'brocade_willow', coreHex: '#FFFFFF', midHex: '#E0F2FE', tipHex: fw1, raysCount: 80, seed: 39, opacity: 0.86,
            });
        } else if (scene === 'lantern_gala') {
            _drawCandleBokehBackdrop(ctx, t, '#FDE6A8', fw1, isThumb);
            _drawFallingEmberRain(ctx, t, '#FDE8B0', '#FCA5A5', isThumb, 22, 56);
            _drawPhotoFirework3D(ctx, -8, -28, 52, cyc(0.22, 0.26, 0.42), {
                archetype: 'brocade_willow', coreHex: '#FFFBEB', midHex: '#FDE6A8', tipHex: '#E07030', raysCount: 86, seed: 41, opacity: 0.94,
            });
            _drawPhotoFirework3D(ctx, 26, -18, 36, cyc(0.58, 0.29, 0.36), {
                archetype: 'chrysanthemum', coreHex: '#FFFDF5', midHex: '#FDE047', tipHex: fw1, raysCount: 74, seed: 45, opacity: 0.90,
            });
            _drawPhotoFirework3D(ctx, -28, -16, 28, cyc(0.84, 0.31, 0.28), {
                archetype: 'soft_flash', coreHex: '#FFFBEB', midHex: '#FDE047', tipHex: fw1, raysCount: 72, seed: 47, opacity: 0.84,
            });
            _drawFestiveLanternGlow(ctx, t, fw1, '#FDE047', isThumb);
        } else if (scene === 'waterfall_spark') {
            // Heavy photographic falling vertical spark rain (`shot_8` signature!) + lush dual overhead willows
            _drawFallingEmberRain(ctx, t, fw1, fw2, isThumb, 46, 60);
            _drawPhotoFirework3D(ctx, -30, -24, 48, cyc(0.18, 0.25, 0.46), {
                archetype: 'brocade_willow', coreHex: '#FFFFFF', midHex: fw1, tipHex: '#7CB8FF', raysCount: 86, seed: 51, opacity: 0.94,
            });
            _drawPhotoFirework3D(ctx, 32, -22, 44, cyc(0.54, 0.27, 0.40), {
                archetype: 'brocade_willow', coreHex: '#FFFDF5', midHex: fw2, tipHex: '#D99B4E', raysCount: 82, seed: 55, opacity: 0.92,
            });
        } else if (scene === 'ring_salvo') {
            _drawFallingEmberRain(ctx, t, fw1, fw2, isThumb, 24, 58);
            _drawPhotoFirework3D(ctx, -36, -16, 40, cyc(0.22, 0.28, 0.40), {
                archetype: 'chrysanthemum', coreHex: '#FFFFFF', midHex: fw1, tipHex: fw2, raysCount: 82, seed: 61, opacity: 0.94,
            });
            _drawPhotoFirework3D(ctx, 36, -18, 38, cyc(0.54, 0.28, 0.42), {
                archetype: 'chrysanthemum', coreHex: '#FFFFFF', midHex: fw2, tipHex: fw1, raysCount: 78, seed: 65, opacity: 0.92,
            });
            _drawPhotoFirework3D(ctx, 2, -29, 46, cyc(0.82, 0.26, 0.30), {
                archetype: 'soft_flash', coreHex: '#FFFDF5', midHex: fw2, tipHex: fw1, raysCount: 80, seed: 69, opacity: 0.88,
            });
        }

        ctx.restore();
    }

    function _drawTopMotif(ctx, motif, yTop, glowHex, tailHex, t, isStage2, isThumb) {
        if (!motif || motif === 'none') return;
        const pulse = 0.86 + 0.14 * Math.sin(t * 4.6);
        ctx.save();
        if (motif === 'crown') {
            const cy = yTop - 7;
            ctx.save();
            ctx.translate(0, cy);
            ctx.shadowColor = glowHex;
            ctx.shadowBlur = 9 * pulse;
            ctx.strokeStyle = _shadeHex(glowHex, 1.3);
            ctx.lineWidth = 1.6;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-10, 4);
            ctx.lineTo(-12, -3.5);
            ctx.lineTo(-5.5, 0.5);
            ctx.lineTo(0, -6);
            ctx.lineTo(5.5, 0.5);
            ctx.lineTo(12, -3.5);
            ctx.lineTo(10, 4);
            ctx.closePath();
            ctx.stroke();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 0.65;
            ctx.stroke();
            for (const [gx, gy] of [[-12, -3.5], [0, -6], [12, -3.5]]) {
                ctx.fillStyle = '#FFFBEB';
                ctx.beginPath();
                ctx.arc(gx, gy, 1.35, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        } else if (motif === 'cross') {
            const cy = yTop - 7.5;
            ctx.save();
            ctx.translate(0, cy);
            ctx.shadowColor = tailHex;
            ctx.shadowBlur = 11 * pulse;
            ctx.strokeStyle = glowHex;
            ctx.lineWidth = 2.0;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(0, -6.5); ctx.lineTo(0, 6.5);
            ctx.moveTo(-4.8, -1.6); ctx.lineTo(4.8, -1.6);
            ctx.stroke();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 0.85;
            ctx.stroke();
            _drawStarGlint(ctx, 0, -1.6, 4.8 * pulse, '#FFFBEB', 0.9, t * 0.4);
            ctx.restore();
        } else if (motif === 'times_ball') {
            const cy = yTop - 8;
            ctx.save();
            ctx.translate(0, cy);
            ctx.shadowColor = glowHex;
            ctx.shadowBlur = 10 * pulse;
            ctx.strokeStyle = glowHex;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = _rgba('#FFFFFF', 0.8);
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.moveTo(0, -6.5); ctx.lineTo(0, 6.5);
            ctx.moveTo(-6.5, 0); ctx.lineTo(6.5, 0);
            ctx.moveTo(-4.6, -4.6); ctx.lineTo(4.6, 4.6);
            ctx.moveTo(4.6, -4.6); ctx.lineTo(-4.6, 4.6);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
            ctx.stroke();
            _drawStarGlint(ctx, 0, 0, 3.6 * pulse, '#FEF08A', 0.95, t * 0.9);
            ctx.restore();
        } else if (motif === 'day_counter') {
            const cy = yTop - 6.5;
            const counterTxt = (isStage2 || isThumb) ? '001 / 365' : '365 / 365';
            const col = (isStage2 || isThumb) ? tailHex : glowHex;
            ctx.save();
            ctx.translate(0, cy);
            ctx.strokeStyle = _rgba(col, 0.85);
            ctx.shadowColor = col;
            ctx.shadowBlur = 7;
            ctx.lineWidth = 1.1;
            ctx.fillStyle = 'rgba(8, 12, 24, 0.52)';
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') ctx.roundRect(-21, -5.2, 42, 10.4, 5.2);
            else ctx.rect(-21, -5.2, 42, 10.4);
            ctx.fill();
            ctx.stroke();
            ctx.font = '800 6.4px "Montserrat", "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#FFFFFF';
            if (typeof ctx.fillText === 'function') ctx.fillText(counterTxt, 0, 0.3);
            ctx.restore();
        } else if (motif === 'heart') {
            const cy = yTop - 6.5;
            ctx.save();
            ctx.translate(0, cy);
            const s = 0.88 + 0.10 * Math.sin(t * 5.2);
            ctx.scale(s, s);
            ctx.shadowColor = glowHex;
            ctx.shadowBlur = 9;
            ctx.strokeStyle = glowHex;
            ctx.lineWidth = 1.65;
            ctx.beginPath();
            ctx.moveTo(0, 4.5);
            ctx.bezierCurveTo(-7.5, -0.5, -6.5, -6.5, 0, -2.5);
            ctx.bezierCurveTo(6.5, -6.5, 7.5, -0.5, 0, 4.5);
            ctx.stroke();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 0.65;
            ctx.stroke();
            ctx.restore();
        } else if (motif === 'starburst') {
            _drawStarGlint(ctx, 0, yTop - 7, 5.8 * pulse, tailHex, 0.96, t * 0.35);
            _drawStarGlint(ctx, -14, yTop - 4.5, 2.7 * pulse, glowHex, 0.78, -t * 0.5);
            _drawStarGlint(ctx, 14, yTop - 4.5, 2.7 * pulse, glowHex, 0.78, t * 0.5);
        } else if (motif === 'champagne') {
            // Clinking glowing neon champagne flutes at top + rising golden bubbles
            const cy = yTop - 6.5;
            ctx.save();
            ctx.translate(0, cy);
            ctx.shadowColor = glowHex;
            ctx.shadowBlur = 9 * pulse;
            for (const dir of [-1, 1]) {
                ctx.save();
                ctx.translate(dir * 5.2, 0.5);
                ctx.rotate(dir * -0.28);
                ctx.strokeStyle = dir < 0 ? glowHex : tailHex;
                ctx.lineWidth = 1.35;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                // Flute bowl
                ctx.beginPath();
                ctx.moveTo(-2.3, -5.8);
                ctx.lineTo(-1.8, 0.4);
                ctx.quadraticCurveTo(0, 2.2, 1.8, 0.4);
                ctx.lineTo(2.3, -5.8);
                ctx.stroke();
                // Stem & base
                ctx.beginPath();
                ctx.moveTo(0, 1.8);
                ctx.lineTo(0, 6.2);
                ctx.moveTo(-2.4, 6.2);
                ctx.lineTo(2.4, 6.2);
                ctx.stroke();
                ctx.strokeStyle = '#FFFFFF';
                ctx.lineWidth = 0.5;
                ctx.beginPath();
                ctx.moveTo(-1.9, -5.5);
                ctx.lineTo(-1.5, 0.1);
                ctx.stroke();
                ctx.restore();
            }
            _drawStarGlint(ctx, 0, -5.5, 3.8 * pulse, '#FEF08A', 0.95, t * 0.8);
            ctx.restore();
            for (let i = 0; i < 10; i++) {
                const phase = ((t * 0.55 + i * 0.23) % 1);
                const bx = Math.sin(i * 2.4 + t * 1.4) * 34;
                const by = 28 - phase * 62;
                const br = (0.9 + (i % 3) * 0.55) * Math.sin(phase * Math.PI);
                if (br <= 0.2) continue;
                ctx.fillStyle = _rgba(i % 2 === 0 ? '#FEF3C7' : tailHex, 0.78 * Math.sin(phase * Math.PI));
                ctx.beginPath();
                ctx.arc(bx, by, br, 0, Math.PI * 2);
                ctx.fill();
            }
        } else if (motif === 'fireworks') {
            const pL = isThumb ? 0.42 : ((t * 0.48 + 0.12) % 1);
            const pR = isThumb ? 0.56 : ((t * 0.48 + 0.62) % 1);
            if (pL < 0.75) _drawFireworkBurst(ctx, -36, -24, 15, pL / 0.75, glowHex, '#FEF08A');
            if (pR < 0.75) _drawFireworkBurst(ctx, 36, -22, 15, pR / 0.75, tailHex, '#FFFFFF');
        }
        ctx.restore();
    }

    function _drawDecorativeNeonFrame(ctx, engine, glowHex, tailHex, t, isThumb, motif) {
        const pulse = 0.86 + 0.14 * Math.sin(t * 4.2);
        const hasTopCenterMotif = Boolean(motif && motif !== 'none' && motif !== 'fireworks');
        if (engine === 'broadway_rail') {
            // Sleek open top & bottom neon marquee bulb rails (clean keystone gap when a top emblem is present!)
            for (const ry of [-33, 33]) {
                const splitTop = (ry < 0 && hasTopCenterMotif);
                ctx.save();
                ctx.shadowColor = glowHex;
                ctx.shadowBlur = 10 * pulse;
                ctx.strokeStyle = glowHex;
                ctx.lineWidth = 1.65;
                ctx.lineCap = 'round';
                ctx.beginPath();
                if (splitTop) {
                    ctx.moveTo(-43, ry); ctx.lineTo(-15.5, ry);
                    ctx.moveTo(15.5, ry); ctx.lineTo(43, ry);
                } else {
                    ctx.moveTo(-43, ry); ctx.lineTo(43, ry);
                }
                ctx.stroke();
                ctx.strokeStyle = '#FFFDF5';
                ctx.lineWidth = 0.6;
                ctx.stroke();
                ctx.shadowBlur = 0;
                const count = 13;
                for (let i = 0; i < count; i++) {
                    const bx = -40 + (i / (count - 1)) * 80;
                    if (splitTop && Math.abs(bx) < 15.5) continue;
                    const chase = 0.48 + 0.52 * Math.sin(t * 7.5 - i * 0.75 + (ry > 0 ? 1.6 : 0));
                    ctx.fillStyle = _rgba(tailHex, 0.45 * chase);
                    ctx.beginPath(); ctx.arc(bx, ry, 2.3, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = _rgba('#FFFBEB', 0.88 * chase);
                    ctx.beginPath(); ctx.arc(bx, ry, 1.1, 0, Math.PI * 2); ctx.fill();
                }
                ctx.restore();
            }
        } else if (engine === 'arch_gate') {
            // Wide luxury architectural neon arch with clean top keystone gap around emblems
            const drawArchSpan = (rx, ry, a0, a1) => {
                ctx.beginPath();
                if (typeof ctx.ellipse === 'function') {
                    ctx.ellipse(0, 9, rx, ry, 0, a0, a1);
                } else {
                    ctx.arc(0, 9, (rx + ry) * 0.5, a0, a1);
                }
                ctx.stroke();
            };
            const spans = hasTopCenterMotif
                ? [[Math.PI * 1.07, Math.PI * 1.37], [Math.PI * 1.63, Math.PI * 1.93]]
                : [[Math.PI * 1.07, Math.PI * 1.93]];
            ctx.save();
            ctx.lineCap = 'round';
            for (const [a0, a1] of spans) {
                ctx.shadowColor = glowHex;
                ctx.shadowBlur = 12 * pulse;
                ctx.strokeStyle = _rgba(glowHex, 0.88);
                ctx.lineWidth = 1.55;
                drawArchSpan(45.5, 43, a0, a1);
                ctx.strokeStyle = _rgba('#FFFFFF', 0.85);
                ctx.lineWidth = 0.55;
                drawArchSpan(45.5, 43, a0, a1);

                // Inner hairline gold arc
                ctx.strokeStyle = _rgba(tailHex, 0.64);
                ctx.lineWidth = 0.85;
                drawArchSpan(41.8, 39.2, a0 + 0.03, a1 - 0.03);
            }

            // Bottom subtle horizon glow bar
            ctx.shadowColor = tailHex;
            ctx.shadowBlur = 8 * pulse;
            ctx.strokeStyle = _rgba(tailHex, 0.82);
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(-34, 34);
            ctx.lineTo(34, 34);
            ctx.stroke();
            ctx.restore();
        } else if (engine === 'vegas_diamond') {
            // Wide Las Vegas Art-Deco faceted marquee diamond so full words fit inside cleanly
            const drawFacetedPath = () => {
                ctx.beginPath();
                if (hasTopCenterMotif) {
                    // Open top crest around heart/starburst keystone
                    ctx.moveTo(11, -35.5);
                    ctx.lineTo(31, -28);
                    ctx.lineTo(46.5, 1);
                    ctx.lineTo(31, 30);
                    ctx.lineTo(0, 40.5);
                    ctx.lineTo(-31, 30);
                    ctx.lineTo(-46.5, 1);
                    ctx.lineTo(-31, -28);
                    ctx.lineTo(-11, -35.5);
                } else {
                    ctx.moveTo(0, -40);
                    ctx.lineTo(31, -28);
                    ctx.lineTo(46.5, 1);
                    ctx.lineTo(31, 30);
                    ctx.lineTo(0, 40.5);
                    ctx.lineTo(-31, 30);
                    ctx.lineTo(-46.5, 1);
                    ctx.lineTo(-31, -28);
                    ctx.closePath();
                }
            };
            ctx.save();
            ctx.shadowColor = glowHex;
            ctx.shadowBlur = 11 * pulse;
            ctx.strokeStyle = _rgba(glowHex, 0.78);
            ctx.lineWidth = 1.4;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            drawFacetedPath();
            ctx.stroke();
            ctx.strokeStyle = _rgba('#FFFFFF', 0.78);
            ctx.lineWidth = 0.52;
            drawFacetedPath();
            ctx.stroke();
            _drawStarGlint(ctx, -46.5, 1, 3.6 * pulse, tailHex, 0.92, t * 0.6);
            _drawStarGlint(ctx, 46.5, 1, 3.6 * pulse, tailHex, 0.92, -t * 0.6);
            ctx.restore();
        } else if (engine === 'cyber_dual') {
            // Subtle floating cyber neon corner brackets at far edges (never overlapping letters)
            ctx.save();
            ctx.shadowColor = glowHex;
            ctx.shadowBlur = 8 * pulse;
            ctx.strokeStyle = _rgba(glowHex, 0.78);
            ctx.lineWidth = 1.25;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-43, -32); ctx.lineTo(-27, -32);
            ctx.moveTo(27, 33); ctx.lineTo(43, 33);
            ctx.stroke();
            ctx.strokeStyle = _rgba(tailHex, 0.78);
            ctx.beginPath();
            ctx.moveTo(27, -32); ctx.lineTo(43, -32);
            ctx.moveTo(-43, 33); ctx.lineTo(-27, 33);
            ctx.stroke();
            ctx.restore();
        }
    }

    // Core single-line neon word renderer supporting all 10 engines
    function _drawStyledNeonLine(ctx, text, cx, cy, targetPx, maxW, opts) {
        if (!text || opts.alpha <= 0.02) return targetPx;
        const {
            engine,
            colorHex,
            secondHex,
            bulbHex = '#FFFBEB',
            fontFamily = 'Georgia',
            isLead = false,
            scaleX = 1,
            scaleY = 1,
            alpha = 1,
            t = 0,
            seedOff = 0,
            isThumb = false,
        } = opts;

        const isScriptFont = /dancing|vibes|pacifico|script/i.test(fontFamily);
        let fPx = targetPx;
        let fontStr = _fontStackFor(fontFamily, isScriptFont, isLead ? 800 : 900, fPx);
        ctx.font = fontStr;
        const mw = _measureWidth(ctx, text, fPx);
        if (mw > maxW && mw > 0) {
            fPx = Math.max(10.5, fPx * (maxW / mw));
            fontStr = _fontStackFor(fontFamily, isScriptFont, isLead ? 800 : 900, fPx);
            ctx.font = fontStr;
        }

        const pulse = 0.88 + 0.12 * Math.sin(t * 4.5 + seedOff * 0.4);
        const flickerMul = (engine === 'flicker_ignite' && !isThumb)
            ? (Math.sin(t * 23.0 + seedOff) > 0.94 && Math.sin(t * 7.3) > 0.35 ? 0.58 : 1.0)
            : 1.0;

        const hasStroke = typeof ctx.strokeText === 'function';
        const hasFill = typeof ctx.fillText === 'function';
        const lightHex = _shadeHex(colorHex, 1.42);
        const darkHex = _shadeHex(colorHex, 0.34);

        ctx.save();
        ctx.globalAlpha *= Math.max(0, Math.min(1, alpha * flickerMul));
        ctx.translate(cx, cy);
        if (Math.abs(scaleX - 1) > 0.002 || Math.abs(scaleY - 1) > 0.002) {
            ctx.scale(scaleX, scaleY);
        }
        ctx.font = fontStr;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        // Editorial sky typography mode (clean real-camera shadow + subtle luminous glow, matching FB Reel 1038144898816165)
        if (engine === 'editorial_sky_glow') {
            ctx.shadowColor = 'rgba(4, 10, 24, 0.72)';
            ctx.shadowBlur = 4.5;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 1.0;
            ctx.strokeStyle = 'rgba(6, 12, 28, 0.58)';
            ctx.lineWidth = Math.max(1.1, fPx * 0.052);
            if (hasStroke) ctx.strokeText(text, 0, 0);

            ctx.shadowColor = _rgba(colorHex, 0.48);
            ctx.shadowBlur = 7 * pulse;
            ctx.shadowOffsetY = 0;
            ctx.fillStyle = colorHex;
            if (hasFill) ctx.fillText(text, 0, 0);
            ctx.restore();
            return fPx;
        }

        if (engine === 'cyber_dual') {
            // Chromatic split dual-tube shadow offset
            const off = Math.max(1.1, fPx * 0.055);
            ctx.save();
            ctx.shadowColor = secondHex || '#EC4899';
            ctx.shadowBlur = 12 * pulse;
            ctx.strokeStyle = _rgba(secondHex || '#EC4899', 0.82);
            ctx.lineWidth = Math.max(2.2, fPx * 0.095);
            if (hasStroke) ctx.strokeText(text, off, off * 0.65);
            ctx.restore();
        }

        // 1. Wide atmospheric neon bloom + crisp dark bezel for daylight legibility
        ctx.shadowColor = colorHex;
        ctx.shadowBlur = (isThumb ? 9 : 16) * pulse;
        ctx.strokeStyle = _rgba(colorHex, 0.58);
        ctx.lineWidth = Math.max(3.2, fPx * 0.145);
        if (hasStroke) ctx.strokeText(text, 0, 0);

        // Dark mounted casing rim so letters remain crystal clear over bright backgrounds
        ctx.shadowColor = 'rgba(6, 4, 14, 0.72)';
        ctx.shadowBlur = 3.5;
        ctx.strokeStyle = darkHex;
        ctx.lineWidth = Math.max(2.0, fPx * 0.088);
        if (hasStroke) ctx.strokeText(text, 0, 0.5);

        // 2. Main luminous neon glass / marquee core
        if (engine === 'aurora_prism' && typeof ctx.createLinearGradient === 'function') {
            const shift = (t * 24) % 90;
            const g = ctx.createLinearGradient(-46 + shift * 0.25, -fPx * 0.4, 46 + shift * 0.25, fPx * 0.4);
            g.addColorStop(0, '#38BDF8');
            g.addColorStop(0.32, '#C084FC');
            g.addColorStop(0.65, '#F472B6');
            g.addColorStop(1, '#FDE047');
            ctx.shadowColor = colorHex;
            ctx.shadowBlur = 10 * pulse;
            ctx.strokeStyle = g;
            ctx.lineWidth = Math.max(1.8, fPx * 0.075);
            if (hasStroke) ctx.strokeText(text, 0, 0);
            ctx.fillStyle = '#FFFDF8';
            if (hasFill) ctx.fillText(text, 0, 0);
        } else if (engine === 'glass_tube' || engine === 'script_glass' || engine === 'flicker_ignite' || engine === 'arch_gate') {
            // Bent neon glass tube: vivid saturated outer plasma + blazing white-hot inner gas filament
            ctx.shadowColor = colorHex;
            ctx.shadowBlur = 12 * pulse;
            ctx.strokeStyle = colorHex;
            ctx.lineWidth = Math.max(2.1, fPx * 0.082);
            if (hasStroke) ctx.strokeText(text, 0, 0);

            ctx.shadowBlur = 5;
            ctx.strokeStyle = lightHex;
            ctx.lineWidth = Math.max(1.2, fPx * 0.044);
            if (hasStroke) ctx.strokeText(text, 0, 0);

            ctx.shadowBlur = 0;
            ctx.fillStyle = '#FFFFFF';
            if (hasFill) ctx.fillText(text, 0, 0);
        } else {
            // Marquee / Broadway / Vegas / Sparkler layered 3D glowing gold-ivory body
            ctx.shadowColor = colorHex;
            ctx.shadowBlur = 10 * pulse;
            if (typeof ctx.createLinearGradient === 'function') {
                const fg = ctx.createLinearGradient(0, -fPx * 0.5, 0, fPx * 0.5);
                fg.addColorStop(0, '#FFFFFF');
                fg.addColorStop(0.45, _mixHex('#FFFBEB', lightHex, 0.45));
                fg.addColorStop(1, _mixHex(colorHex, '#FFFBEB', 0.28));
                ctx.fillStyle = fg;
            } else {
                ctx.fillStyle = '#FFFBEB';
            }
            if (hasFill) ctx.fillText(text, 0, 0);

            ctx.shadowBlur = 0;
            ctx.strokeStyle = lightHex;
            ctx.lineWidth = Math.max(0.95, fPx * 0.032);
            if (hasStroke) ctx.strokeText(text, 0, 0);
        }

        // 3. Chasing incandescent marquee bulbs along glyph strokes (for marquee/broadway/vegas/sparkler engines or bottom bold year in script_glass)
        const useBulbs = (
            engine === 'marquee_bulb'
            || engine === 'broadway_rail'
            || engine === 'vegas_diamond'
            || (engine === 'script_glass' && !isLead && !isScriptFont)
        );
        if (useBulbs) {
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
            const bulbs = _sampleNeon2027BulbPoints(text, fontStr, fPx);
            const bScale = Math.max(0.30, Math.min(0.84, fPx / 46));
            for (let i = 0; i < bulbs.length; i++) {
                const [bx, by] = bulbs[i];
                const chase = 0.54 + 0.46 * Math.sin(t * 7.2 - (i + seedOff) * 0.62);
                ctx.fillStyle = _rgba(colorHex, 0.42 * chase);
                ctx.beginPath(); ctx.arc(bx, by, 3.3 * bScale, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = bulbHex;
                ctx.beginPath(); ctx.arc(bx, by, 1.65 * bScale, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = _rgba('#FFFFFF', 0.82 + 0.18 * chase);
                ctx.beginPath(); ctx.arc(bx, by, 0.92 * bScale, 0, Math.PI * 2); ctx.fill();
            }
        }

        // 4. Cold-sparkler traveling gold sparks along text for sparkler_gold engine
        if (engine === 'sparkler_gold' && !isThumb) {
            const actualW = Math.min(maxW, _measureWidth(ctx, text, fPx));
            const sweepU = ((t * 0.65 + (isLead ? 0 : 0.45)) % 1);
            const sx = (sweepU - 0.5) * actualW;
            const sy = Math.sin(sweepU * Math.PI * 4) * fPx * 0.14;
            _drawStarGlint(ctx, sx, sy, 5.2, '#FFFBEB', 0.96, t * 5.0);
            for (let k = 0; k < 8; k++) {
                const a = (k / 8) * Math.PI * 2 + t * 8;
                const d = 2.5 + ((k * 1.9 + t * 14) % 7.5);
                const px = sx + Math.cos(a) * d;
                const py = sy + Math.sin(a) * d + d * 0.25;
                ctx.fillStyle = _rgba(k % 2 === 0 ? '#FEF08A' : colorHex, Math.max(0.1, 1 - d / 10));
                ctx.beginPath();
                ctx.arc(px, py, 0.85, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Delicate glowing script flourish underline for script_glass lead line
        if (engine === 'script_glass' && isLead) {
            const uw = Math.min(maxW * 0.68, _measureWidth(ctx, text, fPx) * 0.72);
            ctx.shadowColor = colorHex;
            ctx.shadowBlur = 7;
            ctx.strokeStyle = _rgba(lightHex, 0.82);
            ctx.lineWidth = 0.95;
            ctx.beginPath();
            ctx.moveTo(-uw * 0.5, fPx * 0.46);
            ctx.quadraticCurveTo(0, fPx * 0.56, uw * 0.5, fPx * 0.42);
            ctx.stroke();
        }

        ctx.restore();
        return fPx;
    }

    // ═══════════════════════════════════════════════════════════════════════
    // 3C. v4.9.17 Engines: Crushed Diamond Glitter Typography, Silky Jan
    //     Editorial Wipe & Minimalist American Landmark Countdowns (5->1->2027)
    // ═══════════════════════════════════════════════════════════════════════
    const _DIAMOND_PALETTES = {
        rose_diamond:    { dark: '#784653', mid: '#D491A0', light: '#F3C7D1', spark: '#FFFFFF', halo: '#F9B8C8', rim: '#FDE2E8' },
        platinum_silver: { dark: '#64748B', mid: '#B8C4D4', light: '#E6EEF8', spark: '#FFFFFF', halo: '#E2E8F0', rim: '#F8FAFC' },
        champagne_gold:  { dark: '#8A601E', mid: '#D8A94E', light: '#FAE3A0', spark: '#FFFFFF', halo: '#FDE68A', rim: '#FEF3C7' },
        ice_sapphire:    { dark: '#35699C', mid: '#78BEEF', light: '#D4EEFF', spark: '#FFFFFF', halo: '#93C5FD', rim: '#E0F2FE' },
        ruby_rose:       { dark: '#7A1C3A', mid: '#D64572', light: '#FDA4AF', spark: '#FFFFFF', halo: '#FB7185', rim: '#FFE4E6' },
        emerald_diamond: { dark: '#0B5A42', mid: '#2EBE8B', light: '#A7F3D0', spark: '#FFFFFF', halo: '#6EE7B7', rim: '#ECFDF5' },
    };

    const _diamondTileCache = new Map();
    let _diamondGlyphCanvas = null;

    function _getDiamondGlitterTile(paletteId) {
        const pid = _DIAMOND_PALETTES[paletteId] ? paletteId : 'rose_diamond';
        if (_diamondTileCache.has(pid)) return _diamondTileCache.get(pid);
        if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
        try {
            const pal = _DIAMOND_PALETTES[pid];
            const sz = 160;
            const c = document.createElement('canvas');
            c.width = sz;
            c.height = sz;
            const g = c.getContext && c.getContext('2d');
            if (!g) return null;

            // Rich metallic-glitter base coat
            const bg = g.createLinearGradient(0, 0, sz, sz);
            bg.addColorStop(0, pal.mid);
            bg.addColorStop(0.5, pal.light);
            bg.addColorStop(1, pal.mid);
            g.fillStyle = bg;
            g.fillRect(0, 0, sz, sz);

            // 1,800 fine micro-crystalline crushed diamond dust facets
            const colors = [pal.dark, pal.dark, pal.mid, pal.mid, pal.light, pal.light, pal.light, pal.spark, pal.spark];
            for (let i = 0; i < 1800; i++) {
                const h1 = Math.sin((i + 1) * 12.9898 + 4.13) * 43758.5453;
                const f1 = h1 - Math.floor(h1);
                const h2 = Math.sin((i + 7) * 78.233 + 1.91) * 24634.6345;
                const f2 = h2 - Math.floor(h2);
                const h3 = Math.sin((i + 19) * 39.425 + 7.77) * 19283.1234;
                const f3 = h3 - Math.floor(h3);
                const px = f1 * sz;
                const py = f2 * sz;
                const r = 0.65 + f3 * 1.55;
                const col = colors[Math.floor(f3 * colors.length) % colors.length];
                g.fillStyle = _rgba(col, col === pal.spark ? (0.72 + f1 * 0.28) : (0.55 + f2 * 0.40));
                if (i % 3 === 0) {
                    g.fillRect(px, py, r * 1.25, r * 1.25);
                } else {
                    g.beginPath();
                    g.arc(px, py, r * 0.68, 0, Math.PI * 2);
                    g.fill();
                }
            }
            _diamondTileCache.set(pid, c);
            return c;
        } catch (_) {
            return null;
        }
    }

    // Needle-sharp white-core 4-point cross-star lens flare anchored to diamond letter corners (FB 1163856793183109 signature!)
    function _drawDiamondCrossFlare(ctx, x, y, r, haloHex, alpha = 1, rot = 0) {
        if (r <= 0.4 || alpha <= 0.02) return;
        ctx.save();
        try { ctx.globalCompositeOperation = 'screen'; } catch (_) {}
        ctx.translate(x, y);
        if (rot) ctx.rotate(rot);

        // Soft rose/ice/gold radial halo around the corner flare
        if (typeof ctx.createRadialGradient === 'function') {
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.92);
            g.addColorStop(0, _rgba('#FFFFFF', 0.92 * alpha));
            g.addColorStop(0.28, _rgba(haloHex || '#F9B8C8', 0.42 * alpha));
            g.addColorStop(0.65, _rgba(haloHex || '#F9B8C8', 0.12 * alpha));
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
            ctx.fill();
        }

        // Ultra-sharp 4-point elongated light rays (vertical + horizontal cross)
        const drawSpike = (len, thick, aMul) => {
            ctx.fillStyle = _rgba('#FFFFFF', Math.min(1, alpha * aMul));
            ctx.beginPath();
            ctx.moveTo(0, -len);
            ctx.quadraticCurveTo(thick * 0.28, -thick * 0.28, len, 0);
            ctx.quadraticCurveTo(thick * 0.28, thick * 0.28, 0, len);
            ctx.quadraticCurveTo(-thick * 0.28, thick * 0.28, -len, 0);
            ctx.quadraticCurveTo(-thick * 0.28, -thick * 0.28, 0, -len);
            ctx.closePath();
            ctx.fill();
        };
        drawSpike(r, r * 0.10, 0.98);
        // Subtle 45-deg secondary micro-cross for real optical diffraction feel
        ctx.rotate(Math.PI * 0.25);
        drawSpike(r * 0.42, r * 0.08, 0.52);
        ctx.restore();
    }

    // Renders razor-sharp serif text filled with high-DPI crushed-diamond glitter + live subtle shimmer + corner flares
    function _drawDiamondGlitterWord(ctx, text, cx, cy, targetPx, maxW, opts = {}) {
        if (!text || (opts.alpha ?? 1) <= 0.02) return 0;
        const {
            paletteId = 'rose_diamond',
            fontFamily = 'Playfair Display',
            scaleX = 1,
            scaleY = 1,
            alpha = 1,
            t = 0,
            isThumb = false,
            cornerFlares = true,
        } = opts;
        const pal = _DIAMOND_PALETTES[paletteId] || _DIAMOND_PALETTES.rose_diamond;

        let fPx = targetPx;
        let fontStr = _fontStackFor(fontFamily, false, 700, fPx);
        ctx.font = fontStr;
        let mw = _measureWidth(ctx, text, fPx);
        if (mw > maxW && mw > 0) {
            fPx = Math.max(11, fPx * (maxW / mw));
            fontStr = _fontStackFor(fontFamily, false, 700, fPx);
            ctx.font = fontStr;
            mw = _measureWidth(ctx, text, fPx);
        }

        ctx.save();
        ctx.globalAlpha *= Math.max(0, Math.min(1, alpha));
        ctx.translate(cx, cy);
        if (Math.abs(scaleX - 1) > 0.002 || Math.abs(scaleY - 1) > 0.002) {
            ctx.scale(scaleX, scaleY);
        }

        const tile = _getDiamondGlitterTile(paletteId);
        let drewOffscreen = false;
        if (tile && typeof document !== 'undefined' && typeof document.createElement === 'function' && typeof ctx.drawImage === 'function') {
            try {
                const scale = 4.2;
                const ow = 520;
                const oh = 176;
                if (!_diamondGlyphCanvas || _diamondGlyphCanvas.width !== ow) {
                    _diamondGlyphCanvas = document.createElement('canvas');
                    _diamondGlyphCanvas.width = ow;
                    _diamondGlyphCanvas.height = oh;
                }
                const og = _diamondGlyphCanvas.getContext && _diamondGlyphCanvas.getContext('2d');
                if (og && typeof og.createPattern === 'function') {
                    og.clearRect(0, 0, ow, oh);
                    og.save();
                    og.globalCompositeOperation = 'source-over';
                    og.translate(ow * 0.5, oh * 0.52);
                    og.scale(scale, scale);
                    og.font = fontStr;
                    og.textAlign = 'center';
                    og.textBaseline = 'middle';
                    og.fillStyle = '#FFFFFF';
                    og.fillText(text, 0, 0);
                    og.restore();

                    // Clip crushed diamond dust strictly inside the exact sharp serif letterforms
                    og.save();
                    og.globalCompositeOperation = 'source-atop';
                    const pat = og.createPattern(tile, 'repeat');
                    if (pat) {
                        og.fillStyle = pat;
                        og.fillRect(0, 0, ow, oh);
                    }
                    // Subtle vertical specular gradient across the faceted diamond surface
                    const sheen = og.createLinearGradient(0, oh * 0.18, 0, oh * 0.85);
                    sheen.addColorStop(0, _rgba('#FFFFFF', 0.24));
                    sheen.addColorStop(0.45, _rgba(pal.light, 0.06));
                    sheen.addColorStop(0.75, _rgba(pal.dark, 0.20));
                    sheen.addColorStop(1, _rgba('#FFFFFF', 0.16));
                    og.fillStyle = sheen;
                    og.fillRect(0, 0, ow, oh);

                    // Subtle live twinkling micro-facets inside the letters (high-fashion pavé shimmer)
                    for (let k = 0; k < 42; k++) {
                        const h1 = Math.sin((k + 3) * 29.13) * 43758.5453;
                        const fx = (h1 - Math.floor(h1)) * ow;
                        const h2 = Math.sin((k + 11) * 61.71) * 24634.6345;
                        const fy = oh * 0.22 + (h2 - Math.floor(h2)) * oh * 0.58;
                        const blink = isThumb ? (k % 3 === 0 ? 0.92 : 0.35) : Math.pow(Math.max(0, Math.sin(t * 4.4 + k * 1.93)), 4);
                        if (blink < 0.25) continue;
                        og.fillStyle = _rgba('#FFFFFF', 0.92 * blink);
                        og.beginPath();
                        og.arc(fx, fy, 1.35 + (k % 3) * 0.55, 0, Math.PI * 2);
                        og.fill();
                    }
                    og.restore();

                    // Blit onto main canvas with subtle dark readability shadow + crisp diamond highlight rim
                    ctx.save();
                    ctx.shadowColor = 'rgba(4, 6, 14, 0.72)';
                    ctx.shadowBlur = 4.2;
                    ctx.shadowOffsetY = 0.8;
                    const dw = ow / scale;
                    const dh = oh / scale;
                    ctx.drawImage(_diamondGlyphCanvas, -dw * 0.5, -dh * 0.52, dw, dh);
                    ctx.restore();

                    // Razor-thin specular micro-rim so letter edges sparkle cleanly against both dark & bright skies
                    ctx.font = fontStr;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.strokeStyle = _rgba(pal.rim, 0.52);
                    ctx.lineWidth = Math.max(0.32, fPx * 0.015);
                    if (typeof ctx.strokeText === 'function') ctx.strokeText(text, 0, 0);
                    drewOffscreen = true;
                }
            } catch (_) {
                drewOffscreen = false;
            }
        }

        if (!drewOffscreen) {
            // Node.js / fallback path
            ctx.font = fontStr;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = pal.light;
            if (typeof ctx.fillText === 'function') ctx.fillText(text, 0, 0);
            ctx.strokeStyle = pal.rim;
            ctx.lineWidth = 0.5;
            if (typeof ctx.strokeText === 'function') ctx.strokeText(text, 0, 0);
        }

        // Restrained 3–4 needle-sharp 4-point cross-star flares pinned right on outer letter corners (exact FB 1163856793183109 magic!)
        if (cornerFlares) {
            const halfW = Math.min(maxW * 0.5, Math.max(12, mw * 0.5));
            const halfH = fPx * 0.36;
            const flareMul = Math.max(0.64, Math.min(1.05, fPx / 28));
            const flarePts = text.length <= 2
                ? [
                    [-halfW * 0.65, -halfH * 0.88, 6.8 * flareMul, 0.4],
                    [halfW * 0.78, -halfH * 0.85, 8.6 * flareMul, 2.2],
                    [halfW * 0.52, halfH * 0.82, 5.2 * flareMul, 4.1],
                ]
                : [
                    [-halfW * 0.86, -halfH * 0.82, 7.4 * flareMul, 0.3],
                    [-halfW * 0.14, -halfH * 0.88, 5.2 * flareMul, 1.9],
                    [halfW * 0.94, -halfH * 0.88, 9.4 * flareMul, 3.2],
                    [halfW * 0.38, halfH * 0.84, 4.6 * flareMul, 4.8],
                ];
            for (const [fx, fy, fr, ph] of flarePts) {
                const breathe = isThumb ? 1.0 : (0.70 + 0.30 * Math.sin(t * 3.4 + ph));
                _drawDiamondCrossFlare(ctx, fx, fy, fr * breathe, pal.halo, 0.92 * breathe, isThumb ? 0 : Math.sin(t * 0.7 + ph) * 0.08);
            }
        }

        ctx.restore();
        return fPx;
    }

    // Minimalist luxury American & classic landmark silhouettes cleanly placed below countdown digits (ZERO busy noise!)
    function _drawMinimalLandmarkPedestal(ctx, landmark, baseY, goldHex, accentHex, t, countdownProg, isRevealed, isThumb) {
        const pulse = 0.88 + 0.12 * Math.sin(t * 3.2);
        ctx.save();
        ctx.translate(0, baseY);

        // Clean tapered golden horizon baseline
        ctx.save();
        if (typeof ctx.createLinearGradient === 'function') {
            const hg = ctx.createLinearGradient(-42, 0, 42, 0);
            hg.addColorStop(0, _rgba(goldHex, 0));
            hg.addColorStop(0.20, _rgba(goldHex, 0.78));
            hg.addColorStop(0.50, _rgba('#FFFDF5', 0.94));
            hg.addColorStop(0.80, _rgba(goldHex, 0.78));
            hg.addColorStop(1, _rgba(goldHex, 0));
            ctx.strokeStyle = hg;
        } else {
            ctx.strokeStyle = _rgba(goldHex, 0.85);
        }
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(-42, 0);
        ctx.lineTo(42, 0);
        ctx.stroke();
        ctx.restore();

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (landmark === 'times_square') {
            // Ultra-clean One Times Square tower fine-line gold silhouette + glowing descending crystal ball
            ctx.strokeStyle = _rgba(goldHex, 0.88);
            ctx.fillStyle = 'rgba(10, 18, 36, 0.42)';
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(-7.5, 0);
            ctx.lineTo(-6.5, -10.5);
            ctx.lineTo(-4.8, -10.5);
            ctx.lineTo(-4.4, -15.5);
            ctx.lineTo(4.4, -15.5);
            ctx.lineTo(4.8, -10.5);
            ctx.lineTo(6.5, -10.5);
            ctx.lineTo(7.5, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Subtle flanking skyline hints (minimal single lines, zero noisy boxes)
            ctx.strokeStyle = _rgba(goldHex, 0.45);
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(-26, 0); ctx.lineTo(-26, -5.5); ctx.lineTo(-19, -5.5); ctx.lineTo(-19, -9.0); ctx.lineTo(-12, -9.0); ctx.lineTo(-12, 0);
            ctx.moveTo(12, 0); ctx.lineTo(12, -8.5); ctx.lineTo(18.5, -8.5); ctx.lineTo(18.5, -5.0); ctx.lineTo(26, -5.0); ctx.lineTo(26, 0);
            ctx.stroke();

            // Tall needle spire + luminous crystal ball sliding down during 5->1, glowing at bottom on 2027
            ctx.strokeStyle = _rgba('#FFFDF5', 0.9);
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(0, -14.2);
            ctx.lineTo(0, -21.8);
            ctx.stroke();

            const dropU = isThumb || isRevealed ? 1.0 : Math.max(0, Math.min(1, countdownProg));
            const ballY = -21.2 + dropU * 5.6;
            _drawDiamondCrossFlare(ctx, 0, ballY, isRevealed ? 6.8 * pulse : 5.0 * pulse, accentHex || '#FDE047', 0.95);
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.arc(0, ballY, 2.1, 0, Math.PI * 2);
            ctx.stroke();
        } else if (landmark === 'american_farm') {
            // Minimalist cozy American Red Barn + wooden rail fence + twin evergreen pines
            ctx.save();
            // Wooden pasture fence flanking left & right
            ctx.strokeStyle = _rgba(goldHex, 0.56);
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(-34, -2.2); ctx.lineTo(-13.5, -2.2);
            ctx.moveTo(-34, -4.4); ctx.lineTo(-13.5, -4.4);
            ctx.moveTo(13.5, -2.2); ctx.lineTo(34, -2.2);
            ctx.moveTo(13.5, -4.4); ctx.lineTo(34, -4.4);
            for (const fx of [-30, -23, -16, 16, 23, 30]) {
                ctx.moveTo(fx, 0); ctx.lineTo(fx, -5.6);
            }
            ctx.stroke();

            // Twin minimalist evergreen pine silhouettes
            for (const [px, ps] of [[-21, 0.95], [21.5, 0.85]]) {
                ctx.fillStyle = _rgba('#0F2A22', 0.55);
                ctx.strokeStyle = _rgba(goldHex, 0.65);
                ctx.lineWidth = 0.65;
                ctx.beginPath();
                ctx.moveTo(px, -13.5 * ps);
                ctx.lineTo(px + 4.8 * ps, -4.2 * ps);
                ctx.lineTo(px + 2.2 * ps, -4.2 * ps);
                ctx.lineTo(px + 5.6 * ps, 0);
                ctx.lineTo(px - 5.6 * ps, 0);
                ctx.lineTo(px - 2.2 * ps, -4.2 * ps);
                ctx.lineTo(px - 4.8 * ps, -4.2 * ps);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }

            // Classic American gambrel-roof Red Barn silhouette
            ctx.fillStyle = 'rgba(153, 27, 27, 0.82)';
            ctx.strokeStyle = _rgba('#FFFBEB', 0.90);
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(-10.5, 0);
            ctx.lineTo(-10.5, -7.2);
            ctx.lineTo(-8.2, -11.5);
            ctx.lineTo(0, -14.8);
            ctx.lineTo(8.2, -11.5);
            ctx.lineTo(10.5, -7.2);
            ctx.lineTo(10.5, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Iconic crisp white X-cross barn door + warm glowing hayloft window
            ctx.strokeStyle = _rgba('#FFFDF5', 0.92);
            ctx.lineWidth = 0.72;
            ctx.strokeRect(-4.2, -5.8, 8.4, 5.8);
            ctx.beginPath();
            ctx.moveTo(-4.2, -5.8); ctx.lineTo(4.2, 0);
            ctx.moveTo(4.2, -5.8); ctx.lineTo(-4.2, 0);
            ctx.stroke();

            ctx.fillStyle = _rgba('#FEF08A', 0.92 * pulse);
            ctx.fillRect(-1.7, -10.8, 3.4, 2.7);
            _drawDiamondCrossFlare(ctx, 0, -16.8, 4.2 * pulse, '#FDE047', 0.88);
            ctx.restore();
        } else if (landmark === 'winter_cardinal') {
            // Painterly minimalist Northern Red Cardinal perched on a snowy pine twig
            ctx.save();
            // Graceful arching winter twig
            ctx.strokeStyle = _rgba(goldHex, 0.82);
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.moveTo(-28, 0.2);
            ctx.quadraticCurveTo(-4, -4.6, 28, -0.5);
            ctx.stroke();
            // Fine minimalist pine needle tufts
            ctx.strokeStyle = _rgba('#E2E8F0', 0.65);
            ctx.lineWidth = 0.65;
            for (const [nx, ny, dir] of [[-18, -1.8, -1], [-12, -2.5, 1], [13, -2.4, -1], [20, -1.4, 1]]) {
                ctx.beginPath();
                ctx.moveTo(nx, ny); ctx.lineTo(nx + dir * 3.8, ny - 3.6);
                ctx.moveTo(nx, ny); ctx.lineTo(nx + dir * 5.0, ny - 1.2);
                ctx.stroke();
            }
            // Two tiny red holly berries
            for (const [bx, by] of [[-15.5, -2.4], [16.5, -2.2]]) {
                ctx.fillStyle = '#EF4444';
                ctx.beginPath(); ctx.arc(bx, by, 1.05, 0, Math.PI * 2); ctx.fill();
            }

            // Minimalist Northern Red Cardinal perched gracefully right of center
            ctx.save();
            ctx.translate(1, -4.4);
            // Soft warm halo behind bird
            if (typeof ctx.createRadialGradient === 'function') {
                const cg = ctx.createRadialGradient(0, -4, 1, 0, -4, 13);
                cg.addColorStop(0, _rgba('#FB7185', 0.30));
                cg.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = cg;
                ctx.beginPath(); ctx.arc(0, -4, 13, 0, Math.PI * 2); ctx.fill();
            }
            // Long sleek cardinal tail dipping down-left
            ctx.fillStyle = '#B91C1C';
            ctx.beginPath();
            ctx.moveTo(-4.0, -2.2);
            ctx.lineTo(-12.5, 3.6);
            ctx.lineTo(-10.8, 5.2);
            ctx.lineTo(-2.5, -0.5);
            ctx.closePath();
            ctx.fill();
            // Crimson breast & back + iconic pointed crest
            ctx.fillStyle = '#DC2626';
            ctx.strokeStyle = _rgba('#FFFBEB', 0.72);
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.moveTo(-5.2, -2.0);
            ctx.quadraticCurveTo(-2.0, -7.8, 2.2, -9.2);
            ctx.lineTo(1.2, -13.2); // pointed crest!
            ctx.lineTo(4.6, -9.6);
            ctx.quadraticCurveTo(7.4, -7.6, 6.2, -3.4);
            ctx.quadraticCurveTo(4.0, 0.8, -1.6, 0.2);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Wing highlight + black face mask + warm orange beak
            ctx.strokeStyle = _rgba('#FCA5A5', 0.62);
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.moveTo(-3.4, -2.8);
            ctx.quadraticCurveTo(0.8, -5.2, 3.8, -2.6);
            ctx.stroke();
            ctx.fillStyle = '#111827';
            ctx.beginPath(); ctx.arc(4.8, -7.8, 1.35, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#F97316';
            ctx.beginPath();
            ctx.moveTo(5.8, -8.6); ctx.lineTo(9.2, -7.5); ctx.lineTo(5.8, -6.5); ctx.closePath();
            ctx.fill();
            ctx.restore();
            ctx.restore();
        } else if (landmark === 'country_chapel') {
            // Minimalist American white-steeple country chapel with glowing golden cross & arched sanctuary window
            ctx.fillStyle = 'rgba(255, 253, 245, 0.14)';
            ctx.strokeStyle = _rgba('#FFFDF5', 0.88);
            ctx.lineWidth = 0.9;
            // Chapel nave & roof
            ctx.beginPath();
            ctx.moveTo(-10.5, 0); ctx.lineTo(-10.5, -7.5); ctx.lineTo(0, -13.5); ctx.lineTo(10.5, -7.5); ctx.lineTo(10.5, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Slender bell steeple
            ctx.beginPath();
            ctx.moveTo(-3.0, -10.5); ctx.lineTo(-2.4, -15.2); ctx.lineTo(0, -20.0); ctx.lineTo(2.4, -15.2); ctx.lineTo(3.0, -10.5);
            ctx.stroke();
            // Glowing cross atop steeple
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(0, -20.0); ctx.lineTo(0, -23.2);
            ctx.moveTo(-1.6, -21.8); ctx.lineTo(1.6, -21.8);
            ctx.stroke();
            // Warm glowing arched sanctuary window
            ctx.fillStyle = _rgba('#FEF08A', 0.88 * pulse);
            ctx.beginPath();
            ctx.arc(0, -5.2, 2.1, Math.PI, 0);
            ctx.lineTo(2.1, 0);
            ctx.lineTo(-2.1, 0);
            ctx.closePath();
            ctx.fill();
            _drawDiamondCrossFlare(ctx, 0, -21.8, 4.2 * pulse, '#FDE047', 0.9);
        } else if (landmark === 'nyc_skyline') {
            // Ultra-clean single-line minimalist golden Manhattan skyline (ZERO cluttered dots!)
            ctx.strokeStyle = _rgba(goldHex, 0.90);
            ctx.lineWidth = 0.95;
            ctx.beginPath();
            ctx.moveTo(-36, 0);
            ctx.lineTo(-30, 0); ctx.lineTo(-30, -5.2); ctx.lineTo(-25, -5.2); ctx.lineTo(-25, -8.8); ctx.lineTo(-19.5, -8.8); ctx.lineTo(-19.5, -3.8);
            ctx.lineTo(-14, -3.8); ctx.lineTo(-14, -11.5); ctx.lineTo(-11.5, -11.5); ctx.lineTo(-11.5, -13.8); ctx.lineTo(-9, -13.8); ctx.lineTo(-9, -6.5);
            // Center Empire State sleek peak
            ctx.lineTo(-4.6, -6.5); ctx.lineTo(-4.6, -13.0); ctx.lineTo(-2.6, -13.0); ctx.lineTo(-2.6, -16.5); ctx.lineTo(0, -21.2);
            ctx.lineTo(2.6, -16.5); ctx.lineTo(2.6, -13.0); ctx.lineTo(4.6, -13.0); ctx.lineTo(4.6, -6.2);
            ctx.lineTo(10.5, -6.2); ctx.lineTo(10.5, -12.0); ctx.lineTo(15.5, -12.0); ctx.lineTo(15.5, -7.8);
            ctx.lineTo(21, -7.8); ctx.lineTo(21, -10.2); ctx.lineTo(26, -10.2); ctx.lineTo(26, -4.8);
            ctx.lineTo(31, -4.8); ctx.lineTo(31, 0); ctx.lineTo(36, 0);
            ctx.stroke();
            _drawDiamondCrossFlare(ctx, 0, -21.2, 4.4 * pulse, '#FDE047', 0.9);
        } else if (landmark === 'minimal_clock') {
            // Sleek ultra-clean golden midnight clock dial (ticks 11:55 -> 12:00 cleanly!)
            const cyClock = -9.5;
            const rClock = 7.6;
            ctx.fillStyle = 'rgba(8, 14, 28, 0.48)';
            ctx.strokeStyle = _rgba(goldHex, 0.92);
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.arc(0, cyClock, rClock, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // 12 crisp minimalist tick marks
            ctx.strokeStyle = _rgba('#FFFDF5', 0.78);
            ctx.lineWidth = 0.65;
            for (let m = 0; m < 12; m++) {
                const a = (m / 12) * Math.PI * 2 - Math.PI * 0.5;
                const r0 = m % 3 === 0 ? rClock * 0.68 : rClock * 0.80;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * r0, cyClock + Math.sin(a) * r0);
                ctx.lineTo(Math.cos(a) * (rClock - 0.8), cyClock + Math.sin(a) * (rClock - 0.8));
                ctx.stroke();
            }
            // Hour & minute hands approaching 12:00 midnight
            const prog = isThumb || isRevealed ? 1.0 : Math.max(0, Math.min(1, countdownProg));
            const minAngle = -Math.PI * 0.5 - (1 - prog) * (Math.PI / 6); // 11:55 -> 12:00
            const hourAngle = -Math.PI * 0.5 - (1 - prog) * 0.08;
            ctx.strokeStyle = '#FFFDF5';
            ctx.lineWidth = 0.95;
            ctx.beginPath();
            ctx.moveTo(0, cyClock);
            ctx.lineTo(Math.cos(hourAngle) * (rClock * 0.46), cyClock + Math.sin(hourAngle) * (rClock * 0.46));
            ctx.moveTo(0, cyClock);
            ctx.lineTo(Math.cos(minAngle) * (rClock * 0.72), cyClock + Math.sin(minAngle) * (rClock * 0.72));
            ctx.stroke();
            ctx.fillStyle = '#FDE047';
            ctx.beginPath(); ctx.arc(0, cyClock, 1.0, 0, Math.PI * 2); ctx.fill();
            if (isRevealed || isThumb) {
                _drawDiamondCrossFlare(ctx, 0, cyClock - rClock, 5.2 * pulse, '#FDE047', 0.92);
            }
        }

        ctx.restore();
    }
    // Parse user custom overrides cleanly for both dual-stage & single-stage presets
    function _resolveDisplayStages(spec, opts = {}) {
        const rawText = String(opts.text ?? '').trim();
        const rawLead = String(opts.lead ?? '').trim();
        const rawTail = String(opts.tail ?? '').trim();
        const rawFrom = String(opts.from ?? '').trim();
        const rawTo = String(opts.to ?? '').trim();

        const splitPair = (str, defLead, defTail) => {
            const s = String(str || '').trim();
            if (!s) return [defLead, defTail];
            if (/[|\n]/.test(s)) {
                const parts = s.split(/[|\n]+/).map((p) => p.trim()).filter(Boolean);
                return parts.length >= 2 ? [parts[0], parts.slice(1).join(' ')] : ['', parts[0] || defTail];
            }
            const mYear = s.match(/^(.+?)\s+(20\d{2})$/);
            if (mYear) return [mYear[1].trim(), mYear[2]];
            const words = s.split(/\s+/);
            if (words.length >= 2) {
                return [words.slice(0, words.length - 1).join(' '), words[words.length - 1]];
            }
            return ['', s];
        };

        // Explicit arrow in custom text or from/to switches into dual-stage mode automatically
        if (rawFrom && rawTo) {
            const [s1L, s1T] = splitPair(rawFrom, spec.stage1Lead || 'Goodbye', spec.stage1Tail || '2026');
            const [s2L, s2T] = splitPair(rawTo, spec.lead || 'Hello', spec.tail || '2027');
            return { dualStage: true, s1Lead: s1L, s1Tail: s1T, s2Lead: s2L, s2Tail: s2T };
        }
        const arrowMatch = rawText.match(/^(.+?)\s*(?:->|→|=>|➜)\s*(.+)$/);
        if (arrowMatch) {
            const [s1L, s1T] = splitPair(arrowMatch[1], 'Goodbye', '2026');
            const [s2L, s2T] = splitPair(arrowMatch[2], 'Hello', '2027');
            return { dualStage: true, s1Lead: s1L, s1Tail: s1T, s2Lead: s2L, s2Tail: s2T };
        }
        // Quick phrase selector sets lead="Goodbye 2026", tail="Hello 2027"
        if (rawLead && rawTail && /\b202\d\b/.test(rawLead) && /\b202\d\b/.test(rawTail)) {
            const [s1L, s1T] = splitPair(rawLead, 'Goodbye', '2026');
            const [s2L, s2T] = splitPair(rawTail, 'Hello', '2027');
            return { dualStage: true, s1Lead: s1L, s1Tail: s1T, s2Lead: s2L, s2Tail: s2T };
        }
        if (rawLead || rawTail) {
            return {
                dualStage: false,
                s1Lead: '',
                s1Tail: '',
                s2Lead: rawLead,
                s2Tail: rawTail,
            };
        }
        if (rawText) {
            const [l, tl] = splitPair(rawText, '', rawText);
            return { dualStage: false, s1Lead: '', s1Tail: '', s2Lead: l, s2Tail: tl };
        }
        return {
            dualStage: Boolean(spec.dualStage),
            s1Lead: spec.stage1Lead || '',
            s1Tail: spec.stage1Tail || '',
            s2Lead: spec.lead || '',
            s2Tail: spec.tail || '2027',
        };
    }

    // ═══════════════════════════════════════════════════════════════════════
    // 4. Main Sticker Renderer (Normalized [-0.5..+0.5] icon space)
    // ═══════════════════════════════════════════════════════════════════════
    function drawNeon2027WordSticker(ctx, specInput, opts = {}, t = 0, drawSize = 120) {
        const spec = (typeof specInput === 'string' ? NEON_2027_WORD_MAP[specInput] : specInput) || NEON_2027_WORD_SPECS[0];
        if (!ctx || !spec) return false;

        const timeVal = Math.max(0, Number(t) || 0);
        const isThumb = Boolean(opts.thumbnail || (drawSize > 0 && drawSize <= 54));
        const glowHex = /^#[0-9a-f]{3,8}$/i.test(String(opts.glowColor || '').trim())
            ? String(opts.glowColor).trim()
            : (spec.glow || '#F59E0B');
        const tailHex = /^#[0-9a-f]{3,8}$/i.test(String(opts.tailColor || '').trim())
            ? String(opts.tailColor).trim()
            : (spec.tailGlow || '#EF4444');
        const s1Glow = spec.stage1Glow || '#38BDF8';
        const s1TailGlow = spec.stage1TailGlow || '#93C5FD';
        const bulbHex = spec.bulb || '#FFFBEB';
        const engine = spec.engine || 'marquee_bulb';
        const transMode = spec.transMode || 'flip_up';

        const stages = _resolveDisplayStages(spec, opts);
        const loopCycle = stages.dualStage ? 4.4 : 3.8;
        const u = (isThumb || (opts.pausedPreview && timeVal <= 0.005))
            ? (stages.dualStage ? 0.68 : 0.56)
            : ((timeVal % loopCycle) / loopCycle);

        // Ambient soft floating neon aura (zero dark card on live video; subtle dark badge ONLY in tiny picker thumbnails!)
        const activeAuraHex = (stages.dualStage && u < 0.42 && !isThumb) ? s1Glow : glowHex;
        const pulse = 0.88 + 0.12 * Math.sin(timeVal * 4.2);
        if (typeof ctx.createRadialGradient === 'function') {
            const rg = ctx.createRadialGradient(0, 0, 0.02, 0, 0, 0.49);
            rg.addColorStop(0, _rgba(activeAuraHex, 0.36 * pulse));
            rg.addColorStop(0.50, _rgba(tailHex, 0.14 * pulse));
            rg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = rg;
            ctx.beginPath();
            ctx.arc(0, 0, 0.49, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.save();
        ctx.scale(0.01, 0.01);

        if (isThumb) {
            ctx.save();
            ctx.fillStyle = spec.fireworkScene ? 'rgba(9, 17, 36, 0.94)' : 'rgba(7, 10, 22, 0.90)';
            ctx.strokeStyle = _rgba(glowHex, 0.56);
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') ctx.roundRect(-47, -40, 94, 80, 14);
            else ctx.rect(-47, -40, 94, 80);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }

        // ── Specialized v4.9.17 Family 1: Minimalist American Landmark Countdown (5->4->3->2->1 -> 2027 + Post-Reveal Fireworks!) ──
        if (spec.styleFamily === 'minimal_countdown') {
            const cdCycle = 7.6;
            const tLocal = (isThumb || (opts.pausedPreview && timeVal <= 0.005)) ? 4.8 : (timeVal % cdCycle);
            const stepDur = 0.68;
            const revealAt = stepDur * 5; // 3.40s
            const isRevealed = isThumb || tLocal >= revealAt;
            const cdProg = Math.max(0, Math.min(1, tLocal / revealAt));

            // Quiet clean sky during 5..1 countdown; photorealistic 3D fireworks erupt RIGHT AFTER 2027 appears!
            if (isRevealed && spec.fireworkScene && opts.particles !== false) {
                const fwTime = isThumb ? 1.65 : Math.max(0.05, tLocal - revealAt);
                ctx.save();
                if (isThumb && typeof ctx.clip === 'function') {
                    ctx.beginPath();
                    if (typeof ctx.roundRect === 'function') ctx.roundRect(-46, -39, 92, 78, 13);
                    else ctx.rect(-46, -39, 92, 78);
                    ctx.clip();
                }
                _drawFireworkSceneBackdrop(ctx, spec, glowHex, tailHex, fwTime, isThumb, Boolean(opts.introFireworkSpread));
                ctx.restore();
            } else if (!isThumb && opts.particles !== false) {
                // Only subtle calm starry anticipation dust during 5..1
                for (let k = 0; k < 8; k++) {
                    const tw = 0.35 + 0.65 * Math.sin(timeVal * 4.2 + k * 1.9);
                    const sx = ((k * 23) % 76) - 38;
                    const sy = -34 + ((k * 17) % 44);
                    _drawStarGlint(ctx, sx, sy, 1.5 * tw, '#FFFBEB', 0.55 * tw, 0);
                }
            }

            // Minimalist landmark/bird silhouette pedestal cleanly positioned beneath the numbers
            _drawMinimalLandmarkPedestal(ctx, spec.countdownLandmark || 'times_square', 32.5, tailHex, glowHex, timeVal, cdProg, isRevealed, isThumb);

            const useDiamond = spec.engine === 'diamond_glitter';
            if (!isRevealed) {
                const stepIdx = Math.min(4, Math.floor(tLocal / stepDur));
                const digitStr = String(5 - stepIdx);
                const beatU = (tLocal - stepIdx * stepDur) / stepDur;
                const dAlpha = beatU < 0.14 ? (beatU / 0.14) : (beatU > 0.86 ? (1 - beatU) / 0.14 : 1);
                const dScale = beatU < 0.22 ? (1.18 - 0.18 * _easeOutBack(beatU / 0.22)) : 1.0;

                if (useDiamond) {
                    _drawDiamondGlitterWord(ctx, digitStr, 0, -8.5, 46, 72, {
                        paletteId: spec.diamondPalette || 'platinum_silver',
                        fontFamily: spec.font || 'Playfair Display',
                        scaleX: dScale, scaleY: dScale, alpha: dAlpha, t: timeVal, isThumb: false, cornerFlares: true,
                    });
                } else {
                    _drawStyledNeonLine(ctx, digitStr, 0, -8.5, 46, 72, {
                        engine: 'editorial_sky_glow', colorHex: tailHex, secondHex: glowHex, bulbHex,
                        fontFamily: spec.font || 'Playfair Display', isLead: false, scaleX: dScale, scaleY: dScale,
                        alpha: dAlpha, t: timeVal, seedOff: stepIdx, isThumb: false,
                    });
                }
            } else {
                const revU = isThumb ? 1.0 : Math.min(1, (tLocal - revealAt) / 0.55);
                const revScale = isThumb ? 1.0 : (0.82 + 0.18 * _easeOutBack(revU));
                const revAlpha = isThumb ? 1.0 : Math.min(1, revU * 1.6);

                // Clean subtle header line above 2027 (e.g. HAPPY NEW YEAR / BLESSED / HELLO)
                if (stages.s2Lead) {
                    ctx.save();
                    ctx.globalAlpha *= revAlpha * 0.92;
                    ctx.font = '700 6.2px "Montserrat", "Segoe UI", sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.shadowColor = 'rgba(4, 10, 24, 0.85)';
                    ctx.shadowBlur = 4;
                    ctx.fillStyle = '#FFFDF5';
                    const hdrTxt = String(stages.s2Lead).toUpperCase().split('').join('\u200A');
                    if (typeof ctx.fillText === 'function') ctx.fillText(hdrTxt, 0, -28.0);
                    ctx.restore();
                }

                // Hero 2027 reveal (clean luxury gold serif OR crushed diamond glitter)
                if (useDiamond) {
                    _drawDiamondGlitterWord(ctx, stages.s2Tail || '2027', 0, -8.0, 33, 86, {
                        paletteId: spec.diamondPalette || 'platinum_silver',
                        fontFamily: spec.font || 'Playfair Display',
                        scaleX: revScale, scaleY: revScale, alpha: revAlpha, t: timeVal, isThumb, cornerFlares: true,
                    });
                } else {
                    _drawStyledNeonLine(ctx, stages.s2Tail || '2027', 0, -8.0, 34, 86, {
                        engine: 'editorial_sky_glow', colorHex: tailHex, secondHex: glowHex, bulbHex,
                        fontFamily: spec.font || 'Playfair Display', isLead: false, scaleX: revScale, scaleY: revScale,
                        alpha: revAlpha, t: timeVal, seedOff: 12, isThumb,
                    });
                }

                // Subtle caption / countdown badge cue
                const capText = isThumb ? '5 · 4 · 3 · 2 · 1' : (spec.subCaption || '');
                if (capText) {
                    ctx.save();
                    ctx.globalAlpha *= revAlpha * 0.84;
                    ctx.font = '600 4.9px "Montserrat", "Segoe UI", sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.shadowColor = 'rgba(4, 10, 24, 0.85)';
                    ctx.shadowBlur = 3.5;
                    ctx.fillStyle = '#FFFFFF';
                    const spaced = String(capText).split('').join('\u200A');
                    if (typeof ctx.fillText === 'function') ctx.fillText(spaced, 0, 37.5);
                    ctx.restore();
                }
            }
            ctx.restore();
            return true;
        }

        // ── Specialized v4.9.17 Family 2: Crushed Diamond Glitter Hero Typography (FB 1163856793183109!) ──
        if (spec.styleFamily === 'diamond_glitter') {
            if (spec.fireworkScene && opts.particles !== false) {
                ctx.save();
                if (isThumb && typeof ctx.clip === 'function') {
                    ctx.beginPath();
                    if (typeof ctx.roundRect === 'function') ctx.roundRect(-46, -39, 92, 78, 13);
                    else ctx.rect(-46, -39, 92, 78);
                    ctx.clip();
                }
                // Position delicate fireworks cleanly in the upper crown above the typography (like final_step_44.png!)
                ctx.translate(0, -10);
                _drawFireworkSceneBackdrop(ctx, spec, glowHex, tailHex, timeVal, isThumb, Boolean(opts.introFireworkSpread));
                ctx.restore();
            }

            const animateIn = !isThumb && !(opts.pausedPreview && timeVal <= 0.005);
            const pLead = animateIn ? Math.min(1, u / 0.16) : 1;
            const pHero = animateIn ? Math.max(0, Math.min(1, (u - 0.10) / 0.20)) : 1;
            const pSub = animateIn ? Math.max(0, Math.min(1, (u - 0.22) / 0.18)) : 1;
            const heroScale = animateIn ? (0.86 + 0.14 * _easeOutBack(pHero)) : 1;
            const hasMultiLineTop = Boolean(spec.preLead);

            // Clean flat white classic serif above (isolating the crushed-diamond 2027 as sole jewel!)
            if (spec.preLead && pLead > 0.02) {
                ctx.save();
                ctx.globalAlpha *= pLead * 0.94;
                ctx.font = _fontStackFor('Playfair Display', false, 600, 7.6);
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.shadowColor = 'rgba(4, 6, 14, 0.85)';
                ctx.shadowBlur = 4;
                ctx.fillStyle = '#FFFFFF';
                if (typeof ctx.fillText === 'function') ctx.fillText(spec.preLead, 0, -25.5);
                ctx.restore();
            }
            if (stages.s2Lead && pLead > 0.02) {
                const isCursiveTop = /dancing|script|vibes/i.test(spec.leadFont || '');
                const isLongHero = String(stages.s2Tail || '').length >= 8;
                const topPx = isCursiveTop ? 16.5 : (hasMultiLineTop ? 12.2 : 14.5);
                const topY = hasMultiLineTop ? -14.5 : (isLongHero ? -13.5 : -17.5);
                ctx.save();
                ctx.globalAlpha *= pLead;
                ctx.font = _fontStackFor(spec.leadFont || 'Playfair Display', isCursiveTop, 700, topPx);
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.shadowColor = 'rgba(4, 6, 14, 0.88)';
                ctx.shadowBlur = 4.5;
                ctx.shadowOffsetY = 0.8;
                ctx.fillStyle = '#FFFFFF';
                if (typeof ctx.fillText === 'function') ctx.fillText(stages.s2Lead, 0, topY + (1 - pLead) * 4);
                ctx.restore();
            }

            // Crushed-diamond micro-glitter Hero Word (2027 / JANUARY 2027) with 4-point edge star flares
            if (pHero > 0.02) {
                const isLongTail = String(stages.s2Tail || '').length >= 8;
                const heroPx = isLongTail ? 26.0 : 34.5;
                const heroY = hasMultiLineTop ? 6.0 : (isLongTail ? 4.5 : 4.5);
                _drawDiamondGlitterWord(ctx, stages.s2Tail || '2027', 0, heroY, heroPx, isLongTail ? 94 : 92, {
                    paletteId: spec.diamondPalette || 'rose_diamond',
                    fontFamily: spec.font || 'Playfair Display',
                    scaleX: heroScale, scaleY: heroScale, alpha: pHero, t: timeVal, isThumb, cornerFlares: true,
                });
            }

            // Clean flat white blessing / chapter caption below
            if (spec.subCaption && pSub > 0.02) {
                const isLongHero = String(stages.s2Tail || '').length >= 8;
                ctx.save();
                ctx.globalAlpha *= pSub * 0.94;
                ctx.font = _fontStackFor('Playfair Display', false, 600, hasMultiLineTop ? 6.5 : 6.2);
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.shadowColor = 'rgba(4, 6, 14, 0.88)';
                ctx.shadowBlur = 4;
                ctx.fillStyle = '#FFFFFF';
                const subY = hasMultiLineTop ? 24.5 : (isLongHero ? 19.5 : 23.5);
                if (typeof ctx.fillText === 'function') ctx.fillText(spec.subCaption, 0, subY + (1 - pSub) * 3);
                if (spec.subCaption2 && typeof ctx.fillText === 'function') {
                    ctx.fillText(spec.subCaption2, 0, subY + 8.4 + (1 - pSub) * 3);
                }
                ctx.restore();
            }

            ctx.restore();
            return true;
        }

        // ── Specialized v4.9.17 Family 3: Silky Hello January 2027 3-Line Editorial Wipe + Sky Fireworks ──
        if (spec.styleFamily === 'editorial_jan') {
            if (spec.fireworkScene && opts.particles !== false) {
                ctx.save();
                if (isThumb && typeof ctx.clip === 'function') {
                    ctx.beginPath();
                    if (typeof ctx.roundRect === 'function') ctx.roundRect(-46, -39, 92, 78, 13);
                    else ctx.rect(-46, -39, 92, 78);
                    ctx.clip();
                }
                _drawFireworkSceneBackdrop(ctx, spec, glowHex, tailHex, timeVal, isThumb, Boolean(opts.introFireworkSpread));
                ctx.restore();
            }

            const animateIn = !isThumb && !(opts.pausedPreview && timeVal <= 0.005);
            const loopFade = (animateIn && u > 0.92) ? Math.max(0, 1 - (u - 0.92) / 0.08) : 1;
            const isPerGlyphDissolve = transMode === 'jan_shimmer_dissolve';

            // Helper: authentic per-glyph organic shimmer dissolve matching FB Reel 1038144898816165
            const drawDissolveLine = (text, yPos, targetPx, maxW, fontFam, colHex, isLeadLine, prog, seedBase) => {
                if (!text || prog <= 0.01) return;
                if (!animateIn || prog >= 0.99) {
                    _drawStyledNeonLine(ctx, text, 0, yPos, targetPx, maxW, {
                        engine: 'editorial_sky_glow', colorHex: colHex, secondHex: glowHex, bulbHex,
                        fontFamily: fontFam, isLead: isLeadLine, alpha: loopFade, t: timeVal, seedOff: seedBase, isThumb,
                    });
                    return;
                }
                const isScript = /dancing|vibes|script/i.test(fontFam || '');
                let fPx = targetPx;
                let fStr = _fontStackFor(fontFam, isScript, isLeadLine ? 700 : 800, fPx);
                ctx.font = fStr;
                const fullW = _measureWidth(ctx, text, fPx);
                if (fullW > maxW && fullW > 0) {
                    fPx = Math.max(10.5, fPx * (maxW / fullW));
                    fStr = _fontStackFor(fontFam, isScript, isLeadLine ? 700 : 800, fPx);
                    ctx.font = fStr;
                }
                const chars = Array.from(text);
                const charWidths = chars.map((ch) => Math.max(2.2, _measureWidth(ctx, ch, fPx)));
                const totalW = charWidths.reduce((a, b) => a + b, 0);
                let curX = -totalW * 0.5;
                for (let ci = 0; ci < chars.length; ci++) {
                    const cw = charWidths[ci];
                    const h = Math.sin((ci + 1 + seedBase) * 37.13) * 43758.5453;
                    const delay = (h - Math.floor(h)) * 0.52;
                    const cp = Math.max(0, Math.min(1, (prog - delay) / 0.48));
                    if (cp > 0.02) {
                        ctx.save();
                        ctx.globalAlpha *= cp * loopFade;
                        ctx.font = fStr;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.shadowColor = 'rgba(4, 10, 24, 0.78)';
                        ctx.shadowBlur = 4.2;
                        ctx.shadowOffsetY = 0.9;
                        ctx.strokeStyle = 'rgba(6, 12, 28, 0.62)';
                        ctx.lineWidth = Math.max(1.0, fPx * 0.052);
                        if (typeof ctx.strokeText === 'function') ctx.strokeText(chars[ci], curX + cw * 0.5, yPos);
                        ctx.shadowColor = _rgba(colHex, 0.45);
                        ctx.shadowBlur = 6;
                        ctx.fillStyle = colHex;
                        if (typeof ctx.fillText === 'function') ctx.fillText(chars[ci], curX + cw * 0.5, yPos);
                        ctx.restore();
                        if (cp > 0.15 && cp < 0.72 && ci % 3 === 0) {
                            _drawDiamondCrossFlare(ctx, curX + cw * 0.5, yPos, 3.8 * Math.sin(cp * Math.PI), '#FFFDF5', 0.85);
                        }
                    }
                    curX += cw;
                }
            };

            if (isPerGlyphDissolve) {
                // Exact FB Reel 1038144898816165 choreography:
                // 1) Hero Line 2 ("JANUARY 2027") shimmers into view FIRST (u: 0.00 -> 0.18)
                // 2) Line 1 ("Hello") per-glyph organic dissolve + Line 3 ("New Chapter Begins") smooth fade TOGETHER (u: 0.24 -> 0.44)
                const pTail = animateIn ? Math.min(1, u / 0.18) : 1;
                const pTopAndSub = animateIn ? Math.max(0, Math.min(1, (u - 0.22) / 0.22)) : 1;
                const isLongTail = String(stages.s2Tail || '').length >= 8;
                const leadYPos = isLongTail ? -12.5 : -17.5;
                const heroYPos = isLongTail ? 6.5 : 5.5;
                const subYPos = isLongTail ? 21.5 : 25.5;

                drawDissolveLine(stages.s2Tail || 'JANUARY 2027', heroYPos, isLongTail ? 26.5 : 32.5, 94, spec.font || 'Playfair Display', tailHex, false, pTail, 11);
                if (stages.s2Lead && pTopAndSub > 0.02) {
                    drawDissolveLine(stages.s2Lead, leadYPos, isLongTail ? 16.5 : 15.5, 84, spec.leadFont || 'Dancing Script', glowHex, true, pTopAndSub, 3);
                }
                if (spec.subCaption && pTopAndSub > 0.02) {
                    ctx.save();
                    ctx.globalAlpha *= pTopAndSub * loopFade * 0.95;
                    ctx.font = '600 5.4px "Montserrat", "Segoe UI", sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.shadowColor = 'rgba(4, 10, 24, 0.88)';
                    ctx.shadowBlur = 4;
                    ctx.shadowOffsetY = 0.8;
                    ctx.fillStyle = '#FFFFFF';
                    const spaced = String(spec.subCaption).split('').join('\u200A');
                    if (typeof ctx.fillText === 'function') ctx.fillText(spaced, 0, subYPos);
                    ctx.restore();
                }
            } else {
                const wipeP = animateIn ? Math.min(1, u / 0.22) : 1;
                const pTail = animateIn ? Math.max(0, Math.min(1, (u - 0.14) / 0.20)) : 1;
                const pSub = animateIn ? Math.max(0, Math.min(1, (u - 0.26) / 0.16)) : 1;
                const isLongTail = String(stages.s2Tail || '').length >= 8;
                const leadYPos = isLongTail ? -13.0 : -17.5;
                const heroYPos = isLongTail ? 7.0 : 5.5;
                const subYPos = isLongTail ? 22.0 : 25.5;

                // Line 1 ("Welcome" / "Blessed" / "Dear"): silky left-to-right calligraphic light wipe!
                if (stages.s2Lead && wipeP > 0.02) {
                    ctx.save();
                    if (animateIn && wipeP < 0.99 && typeof ctx.clip === 'function') {
                        const clipRight = -46 + _easeInOutCubic(wipeP) * 92;
                        ctx.beginPath();
                        ctx.rect(-50, -34, clipRight + 50, 34);
                        ctx.clip();
                    }
                    _drawStyledNeonLine(ctx, stages.s2Lead, 0, leadYPos, isLongTail ? 17.0 : 15.8, 84, {
                        engine: 'editorial_sky_glow', colorHex: glowHex, secondHex: tailHex, bulbHex,
                        fontFamily: spec.leadFont || 'Dancing Script', isLead: true, alpha: loopFade, t: timeVal, seedOff: 0, isThumb,
                    });
                    ctx.restore();

                    if (animateIn && wipeP > 0.04 && wipeP < 0.96) {
                        const tipX = -32 + _easeInOutCubic(wipeP) * 64;
                        _drawDiamondCrossFlare(ctx, tipX, leadYPos + Math.sin(wipeP * Math.PI * 3) * 2.5, 5.2, '#FFFDF5', Math.sin(wipeP * Math.PI) * 0.9);
                    }
                }

                // Line 2 ("JANUARY 2027" / "2027"): bold luminous serif expand & settle
                if (pTail > 0.02) {
                    const tailScale = animateIn ? (0.90 + 0.10 * _easeOutBack(pTail)) : 1;
                    const tailDy = animateIn ? (1 - _easeInOutCubic(pTail)) * 5 : 0;
                    _drawStyledNeonLine(ctx, stages.s2Tail || 'JANUARY 2027', 0, heroYPos + tailDy, isLongTail ? 26.5 : 32.5, 94, {
                        engine: 'editorial_sky_glow', colorHex: tailHex, secondHex: glowHex, bulbHex,
                        fontFamily: spec.font || 'Playfair Display', isLead: false, scaleX: tailScale, scaleY: tailScale,
                        alpha: pTail * loopFade, t: timeVal, seedOff: 12, isThumb,
                    });
                }

                // Line 3 ("New Chapter Begins"): clean wide-tracked editorial whisper
                if (spec.subCaption && pSub > 0.02) {
                    const subDy = animateIn ? (1 - _easeInOutCubic(pSub)) * 4 : 0;
                    ctx.save();
                    ctx.globalAlpha *= pSub * loopFade * 0.95;
                    ctx.font = '600 5.4px "Montserrat", "Segoe UI", sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.shadowColor = 'rgba(4, 10, 24, 0.88)';
                    ctx.shadowBlur = 4;
                    ctx.shadowOffsetY = 0.8;
                    ctx.fillStyle = '#FFFFFF';
                    const spaced = String(spec.subCaption).split('').join('\u200A');
                    if (typeof ctx.fillText === 'function') ctx.fillText(spaced, 0, subYPos + subDy);
                    ctx.restore();
                }
            }

            ctx.restore();
            return true;
        }

        // Frame, festive firework sky atmosphere & ambient motif
        const inStage2 = !stages.dualStage || isThumb || u >= 0.44;
        if (spec.fireworkScene && opts.particles !== false) {
            ctx.save();
            if (isThumb && typeof ctx.clip === 'function') {
                ctx.beginPath();
                if (typeof ctx.roundRect === 'function') ctx.roundRect(-46, -39, 92, 78, 13);
                else ctx.rect(-46, -39, 92, 78);
                ctx.clip();
            }
            _drawFireworkSceneBackdrop(
                ctx,
                spec,
                inStage2 ? glowHex : s1Glow,
                inStage2 ? tailHex : s1TailGlow,
                timeVal,
                isThumb,
                Boolean(opts.introFireworkSpread)
            );
            ctx.restore();
        }
        _drawDecorativeNeonFrame(ctx, engine, inStage2 ? glowHex : s1Glow, inStage2 ? tailHex : s1TailGlow, timeVal, isThumb, spec.accentMotif);

        const topOffset = spec.accentMotif && spec.accentMotif !== 'none' ? 3.5 : 0;
        const motifAnchorY = (engine === 'vegas_diamond' || engine === 'arch_gate' || engine === 'broadway_rail')
            ? -26.5
            : (-26 + topOffset);
        const leadSafeW = engine === 'vegas_diamond' ? 72 : (engine === 'arch_gate' ? 76 : 80);
        const tailSafeW = engine === 'vegas_diamond' ? 74 : (engine === 'arch_gate' ? 78 : 82);

        if (stages.dualStage) {
            if (isThumb) {
                // Crisp dual-stage thumbnail: miniature glowing Goodbye 2026 top + blazing Hello 2027 hero bottom
                _drawTopMotif(ctx, spec.accentMotif, -27, glowHex, tailHex, timeVal, true, true);
                const s1Joined = [stages.s1Lead, stages.s1Tail].filter(Boolean).join(' ');
                _drawStyledNeonLine(ctx, s1Joined, 0, -21 + topOffset * 0.5, 13.5, 84, {
                    engine: 'glass_tube',
                    colorHex: s1Glow,
                    secondHex: s1TailGlow,
                    bulbHex,
                    fontFamily: spec.leadFont,
                    isLead: true,
                    alpha: 0.84,
                    t: timeVal,
                    seedOff: 2,
                    isThumb: true,
                });
                // Subtle glowing arrow divider
                ctx.save();
                ctx.strokeStyle = _rgba('#FDE047', 0.85);
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.moveTo(-16, -9 + topOffset * 0.4); ctx.lineTo(-4, -9 + topOffset * 0.4);
                ctx.moveTo(4, -9 + topOffset * 0.4); ctx.lineTo(16, -9 + topOffset * 0.4);
                ctx.stroke();
                _drawStarGlint(ctx, 0, -9 + topOffset * 0.4, 3.2, '#FEF08A', 0.95, 0);
                ctx.restore();

                if (stages.s2Lead) {
                    _drawStyledNeonLine(ctx, stages.s2Lead, 0, 4 + topOffset * 0.4, 18.5, 84, {
                        engine,
                        colorHex: glowHex,
                        secondHex: tailHex,
                        bulbHex,
                        fontFamily: spec.leadFont,
                        isLead: true,
                        alpha: 1,
                        t: timeVal,
                        seedOff: 8,
                        isThumb: true,
                    });
                }
                _drawStyledNeonLine(ctx, stages.s2Tail, 0, 23 + topOffset * 0.3, 25, 84, {
                    engine,
                    colorHex: tailHex,
                    secondHex: glowHex,
                    bulbHex,
                    fontFamily: spec.font,
                    isLead: false,
                    alpha: 1,
                    t: timeVal,
                    seedOff: 18,
                    isThumb: true,
                });
            } else {
                // Live animated 2-stage transition: Stage 1 (Goodbye 2026) -> Dramatic Swap + Burst -> Stage 2 (Hello 2027)
                const swapStart = 0.36;
                const swapEnd = 0.52;
                const fadeLoopStart = 0.93;
                const loopFade = u > fadeLoopStart ? Math.max(0, 1 - (u - fadeLoopStart) / (1 - fadeLoopStart)) : 1;

                let s1Alpha = 0, s1Dy = 0, s1ScaleY = 1, s1ScaleX = 1;
                let s2Alpha = 0, s2Dy = 0, s2ScaleY = 1, s2ScaleX = 1;
                let burstP = 0;

                if (u < swapStart) {
                    const enterP = Math.min(1, u / 0.09);
                    s1Alpha = enterP;
                    s1ScaleY = 0.88 + 0.12 * _easeOutBack(enterP);
                    s1ScaleX = s1ScaleY;
                } else if (u < swapEnd) {
                    const p = (u - swapStart) / (swapEnd - swapStart);
                    const ep = _easeInOutCubic(p);
                    if (transMode === 'flicker_swap') {
                        const stutter = (p < 0.48) ? ((Math.sin(p * 42) > 0 ? 1 : 0.15) * (1 - p * 1.4)) : 0;
                        s1Alpha = Math.max(0, stutter);
                        s2Alpha = p > 0.46 ? Math.min(1, (p - 0.46) / 0.32 * (Math.sin(p * 55) > -0.4 ? 1 : 0.55)) : 0;
                        s2ScaleY = p > 0.46 ? (0.90 + 0.10 * _easeOutBack((p - 0.46) / 0.54)) : 0.9;
                        s2ScaleX = s2ScaleY;
                    } else if (transMode === 'zoom_burst') {
                        s1Alpha = Math.max(0, 1 - p * 2.1);
                        s1ScaleX = 1 - ep * 0.55;
                        s1ScaleY = s1ScaleX;
                        const p2 = Math.max(0, (p - 0.34) / 0.66);
                        s2Alpha = Math.min(1, p2 * 1.4);
                        s2ScaleX = 0.52 + 0.48 * _easeOutBack(p2);
                        s2ScaleY = s2ScaleX;
                    } else if (transMode === 'wipe_spark') {
                        s1Alpha = Math.max(0, 1 - p * 1.65);
                        const p2 = Math.max(0, (p - 0.25) / 0.75);
                        s2Alpha = Math.min(1, p2 * 1.45);
                        s2ScaleY = 0.94 + 0.06 * _easeOutBack(p2);
                        // Bright sweeping sparkler beam across stage
                        const beamX = -46 + p * 92;
                        ctx.save();
                        const bg = typeof ctx.createLinearGradient === 'function'
                            ? (() => {
                                const gr = ctx.createLinearGradient(beamX - 8, 0, beamX + 8, 0);
                                gr.addColorStop(0, 'rgba(255,255,255,0)');
                                gr.addColorStop(0.5, _rgba('#FFFBEB', 0.95 * Math.sin(p * Math.PI)));
                                gr.addColorStop(1, 'rgba(255,255,255,0)');
                                return gr;
                            })()
                            : _rgba('#FEF08A', 0.8);
                        ctx.fillStyle = bg;
                        ctx.fillRect(beamX - 8, -36, 16, 72);
                        _drawStarGlint(ctx, beamX, 0, 11 * Math.sin(p * Math.PI), '#FEF08A', 0.98, p * 4);
                        ctx.restore();
                    } else {
                        // Classic Broadway flip_up
                        s1Alpha = Math.max(0, 1 - p * 1.75);
                        s1Dy = -ep * 24;
                        s1ScaleY = Math.max(0.25, 1 - ep * 0.72);
                        const p2 = Math.max(0, (p - 0.28) / 0.72);
                        s2Alpha = Math.min(1, p2 * 1.6);
                        s2Dy = (1 - _easeOutBack(p2)) * 22;
                        s2ScaleY = 0.35 + 0.65 * _easeOutBack(p2);
                    }
                    burstP = Math.max(0, Math.min(1, (p - 0.22) / 0.78));
                } else {
                    const postU = (u - swapEnd) / (1 - swapEnd);
                    s2Alpha = loopFade;
                    const settle = postU < 0.14 ? (1 + 0.05 * Math.sin((postU / 0.14) * Math.PI)) : 1;
                    s2ScaleX = settle;
                    s2ScaleY = settle;
                    if (postU < 0.28) burstP = 0.55 + (postU / 0.28) * 0.45;
                }

                _drawTopMotif(ctx, spec.accentMotif, motifAnchorY, glowHex, tailHex, timeVal, s2Alpha > s1Alpha, false);

                const leadY = -12 + topOffset;
                const tailY = 14 + topOffset;

                if (s1Alpha > 0.02) {
                    if (stages.s1Lead) {
                        _drawStyledNeonLine(ctx, stages.s1Lead, 0, leadY + s1Dy, 23, leadSafeW, {
                            engine, colorHex: s1Glow, secondHex: s1TailGlow, bulbHex,
                            fontFamily: spec.leadFont, isLead: true, scaleX: s1ScaleX, scaleY: s1ScaleY,
                            alpha: s1Alpha, t: timeVal, seedOff: 0, isThumb: false,
                        });
                    }
                    _drawStyledNeonLine(ctx, stages.s1Tail, 0, tailY + s1Dy, stages.s1Lead ? 31 : 40, tailSafeW, {
                        engine, colorHex: s1TailGlow, secondHex: s1Glow, bulbHex,
                        fontFamily: spec.font, isLead: false, scaleX: s1ScaleX, scaleY: s1ScaleY,
                        alpha: s1Alpha, t: timeVal, seedOff: 12, isThumb: false,
                    });
                }

                if (s2Alpha > 0.02) {
                    if (stages.s2Lead) {
                        _drawStyledNeonLine(ctx, stages.s2Lead, 0, leadY + s2Dy, 24, leadSafeW, {
                            engine, colorHex: glowHex, secondHex: tailHex, bulbHex,
                            fontFamily: spec.leadFont, isLead: true, scaleX: s2ScaleX, scaleY: s2ScaleY,
                            alpha: s2Alpha, t: timeVal, seedOff: 4, isThumb: false,
                        });
                    }
                    _drawStyledNeonLine(ctx, stages.s2Tail, 0, tailY + s2Dy, stages.s2Lead ? 33 : 42, tailSafeW, {
                        engine, colorHex: tailHex, secondHex: glowHex, bulbHex,
                        fontFamily: spec.font, isLead: false, scaleX: s2ScaleX, scaleY: s2ScaleY,
                        alpha: s2Alpha, t: timeVal, seedOff: 18, isThumb: false,
                    });
                }

                if (opts.particles !== false && burstP > 0 && burstP < 1) {
                    if (spec.fireworkScene) {
                        _drawPhotoFirework3D(ctx, 0, -2 + topOffset, 38, burstP, {
                            archetype: 'soft_flash',
                            coreHex: '#FFFDF5',
                            midHex: spec.fwPrimary || tailHex,
                            tipHex: spec.fwSecondary || glowHex,
                            raysCount: 72,
                            seed: 88,
                            opacity: 0.92,
                        });
                    } else {
                        _drawFireworkBurst(ctx, 0, 2 + topOffset, 38, burstP, tailHex, '#FEF08A');
                    }
                }
            }
        } else {
            // Single-stage illuminated neon sign (Hello 2027 / New Year 2027 / Welcome 2027 / Blessed 2027)
            _drawTopMotif(ctx, spec.accentMotif, motifAnchorY, glowHex, tailHex, timeVal, true, isThumb);
            const useWordReveal = Boolean(spec.fireworkScene || transMode === 'word_reveal') && !isThumb && !(opts.pausedPreview && timeVal <= 0.005);
            const shiftP = u < 0.34 ? 0 : Math.min(1, (u - 0.34) / 0.18);
            const activeTailCol = glowHex.toUpperCase() === tailHex.toUpperCase()
                ? _mixHex(glowHex, '#FEF08A', Math.sin(shiftP * Math.PI) * 0.55)
                : _mixHex(glowHex, tailHex, (isThumb || useWordReveal) ? 1 : shiftP);

            // Silky word-by-word neon appearance synced to fireworks blooms (Lead ignites -> Hero 2027 pops in!)
            let leadAlpha = 1, leadDy = 0, leadScale = 1;
            let tailAlpha = 1, tailDy = 0, tailScale = 1;
            if (useWordReveal) {
                const loopFade = u > 0.92 ? Math.max(0, 1 - (u - 0.92) / 0.08) : 1;
                const pLead = Math.max(0, Math.min(1, u / 0.14));
                leadAlpha = pLead * loopFade;
                leadDy = (1 - _easeInOutCubic(pLead)) * 9;
                leadScale = 0.88 + 0.12 * _easeOutBack(pLead);

                const pTail = Math.max(0, Math.min(1, (u - 0.12) / 0.18));
                tailAlpha = pTail * loopFade;
                tailDy = (1 - _easeOutBack(pTail)) * 12;
                tailScale = 0.78 + 0.22 * _easeOutBack(pTail);
            } else {
                const popBounce = (!isThumb && u >= 0.36 && u <= 0.58)
                    ? (1 + 0.075 * Math.sin(((u - 0.36) / 0.22) * Math.PI))
                    : 1;
                tailScale = popBounce;
            }

            const isEditorialSky = engine === 'editorial_sky_glow';
            const leadY = stages.s2Lead ? (isEditorialSky ? -12 : (-12 + topOffset)) : (2 + topOffset);
            const tailY = stages.s2Lead ? (isEditorialSky ? 8 : (15 + topOffset)) : (2 + topOffset);

            if (stages.s2Lead && leadAlpha > 0.02) {
                const leadMaxPx = isEditorialSky
                    ? 17.5
                    : (stages.s2Lead.length >= 12 ? 17.0 : (stages.s2Lead.length >= 8 ? 21 : 25));
                _drawStyledNeonLine(ctx, stages.s2Lead, 0, leadY + leadDy, leadMaxPx, leadSafeW, {
                    engine, colorHex: glowHex, secondHex: tailHex, bulbHex,
                    fontFamily: spec.leadFont, isLead: true, scaleX: leadScale, scaleY: leadScale,
                    alpha: leadAlpha, t: timeVal, seedOff: 0, isThumb,
                });
            }
            if (tailAlpha > 0.02) {
                const tailMaxPx = isEditorialSky
                    ? 26.5
                    : (stages.s2Tail.length >= 10 ? 20.5 : (stages.s2Lead ? 33 : 42));
                const tailWLimit = isEditorialSky ? 94 : tailSafeW;
                _drawStyledNeonLine(ctx, stages.s2Tail, 0, tailY + tailDy, tailMaxPx, tailWLimit, {
                    engine, colorHex: activeTailCol, secondHex: glowHex, bulbHex,
                    fontFamily: spec.font, isLead: false, scaleX: tailScale, scaleY: tailScale,
                    alpha: tailAlpha, t: timeVal, seedOff: 14, isThumb,
                });
            }

            // Optional delicate editorial 3rd subtitle whisper (e.g. "New Chapter Begins")
            if (spec.subCaption && tailAlpha > 0.05) {
                ctx.save();
                ctx.globalAlpha *= tailAlpha * 0.94;
                ctx.font = '600 5.4px "Montserrat", "Segoe UI", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.shadowColor = 'rgba(4, 10, 24, 0.88)';
                ctx.shadowBlur = 4;
                ctx.shadowOffsetY = 0.8;
                ctx.fillStyle = '#FFFFFF';
                const spaced = String(spec.subCaption).split('').join('\u200A');
                if (typeof ctx.fillText === 'function') ctx.fillText(spaced, 0, tailY + 13.5 + tailDy * 0.5);
                ctx.restore();
            }

            const burstP = isThumb ? 0.36 : (useWordReveal
                ? ((u >= 0.15 && u < 0.65) ? (u - 0.15) / 0.50 : 0)
                : ((u >= 0.38 && u < 0.88) ? (u - 0.38) / 0.50 : 0));
            if (opts.particles !== false && !spec.fireworkScene && burstP > 0 && burstP < 1) {
                _drawFireworkBurst(ctx, 0, tailY, 31, burstP, activeTailCol, '#FEF08A');
            }
        }

        // Subtle twinkling optical 4-point corner star glints (skip on photographic sky fireworks so they stay 100% camera-real!)
        if (!spec.fireworkScene) {
            const glintMul = isThumb ? 0.72 : 1.0;
            for (const [sx, sy, ph] of [[-36, -26, 0.4], [37, -24, 2.3], [34, 26, 4.1], [-34, 24, 5.4]]) {
                const sr = (2.2 + 1.8 * Math.sin(timeVal * 4.6 + ph)) * glintMul;
                _drawStarGlint(ctx, sx, sy, sr, '#FFFBEB', 0.65 + 0.3 * Math.sin(timeVal * 4.6 + ph), timeVal * 0.25);
            }
        }

        ctx.restore();
        return true;
    }

    // ═══════════════════════════════════════════════════════════════════════
    // 5. Opener Overlay Renderer (🎬 开场 → 💡 霓虹数字)
    // ═══════════════════════════════════════════════════════════════════════
    function drawNeon2027IntroOverlay(ctx, ov, currentTime, start, end, dur, rawElapsed, isSnapshotPausedAtZero, baseOpacity, unitScale, canvasW, canvasH) {
        const specId = String(ov.intro_curtain_style || '').replace(/^intro_/, '') || 'neon2027_01_goodbye_hello_bulb';
        const spec = NEON_2027_WORD_MAP[specId] || NEON_2027_WORD_SPECS[0];
        const cx = (canvasW || 1080) * 0.5 + (Number(ov.intro_offset_x) || 0) * ((canvasW || 1080) / 1080);
        const baseCy = (canvasH || 1920) * 0.46 + (Number(ov.intro_offset_y ?? -350) || 0) * ((canvasH || 1920) / 1920);
        const tAnim = isSnapshotPausedAtZero ? (spec.dualStage ? 2.6 : 1.8) : Math.max(0, Number(rawElapsed) || 0);
        const floatDy = isSnapshotPausedAtZero ? 0 : Math.sin(tAnim * 2.2) * 7 * unitScale;
        const cy = baseCy + floatDy;
        const drawSize = Math.max(260, Math.min((canvasW || 1080) * 0.86, (Number(ov.intro_center_fontsize) || 215) * 3.1 * unitScale));

        // Optional graceful fade-out right at the end of intro duration
        let fadeAlpha = 1;
        if (!isSnapshotPausedAtZero && dur > 0.5 && rawElapsed > dur - 0.35) {
            fadeAlpha = Math.max(0, (dur - rawElapsed) / 0.35);
        }

        ctx.save();
        ctx.globalAlpha = baseOpacity * fadeAlpha;
        ctx.translate(cx, cy);
        ctx.scale(drawSize, drawSize);

        const opts = {
            glowColor: (ov.intro_color1 && ov.intro_color1.startsWith('#')) ? ov.intro_color1 : spec.glow,
            tailColor: (ov.intro_tail_color && ov.intro_tail_color.startsWith('#'))
                ? ov.intro_tail_color
                : ((ov.intro_color2 && ov.intro_color2.startsWith('#')) ? ov.intro_color2 : spec.tailGlow),
            particles: ov.intro_tail_particles !== false,
            pausedPreview: Boolean(isSnapshotPausedAtZero),
            introFireworkSpread: Boolean(spec.fireworkScene),
        };
        // Honor user-edited intro phrase only when modified from the preset's default
        const rawLead = String(ov.intro_phrase_lead || '').trim();
        const rawTail = String(ov.intro_phrase_tail || '').trim();
        const defaultCombinedLead = spec.dualStage ? `${spec.stage1Lead} ${spec.stage1Tail}`.trim() : spec.lead;
        const defaultCombinedTail = spec.dualStage ? `${spec.lead} ${spec.tail}`.trim() : spec.tail;
        if ((rawLead && rawLead !== defaultCombinedLead) || (rawTail && rawTail !== defaultCombinedTail)) {
            opts.lead = rawLead;
            opts.tail = rawTail;
        }

        drawNeon2027WordSticker(ctx, spec, opts, tAnim, drawSize);
        ctx.restore();

        ov._renderedX = cx - drawSize * 0.46;
        ov._renderedY = cy - drawSize * 0.38;
        ov._renderedW = drawSize * 0.92;
        ov._renderedH = drawSize * 0.76;
        return true;
    }

    return {
        NEON_2027_WORD_SPECS,
        NEON_2027_FIREWORK_SPECS,
        NEON_2027_JAN_DIAMOND_SPECS,
        NEON_2027_WORD_MAP,
        NEON_2027_INTRO_PRESET_SPECS,
        NEON_2027_QUICK_PHRASES,
        drawNeon2027WordSticker,
        drawNeon2027IntroOverlay,
    };
});
