# VideoKit 4.7.15-beta (测试版)

## 本次 4.7.15-beta 测试版核心更新（内置无缝环境氛围音 × 配乐混音 + 开发者模式纯音频识别与双语表格修复）

### 1. 🌿 内置无缝循环环境氛围音库（与「🎵 配乐」深度融合 · 可叠加混音）
- **内置 12 套真实自然环境氛围音（Offline 无缝循环 CC0 实地录音）**：
  - **❄️ 风雪冬日**：`❄️ 暴风雪呼啸` (`ambient_heavy_snow_blizzard`)、`🌨️ 静谧落雪` (`ambient_soft_snowfall`)
  - **🌧️ 雨声系列**：`⛈️ 大雨倾盆` (`ambient_heavy_rain`)、`🌧️ 温柔小雨` (`ambient_light_rain`)、`🪟 窗檐听雨` (`ambient_window_rain`)、`🌩️ 远雷深雨` (`ambient_thunder_rain`)
  - **🌊 海岸 / 溪流**：`🌊 海边浪潮` (`ambient_ocean_waves`)、`🏞️ 山间溪流` (`ambient_forest_stream`)
  - **🔥 壁炉 / 风铃 / 森林 / 夜声**：`🔥 圣诞壁炉` (`ambient_crackling_fireplace`)、`🎐 冬夜风铃` (`ambient_winter_wind_chime`)、`🐦 清晨森林` (`ambient_morning_forest_birds`)、`🌃 静谧夜晚` (`ambient_night_crickets`)
- **独立混音闭环**：支持场景快选芯片、下拉选择、本地自定义音频、右侧面板独立试听 (`🔊 试听`)、`0~150%` 独立音量调节，并与人声 + BGM + 开场音效在 Preview V1/V2 实时叠加播放，最终无损混音导出至 MP4 与分层工程 (`ambient_audio.mp3`)。

### 2. 🛠️ 开发者填表建页 / 重复制作：纯音频文件夹识别 & 拖拽 / 表格匹配修复
- **修复纯音频目录误判 0 素材 Bug**：修复 `_groupFolderSupportedMedia` 在纯音频（无视频、无 `.srt`）目录中 `group.srt === sharedSrt` (`null === null`) 导致全部 `.mp3` 被跳过的问题；同时修复文件列表拖拽路径读取改用 `electronAPI.consumeDroppedFilePaths()`。
- **CSV / Excel 双语对照智能匹配增强**：
  - 支持多列 CSV 优先识别 `音频文件名` 列（不再被前序 `序号` 列截胡），并结合前缀序数（如 `0001` ↔ `Stereo_001_...`）与英文首句重叠度精准 1:1 配对。
  - 修复从 Excel 复制双语对照（中文列 + 英文列，英文正文中含多个英文逗号 `,`）时被误判为逗号 CSV 的问题，无表头无文件夹列也可自动选中英文列并作为公用查找表配对建页。

---

### 安装包说明（测试通道）
- Windows 安装版: `VideoKit-Setup-4.7.15-beta.exe`（保留全部本地设置、预设与工程数据）
- Windows 压缩包: `VideoKit-Setup-4.7.15-beta.zip`
- macOS Apple Silicon (M系列): `VideoKit-4.7.15-beta-macOS-arm64.dmg` / `.zip`
- macOS Intel (x64): `VideoKit-4.7.15-beta-macOS-x64.dmg` / `.zip`
- Linux: `VideoKit-4.7.15-beta-Linux-*.AppImage` / `.deb` / `.tar.gz`
