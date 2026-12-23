# VideoKit-Y 版权声明、成片署名规范与第三方开源/素材署名

Copyright © 2025–2026 VideoKit-Y (TimCode). All Rights Reserved.

---

## 1. 软件本体版权声明

VideoKit-Y（含桌面客户端、无头 CLI 引擎、MCP / ChatGPT 桥接服务、原创 T 字幕/滚动卡片/节日贴纸/开场动效渲染引擎及批量表格与云端协同系统）系专有定制开发作品，版权归 **VideoKit-Y (TimCode)** 所有。未经版权方明确授权，禁止去除版权声明、反向转售或用于商业再分发。

---

## 2. 成片版权署名与 AI 披露规范

为强化整体版权意识并符合主流短视频平台（YouTube / Instagram Reels / Facebook Reels / TikTok）的 AI 生成内容合规披露要求，VideoKit-Y 实施以下分级署名机制：

1. **本地桌面端导出（默认强制版权署名）**
   - 默认在右下角强制附带 **`videokit-Y`** 版权署名（未解锁 VIP 时不可删除、不可取消勾选、不可改写文本）。
   - 如需在本地自定义专属团队/本地版权署名，可在「背景与水印 → 🔒 AI 水印与版权署名」中勾选 **`👑 VIP 署名选项`** 并输入官方内部密码（或连接官方 Cloudflare 中控）验证开启。
2. **云端部署与外部 AI 调用（始终强制署名）**
   - 所有经由 **MCP Server / ChatGPT / Antigravity / Claude / Cursor / Node CLI (`videokit-cli`) / Python 云端 Worker (`videokit_cli.py`, `run_tasks.py`) / `project-batch`** 生成或导出的视频，**始终强制附带右下角 `videokit-Y` 署名**（无法通过参数关闭，若工程含旧版 `videokit` 将自动原位升级为 `videokit-Y`）。
   - 独立 AI 制片任务默认同步附带右上角 **`AI-Generated (Audio & Visuals)`**；识别到使用 **ElevenLabs** 配音时自动附带左下角 **`elevenlabs.io`**。

---

## 3. 第三方开源组件署名

本软件集成或可选调用以下开源组件，特此鸣谢并严格遵守其开源许可协议：

| 组件名称 | 用途 | 开源许可协议 | 许可核对位置 |
|---|---|---|---|
| **Electron / Chromium / Node.js** | 跨平台桌面容器与渲染引擎 | MIT / BSD-3-Clause | 随运行时分发 |
| **Vite** | 前端模块化构建工具 | MIT | `node_modules/vite/LICENSE` |
| **FFmpeg / FFprobe** | 音视频转码、滤镜合成与封装 | LGPL-2.1+ / GPL-3.0 | 随包 `third-party/ffmpeg` |
| **edge-tts** | 微软神经语音合成桥接 | LGPL-3.0 | `third-party/edge-tts/LICENSE`、`docs/DEPENDENCY_LICENSE_AUDIT.md` |
| **Faster-Whisper / CTranslate2** | 本地按需高精度语音转字幕插件 | MIT | 插件目录独立声明 |
| **diff-match-patch / axios / archiver / extract-zip** | 文本对齐、网络请求与压缩解压 | Apache-2.0 / MIT / BSD | `node_modules/*/LICENSE` |

---

## 4. 字体与音频素材版权署名

- **内置与按需下载字体**：源自 Google Fonts 开源字体项目，遵循 **SIL Open Font License 1.1 (OFL)** 或 **Apache License 2.0**，允许个人与商业视频免费使用。
- **内置环境氛围音 & 开场音效**：全部为 **CC0 1.0 公共领域（Public Domain）** 或原创程序合成音频，可安心用于商业发布。
- **联网免版权配乐库（CC0 / CC-BY）**：选用 **CC0** 曲目免署名；选用 **CC-BY 3.0 / 4.0** 曲目时，VideoKit-Y 自动在成片左下角或简介区生成合规作者与来源署名，请勿擅自删除 CC-BY 曲目署名。
- **原创 3D 粘土/圣诞/节日贴纸与开场动画**：均为本项目独立原创绘制与程序渲染，版权归 VideoKit-Y 所有。
