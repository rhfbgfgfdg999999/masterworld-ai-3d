<div align="center">

# 🌍 MasterWorld · 掌握世界

### Open-Source Local Generative AI 3D Open-World Game — Ready Player One / OASIS-Inspired Multiplayer Sandbox

**🇨🇳 [简体中文 (Default)](./README.md) | 🇺🇸 [English](./README.en.md)**

> ✨ **Welcome to the Great AGI Era** — Press `Enter` to generate any 3D model, AI artwork, interactive script, or multiplayer minigame from text; press `F` to drive supercars & fly starships immediately; self-host & chain federated servers with one unified currency (`◈ MWC`).

</div>

---

## 📂 Source Code Quick Map (Server & Client)

| Module | Directory | Description |
| :--- | :--- | :--- |
| 🖥️ **Server Source Code** | **[`server/`](./server/)** | Node.js + Express + WebSocket multiplayer server, authoritative unified currency ledger (`◈ MWC`), hybrid local AI engine, peer-to-peer server federation mesh & open/close toggle, full hosting for 3D models, images & game scripts |
| 🎮 **Client Source Code** | **[`client/`](./client/)** | Zero-build Three.js 3D open-world client, sunny alpine terrain & animated GLSL lake water, GTA-style third-person walking/driving/flying physics, Enter-to-generate omni-bar & in-game code studio |
| 🤖 **Local 3D AI Bridge** | **[`ai_bridges/`](./ai_bridges/)** | FastAPI Python template to plug local RTX GPU 3D generators (TripoSR / Hunyuan3D / Shap-E) returning `.glb` meshes directly into the live 3D world |

---

## 🎬 Live Gameplay Demo (GIF & Full 60fps Video)

### 🎞️ Real-Time Gameplay Preview (GIF)

![MasterWorld Live Gameplay Demo GIF](./docs/demo.gif)

### 📹 Full Gameplay Showcase Video (1m 45s · With Audio & Subtitles)

- ▶️ **Repo HD Streamable Version (`1280×960` · 30fps · With Audio · 12.4 MB)**: [**`docs/demo.mp4`**](./docs/demo.mp4) | Subtitles: [**`docs/demo.srt`**](./docs/demo.srt)
- 💎 **60fps Original Master Render (`1600×1200` · 60fps · 282 MB)**: [**Download from GitHub Release v2.0.0**](https://github.com/rhfbgfgfdg999999/masterworld-ai-3d/releases/tag/v2.0.0)

---

## ⌨️ Type Text ➜ Generate Anything Live in 3D

Press **`Enter`** anywhere in the world, type a natural-language prompt in English or Chinese, and press **`Enter`** again to materialize it right in front of your avatar — synced instantaneously to every online player!

| Text Prompt Example | Live In-World Result |
| :---: | :---: |
| **Prompt: `"Silver Starship"` / `「银色星际飞船」`**<br/>Generates a sculpted delta-wing metallic starship — press **`F`** to take off and fly freely across the clouds & mountains!<br/><br/>![Silver Starship Prompt Result](./docs/screenshots/01_prompt_spaceship.png) | **Prompt: `"Glowing Crystal Castle"` / `「发光水晶城堡」`**<br/>Spawns a multi-tower luminous 3D crystal castle on the plaza, visible live to everyone in the world.<br/><br/>![Glowing Crystal Castle Prompt Result](./docs/screenshots/02_prompt_castle.png) |
| **Prompt: `"Cyberpunk Neon City Poster"` / `「赛博朋克霓虹城市海报」`**<br/>Auto-detected as AI artwork inside a glowing 3D gallery frame (works out-of-the-box or via local Stable Diffusion WebUI).<br/><br/>![Cyberpunk Poster Prompt Result](./docs/screenshots/03_prompt_ai_poster.png) | **Prompt: `"Blue Supercar"` / `「蓝色超级跑车」`**<br/>Generates a clearcoat metallic wedge supercar — press **`F`** to hop in, hit **`Shift`** for Nitro blue exhaust flames!<br/><br/>![Blue Supercar Prompt Result](./docs/screenshots/04_prompt_supercar.png) |

### 🛠️ In-World Workshop & Server-Hosted Game Code Editor (`E` Key)

> Walk up to **any** 3D model, image, or minigame and press **`E`** to: **enable one-click Multiplayer Mode**, resize (`0.2x–8x`), set custom creator pricing in unified gold (`◈ MWC`), or edit live **server-hosted 3D interactive scripts & HTML5/Canvas multiplayer arcade code**!

![In-World Workshop and Server Code Editor](./docs/screenshots/05_feature_workshop.png)

### 📖 Supported Prompt Capabilities

| Category | Example Prompts | Generated Result & Instant Gameplay | Gold Cost |
| :--- | :--- | :--- | :---: |
| 🏎 **Land Vehicles** | `red supercar`, `gold cyber car`, `motorcycle`, `红色超级跑车` | Sculpted clearcoat supercar with spinning wheels & Nitro flames — **press `F` to drive** | `20 ◈` |
| 🚀 **Flying Craft** | `silver spaceship`, `ufo`, `fire dragon`, `银色星际飞船` | Delta-wing fighter / UFO / dragon — **press `F` to fly (`Space` climb, `C` descend, `Shift` supersonic)** | `20 ◈` |
| ⛵ **Watercraft** | `white luxury yacht`, `sailboat`, `白色豪华游艇` | Tapered hull yacht with teak deck — **press `F` to sail** | `20 ◈` |
| 🤖 **Heavy Mechs** | `neon mech`, `gundam robot`, `霓虹机甲` | Piloted giant mech — **press `F` to pilot (`Space` jet-jump, Left-Click plasma cannon)** | `20 ◈` |
| 🏰 **Architecture** | `crystal castle`, `sakura villa`, `fountain`, `发光水晶城堡` | Multi-part PBR 3D landmarks (supports `giant`, `mini`, `floating`, `rotating`, `glowing`, `gold`, etc.) | `20 ◈` |
| 🪑 **Furniture & Weapons** | `gold throne`, `blue lightsaber`, `sword`, `蓝色光剑` | **Press `F`** to sit on chairs/thrones or equip swords/weapons & swing plasma beams on Left-Click | `20 ◈` |
| 🎨 **AI Artwork** | `cyberpunk neon city poster`, `cosmic galaxy art`, `雪山星空画作` | Framed 3D exhibition board (built-in instant engine or local Stable Diffusion WebUI) | `15 ◈` |
| ⚡ **Interactive Scripts** | `jump pad`, `sync elevator`, `mystery box`, `弹射跳板` | Server-hosted 3D interactive scripts synced across all online players | `25 ◈` |
| 🎮 **Multiplayer Games** | `laser shooting range`, `orb rush`, `sky parkour`, `arcade game` | Playable 3D minigames & HTML5 code arcades — **press `E` to invite & play together for gold rewards** | `40 ◈` |
| 📦 **Drag & Drop Upload** | Drag any `.glb`, `.png`, `.jpg`, `.webp` file onto the browser | Server hosts up to 100 MB assets permanently and spawns them live in front of you | `15–20 ◈` |

---

## 🌍 Open World & Core Systems Gallery

| Sunny Azure Valley (Blue Sky, Mountains & GLSL Lake) | Endless Horizon Canyon Pass (`∞` Gateway) |
| :---: | :---: |
| ![Azure Valley Panorama](./docs/screenshots/06_scene_valley.png) | ![Endless Horizon Pass](./docs/screenshots/07_scene_endless_pass.png) |
| **185 KM/H Bursting Into the Endless Creative Plain** | **Personal Random-Numbered Homestead (`#8718`)** |
| ![185 KMH Endless Plain](./docs/screenshots/08_feature_endless_run.png) | ![Numbered Homestead Villa](./docs/screenshots/09_feature_homestead.png) |
| **Multi-World & Federated Server Mesh (Open / Close Toggle)** | **Authoritative Unified Currency Ledger (`◈ MWC`)** |
| ![Federated Server Mesh](./docs/screenshots/10_feature_federation.png) | ![Unified Gold Ledger](./docs/screenshots/11_feature_wallet.png) |

### 🤖 Local GPU Hybrid AI Studio (Works Instantly + Plugs Into Local RTX Models)

![Local AI Engine Configuration](./docs/screenshots/12_feature_local_ai.png)

---

## 🚀 Quick Start & Self-Hosting

Requires **Node.js 20+**.

```bash
git clone https://github.com/rhfbgfgfdg999999/masterworld-ai-3d.git
cd masterworld-ai-3d
npm install
npm start
```

Open `http://127.0.0.1:3280` in your browser (LAN friends can connect directly via the LAN IP printed in the terminal).

### Launch a Second Federated Server Node
```bash
npm run node2
```
Open **Multi-World / Server Mesh** in-game, enter `http://127.0.0.1:3281`, and click **Link Server** to test bidirectional server chaining, open/close access gates, cross-server teleportation, and unified `◈ MWC` currency sync!

### Public Deployment via Cloudflare Tunnel
```bash
cloudflared tunnel --url http://127.0.0.1:3280
```
The client automatically switches `https://` to `wss://` for real-time multiplayer WebSockets.

---

## ⌨️ Controls

| Key | Action |
| :--- | :--- |
| `W A S D` / `Shift` / `Space` | Walk / Sprint / Jump (In vehicle: Throttle & Steer / Nitro Turbo / Drift or Climb) |
| `Right-Click Drag` / `Scroll` | 360° GTA Third-Person Orbit Camera / Zoom |
| `F` | **Enter/Exit Supercar, Starship, Yacht, Mech, Seat, or Equip Weapon** |
| `E` | Enter Portal / Play Multiplayer Minigame / Open Workshop & Server Code Editor |
| `Enter` | **Open Instant Text-to-3D / AI Art / Script / Minigame Generation Bar** |
| `Drag & Drop` | Upload local `.glb` 3D models or images directly onto the server |

---

## 🔍 Related Keywords & Topics

> **English**: Ready Player One, OASIS, Open-Source OASIS, AI Metaverse, Local Generative AI Game, Text-to-3D Open World, GTA-Style Third-Person 3D Sandbox, Three.js Multiplayer Open World, WebGL Game Engine, Self-Hosted Federated Game Servers, Node.js WebSocket Multiplayer, Local LLM Ollama 3D Generation, Stable Diffusion WebUI, ComfyUI, TripoSR, Hunyuan3D, GLB Hot-Reload, Playable AI Minigames, In-Game Code Sandbox, Unified Virtual Currency Economy, Endless Procedural World, AGI Era Game.
>
> **中文关联**：头号玩家、绿洲、开源绿洲、掌握世界、MasterWorld、本地生成式AI游戏、文字生成3D模型、AI 3D开放世界、GTA第三人称视角、多人联机沙盒游戏、自建联机服务器、服务器串联跨服传送、人人开服、统一游戏金币、Three.js 3D游戏引擎、本地部署AI游戏、Ollama、Stable Diffusion、ComfyUI、Hunyuan3D、TripoSR、AI元宇宙、AGI时代开源游戏。
