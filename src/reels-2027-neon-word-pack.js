/**
 * VideoKit 40-Style 2027 Neon Word Pack (`src/reels-2027-neon-word-pack.js`)
 *
 * Inspired by VideoKit's most-used & highest-rated neon effects (FB448 Marquee Bulb Neon +
 * Vegas Bent Glass Tube + Viral Cursive Script/Serif 2027 Combos + Broadway Bulb Rails):
 *   - 14× Dual-Stage Cross-Year Transformations: "Goodbye 2026 → Hello 2027" (+ Bye 2026 / 365→001 / Blessed 2027)
 *   - 10× "Hello 2027" Illuminated Neon Word Designs
 *   - 10× "New Year 2027" & "Happy New Year 2027" Celebration Neon Designs
 *   -  6× "Welcome 2027" / "Blessed 2027" / "Cheers to 2027" / "2026→2027" / "告别2026→你好2027"
 *
 * Exports:
 *   - NEON_2027_WORD_SPECS (40 curated presets)
 *   - NEON_2027_WORD_MAP
 *   - NEON_2027_INTRO_PRESET_SPECS (12 flagship openers for 🎬 开场 → 💡 霓虹数字)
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

    const NEON_2027_WORD_MAP = Object.fromEntries(NEON_2027_WORD_SPECS.map((s) => [s.id, s]));

    // Quick phrase switcher presets (prepended to UNIVERSAL_HOLIDAY_PHRASE_PRESETS)
    const NEON_2027_QUICK_PHRASES = [
        { id: 'goodbye26_hello27', label: '🎆 跨年双幕：Goodbye 2026 → Hello 2027', lead: 'Goodbye 2026', tail: 'Hello 2027', c1: '#38BDF8', c2: '#FDE047' },
        { id: 'hello_2027', label: '✨ 焕新霓虹：Hello 2027', lead: 'Hello', tail: '2027', c1: '#F59E0B', c2: '#FACC15' },
        { id: 'new_year_2027', label: '🎊 新年霓虹：New Year 2027', lead: 'New Year', tail: '2027', c1: '#F59E0B', c2: '#EF4444' },
        { id: 'happy_ny_2027', label: '🎇 庆典霓虹：Happy New Year 2027', lead: 'Happy New Year', tail: '2027', c1: '#FDE047', c2: '#EC4899' },
        { id: 'welcome_2027', label: '🌟 迎新霓虹：Welcome 2027', lead: 'Welcome', tail: '2027', c1: '#FBBF24', c2: '#FB7185' },
        { id: 'blessed_2027', label: '🙏 蒙福新年：Blessed 2027', lead: 'Blessed', tail: '2027', c1: '#FEF08A', c2: '#F59E0B' },
        { id: 'cheers_2027', label: '🥂 干杯跨年：Cheers to 2027', lead: 'Cheers to', tail: '2027', c1: '#FDE68A', c2: '#F472B6' },
        { id: 'cn_goodbye26_hello27', label: '🧧 中文跨年：告别2026 → 你好2027', lead: '告别 2026', tail: '你好 2027', c1: '#FDE047', c2: '#EF4444' },
    ];

    // 12 Flagship Openers registered into 🎬 开场 → 💡 霓虹数字 (`INTRO_COUNTDOWN_PRESETS`)
    const NEON_2027_INTRO_PRESET_SPECS = [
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
        return {
            id: `intro_${specId}`,
            specId,
            name: `${spec.emoji} ${spec.label}`,
            tag: spec.dualStage
                ? `双幕霓虹开场：${spec.stage1Lead} ${spec.stage1Tail} 过渡燃放烟花点亮 ${spec.lead} ${spec.tail}（文字/配色可改）`
                : `悬浮零底框霓虹开场：${spec.lead} ${spec.tail} 立体灯管与跑马灯珠呼吸闪烁（文字/配色可改）`,
            duration: spec.dualStage ? 4.4 : 4.0,
            audioId: spec.dualStage ? 'countdown_321_tension' : 'curtain_grand_fanfare',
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
            ctx.fillStyle = 'rgba(7, 10, 22, 0.90)';
            ctx.strokeStyle = _rgba(glowHex, 0.56);
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') ctx.roundRect(-47, -40, 94, 80, 14);
            else ctx.rect(-47, -40, 94, 80);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }

        // Frame & ambient motif
        const inStage2 = !stages.dualStage || isThumb || u >= 0.44;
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
                    _drawFireworkBurst(ctx, 0, 2 + topOffset, 38, burstP, tailHex, '#FEF08A');
                }
            }
        } else {
            // Single-stage illuminated neon sign (Hello 2027 / New Year 2027 / Welcome 2027 / Blessed 2027)
            _drawTopMotif(ctx, spec.accentMotif, motifAnchorY, glowHex, tailHex, timeVal, true, isThumb);
            const shiftP = u < 0.34 ? 0 : Math.min(1, (u - 0.34) / 0.18);
            const activeTailCol = glowHex.toUpperCase() === tailHex.toUpperCase()
                ? _mixHex(glowHex, '#FEF08A', Math.sin(shiftP * Math.PI) * 0.55)
                : _mixHex(glowHex, tailHex, isThumb ? 1 : shiftP);
            const popBounce = (!isThumb && u >= 0.36 && u <= 0.58)
                ? (1 + 0.075 * Math.sin(((u - 0.36) / 0.22) * Math.PI))
                : 1;

            const leadY = stages.s2Lead ? (-12 + topOffset) : (2 + topOffset);
            const tailY = stages.s2Lead ? (15 + topOffset) : (2 + topOffset);

            if (stages.s2Lead) {
                const leadMaxPx = stages.s2Lead.length >= 12 ? 18.5 : (stages.s2Lead.length >= 8 ? 21 : 25);
                _drawStyledNeonLine(ctx, stages.s2Lead, 0, leadY, leadMaxPx, leadSafeW, {
                    engine, colorHex: glowHex, secondHex: tailHex, bulbHex,
                    fontFamily: spec.leadFont, isLead: true, alpha: 1, t: timeVal, seedOff: 0, isThumb,
                });
            }
            const tailMaxPx = stages.s2Tail.length >= 10 ? 20.5 : (stages.s2Lead ? 33 : 42);
            _drawStyledNeonLine(ctx, stages.s2Tail, 0, tailY, tailMaxPx, tailSafeW, {
                engine, colorHex: activeTailCol, secondHex: glowHex, bulbHex,
                fontFamily: spec.font, isLead: false, scaleX: popBounce, scaleY: popBounce,
                alpha: 1, t: timeVal, seedOff: 14, isThumb,
            });

            const burstP = isThumb ? 0.36 : ((u >= 0.38 && u < 0.88) ? (u - 0.38) / 0.50 : 0);
            if (opts.particles !== false && burstP > 0 && burstP < 1) {
                _drawFireworkBurst(ctx, 0, tailY, 31, burstP, activeTailCol, '#FEF08A');
            }
        }

        // Subtle twinkling optical 4-point corner star glints
        const glintMul = isThumb ? 0.72 : 1.0;
        for (const [sx, sy, ph] of [[-36, -26, 0.4], [37, -24, 2.3], [34, 26, 4.1], [-34, 24, 5.4]]) {
            const sr = (2.2 + 1.8 * Math.sin(timeVal * 4.6 + ph)) * glintMul;
            _drawStarGlint(ctx, sx, sy, sr, '#FFFBEB', 0.65 + 0.3 * Math.sin(timeVal * 4.6 + ph), timeVal * 0.25);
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
        NEON_2027_WORD_MAP,
        NEON_2027_INTRO_PRESET_SPECS,
        NEON_2027_QUICK_PHRASES,
        drawNeon2027WordSticker,
        drawNeon2027IntroOverlay,
    };
});
