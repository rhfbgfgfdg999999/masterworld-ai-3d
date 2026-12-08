# MasterWorld · 掌握世界 — 本地生成式 AI 3D 开放世界

**🇨🇳 [简体中文 (默认)](./README.md) | 🇺🇸 [English Documentation](./README.en.md)**

> ✨ **欢迎来到伟大的 AGI 时代** · 灵感源自《头号玩家 · 绿洲 (Ready Player One / OASIS)》的无限制本地生成式 AI 多人 3D 开放世界（完整服务端 + 3D 客户端开源）

## 📂 源码快速导航（服务端源码 / 客户端源码）

| 模块标识 | 目录入口 | 说明 |
| :--- | :--- | :--- |
| 🖥️ **服务端源码 (Server)** | **[`server/`](./server/)** | Node.js + Express + WebSocket 多人节点服务端、统一金币账本 (`◈ MWC`)、混合 AI 引擎、服务器串联与开闭开关、全量代码与资产托管 |
| 🎮 **客户端源码 (Client)** | **[`client/`](./client/)** | Three.js 3D 开放世界客户端、蓝天白云山水地形、波光水体着色器、GTA 第三人称开车/飞行物理、回车生成栏与作品工坊 |
| 🤖 **本地 3D AI 桥接** | **[`ai_bridges/`](./ai_bridges/)** | 本机 GPU (RTX 显卡 · TripoSR / Hunyuan3D 等) `.glb` 3D 模型生成接口桥接模板 |

---

## 🎬 实机演示（GIF 动图 & 高清演示视频）

### 🎞️ 实机动态预览（GIF）

![MasterWorld 掌握世界 实机演示 GIF](./docs/demo.gif)

### 📹 完整实机演示视频（1分45秒 · 带解说配音与字幕）

- ▶️ **仓库内高清流畅版（1280×960 · 30fps · 含配音 · 12.4 MB）**：[**`docs/demo.mp4`**](./docs/demo.mp4) ｜ 配套字幕：[**`docs/demo.srt`**](./docs/demo.srt)
- 💎 **60fps 无损原画完整版（1600×1200 · 60fps · 282 MB）**：[**前往 GitHub Release v2.0.0 下载观看**](https://github.com/rhfbgfgfdg999999/masterworld-ai-3d/releases/tag/v2.0.0)

---

## ⌨️ 输入文字 ➜ 实时生成什么内容？（图文实机对照）

在游戏内随时按 **`Enter`** 唤起底部指令栏，敲入中文或英文描述再按 **`Enter`**，即可在角色前方实时生成并同步给全服玩家！

| 输入文字示例 | 实机生成效果截图 |
| :---: | :---: |
| **输入：`「银色星际飞船」`**<br/>生成三角掠翼星际飞船，靠近按 **`F`** 直接升空飞行（`Space` 爬升、`C` 下降、`Shift` 超音速）<br/><br/>![输入银色星际飞船](./docs/screenshots/01_prompt_spaceship.png) | **输入：`「发光水晶城堡」`**<br/>在广场实时生成多塔发光 3D 水晶城堡，支持自由缩放与全服同屏观赏<br/><br/>![输入发光水晶城堡](./docs/screenshots/02_prompt_castle.png) |
| **输入：`「赛博朋克霓虹城市海报」`**<br/>自动识别为 AI 画作，生成 3D 发光画框展板并支持对接本机 Stable Diffusion<br/><br/>![输入赛博朋克霓虹城市海报](./docs/screenshots/03_prompt_ai_poster.png) | **输入：`「蓝色超级跑车」`**<br/>生成精雕烤漆超跑，按 **`F`** 直接坐进驾驶位、`Shift` 喷射氮气蓝焰狂飙！<br/><br/>![输入蓝色超级跑车](./docs/screenshots/04_prompt_supercar.png) |

### 🛠️ 任意作品按 `E` 打开「作品工坊 & 服务端代码编辑器」

> 任何 3D 模型、AI 图片或小游戏，靠近按 **`E`** 均可：**一键添加多人联机功能**、自由缩放（`0.2x~8x`）、自定义**掌握世界金币 (`◈ MWC`) 门票/售价**，以及直接在线编写并保存**服务端全量托管的 3D 交互脚本或 HTML5/JS 游戏代码**！

![作品工坊与服务端代码编辑器](./docs/screenshots/05_feature_workshop.png)

### 📖 输入文字生成能力全表（支持任意中英文组合）

| 模式 / 类别 | 你可以输入这些文字示例 | 实际生成内容 & 直接上手玩法 | 消耗金币 |
| :--- | :--- | :--- | :---: |
| 🏎 **陆地载具** | `红色超级跑车`、`金色赛博跑车`、`黑色越野车`、`机车` | 精雕金属烤漆跑车（带可转动轮毂与氮气蓝焰），**按 `F` 直接上车开走** | `20 ◈` |
| 🚀 **飞行载具** | `银色星际飞船`、`战斗机`、`发光飞碟`、`火焰巨龙` | 三角掠翼飞船 / 悬浮 UFO / 神龙，**按 `F` 直接升空自由翱翔** | `20 ◈` |
| ⛵ **水上载具** | `白色豪华游艇`、`金色帆船` | 弧面尖艏游艇与柚木甲板，**按 `F` 登船航行** | `20 ◈` |
| 🤖 **重型机甲** | `霓虹机甲`、`金色高达机器人` | 巨型装甲机甲，**按 `F` 驾驶，支持喷气大跳 + 左键发射等离子炮** | `20 ◈` |
| 🏰 **建筑与景观** | `发光水晶城堡`、`樱花别墅`、`巨大樱花树`、`喷泉`、`摩天轮` | 多部件 PBR 3D 建筑/景观雕塑（支持修饰词：`巨大`、`迷你`、`悬浮`、`旋转`、`发光`、`金色`、`水晶`等） | `20 ◈` |
| 🪑 **家具与武器** | `黄金王座`、`沙发`、`蓝色光剑`、`火焰宝剑` | 椅子/王座 **按 `F` 直接坐下赏景**；光剑/宝剑 **按 `F` 拿在手上左键挥砍发光束** | `20 ◈` |
| 🎨 **AI 图片画作** | `赛博朋克霓虹城市海报`、`雪山星空插画`、`海边日落画作` | 自动挂装在 3D 发光展板中（可一键切换对接本机 Stable Diffusion WebUI 出高清图） | `15 ◈` |
| ⚡ **交互脚本装置** | `弹射跳板`、`全服同步电梯`、`收费盲盒机`、`变色魔法信标` | 生成 3D 模型 + 服务端托管 JS 脚本：踩踏飞天、全服同步升降、金币开盲盒 | `25 ◈` |
| 🎮 **多人联机游戏** | `全息激光打靶射击`、`能量球竞速`、`云端跑酷`、`脉冲激光躲避`、`自定义代码街机联机游戏` | 直接生成实体 3D 街机与联机房间，**按 `E` 全服一键加入联机 PK 赢取金币** | `40 ◈` |
| 📦 **拖拽自由上传** | 直接把本机 `.glb` / `.png` / `.jpg` / `.webp` 拖进浏览器窗口 | 服务器全量承载（最高 100MB），瞬间实体化在你面前并同步给所有玩家 | `15~20 ◈` |

---

## 🌍 开放世界场景 & 核心系统实机功能画廊

| 晴空晨谷全景（蓝天白云 · 青山碧水） | ∞ 无限创世通道（群山开凿直通平原） |
| :---: | :---: |
| ![晴空晨谷全景](./docs/screenshots/06_scene_valley.png) | ![无限创世通道](./docs/screenshots/07_scene_endless_pass.png) |
| **185 KM/H 驶出一望无际自由创世平原** | **专属随机数字编号根据地 (`#8718`) 一键回城** |
| ![一望无际自由平原飙车](./docs/screenshots/08_feature_endless_run.png) | ![随机编号根据地别墅](./docs/screenshots/09_feature_homestead.png) |
| **多世界管理 + 服务器双向串联 + 开放/关闭开关** | **服务端权威统一金币账本 (`◈ MWC`)** |
| ![服务器双向串联与开闭开关](./docs/screenshots/10_feature_federation.png) | ![统一金币权威账本](./docs/screenshots/11_feature_wallet.png) |

### 🤖 本地 RTX GPU 混合 AI 引擎配置（开箱即用 + 支持接入真本地大模型）

![本地 AI 引擎配置](./docs/screenshots/12_feature_local_ai.png)

---

## 📁 项目结构

```text
├── server/                        # 🖥️ 服务端源码 (Server Source Code)
│   ├── README.md                  # 服务端源码模块说明
│   ├── index.js                   # HTTP + WebSocket 多人联机、联机房间、跨服串联与开闭开关
│   ├── worldStore.js              # 多世界、随机编号根据地、联邦节点持久化
│   ├── ledger.js                  # 权威统一金币账本 (MasterCoin ◈ MWC) 与跨服联邦同步
│   ├── aiEngine.js                # 混合本地 AI 生成引擎 (内置即时引擎 + Ollama / SD / 3D GLB)
│   └── scriptStore.js             # 服务端托管全部交互脚本与 HTML5 游戏源码存储
├── client/                        # 🎮 客户端源码 (Client Source Code)
│   ├── README.md                  # 客户端源码模块说明
│   ├── index.html                 # HUD 界面、回车指令栏、驾驶仪表盘与作品工坊弹窗
│   ├── styles.css                 # 科幻玻璃态样式与仪表盘
│   └── js/
│       ├── main.js                # 主循环、联机同步、拖拽上传与工坊逻辑
│       ├── worldBuilder.js        # 地形、无限通道、波光水体、精雕超跑/飞船/游艇与小屋
│       ├── textures.js            # 程序化 PBR 纹理、GLSL 水体着色器与天空反射环境贴图
│       ├── avatarController.js    # 次世代圆润化身 + GTA 第三人称步行/开车/飞行/机甲物理
│       ├── minigameEngine.js      # 3D 世界内可游玩联机小游戏引擎（射击/收集/跑酷/激光躲避）
│       └── network.js             # WebSocket 通信与跨服无缝切换（原生支持 https -> wss）
├── ai_bridges/                    # 🤖 本地 GPU 3D 模型生成桥接模板
│   └── local_3d_bridge_example.py
└── docs/                          # 🎬 演示素材 (demo.gif / demo.mp4 / cover.png / screenshots/)
```

---

## 🚀 快速启动与部署

需要 **Node.js 20+**（推荐 Node 22/24）。

```bash
git clone https://github.com/rhfbgfgfdg999999/masterworld-ai-3d.git
cd masterworld-ai-3d
npm install
npm start
```

启动后访问：`http://127.0.0.1:3280`（局域网其他设备直接访问控制台打印的局域网 IP 即可同屏联机）。

### 启动第二个串联测试节点
```bash
npm run node2
```

### 部署到 Cloudflare 自定义域名（如 `https://game.bozwo.com`）
```bash
cloudflared tunnel --url http://127.0.0.1:3280
# 或在 Cloudflare Zero Trust -> Tunnels 中配置 Public Hostname:
# game.bozwo.com -> HTTP -> http://127.0.0.1:3280
```

---

## ⌨️ 常用按键

| 按键 | 功能 |
| :--- | :--- |
| `W A S D` / `Shift` / `Space` | 移动 / 冲刺 / 跳跃（驾驶时：油门转向 / 氮气蓝焰加速 / 漂移或爬升） |
| `右键拖拽` / `滚轮` | 360° 环绕视角 / 缩放镜头距离 |
| `F` | **直接上车开走 / 起飞 / 坐下 / 装备武器 / 下车停放** |
| `E` | 进入传送门 / 开玩联机小游戏 / 打开作品工坊与服务端代码编辑器 |
| `Enter` | **直接输入文字自由生成 3D 模型 / AI 图片 / 交互脚本 / 联机游戏** |
| `鼠标拖拽文件` | 直接把本地 `.glb` 模型或 `.png/.jpg` 图片拖进画面上传到服务器 |

---

## 🔍 关联关键词 / Keywords

> **中文关键词**：头号玩家、绿洲、开源绿洲、现实版头号玩家、掌握世界、MasterWorld、本地生成式AI游戏、AI生成3D模型、文字生成3D世界、AI沙盒开放世界、GTA第三人称3D视角、多人联机开放世界、人人可开服、多服务器串联跨服传送、统一虚拟货币金币、Three.js 3D多人游戏、Node.js WebSocket游戏服务器、本地AI显卡部署、Ollama、Stable Diffusion、ComfyUI、TripoSR、Hunyuan3D、AI小游戏生成、AI元宇宙、AGI时代开源游戏。
>
> **English Keywords**: Ready Player One, OASIS, Open-Source OASIS, MasterWorld, Local Generative AI 3D Game, Text-to-3D Open World, AI Metaverse, GTA-Style Third-Person Sandbox, Three.js WebGL Multiplayer Game, Self-Hosted Federated Game Servers, Node.js WebSocket Multiplayer, Ollama 3D Blueprint, Stable Diffusion WebUI, ComfyUI, TripoSR, Hunyuan3D, GLB 3D Loader, Playable AI Minigames, Server-Hosted Game Code Sandbox, Unified Virtual Currency, Endless Open World, AGI Era Game.
