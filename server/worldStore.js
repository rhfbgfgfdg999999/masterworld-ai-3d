import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

function createDefaultWorlds() {
  return {
    'azure-valley': {
      id: 'azure-valley',
      name: '晴空晨谷',
      subtitle: 'MasterWorld · 掌握世界 · 蓝天白云 · 青山碧水',
      theme: 'valley',
      skyTop: '#2478d8',
      skyHorizon: '#b9e5ff',
      fogColor: '#bfe3fa',
      groundColor: '#5ea852',
      waterColor: '#2ea8e6',
      ambientLight: '#e8f5ff',
      sunColor: '#fff6de',
      spawn: { x: 0, y: 0, z: 22 },
      portals: [
        {
          id: 'p-to-cyber',
          label: '前往 · 赛博霓虹街区',
          targetWorldId: 'cyber-neon',
          remoteUrl: null,
          color: '#ff2a85',
          position: { x: -18, y: 0, z: -16 },
        },
        {
          id: 'p-to-sky',
          label: '前往 · 浮空云端圣殿',
          targetWorldId: 'sky-sanctum',
          remoteUrl: null,
          color: '#ffb703',
          position: { x: 18, y: 0, z: -16 },
        },
      ],
      entities: [
        {
          id: 'seed-game-shooter',
          type: 'minigame',
          prompt: '湖畔全息飞靶联机赛',
          engine: 'OmniRealm Game Forge',
          authorId: 'OMNI_SYSTEM',
          authorName: '掌握世界创世官',
          position: { x: 12, y: 0, z: 8 },
          rotationY: -0.6,
          scale: 1,
          price: 0,
          likes: 18,
          multiplayerEnabled: true,
          createdAt: Date.now() - 3600000,
          minigame: {
            gameType: 'shooter',
            gameTypeLabel: '全息靶场射击',
            title: '湖畔全息飞靶联机赛',
            difficulty: 'normal',
            duration: 35,
            rewardBase: 90,
            themeColor: '#00a8e8',
            accentColor: '#ff4d8d',
            targetCount: 10,
            arenaRadius: 16,
          },
          leaderboard: [
            { playerName: '云游者', score: 940 },
            { playerName: '星织', score: 860 },
          ],
        },
        {
          id: 'seed-interactive-bounce',
          type: 'model3d',
          prompt: '风铃弹射云梯（踩踏/按E飞天）',
          engine: 'OmniRealm Script Forge',
          authorId: 'OMNI_SYSTEM',
          authorName: '掌握世界创世官',
          position: { x: -11, y: 0, z: 8 },
          rotationY: 0.4,
          scale: 1.1,
          price: 0,
          likes: 14,
          multiplayerEnabled: true,
          scriptMeta: {
            runtime: 'world3d',
            template: 'jumppad',
            summary: '互动弹射装置：按 E 或靠近可将你弹射至晴空观景，全服同步触发光环',
          },
          sharedState: { launches: 0, color: '#38bdf8' },
          blueprint: {
            archetype: 'crystal',
            scale: 1.15,
            animation: { rotateY: 0.5, bob: 0.25, pulse: true },
            parts: [
              { shape: 'cylinder', pos: [0, 0.28, 0], rot: [0, 0, 0], size: [1.8, 0.55, 2.0], color: '#f1f5f9', metalness: 0.3, roughness: 0.35, emissive: '#000000', emissiveIntensity: 0, opacity: 1 },
              { shape: 'torus', pos: [0, 0.72, 0], rot: [1.57, 0, 0], size: [1.5, 0.14, 1.5], color: '#00b4d8', metalness: 0.4, roughness: 0.2, emissive: '#38bdf8', emissiveIntensity: 1.1, opacity: 1 },
              { shape: 'octahedron', pos: [0, 2.2, 0], rot: [0, 0, 0], size: [0.85, 1.45, 0.85], color: '#38bdf8', metalness: 0.2, roughness: 0.15, emissive: '#0ea5e9', emissiveIntensity: 0.75, opacity: 0.9 },
            ],
          },
          createdAt: Date.now() - 3500000,
        },
        {
          id: 'seed-starter-supercar',
          type: 'model3d',
          prompt: '晴空流光超跑（按F直接开走）',
          engine: 'OmniRealm Procedural 3D',
          authorId: 'OMNI_SYSTEM',
          authorName: '掌握世界创世官',
          position: { x: 6.5, y: 0, z: 14 },
          rotationY: -0.45,
          scale: 1,
          price: 0,
          likes: 26,
          multiplayerEnabled: true,
          usable: { kind: 'drive', label: '驾驶载具', maxSpeed: 30, boostSpeed: 46, seatOffset: [0, 0.85, -0.1] },
          blueprint: {
            archetype: 'car',
            scale: 1,
            animation: { rotateY: 0, bob: 0, pulse: false },
            parts: [
              { shape: 'box', pos: [0, 0.72, 0], rot: [0, 0, 0], size: [2.15, 0.62, 4.55], color: '#0ea5e9', metalness: 0.85, roughness: 0.16, emissive: '#0284c7', emissiveIntensity: 0.15, opacity: 1 },
              { shape: 'box', pos: [0, 1.28, -0.2], rot: [0, 0, 0], size: [1.75, 0.54, 2.15], color: '#17253d', metalness: 0.9, roughness: 0.08, emissive: '#000000', emissiveIntensity: 0, opacity: 0.82 },
              { shape: 'box', pos: [0, 0.72, 2.3], rot: [0, 0, 0], size: [1.9, 0.14, 0.08], color: '#ffffff', metalness: 0.2, roughness: 0.2, emissive: '#e0f2fe', emissiveIntensity: 1.5, opacity: 1 },
              { shape: 'box', pos: [0, 0.78, -2.3], rot: [0, 0, 0], size: [1.95, 0.14, 0.08], color: '#ff2244', metalness: 0.2, roughness: 0.2, emissive: '#ff1133', emissiveIntensity: 1.5, opacity: 1 },
              { shape: 'box', pos: [0, 1.22, -2.1], rot: [0, 0, 0], size: [2.15, 0.1, 0.36], color: '#ffd166', metalness: 0.85, roughness: 0.15, emissive: '#000000', emissiveIntensity: 0, opacity: 1 },
              { shape: 'cylinder', pos: [-1.08, 0.42, 1.35], rot: [0, 0, 1.5708], size: [0.42, 0.32, 0.42], color: '#1e222b', metalness: 0.2, roughness: 0.8, emissive: '#000000', emissiveIntensity: 0, opacity: 1 },
              { shape: 'cylinder', pos: [1.08, 0.42, 1.35], rot: [0, 0, 1.5708], size: [0.42, 0.32, 0.42], color: '#1e222b', metalness: 0.2, roughness: 0.8, emissive: '#000000', emissiveIntensity: 0, opacity: 1 },
              { shape: 'cylinder', pos: [-1.08, 0.42, -1.35], rot: [0, 0, 1.5708], size: [0.42, 0.32, 0.42], color: '#1e222b', metalness: 0.2, roughness: 0.8, emissive: '#000000', emissiveIntensity: 0, opacity: 1 },
              { shape: 'cylinder', pos: [1.08, 0.42, -1.35], rot: [0, 0, 1.5708], size: [0.42, 0.32, 0.42], color: '#1e222b', metalness: 0.2, roughness: 0.8, emissive: '#000000', emissiveIntensity: 0, opacity: 1 },
            ],
          },
          createdAt: Date.now() - 3400000,
        },
      ],
    },
    'cyber-neon': {
      id: 'cyber-neon',
      name: '赛博霓虹街区',
      subtitle: 'Neo-Shibuya 2099 · 霓虹不夜城',
      theme: 'cyber',
      skyTop: '#060312',
      skyHorizon: '#2b0a3d',
      fogColor: '#140826',
      groundColor: '#0c0b16',
      waterColor: '#ff2a85',
      ambientLight: '#b388ff',
      sunColor: '#ff5ea8',
      spawn: { x: 0, y: 0, z: 16 },
      portals: [
        {
          id: 'p-cyber-to-valley',
          label: '返回 · 万象晨谷（蓝天山水）',
          targetWorldId: 'azure-valley',
          remoteUrl: null,
          color: '#38bdf8',
          position: { x: -14, y: 0, z: 14 },
        },
        {
          id: 'p-cyber-to-sky',
          label: '前往 · 浮空云端圣殿',
          targetWorldId: 'sky-sanctum',
          remoteUrl: null,
          color: '#ffd166',
          position: { x: 14, y: 0, z: 14 },
        },
      ],
      entities: [
        {
          id: 'seed-game-collector',
          type: 'minigame',
          prompt: '霓虹能量球多人竞速',
          engine: 'OmniRealm Game Forge',
          authorId: 'OMNI_SYSTEM',
          authorName: '赛博领主',
          position: { x: 0, y: 0, z: -6 },
          rotationY: 0,
          scale: 1,
          price: 0,
          likes: 11,
          multiplayerEnabled: true,
          createdAt: Date.now() - 2400000,
          minigame: {
            gameType: 'collector',
            gameTypeLabel: '光环能量竞速',
            title: '霓虹能量球多人竞速',
            difficulty: 'normal',
            duration: 35,
            rewardBase: 95,
            themeColor: '#ff2a85',
            accentColor: '#00f0ff',
            targetCount: 12,
            arenaRadius: 18,
          },
          leaderboard: [{ playerName: '夜行者', score: 810 }],
        },
      ],
    },
    'sky-sanctum': {
      id: 'sky-sanctum',
      name: '浮空云端圣殿',
      subtitle: 'Aether Sanctum · 晴空浮岛',
      theme: 'sky',
      skyTop: '#2472c8',
      skyHorizon: '#ffe4b5',
      fogColor: '#b7d7f5',
      groundColor: '#6fa86d',
      waterColor: '#38bdf8',
      ambientLight: '#fff4de',
      sunColor: '#ffd166',
      spawn: { x: 0, y: 0, z: 16 },
      portals: [
        {
          id: 'p-sky-to-valley',
          label: '返回 · 万象晨谷（蓝天山水）',
          targetWorldId: 'azure-valley',
          remoteUrl: null,
          color: '#38bdf8',
          position: { x: -14, y: 0, z: 14 },
        },
        {
          id: 'p-sky-to-cyber',
          label: '前往 · 赛博霓虹街区',
          targetWorldId: 'cyber-neon',
          remoteUrl: null,
          color: '#ff2a85',
          position: { x: 14, y: 0, z: 14 },
        },
      ],
      entities: [
        {
          id: 'seed-game-parkour',
          type: 'minigame',
          prompt: '云端黄金浮岛跑酷',
          engine: 'OmniRealm Game Forge',
          authorId: 'OMNI_SYSTEM',
          authorName: '云端守望者',
          position: { x: 0, y: 0, z: -8 },
          rotationY: 0,
          scale: 1,
          price: 0,
          likes: 16,
          multiplayerEnabled: true,
          createdAt: Date.now() - 1800000,
          minigame: {
            gameType: 'parkour',
            gameTypeLabel: '浮空云端跑酷',
            title: '云端黄金浮岛跑酷',
            difficulty: 'normal',
            duration: 45,
            rewardBase: 110,
            themeColor: '#ffb703',
            accentColor: '#00c49a',
            targetCount: 9,
            arenaRadius: 14,
          },
          leaderboard: [{ playerName: '风之翼', score: 1180 }],
        },
      ],
    },
  };
}

const THEME_PRESETS = {
  valley: { skyTop: '#2478d8', skyHorizon: '#b9e5ff', fogColor: '#bfe3fa', groundColor: '#5ea852', waterColor: '#2ea8e6', ambientLight: '#e8f5ff', sunColor: '#fff6de' },
  sky: { skyTop: '#2472c8', skyHorizon: '#ffe4b5', fogColor: '#b7d7f5', groundColor: '#6fa86d', waterColor: '#38bdf8', ambientLight: '#fff4de', sunColor: '#ffd166' },
  cyber: { skyTop: '#060312', skyHorizon: '#2b0a3d', fogColor: '#140826', groundColor: '#0c0b16', waterColor: '#ff2a85', ambientLight: '#b388ff', sunColor: '#ff5ea8' },
  forest: { skyTop: '#2c82c9', skyHorizon: '#c5f2e6', fogColor: '#c3e8de', groundColor: '#4a9b5b', waterColor: '#2bb3c0', ambientLight: '#e6fff4', sunColor: '#fff7d1' },
  mars: { skyTop: '#4a1b17', skyHorizon: '#f29e6d', fogColor: '#c26c4b', groundColor: '#9e472d', waterColor: '#ff7b47', ambientLight: '#ffd2b8', sunColor: '#ffb570' },
};

export class WorldStore {
  constructor({ dataDir, port }) {
    this.dataDir = dataDir;
    this.filePath = path.join(dataDir, `worlds-${port}.json`);
    this.homesteadsPath = path.join(dataDir, `homesteads-${port}.json`);
    this.federationPath = path.join(dataDir, `federation-${port}.json`);
    this.worlds = {};
    this.homesteads = {}; // playerId -> { playerId, ownerName, plotNumber, worldId, x, z, radius, color, createdAt }
    this.federation = {
      isOpen: true,
      peers: {}, // normalizedUrl -> { url, nodeName, isOpen, onlineTotal, worldsCount, lastSeen }
    };
    this._load();
  }

  _load() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        if (raw && Object.keys(raw).length > 0 && raw['azure-valley']) {
          this.worlds = raw;
        } else {
          this.worlds = createDefaultWorlds();
          this._saveWorlds();
        }
      } catch {
        this.worlds = createDefaultWorlds();
        this._saveWorlds();
      }
    } else {
      this.worlds = createDefaultWorlds();
      this._saveWorlds();
    }

    if (fs.existsSync(this.homesteadsPath)) {
      try {
        this.homesteads = JSON.parse(fs.readFileSync(this.homesteadsPath, 'utf8')) || {};
      } catch {
        this.homesteads = {};
      }
    }

    if (fs.existsSync(this.federationPath)) {
      try {
        const fed = JSON.parse(fs.readFileSync(this.federationPath, 'utf8'));
        if (fed && typeof fed === 'object') {
          this.federation.isOpen = fed.isOpen !== false;
          this.federation.peers = fed.peers || {};
        }
      } catch {
        // ignore
      }
    }
  }

  _saveWorlds() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.worlds, null, 2), 'utf8');
  }

  _saveHomesteads() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.writeFileSync(this.homesteadsPath, JSON.stringify(this.homesteads, null, 2), 'utf8');
  }

  _saveFederation() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.writeFileSync(this.federationPath, JSON.stringify(this.federation, null, 2), 'utf8');
  }

  // ==================== Server Open / Close & Peer Federation ====================

  isServerOpen() {
    return this.federation.isOpen !== false;
  }

  setServerOpen(isOpen) {
    this.federation.isOpen = Boolean(isOpen);
    this._saveFederation();
    return this.federation.isOpen;
  }

  upsertPeer(url, info = {}) {
    const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
    if (!cleanUrl) return null;
    const prev = this.federation.peers[cleanUrl] || {};
    this.federation.peers[cleanUrl] = {
      url: cleanUrl,
      nodeName: info.nodeName || prev.nodeName || cleanUrl,
      isOpen: info.isOpen !== undefined ? Boolean(info.isOpen) : (prev.isOpen ?? true),
      onlineTotal: info.onlineTotal ?? prev.onlineTotal ?? 0,
      worldsCount: info.worldsCount ?? prev.worldsCount ?? 1,
      status: info.status || 'online',
      lastSeen: Date.now(),
    };
    this._saveFederation();
    return this.federation.peers[cleanUrl];
  }

  removePeer(url) {
    const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
    if (this.federation.peers[cleanUrl]) {
      delete this.federation.peers[cleanUrl];
      this._saveFederation();
      return true;
    }
    return false;
  }

  listPeers() {
    return Object.values(this.federation.peers).sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
  }

  // ==================== Random Numbered Player Homesteads ====================

  ensureHomestead(playerId, ownerName = '旅者', color = '#38bdf8') {
    if (this.homesteads[playerId]) {
      const h = this.homesteads[playerId];
      if (ownerName && h.ownerName !== ownerName) {
        h.ownerName = ownerName;
        this._saveHomesteads();
      }
      if (color && h.color !== color) {
        h.color = color;
        this._saveHomesteads();
      }
      return h;
    }

    // Generate a unique random plot number (1000 ~ 9999)
    const usedNums = new Set(Object.values(this.homesteads).map((h) => h.plotNumber));
    let plotNumber = 1000 + Math.floor(Math.random() * 9000);
    while (usedNums.has(plotNumber)) {
      plotNumber = 1000 + Math.floor(Math.random() * 9000);
    }

    // Place homestead on a scenic sunny ring around the lake/plaza without overlapping other plots
    const existing = Object.values(this.homesteads);
    let x = 0;
    let z = 0;
    for (let attempt = 0; attempt < 40; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 34 + Math.random() * 44; // scenic meadow band between plaza and mountains
      const candX = Math.round(Math.cos(angle) * dist);
      const candZ = Math.round(Math.sin(angle) * dist);
      // Avoid lake zone on the east-south quadrant (center ~ (28, -4), r ~ 15)
      if (Math.hypot(candX - 30, candZ + 6) < 20) continue;
      const tooClose = existing.some((p) => Math.hypot(p.x - candX, p.z - candZ) < 19);
      if (!tooClose) {
        x = candX;
        z = candZ;
        break;
      }
    }
    if (x === 0 && z === 0) {
      const idx = existing.length;
      const a = (idx * 2.39996) % (Math.PI * 2);
      const r = 42 + Math.floor(idx / 8) * 18;
      x = Math.round(Math.cos(a) * r);
      z = Math.round(Math.sin(a) * r);
    }

    const homestead = {
      playerId,
      ownerName,
      plotNumber,
      worldId: 'azure-valley',
      x,
      z,
      radius: 8.5,
      color,
      createdAt: Date.now(),
    };
    this.homesteads[playerId] = homestead;
    this._saveHomesteads();
    return homestead;
  }

  getWorldHomesteads(worldId) {
    return Object.values(this.homesteads).filter((h) => h.worldId === worldId);
  }

  // ==================== Unrestricted Worlds & Entities ====================

  listWorlds(onlineCounts = {}) {
    return Object.values(this.worlds).map((w) => ({
      id: w.id,
      name: w.name,
      subtitle: w.subtitle,
      theme: w.theme,
      entityCount: w.entities.length,
      portalCount: w.portals.length,
      onlineCount: onlineCounts[w.id] || 0,
    }));
  }

  getWorld(worldId) {
    return this.worlds[worldId] || this.worlds['azure-valley'] || Object.values(this.worlds)[0];
  }

  createWorld({ name, subtitle, theme = 'valley', creatorName = '创世者' }) {
    const id = `world-${crypto.randomBytes(3).toString('hex')}`;
    const preset = THEME_PRESETS[theme] || THEME_PRESETS.valley;
    const world = {
      id,
      name: String(name || '自定义万象世界').slice(0, 28),
      subtitle: String(subtitle || `由 ${creatorName} 创造的自由世界`).slice(0, 48),
      theme,
      ...preset,
      spawn: { x: 0, y: 0, z: 18 },
      portals: [
        {
          id: `p-back-${id}`,
          label: '返回 · 万象晨谷（主世界）',
          targetWorldId: 'azure-valley',
          remoteUrl: null,
          color: '#38bdf8',
          position: { x: 0, y: 0, z: -18 },
        },
      ],
      entities: [],
    };
    this.worlds[id] = world;

    const hub = this.worlds['azure-valley'];
    if (hub) {
      const idx = hub.portals.length;
      const angle = ((idx % 10) / 10) * Math.PI * 2 + 0.5;
      hub.portals.push({
        id: `p-to-${id}`,
        label: `前往 · ${world.name}`,
        targetWorldId: id,
        remoteUrl: null,
        color: preset.waterColor || '#38bdf8',
        position: {
          x: Math.round(Math.cos(angle) * 24),
          y: 0,
          z: Math.round(Math.sin(angle) * 24),
        },
      });
    }

    this._saveWorlds();
    return world;
  }

  addPortal(worldId, { label, targetWorldId = 'azure-valley', remoteUrl = null, color = '#00d4ff', position }) {
    const world = this.worlds[worldId];
    if (!world) return null;
    const portal = {
      id: `p-${crypto.randomBytes(4).toString('hex')}`,
      label: String(label || (remoteUrl ? `跨服传送 · ${remoteUrl}` : `前往 · ${targetWorldId}`)).slice(0, 38),
      targetWorldId,
      remoteUrl: remoteUrl ? remoteUrl.replace(/\/+$/, '') : null,
      color,
      position: position || { x: (world.portals.length - 1) * 7, y: 0, z: -20 },
    };
    world.portals.push(portal);
    this._saveWorlds();
    return portal;
  }

  // Unrestricted entity hosting — NO hard cap truncation!
  addEntity(worldId, entity) {
    const world = this.worlds[worldId];
    if (!world) return null;
    world.entities.push(entity);
    this._saveWorlds();
    return entity;
  }

  getEntity(worldId, entityId) {
    const world = this.worlds[worldId];
    if (!world) return null;
    return world.entities.find((e) => e.id === entityId) || null;
  }

  updateEntity(worldId, entityId, patch) {
    const entity = this.getEntity(worldId, entityId);
    if (!entity) return null;
    Object.assign(entity, patch);
    this._saveWorlds();
    return entity;
  }

  patchEntitySharedState(worldId, entityId, statePatch) {
    const entity = this.getEntity(worldId, entityId);
    if (!entity) return null;
    if (!entity.sharedState || typeof entity.sharedState !== 'object') {
      entity.sharedState = {};
    }
    Object.assign(entity.sharedState, statePatch);
    this._saveWorlds();
    return entity;
  }

  removeEntity(worldId, entityId) {
    const world = this.worlds[worldId];
    if (!world) return false;
    const before = world.entities.length;
    world.entities = world.entities.filter((e) => e.id !== entityId);
    if (world.entities.length !== before) {
      this._saveWorlds();
      return true;
    }
    return false;
  }

  likeEntity(worldId, entityId) {
    const entity = this.getEntity(worldId, entityId);
    if (!entity) return null;
    entity.likes = (entity.likes || 0) + 1;
    this._saveWorlds();
    return entity;
  }

  recordMinigameScore(worldId, entityId, playerName, score) {
    const entity = this.getEntity(worldId, entityId);
    if (!entity) return null;
    if (!Array.isArray(entity.leaderboard)) entity.leaderboard = [];
    entity.leaderboard.push({ playerName, score: Math.round(score), at: Date.now() });
    entity.leaderboard.sort((a, b) => b.score - a.score);
    entity.leaderboard = entity.leaderboard.slice(0, 12);
    this._saveWorlds();
    return entity.leaderboard;
  }
}
