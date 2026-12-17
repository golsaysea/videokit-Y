const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { loadAiAgentConfig, getAiAgentPublicSummary, redactSecrets } = require('./aiAgentSettings');
const { resolveRuntimeLlmConfig, generateAgentTurn } = require('./aiAgentLlm');

const SESSION_TTL_MS = 30 * 60 * 1000;
const MAX_SESSIONS = 24;
const sessions = new Map();

const AGENT_TOOLS = [
    {
        name: 'inspect_workspace',
        description: '读取当前 VideoKit 工作区的实时状态，包括当前模式、激活标签页、批量 Reels 所有标签页与任务列表、当前选中行、字幕/卡片/边框/贴纸/开场/配乐/画幅参数及缺失项。做任何修改或诊断前优先调用。',
        parameters: {
            type: 'object',
            properties: {
                includeTasks: { type: 'boolean', description: '是否返回任务行摘要列表（最多30条）' },
            },
        },
    },
    {
        name: 'scan_local_folder',
        description: '扫描用户本地目录，识别视频、音频、字幕(.srt)、图片和CSV文案表格文件，并返回完整本地路径。',
        parameters: {
            type: 'object',
            properties: {
                folderPath: { type: 'string', description: '本地文件夹绝对路径' },
            },
            required: ['folderPath'],
        },
    },
    {
        name: 'list_style_presets',
        description: '搜索 VideoKit 内置的卡片/小话、边框/点缀、贴纸/动图、开场片头、滚动字幕和 T 字幕预设名录。',
        parameters: {
            type: 'object',
            properties: {
                kind: {
                    type: 'string',
                    enum: ['all', 'card', 'decor', 'sticker', 'intro', 'scroll', 'subtitle', 'aspect'],
                    description: '预设分类',
                },
                query: { type: 'string', description: '关键词筛选，如 奶油、圣诞、菲律宾、纯静态' },
                limit: { type: 'number', description: '最大返回数量，默认20' },
            },
        },
    },
    {
        name: 'navigate_tab_or_panel',
        description: '切换软件顶部标签页，或打开内嵌弹窗面板（卡片大图库、批量表格、AI制片导演、字幕预设库、AI模型设置）。',
        parameters: {
            type: 'object',
            properties: {
                tab: {
                    type: 'string',
                    enum: ['batch-reels', 'subtitle-suite', 'voice-suite', 'media', 'video-download', 'dual-composite', 'settings'],
                    description: '目标顶级标签页',
                },
                panel: {
                    type: 'string',
                    enum: ['card_gallery', 'card_drawer', 'batch_table', 'ai_director', 'subtitle_preset_library', 'ai_agent_settings'],
                    description: '需要打开的具体面板',
                },
            },
        },
    },
    {
        name: 'manage_batch_tasks',
        description: '创建、选中、更新或清理批量 Reels 任务行。支持按文案列表批量建任务、修改当前行文本/素材/时长、填充空白行、或清理空行/清空（危险操作需确认）。',
        parameters: {
            type: 'object',
            properties: {
                operation: {
                    type: 'string',
                    enum: ['create_from_items', 'add_row', 'update_active', 'fill_empty', 'select_row', 'delete_empty', 'clear_all'],
                    description: '操作类型',
                },
                rowIndex: { type: 'number', description: 'select_row 时目标任务索引（从0开始）' },
                items: {
                    type: 'array',
                    description: 'create_from_items 时的任务数组',
                    items: {
                        type: 'object',
                        properties: {
                            title: { type: 'string' },
                            sourceText: { type: 'string' },
                            translateText: { type: 'string' },
                            scrollText: { type: 'string' },
                            videoPath: { type: 'string' },
                            audioPath: { type: 'string' },
                            customDuration: { type: 'number' },
                        },
                    },
                },
                patch: {
                    type: 'object',
                    description: 'update_active 或 fill_empty 时的字段补丁',
                    properties: {
                        sourceText: { type: 'string' },
                        translateText: { type: 'string' },
                        scrollText: { type: 'string' },
                        videoPath: { type: 'string' },
                        audioPath: { type: 'string' },
                        customDuration: { type: 'number' },
                    },
                },
            },
            required: ['operation'],
        },
    },
    {
        name: 'apply_card_preset',
        description: '套用或随机切换卡片与爆款小话预设，或新增一个文字卡片/小话卡片图层（默认保留现有文案不覆盖）。',
        parameters: {
            type: 'object',
            properties: {
                category: {
                    type: 'string',
                    enum: ['all', 'xiaohua', 'team_flat', 'christmas', 'ph', 'brush', 'prayer'],
                },
                query: { type: 'string', description: '关键词如 奶油、羊皮纸、圣诞、黑金、XH-01' },
                random: { type: 'boolean', description: '是否随机换一款' },
                preserveText: { type: 'boolean', description: '是否保留现有文案（默认true）' },
                addKind: { type: 'string', enum: ['none', 'xiaohua', 'textcard'], description: '如需新增图层则传 xiaohua 或 textcard' },
                scope: { type: 'string', enum: ['active_task', 'all_tasks', 'all_tabs'], description: '作用范围' },
            },
        },
    },
    {
        name: 'configure_visual_layers',
        description: '统一设置视觉包装层：边框/点缀、贴纸/动图、开场片头、邀约电话卡、滚动字幕样式、画面比例(9:16/16:9/3:4/1:1/4:5)、无语音固定时长和背景缩放。',
        parameters: {
            type: 'object',
            properties: {
                decor: {
                    type: 'object',
                    properties: {
                        mode: { type: 'string', enum: ['preset', 'random', 'clear'] },
                        theme: { type: 'string', description: 'xmas / frame / dynamic_frame / sacred_stars / atmosphere / all' },
                        kind: { type: 'string', description: 'static_border / animated_border / particle_fx / all' },
                        cleanBorder: { type: 'boolean', description: 'true 表示纯净边框不要粒子' },
                        query: { type: 'string' },
                    },
                },
                sticker: {
                    type: 'object',
                    properties: {
                        mode: { type: 'string', enum: ['preset', 'random', 'clear'] },
                        category: { type: 'string' },
                        query: { type: 'string' },
                    },
                },
                intro: {
                    type: 'object',
                    properties: {
                        mode: { type: 'string', enum: ['preset', 'random', 'clear'] },
                        category: { type: 'string' },
                        query: { type: 'string' },
                    },
                },
                cta: {
                    type: 'object',
                    properties: {
                        mode: { type: 'string', enum: ['preset', 'clear'] },
                        query: { type: 'string' },
                    },
                },
                scroll: {
                    type: 'object',
                    properties: {
                        mode: { type: 'string', enum: ['preset', 'random'] },
                        query: { type: 'string' },
                    },
                },
                aspectRatio: { type: 'string', enum: ['9:16', '3:4', '4:5', '1:1', '16:9'] },
                bgMode: { type: 'string', enum: ['cover', 'blur'] },
                bgScale: { type: 'number', description: '背景缩放百分比 50-300' },
                customDuration: { type: 'number', description: '无语音固定时长（秒）2-600' },
                loopFill: { type: 'boolean' },
                scope: { type: 'string', enum: ['active_task', 'all_tasks', 'all_tabs'] },
            },
        },
    },
    {
        name: 'configure_subtitle_style',
        description: '修改动态 T 字幕的字号、全大写、字体颜色、高亮颜色或套用/随机动态字幕预设。',
        parameters: {
            type: 'object',
            properties: {
                fontsize: { type: 'number', description: '绝对字号 16-160' },
                deltaFontsize: { type: 'number', description: '字号增量，如 +6 或 -6' },
                uppercase: { type: 'boolean' },
                color: { type: 'string', description: '十六进制颜色，如 #FFFFFF' },
                highlightColor: { type: 'string', description: '高亮颜色，如 #FFD700' },
                presetMode: { type: 'string', enum: ['preset', 'random'] },
                presetQuery: { type: 'string', description: '如 圣诞、菲律宾、底框描边' },
                scope: { type: 'string', enum: ['active_task', 'all_tasks', 'all_tabs'] },
            },
        },
    },
    {
        name: 'configure_audio_and_bgm',
        description: '调节背景音乐音量、原视频音量/静音、人声音量、自然环境音，或触发字幕自动打轴。',
        parameters: {
            type: 'object',
            properties: {
                bgmVolume: { type: 'number', description: '配乐音量百分比 0-200' },
                bgVideoVolume: { type: 'number', description: '背景原视频音量百分比 0-200，0表示静音' },
                voiceVolume: { type: 'number', description: '人声配音音量百分比 0-300' },
                ambientQuery: { type: 'string', description: '环境音关键词，如 壁炉、雨声、海浪、风雪' },
                clearAmbient: { type: 'boolean', description: '是否关闭环境音' },
                runAlign: { type: 'boolean', description: '是否同时触发自动对齐打轴' },
                scope: { type: 'string', enum: ['active_task', 'all_tasks', 'all_tabs'] },
            },
        },
    },
    {
        name: 'list_or_generate_tts',
        description: '查询微软 Edge TTS 音色列表，或直接将口播文案合成为本地音频文件并可后续绑定到任务。',
        parameters: {
            type: 'object',
            properties: {
                mode: { type: 'string', enum: ['list_voices', 'synthesize'] },
                language: { type: 'string', description: '语言筛选，如 zh / en / fil / es' },
                voice: { type: 'string', description: '微软音色 ShortName，如 zh-CN-XiaoxiaoNeural 或 en-US-AndrewMultilingualNeural' },
                text: { type: 'string', description: 'synthesize 时要配音的文本内容' },
                rate: { type: 'string', description: '语速如 +0% / -10% / +15%' },
            },
            required: ['mode'],
        },
    },
    {
        name: 'analyze_or_download_video',
        description: '解析在线视频链接信息（只读），或下载视频到本地目录（下载属于磁盘写入操作需确认）。',
        parameters: {
            type: 'object',
            properties: {
                mode: { type: 'string', enum: ['analyze', 'download'] },
                url: { type: 'string', description: '视频网址 URL' },
                quality: { type: 'string', description: '画质如 best / 1080p / 720p' },
                outputDir: { type: 'string', description: '可选本地保存目录' },
            },
            required: ['mode', 'url'],
        },
    },
    {
        name: 'run_project_action',
        description: '执行工作流动作：保存工程、播放/暂停预览、自动打轴、撤销上一次 AI 批量操作，或发起导出视频（导出为高风险动作，必须弹窗确认）。',
        parameters: {
            type: 'object',
            properties: {
                action: {
                    type: 'string',
                    enum: ['save_project', 'preview_play', 'preview_pause', 'align_subtitles', 'undo_last', 'export_batch'],
                },
                scope: { type: 'string', enum: ['active_task', 'all_tasks', 'all_tabs'] },
            },
            required: ['action'],
        },
    },
];

const CLIENT_TOOLS = new Set([
    'inspect_workspace',
    'navigate_tab_or_panel',
    'manage_batch_tasks',
    'apply_card_preset',
    'configure_visual_layers',
    'configure_subtitle_style',
    'configure_audio_and_bgm',
    'run_project_action',
]);

function pruneExpiredSessions() {
    const now = Date.now();
    for (const [id, sess] of sessions.entries()) {
        if (now - sess.updatedAt > SESSION_TTL_MS) {
            sessions.delete(id);
        }
    }
    while (sessions.size > MAX_SESSIONS) {
        const oldestKey = sessions.keys().next().value;
        if (!oldestKey) break;
        sessions.delete(oldestKey);
    }
}

function classifyToolCallRisk(toolCall) {
    const name = String(toolCall?.name || '');
    const args = toolCall?.arguments || {};
    if (args.scope === 'all_tabs') return 'high';
    if (name === 'manage_batch_tasks' && ['delete_empty', 'clear_all'].includes(args.operation)) return 'high';
    if (name === 'run_project_action' && args.action === 'export_batch') return 'high';
    if (name === 'analyze_or_download_video' && args.mode === 'download') return 'high';
    return 'low';
}

function describeToolCall(toolCall) {
    const name = String(toolCall?.name || '');
    const a = toolCall?.arguments || {};
    switch (name) {
        case 'inspect_workspace': return '🔍 读取工作区实时状态';
        case 'scan_local_folder': return `📂 扫描本地目录：${a.folderPath || ''}`;
        case 'list_style_presets': return `🎨 查询样式预设库（${a.kind || 'all'}${a.query ? ` · ${a.query}` : ''}）`;
        case 'navigate_tab_or_panel': return `🧭 切换视图（${a.tab || a.panel || ''}）`;
        case 'manage_batch_tasks': return `📋 任务管理（${a.operation || ''}）`;
        case 'apply_card_preset': return `🃏 套用卡片/小话（${a.query || a.category || a.addKind || 'preset'}）`;
        case 'configure_visual_layers': return '✨ 调整视觉包装与画幅参数';
        case 'configure_subtitle_style': return '🔤 调节动态 T 字幕样式';
        case 'configure_audio_and_bgm': return '🎵 调节音频、配乐与打轴';
        case 'list_or_generate_tts': return a.mode === 'synthesize' ? '🗣️ 合成配音音频' : '🎙️ 查询可用语音音色';
        case 'analyze_or_download_video': return a.mode === 'download' ? `⬇️ 下载视频：${a.url || ''}` : `🔗 解析视频链接：${a.url || ''}`;
        case 'run_project_action': return `⚡ 执行工程操作（${a.action || ''}）`;
        default: return `🛠️ ${name}`;
    }
}

function buildSystemPrompt(snapshot = {}, config = {}) {
    const activeTab = snapshot?.activeTab || 'batch-reels';
    const taskCount = Number(snapshot?.taskCount || 0);
    const activeTitle = snapshot?.activeTask?.title || '（未选中行）';
    return [
        '你是 VideoKit 的内置 AI 制片与操作 Agent（「AI 沟通制作模式」核心搭档）。',
        '用户正通过自然对话或语音指令向你描述想要的视频效果与剪辑需求，你要像一位坐在身边的专业短视频导演兼后期剪辑师一样理解并执行。',
        '',
        '【工作原则】',
        '1. **先查后改，不猜不编**：如果不确定当前工作区里有什么素材、当前几条任务或该选什么预设名，优先调用 `inspect_workspace`、`list_style_presets`、`scan_local_folder` 核实后再动手。',
        '2. **优先直接调用工具落地**：只要用户表达了明确的修改或制作需求（比如换卡片、改字号、加圣诞边框、切16:9、静音背景、新建任务、合成配音、切到某工具页），立刻调用对应工具执行，不要只给文字教程。',
        '3. **多步协作**：复杂需求（例如“扫描文件夹并批量建任务，再换成奶油小话+圣诞边框+配乐20%”）可以连续分步调用多个工具串联完成。',
        '4. **风险控制**：如果用户的请求会导致清空工程、删除任务、跨全部标签页覆盖或立即批量导出视频，请正常调用对应工具（系统会自动弹窗/出确认卡让用户确认），并在回复里清晰说明将要执行的操作。',
        '5. **简洁真诚反馈**：总结你实际完成了哪些工具操作、哪些还有待用户补充（例如某任务缺少背景视频或人声）。只陈述工具返回里真实发生的变更，绝不虚构未执行的成果。',
        '',
        `【当前会话上下文】模型=${config.model || '未配置'} | 当前标签页=${activeTab} | 批量任务数=${taskCount} | 当前选中=${activeTitle}`,
    ].join('\n');
}

async function _executeServerTool(toolCall, deps = {}) {
    const name = toolCall.name;
    const args = toolCall.arguments || {};

    if (name === 'scan_local_folder') {
        const folderPath = String(args.folderPath || '').trim();
        if (!folderPath) throw new Error('缺少 folderPath');
        const aiDirectorService = deps.aiDirectorService || require('./ai-director');
        let scanRes = {};
        try {
            scanRes = await aiDirectorService.scanMaterials({ folderPath, maxCount: 60 });
        } catch (_) {}

        const videos = [];
        const audios = [];
        const images = [];
        const subtitles = [];
        const tables = [];
        try {
            const entries = fs.readdirSync(folderPath, { withFileTypes: true });
            for (const ent of entries) {
                if (!ent.isFile()) continue;
                const full = path.join(folderPath, ent.name);
                const ext = path.extname(ent.name).toLowerCase();
                if (['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v'].includes(ext)) videos.push(full);
                else if (['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac'].includes(ext)) audios.push(full);
                else if (['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) images.push(full);
                else if (['.srt', '.ass', '.vtt', '.lrc'].includes(ext)) subtitles.push(full);
                else if (['.csv', '.txt', '.json'].includes(ext)) tables.push(full);
            }
        } catch (_) {}

        return {
            ok: true,
            folderPath,
            materials: Array.isArray(scanRes?.materials) ? scanRes.materials.slice(0, 60) : [],
            totalDiscoveredUnits: Number(scanRes?.totalDiscoveredUnits || 0),
            videos: videos.slice(0, 60),
            audios: audios.slice(0, 60),
            images: images.slice(0, 40),
            subtitles: subtitles.slice(0, 60),
            tables: tables.slice(0, 30),
        };
    }

    if (name === 'list_style_presets') {
        const aiDirectorService = deps.aiDirectorService || require('./ai-director');
        const recipes = aiDirectorService.listStyleRecipes?.() || {};
        const query = String(args.query || '').trim().toLowerCase();
        const limit = Math.min(40, Math.max(5, Number(args.limit) || 20));
        const kind = String(args.kind || 'all');

        const filterList = (arr) => {
            if (!Array.isArray(arr)) return [];
            const mapped = arr.map(item => (typeof item === 'string' ? { id: item, name: item } : {
                id: item.id || item.recipeId || item.presetId || item.alias || item.name,
                name: item.name || item.fullName || item.shortName || item.title || item.id,
                tags: item.familyLabel || item.styleKind || item.palette || '',
            }));
            if (!query) return mapped.slice(0, limit);
            return mapped.filter(it => JSON.stringify(it).toLowerCase().includes(query)).slice(0, limit);
        };

        return {
            ok: true,
            kind,
            query,
            styleRecipes: filterList(recipes.recipes),
            teamTemplates: filterList(recipes.teamTemplates),
            families: recipes.families || [],
            hint: '在 apply_card_preset 或 configure_visual_layers 中可直接传入 query 关键词（如 奶油、圣诞、菲律宾、纯静态、壁炉 等）或 category，客户端引擎会自动精准匹配最优预设。',
        };
    }

    if (name === 'list_or_generate_tts') {
        const edgeTts = deps.edgeTtsService || require('./edgeTts');
        if (args.mode === 'list_voices') {
            const rawVoices = await edgeTts.listVoices(false);
            const list = Array.isArray(rawVoices?.voices) ? rawVoices.voices : (Array.isArray(rawVoices) ? rawVoices : []);
            const langFilter = String(args.language || '').trim().toLowerCase();
            const filtered = langFilter
                ? list.filter(v => String(v.Locale || v.ShortName || '').toLowerCase().includes(langFilter))
                : list;
            return {
                ok: true,
                total: filtered.length,
                voices: filtered.slice(0, 25).map(v => ({
                    shortName: v.ShortName,
                    gender: v.Gender,
                    locale: v.Locale,
                    friendlyName: v.FriendlyName || v.DisplayName,
                })),
            };
        }
        const text = String(args.text || '').trim();
        if (!text) throw new Error('合成配音需要提供 text 内容');
        const settingsService = deps.settingsService || require('./settings');
        const voice = String(args.voice || 'zh-CN-XiaoxiaoNeural').trim();
        const outDir = path.join(settingsService.getSecureTmpDir('videokit_agent_tts'));
        fs.mkdirSync(outDir, { recursive: true });
        const previewRes = await edgeTts.preview({ text, voice, rate: args.rate || '+0%' });
        const b64 = previewRes?.audio_base64 || previewRes?.audioBase64;
        if (b64) {
            const outPath = path.join(outDir, `agent_tts_${crypto.randomUUID().slice(0, 8)}.mp3`);
            fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
            return {
                ok: true,
                audioPath: outPath,
                srt: previewRes?.srt || '',
                voice,
                textPreview: text.slice(0, 60),
            };
        }
        return { ok: true, ...previewRes, voice };
    }

    if (name === 'analyze_or_download_video') {
        const ytdlpService = deps.ytdlpService || require('./ytdlp');
        const url = String(args.url || '').trim();
        if (!url) throw new Error('缺少视频链接 URL');
        if (args.mode === 'download') {
            const res = await ytdlpService.downloadVideo(url, {
                quality: args.quality || 'best',
                outputDir: args.outputDir,
            });
            return { ok: true, ...res };
        }
        const info = await ytdlpService.analyzeVideo(url);
        return { ok: true, ...info };
    }

    throw new Error(`未知服务端工具: ${name}`);
}

async function _driveSessionLoop(session, emitProgress, deps = {}) {
    const runtimeCfg = session.runtimeCfg;
    const maxSteps = Math.min(15, Math.max(1, Number(runtimeCfg.maxToolSteps || 8)));

    while (session.stepsExecuted < maxSteps) {
        if (session.cancelled) {
            return { status: 'cancelled', sessionId: session.id, reply: '已停止当前 AI Agent 任务。', steps: session.traceSteps };
        }

        emitProgress?.({
            sessionId: session.id,
            phase: 'thinking',
            step: session.stepsExecuted + 1,
            maxSteps,
            message: session.stepsExecuted === 0 ? '正在理解你的需求…' : '正在规划下一步操作…',
            traceSteps: session.traceSteps,
        });

        const turn = await generateAgentTurn({
            config: runtimeCfg,
            messages: session.messages,
            tools: AGENT_TOOLS,
            deps,
        });

        const assistantMsg = {
            role: 'assistant',
            content: turn.text || '',
            ...(turn.toolCalls?.length ? { toolCalls: turn.toolCalls } : {}),
        };
        session.messages.push(assistantMsg);
        session.updatedAt = Date.now();

        if (!turn.toolCalls || turn.toolCalls.length === 0) {
            return {
                status: 'final',
                sessionId: session.id,
                reply: turn.text || '已完成处理。',
                steps: session.traceSteps,
                usage: turn.usage || null,
            };
        }

        // 检查是否包含未授权的高风险操作
        const highRiskCalls = turn.toolCalls.filter(tc => classifyToolCallRisk(tc) === 'high');
        if (highRiskCalls.length > 0 && !session.approvedBatchIds.has(turn.toolCalls.map(t => t.id).join(','))) {
            const confirmToken = crypto.randomUUID();
            session.pendingConfirmation = {
                confirmToken,
                toolCalls: turn.toolCalls,
                assistantReply: turn.text || '',
            };
            session.updatedAt = Date.now();
            return {
                status: 'confirm_required',
                sessionId: session.id,
                confirmToken,
                riskLevel: 'high',
                reply: turn.text || `以下操作涉及高影响变更或耗时处理，请确认是否执行：\n${highRiskCalls.map(c => `- ${describeToolCall(c)}`).join('\n')}`,
                pendingToolCalls: turn.toolCalls.map(tc => ({
                    id: tc.id,
                    name: tc.name,
                    arguments: tc.arguments,
                    riskLevel: classifyToolCallRisk(tc),
                    label: describeToolCall(tc),
                })),
                steps: session.traceSteps,
            };
        }

        // 先执行所有服务端工具；如果存在客户端工具，一起返回给前端执行并等待 tool-results 续跑
        const clientCalls = [];
        for (const tc of turn.toolCalls) {
            session.stepsExecuted += 1;
            const stepLabel = describeToolCall(tc);
            session.traceSteps.push(stepLabel);
            emitProgress?.({
                sessionId: session.id,
                phase: 'executing',
                step: session.stepsExecuted,
                maxSteps,
                message: stepLabel,
                traceSteps: session.traceSteps,
            });

            if (CLIENT_TOOLS.has(tc.name)) {
                clientCalls.push({
                    id: tc.id,
                    name: tc.name,
                    arguments: tc.arguments || {},
                    label: stepLabel,
                });
            } else {
                let resultPayload;
                try {
                    resultPayload = await _executeServerTool(tc, deps);
                } catch (err) {
                    resultPayload = { ok: false, error: redactSecrets(err.message, runtimeCfg.effectiveKeys) };
                }
                session.messages.push({
                    role: 'tool',
                    toolCallId: tc.id,
                    toolName: tc.name,
                    content: JSON.stringify(resultPayload),
                });
            }
        }

        if (clientCalls.length > 0) {
            session.awaitingClientToolIds = new Set(clientCalls.map(c => c.id));
            session.updatedAt = Date.now();
            return {
                status: 'tool_requests',
                sessionId: session.id,
                toolCalls: clientCalls,
                steps: session.traceSteps,
            };
        }
    }

    return {
        status: 'final',
        sessionId: session.id,
        reply: `已完成 ${session.stepsExecuted} 步操作（已达单轮工具调用上限 ${maxSteps} 步）。如需继续调整，请直接告诉我下一步要求。`,
        steps: session.traceSteps,
    };
}

async function startOrContinueTurn(payload = {}, emitProgress = null, deps = {}) {
    pruneExpiredSessions();

    // 确认挂起的高风险操作
    if (payload.confirmToken && payload.sessionId) {
        const session = sessions.get(payload.sessionId);
        if (!session || !session.pendingConfirmation || session.pendingConfirmation.confirmToken !== payload.confirmToken) {
            throw new Error('确认会话已过期，请重新发送你的指令');
        }
        const pending = session.pendingConfirmation;
        session.pendingConfirmation = null;

        if (payload.confirmed !== true) {
            for (const tc of pending.toolCalls) {
                session.messages.push({
                    role: 'tool',
                    toolCallId: tc.id,
                    toolName: tc.name,
                    content: JSON.stringify({ ok: false, cancelledByUser: true, message: '用户取消了该高风险操作' }),
                });
            }
            return _driveSessionLoop(session, emitProgress, deps);
        }

        session.approvedBatchIds.add(pending.toolCalls.map(t => t.id).join(','));
        const clientCalls = [];
        for (const tc of pending.toolCalls) {
            session.stepsExecuted += 1;
            const label = describeToolCall(tc);
            session.traceSteps.push(label);
            if (CLIENT_TOOLS.has(tc.name)) {
                clientCalls.push({ id: tc.id, name: tc.name, arguments: tc.arguments || {}, label });
            } else {
                let res;
                try { res = await _executeServerTool(tc, deps); } catch (err) { res = { ok: false, error: err.message }; }
                session.messages.push({ role: 'tool', toolCallId: tc.id, toolName: tc.name, content: JSON.stringify(res) });
            }
        }
        if (clientCalls.length > 0) {
            session.awaitingClientToolIds = new Set(clientCalls.map(c => c.id));
            return { status: 'tool_requests', sessionId: session.id, toolCalls: clientCalls, steps: session.traceSteps };
        }
        return _driveSessionLoop(session, emitProgress, deps);
    }

    const message = String(payload.message || '').trim();
    const images = Array.isArray(payload.images) ? payload.images.filter(Boolean).slice(0, 3) : [];
    const droppedPaths = Array.isArray(payload.droppedPaths) ? payload.droppedPaths.filter(Boolean) : [];
    const workspaceSnapshot = payload.workspaceSnapshot || {};
    const history = Array.isArray(payload.history) ? payload.history : [];

    const agentCfg = deps.agentConfig || loadAiAgentConfig(deps);
    const runtimeCfg = resolveRuntimeLlmConfig(agentCfg, deps);

    // 无 LLM Key 时的零配置兜底：优先复用内置确定性规则引擎直接操控工作区
    if (!runtimeCfg.isConfigured) {
        const workspaceCopilot = deps.workspaceCopilotService || require('./workspace-copilot');
        const fallback = workspaceCopilot.planDeterministicWorkspaceActions(message, workspaceSnapshot, {});
        if ((Array.isArray(fallback.actions) && fallback.actions.length > 0) || !message || fallback.riskLevel === 'none' && fallback.summarySteps?.length) {
            return {
                status: 'deterministic_fallback',
                deterministicFallback: true,
                reply: `${fallback.reply}\n\n💡 *当前使用的是内置规则引擎（未配置外部 LLM）。点右上角「⚙️ 模型设置」接入 OpenAI / 中转 / Claude / DeepSeek / Qwen / Ollama / Gemini 后即可解锁任意自然对话与多步编排。*`,
                actions: fallback.actions || [],
                steps: fallback.summarySteps || [],
                requiresConfirm: Boolean(fallback.requiresConfirm),
                quickReplies: fallback.quickReplies || [],
            };
        }
        return {
            status: 'needs_config',
            deterministicFallback: true,
            reply: '你尚未配置可用的大模型 API（当前仅支持内置固定规则指令）。\n请点击上方的 **「⚙️ 配置 AI 大模型」**，填入你常用的 **OpenAI 兼容中转 / GPT / Claude / DeepSeek / Qwen / Gemini 或本地 Ollama**，保存后即可像和真人搭档说话一样让我理解一切需求并帮你操作！',
            steps: [],
            quickReplies: ['先帮我体检一下当前工程', '换成奶油小话卡片', '加上圣诞纯净静态边框'],
        };
    }

    const sessionId = crypto.randomUUID();
    const systemPrompt = buildSystemPrompt(workspaceSnapshot, runtimeCfg);
    const normalizedHistory = history
        .slice(-12)
        .filter(m => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string' && m.content.trim())
        .map(m => ({ role: m.role, content: m.content.trim().slice(0, 4000) }));

    let userContentText = message || '请根据我的截图或拖入的文件帮我处理。';
    if (droppedPaths.length > 0) {
        userContentText += `\n\n[用户本次拖入的文件/目录路径]\n${droppedPaths.map(p => `- ${p}`).join('\n')}`;
    }

    let finalUserContent = userContentText;
    if (images.length > 0) {
        finalUserContent = [
            { type: 'text', text: userContentText },
            ...images.map(img => ({
                type: 'image',
                dataUrl: typeof img === 'string' ? img : (img.dataUrl || ''),
            })).filter(p => p.dataUrl),
        ];
    }

    const session = {
        id: sessionId,
        runtimeCfg,
        messages: [
            { role: 'system', content: systemPrompt },
            ...normalizedHistory,
            { role: 'user', content: finalUserContent },
        ],
        stepsExecuted: 0,
        traceSteps: [],
        approvedBatchIds: new Set(),
        awaitingClientToolIds: new Set(),
        pendingConfirmation: null,
        cancelled: false,
        updatedAt: Date.now(),
    };
    sessions.set(sessionId, session);

    try {
        return await _driveSessionLoop(session, emitProgress, deps);
    } catch (err) {
        return {
            status: 'error',
            sessionId,
            reply: `⚠️ 执行出错：${redactSecrets(err.message || '未知错误', runtimeCfg.effectiveKeys)}`,
            steps: session.traceSteps,
        };
    }
}

async function submitClientToolResults(payload = {}, emitProgress = null, deps = {}) {
    const session = sessions.get(payload.sessionId);
    if (!session) {
        throw new Error('AI Agent 会话不存在或已过期，请重新发送需求');
    }
    const results = Array.isArray(payload.results) ? payload.results : [];
    for (const item of results) {
        session.messages.push({
            role: 'tool',
            toolCallId: item.toolCallId || item.id,
            toolName: item.name || 'tool',
            content: typeof item.result === 'string' ? item.result : JSON.stringify(item.result ?? { ok: true }),
        });
    }
    session.awaitingClientToolIds.clear();
    session.updatedAt = Date.now();
    try {
        return await _driveSessionLoop(session, emitProgress, deps);
    } catch (err) {
        return {
            status: 'error',
            sessionId: session.id,
            reply: `⚠️ 继续执行出错：${redactSecrets(err.message || '未知错误', session.runtimeCfg?.effectiveKeys)}`,
            steps: session.traceSteps,
        };
    }
}

function cancelSession(sessionId) {
    const session = sessions.get(sessionId);
    if (session) {
        session.cancelled = true;
        return { ok: true, sessionId };
    }
    return { ok: false };
}

module.exports = {
    AGENT_TOOLS,
    CLIENT_TOOLS,
    classifyToolCallRisk,
    describeToolCall,
    startOrContinueTurn,
    submitClientToolResults,
    cancelSession,
    getAiAgentPublicSummary,
};
