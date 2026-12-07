# MasterWorld · 掌握世界 — 本地生成式 AI 3D 开放世界

> ✨ **欢迎来到伟大的 AGI 时代** — 完整的 **服务器端 (`server/`) + 客户端 (`client/`) + 本地 3D AI 桥接模板 (`ai_bridges/`)**

**MasterWorld（掌握世界）** 是一款无限制的本地生成式 AI 多人 3D 开放世界，支持人人开服、服务器双向串联、GTA 第三人称驾驶/飞行、以及回车键直接用文字生成 3D 模型、AI 图片、交互脚本与多人联机游戏。

## 核心亮点

- **蓝天白云 · 青山碧水 + 一望无际自由创世平原**：
  - 初始主世界「晴空晨谷」拥有 120×120 连续起伏雪山地形、程序化 PBR 草地与大理石罗盘广场、环湖景观公路、动态波光 GLSL 湖水、山坡风车、飞瀑、飞鸟与樱花花瓣粒子；
  - 正北方群山开凿出宏伟的 **「∞ 无限创世通道」**，驶出山口后进入无空气墙的一望无际自由创世大平原。
- **GTA 风格第三人称操控 & 造物「生成即可直接使用」**：
  - 按 **`F`** 直接上车开走超跑（真实加速/转向/氮气蓝焰加速/漂移/仪表盘）、开飞船或神龙升空翱翔、开游艇、驾机甲发射等离子炮、坐椅子、装备光剑武器挥砍！
- **回车键直接输入文字生成一切（服务器全量承载模型 / 图片 / 全部游戏代码）**：
  - 随时按 **`Enter`** 输入文字即可在面前生成 3D 模型、AI 图片、3D 交互脚本或完整 HTML5/JS 多人联机街机游戏；
  - 支持直接拖拽本地 `.glb` 3D 模型或 `.png/.jpg/.webp` 图片进浏览器上传；
  - 靠近任何作品按 **`E`** 打开「作品工坊 & 服务端代码编辑器」，可自由调整大小/旋转、设定金币售价、编写服务端托管代码，或**一键为任意作品添加多人联机功能**。
- **专属随机编号根据地（Homestead `#XXXX`）**：
  - 每位玩家自动获配一块带随机数字编号的专属领地与温馨小屋，右上角随时一键回城。
- **服务器双向串联 & 自由开放 / 关闭 & 统一金币（`◈ MWC`）**：
  - 每台服务器均可自由切换 **🟢 开放中 / 🔴 已关闭**；
  - 服务器之间支持双向握手串联，可跨服传送至任何处于开放状态的串联服务器，并共享服务端权威校验的统一自带金币 **`◈ MWC`（MasterCoin）**。

---

## 目录结构

```text
├── server/                       # 完整 Node.js 多人联机节点服务端
│   ├── index.js                  # HTTP + WebSocket 联机、联机房间、跨服串联与开闭开关
│   ├── worldStore.js             # 多世界、随机编号根据地、联邦节点持久化
│   ├── ledger.js                 # 权威统一金币账本 (MasterCoin ◈ MWC) 与跨服联邦同步
│   ├── aiEngine.js               # 混合本地 AI 生成引擎 (内置即时引擎 + Ollama / SD / 3D GLB)
│   └── scriptStore.js            # 服务端托管全部交互脚本与 HTML5 游戏源码存储
├── client/                       # 完整 Three.js 3D 游戏客户端（零构建步骤）
│   ├── index.html                # HUD 界面、回车指令栏与弹窗工坊
│   ├── styles.css                # 科幻玻璃态样式与仪表盘
│   └── js/
│       ├── main.js               # 主循环、联机同步、拖拽上传与工坊逻辑
│       ├── worldBuilder.js       # 地形、无限通道、波光水体、精雕超跑/飞船/游艇与小屋
│       ├── textures.js           # 程序化 PBR 纹理、GLSL 水体着色器与天空反射环境贴图
│       ├── avatarController.js   # 次世代圆润化身 + GTA 第三人称步行/开车/飞行/机甲物理
│       ├── minigameEngine.js     # 3D 世界内可游玩联机小游戏引擎（射击/收集/跑酷/激光躲避）
│       └── network.js            # WebSocket 通信与跨服无缝切换（原生支持 https -> wss）
└── ai_bridges/
    └── local_3d_bridge_example.py # 本机 GPU (TripoSR / Hunyuan3D 等) .glb 生成接口桥接模板
```

---

## 快速部署运行（在任意电脑 / 服务器上）

需要 **Node.js 20+**（推荐 Node 22/24）。

```bash
git clone https://github.com/rhfbgfgfdg999999/masterworld-ai-3d.git
cd masterworld-ai-3d
npm install
npm start
```

启动后访问：`http://127.0.0.1:3280`（局域网其他设备直接访问控制台打印的局域网 IP 即可联机）。

### 启动第二个串联测试节点

```bash
npm run node2
```

在游戏内打开右上角 **「🌐 多世界 / 服务器串联」**，填入 `http://127.0.0.1:3281` 点击 **「🤝 双向串联服务器」** 即可体验跨服传送与统一金币同步。

### 部署到 Cloudflare 自定义域名（如 `https://game.bozwo.com`）

在部署有 Cloudflare 的电脑上运行 `npm start`（监听 `3280` 端口）后，使用 Cloudflare Tunnel 将公网域名指向本机端口即可自动获得 HTTPS + WSS 实时联机：

```bash
# 示例：将本机 3280 端口通过 Cloudflare Tunnel 暴露到 https://game.bozwo.com
cloudflared tunnel --url http://127.0.0.1:3280
# 或在 Cloudflare Zero Trust Dashboard -> Networks -> Tunnels 中配置 Public Hostname:
# game.bozwo.com -> HTTP -> http://127.0.0.1:3280
```

---

## 常用按键

| 按键 | 功能 |
|---|---|
| `W A S D` / `Shift` / `Space` | 第三人称移动 / 冲刺 / 跳跃（驾驶时为油门转向 / 氮气加速 / 漂移或爬升） |
| `右键拖拽` / `滚轮` | 360° 环绕视角 / 缩放镜头距离 |
| `F` | **直接上车开走 / 起飞 / 坐下 / 装备武器 / 下车停放** |
| `E` | 进入传送门 / 开玩联机小游戏 / 打开作品工坊与服务端代码编辑器 |
| `Enter` | **直接输入文字自由生成 3D 模型 / AI 图片 / 交互脚本 / 联机游戏** |
| `鼠标拖拽文件` | 直接把本地 `.glb` 模型或 `.png/.jpg` 图片拖进画面上传到服务器 |
