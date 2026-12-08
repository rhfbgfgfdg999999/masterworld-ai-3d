# 🖥️ 服务端源码（Server Source Code）

本目录为 **MasterWorld · 掌握世界** 的完整 Node.js 节点服务端源码：

- **`index.js`**：HTTP + WebSocket 实时多人联机服务器、通用多人联机房间、跨服双向串联握手、服务器开放/关闭开关、大文件资产上传（最大 100MB）
- **`worldStore.js`**：多世界状态、随机数字编号个人根据地（Homestead）、传送门与联邦节点列表持久化
- **`ledger.js`**：服务端权威统一金币账本（`MasterCoin ◈ MWC`）及跨节点联邦同步
- **`aiEngine.js`**：混合本地 AI 生成引擎（内置零依赖语义 3D / 图片 / 交互脚本 / 联机街机生成器 + 一键对接本机 Ollama / Stable Diffusion / ComfyUI / 3D GLB 服务）
- **`scriptStore.js`**：服务端全量托管玩家与 AI 编写的 3D 交互脚本及 HTML5/JS 游戏源码
