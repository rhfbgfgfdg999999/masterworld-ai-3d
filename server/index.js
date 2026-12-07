import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { FederationLedger } from './ledger.js';
import { WorldStore } from './worldStore.js';
import { HybridAIEngine, buildArcadeHtmlCartridge } from './aiEngine.js';
import { ScriptCodeStore } from './scriptStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
      args[key] = val;
    }
  }
  return args;
}

const cli = parseArgs(process.argv);
const PORT = Number(cli.port || process.env.PORT || 3280);
const NODE_NAME = cli['node-name'] || process.env.NODE_NAME || `掌握世界主节点 #${PORT}`;
const LEDGER_URL = cli['ledger-url'] || process.env.LEDGER_URL || '';
const DATA_DIR = path.join(ROOT_DIR, 'data');
const ASSETS_DIR = path.join(DATA_DIR, 'assets');

fs.mkdirSync(ASSETS_DIR, { recursive: true });

const ledger = new FederationLedger({
  dataDir: DATA_DIR,
  port: PORT,
  nodeName: NODE_NAME,
  ledgerUrl: LEDGER_URL,
});

const worldStore = new WorldStore({ dataDir: DATA_DIR, port: PORT });
const aiEngine = new HybridAIEngine({ dataDir: DATA_DIR, assetsDir: ASSETS_DIR, port: PORT });
const scriptStore = new ScriptCodeStore({ dataDir: DATA_DIR, port: PORT });

const app = express();
// Unrestricted large payload support so server bears all 3D models, images & game code
app.use(express.json({ limit: '100mb' }));

// CORS for server-to-server mesh & cross-node browser federation
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use('/', express.static(path.join(ROOT_DIR, 'client'), {
  etag: false,
  lastModified: false,
  setHeaders: (res) => res.setHeader('Cache-Control', 'no-store'),
}));
app.use('/vendor/three', express.static(path.join(ROOT_DIR, 'node_modules', 'three')));
app.use('/assets', express.static(ASSETS_DIR));
app.use('/scripts', express.static(scriptStore.getDirectory()));

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) ips.push(net.address);
    }
  }
  return ips;
}

function getSelfBaseUrl() {
  return `http://127.0.0.1:${PORT}`;
}

// Active WebSocket sessions: ws -> session
const sessions = new Map();

// Universal Multiplayer Rooms: entityId -> { entityId, worldId, title, members: Map(playerId -> {playerId, name, score, ready, joinedAt}), sharedState: {} }
const mpRooms = new Map();

function getOnlineCountsByWorld() {
  const counts = {};
  for (const s of sessions.values()) {
    counts[s.worldId] = (counts[s.worldId] || 0) + 1;
  }
  return counts;
}

function getWorldPlayers(worldId) {
  const list = [];
  for (const s of sessions.values()) {
    if (s.worldId === worldId) {
      list.push({
        playerId: s.playerId,
        name: s.name,
        avatarColor: s.avatarColor,
        position: s.position,
        rotationY: s.rotationY,
        action: s.action,
        homesteadNumber: s.homesteadNumber,
      });
    }
  }
  return list;
}

function serializeRoom(room) {
  return {
    entityId: room.entityId,
    worldId: room.worldId,
    title: room.title,
    members: [...room.members.values()].sort((a, b) => (b.score || 0) - (a.score || 0)),
    sharedState: room.sharedState,
  };
}

function getActiveRoomsForWorld(worldId) {
  const out = [];
  for (const room of mpRooms.values()) {
    if (room.worldId === worldId && room.members.size > 0) {
      out.push(serializeRoom(room));
    }
  }
  return out;
}

function sendJson(ws, payload) {
  if (ws.readyState === 1) ws.send(JSON.stringify(payload));
}

function broadcastWorld(worldId, payload, excludeWs = null) {
  const raw = JSON.stringify(payload);
  for (const [clientWs, s] of sessions.entries()) {
    if (clientWs !== excludeWs && s.worldId === worldId && clientWs.readyState === 1) {
      clientWs.send(raw);
    }
  }
}

function broadcastRoom(room, payload) {
  const raw = JSON.stringify(payload);
  for (const [clientWs, s] of sessions.entries()) {
    if (room.members.has(s.playerId) && clientWs.readyState === 1) {
      clientWs.send(raw);
    }
  }
}

function broadcastAll(payload) {
  const raw = JSON.stringify(payload);
  for (const clientWs of sessions.keys()) {
    if (clientWs.readyState === 1) clientWs.send(raw);
  }
}

function getNodeInfoPayload() {
  const lanIps = getLanAddresses();
  return {
    brand: 'MasterWorld · 掌握世界',
    nodeName: NODE_NAME,
    port: PORT,
    isOpen: worldStore.isServerOpen(),
    lanUrls: lanIps.map((ip) => `http://${ip}:${PORT}`),
    localUrl: getSelfBaseUrl(),
    ledgerMode: ledger.isFederatedChild() ? 'federated-client' : 'primary-bank',
    ledgerUrl: ledger.remoteLedgerUrl || getSelfBaseUrl(),
    onlineTotal: sessions.size,
    worldsCount: Object.keys(worldStore.worlds).length,
    worlds: worldStore.listWorlds(getOnlineCountsByWorld()),
    peers: worldStore.listPeers(),
  };
}

// ==================== REST APIs: Node, Open/Close & Federation Mesh ====================

app.get('/api/node/info', (_req, res) => {
  res.json(getNodeInfoPayload());
});

// Toggle server Open / Closed access state
app.post('/api/server/status', (req, res) => {
  const isOpen = worldStore.setServerOpen(Boolean(req.body?.isOpen));
  broadcastAll({ type: 'server_status_changed', isOpen });
  res.json({ ok: true, isOpen });
});

// Server-to-Server Federation Handshake (allows chaining servers together)
app.post('/api/federation/handshake', (req, res) => {
  const { url, nodeName, isOpen, onlineTotal, worldsCount, peers } = req.body || {};
  if (url && url.replace(/\/+$/, '') !== getSelfBaseUrl()) {
    worldStore.upsertPeer(url, { nodeName, isOpen, onlineTotal, worldsCount, status: 'online' });
  }
  // Transitive mesh discovery: also learn secondary chained servers!
  if (Array.isArray(peers)) {
    for (const p of peers) {
      if (p?.url && p.url.replace(/\/+$/, '') !== getSelfBaseUrl()) {
        worldStore.upsertPeer(p.url, p);
      }
    }
  }
  res.json({ ok: true, node: getNodeInfoPayload() });
});

// Link this server to another server URL & perform mutual handshake
app.post('/api/federation/link', async (req, res) => {
  const targetUrl = String(req.body?.url || '').trim().replace(/\/+$/, '');
  if (!targetUrl) return res.status(400).json({ ok: false, error: '请输入目标服务器 URL' });
  if (targetUrl === getSelfBaseUrl()) return res.status(400).json({ ok: false, error: '不能串联自身节点' });

  try {
    const r = await fetch(`${targetUrl}/api/federation/handshake`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: getSelfBaseUrl(),
        nodeName: NODE_NAME,
        isOpen: worldStore.isServerOpen(),
        onlineTotal: sessions.size,
        worldsCount: Object.keys(worldStore.worlds).length,
        peers: worldStore.listPeers(),
      }),
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    const peerNode = data.node || {};
    const saved = worldStore.upsertPeer(targetUrl, {
      nodeName: peerNode.nodeName || targetUrl,
      isOpen: peerNode.isOpen !== false,
      onlineTotal: peerNode.onlineTotal || 0,
      worldsCount: peerNode.worldsCount || 1,
      status: 'online',
    });
    // Also discover secondary peers from the remote server!
    if (Array.isArray(peerNode.peers)) {
      for (const sp of peerNode.peers) {
        if (sp?.url && sp.url.replace(/\/+$/, '') !== getSelfBaseUrl()) {
          worldStore.upsertPeer(sp.url, sp);
        }
      }
    }
    broadcastAll({ type: 'peers_updated', peers: worldStore.listPeers() });
    res.json({ ok: true, peer: saved, peers: worldStore.listPeers() });
  } catch (err) {
    res.status(502).json({ ok: false, error: `无法串联到目标服务器 (${targetUrl})：${err.message}` });
  }
});

// Live refresh status of all chained servers
app.get('/api/federation/peers', async (_req, res) => {
  const peers = worldStore.listPeers();
  await Promise.all(
    peers.map(async (p) => {
      try {
        const r = await fetch(`${p.url}/api/node/info`, { signal: AbortSignal.timeout(2200) });
        if (r.ok) {
          const info = await r.json();
          worldStore.upsertPeer(p.url, {
            nodeName: info.nodeName,
            isOpen: info.isOpen,
            onlineTotal: info.onlineTotal,
            worldsCount: info.worldsCount,
            status: 'online',
          });
        } else {
          worldStore.upsertPeer(p.url, { status: 'offline' });
        }
      } catch {
        worldStore.upsertPeer(p.url, { status: 'offline' });
      }
    })
  );
  res.json({ ok: true, peers: worldStore.listPeers() });
});

app.delete('/api/federation/peers', (req, res) => {
  const url = String(req.query.url || req.body?.url || '').trim();
  worldStore.removePeer(url);
  broadcastAll({ type: 'peers_updated', peers: worldStore.listPeers() });
  res.json({ ok: true, peers: worldStore.listPeers() });
});

// ==================== Worlds, Portals, Assets & Code Hosting ====================

app.get('/api/worlds', (_req, res) => {
  res.json({ worlds: worldStore.listWorlds(getOnlineCountsByWorld()) });
});

app.post('/api/worlds', (req, res) => {
  const { name, subtitle, theme, creatorName } = req.body || {};
  const world = worldStore.createWorld({ name, subtitle, theme, creatorName });
  broadcastAll({ type: 'worlds_updated', worlds: worldStore.listWorlds(getOnlineCountsByWorld()) });
  const hub = worldStore.getWorld('azure-valley');
  if (hub) broadcastWorld('azure-valley', { type: 'portals_updated', portals: hub.portals });
  res.json({ ok: true, world });
});

app.post('/api/worlds/:worldId/portals', (req, res) => {
  const { worldId } = req.params;
  const { label, targetWorldId, remoteUrl, color, position } = req.body || {};
  const portal = worldStore.addPortal(worldId, { label, targetWorldId, remoteUrl, color, position });
  if (!portal) return res.status(404).json({ ok: false, error: '世界不存在' });
  const world = worldStore.getWorld(worldId);
  broadcastWorld(worldId, { type: 'portals_updated', portals: world.portals });
  res.json({ ok: true, portal });
});

// Unrestricted asset upload: supports .glb 3D models AND .png/.jpg/.webp/.gif images!
app.post('/api/upload/asset', async (req, res) => {
  try {
    const { worldId, playerId, playerName, prompt, fileName, kind, base64, position, rotationY } = req.body || {};
    if (!base64 || !worldId || !playerId) {
      return res.status(400).json({ ok: false, error: '缺少必要参数' });
    }
    const buf = Buffer.from(base64, 'base64');
    if (buf.length < 32 || buf.length > 80 * 1024 * 1024) {
      return res.status(400).json({ ok: false, error: '文件大小需在 32B ~ 80MB 之间' });
    }

    const isImage = kind === 'image' || /\.(png|jpe?g|webp|gif|svg)$/i.test(fileName || '');
    const cost = isImage ? 15 : 20;
    const chargeRes = await ledger.charge(playerId, cost, `上传自由资产: ${prompt || fileName}`, worldId);
    if (!chargeRes.ok) return res.status(400).json(chargeRes);

    const extMatch = String(fileName || '').match(/\.(glb|gltf|png|jpe?g|webp|gif|svg)$/i);
    const ext = extMatch ? extMatch[1].toLowerCase() : (isImage ? 'png' : 'glb');
    const safeName = `upload-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(ASSETS_DIR, safeName), buf);

    const entity = isImage
      ? {
          id: scriptStore.generateId('img'),
          type: 'image',
          prompt: (prompt || fileName || '自定义图片').slice(0, 48),
          engine: 'Server Hosted Image',
          imageUrl: `/assets/${safeName}`,
          frameColor: '#38bdf8',
          scale: 1,
          price: 0,
          multiplayerEnabled: false,
          authorId: playerId,
          authorName: playerName || '旅者',
          position: position || { x: 0, y: 0, z: 0 },
          rotationY: rotationY || 0,
          likes: 0,
          createdAt: Date.now(),
        }
      : {
          id: scriptStore.generateId('glb'),
          type: 'glb',
          prompt: (prompt || fileName || '自定义 3D 模型').slice(0, 48),
          engine: 'Server Hosted 3D GLB',
          glbUrl: `/assets/${safeName}`,
          scale: 1,
          price: 0,
          multiplayerEnabled: false,
          authorId: playerId,
          authorName: playerName || '旅者',
          position: position || { x: 0, y: 0, z: 0 },
          rotationY: rotationY || 0,
          likes: 0,
          createdAt: Date.now(),
        };

    worldStore.addEntity(worldId, entity);
    broadcastWorld(worldId, { type: 'entity_spawn', entity });
    res.json({ ok: true, entity, balance: chargeRes.balance });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Read or save server-hosted interactive / game code for ANY entity!
app.get('/api/entities/:worldId/:entityId/code', (req, res) => {
  const entity = worldStore.getEntity(req.params.worldId, req.params.entityId);
  if (!entity) return res.status(404).json({ ok: false, error: '实体不存在' });
  const runtime = entity.scriptMeta?.runtime || (entity.minigame?.gameType === 'arcade' ? 'arcade-html' : 'world3d');
  const code = scriptStore.readScript(entity.id, runtime);
  res.json({ ok: true, entityId: entity.id, runtime, code, sharedState: entity.sharedState || {} });
});

app.post('/api/entities/:worldId/:entityId/code', (req, res) => {
  const { worldId, entityId } = req.params;
  const entity = worldStore.getEntity(worldId, entityId);
  if (!entity) return res.status(404).json({ ok: false, error: '实体不存在' });
  const { runtime = 'world3d', code = '', template = 'custom', summary = '自定义服务端托管交互代码', multiplayerEnabled } = req.body || {};

  const saved = scriptStore.saveScript(entity.id, { runtime, code, sharedState: entity.sharedState || {} });
  const patch = {
    scriptMeta: {
      runtime,
      template,
      summary,
      codeUrl: saved.codeUrl,
      updatedAt: saved.updatedAt,
    },
  };
  if (runtime === 'arcade-html') {
    patch.type = 'minigame';
    patch.multiplayerEnabled = true;
    patch.minigame = {
      ...(entity.minigame || {}),
      gameType: 'arcade',
      gameTypeLabel: '自定义代码街机（联机）',
      title: entity.minigame?.title || entity.prompt,
      rewardBase: entity.minigame?.rewardBase || 95,
      themeColor: '#38bdf8',
      accentColor: '#ff2a85',
    };
  }
  if (typeof multiplayerEnabled === 'boolean') {
    patch.multiplayerEnabled = multiplayerEnabled;
  }

  const updated = worldStore.updateEntity(worldId, entityId, patch);
  broadcastWorld(worldId, { type: 'entity_updated', entity: updated });
  res.json({ ok: true, entity: updated });
});

// AI Config APIs
app.get('/api/ai/config', (_req, res) => res.json({ config: aiEngine.getConfig() }));
app.post('/api/ai/config', (req, res) => res.json({ ok: true, config: aiEngine.updateConfig(req.body || {}) }));
app.post('/api/ai/test', async (_req, res) => res.json({ ok: true, results: await aiEngine.testConnections() }));

// Unified Gold Currency Ledger APIs (万象金币 ◈ OMC)
app.post('/api/ledger/ensure', async (req, res) => {
  const { playerId, name } = req.body || {};
  if (!playerId) return res.status(400).json({ ok: false, error: 'playerId required' });
  res.json({ ok: true, account: await ledger.ensureAccount(playerId, name) });
});
app.get('/api/ledger/account/:playerId', async (req, res) => {
  res.json({ ok: true, account: await ledger.getAccount(req.params.playerId) });
});
app.get('/api/ledger/history/:playerId', async (req, res) => {
  res.json({ ok: true, transactions: await ledger.getHistory(req.params.playerId, Number(req.query.limit || 30)) });
});
app.get('/api/ledger/leaderboard', async (req, res) => {
  res.json({ ok: true, leaderboard: await ledger.getLeaderboard(Number(req.query.limit || 10)) });
});
app.post('/api/ledger/charge', async (req, res) => {
  const { playerId, amount, memo, worldId } = req.body || {};
  res.json(await ledger.charge(playerId, amount, memo, worldId));
});
app.post('/api/ledger/reward', async (req, res) => {
  const { playerId, amount, memo, worldId } = req.body || {};
  res.json(await ledger.reward(playerId, amount, memo, worldId));
});
app.post('/api/ledger/transfer', async (req, res) => {
  const { fromId, toId, amount, memo, worldId } = req.body || {};
  res.json(await ledger.transfer(fromId, toId, amount, memo, worldId));
});

// ==================== WebSocket Multiplayer & Universal Rooms ====================

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 100 * 1024 * 1024 });

const MINT_COSTS = {
  model3d: 20,
  glb: 20,
  image: 15,
  script: 25,
  minigame: 40,
};

function cleanupPlayerRooms(session) {
  for (const [entityId, room] of mpRooms.entries()) {
    if (room.members.has(session.playerId)) {
      room.members.delete(session.playerId);
      const serialized = serializeRoom(room);
      broadcastRoom(room, { type: 'room_update', room: serialized });
      broadcastWorld(room.worldId, { type: 'rooms_list_update', rooms: getActiveRoomsForWorld(room.worldId) });
      if (room.members.size === 0) {
        mpRooms.delete(entityId);
      }
    }
  }
}

wss.on('connection', (ws, req) => {
  const remoteIp = req.socket?.remoteAddress || '';
  const isLocalHost = remoteIp === '127.0.0.1' || remoteIp === '::1' || remoteIp === '::ffff:127.0.0.1';

  ws.on('message', async (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'join') {
      // Respect Server Open / Close gate! (Host localhost can still manage when closed, unless strictly visiting from another node)
      if (!worldStore.isServerOpen() && (!isLocalHost || msg.fromCrossServer)) {
        sendJson(ws, {
          type: 'server_closed_reject',
          nodeName: NODE_NAME,
          message: `服务器「${NODE_NAME}」当前已关闭对外开放，暂不允许进入！`,
        });
        ws.close();
        return;
      }

      const playerId = String(msg.playerId || `p-${crypto.randomBytes(4).toString('hex')}`).slice(0, 36);
      const name = String(msg.name || '创世者').slice(0, 20);
      const avatarColor = String(msg.avatarColor || '#38bdf8').slice(0, 16);
      const world = worldStore.getWorld(msg.worldId || 'azure-valley');
      const account = await ledger.ensureAccount(playerId, name);
      const homestead = worldStore.ensureHomestead(playerId, name, avatarColor);

      const startPos = world.id === homestead.worldId && msg.spawnAtHomestead
        ? { x: homestead.x, y: 0, z: homestead.z + 5 }
        : { ...world.spawn };

      const session = {
        playerId,
        name,
        avatarColor,
        worldId: world.id,
        position: startPos,
        rotationY: Math.PI,
        action: 'idle',
        homesteadNumber: homestead.plotNumber,
      };
      sessions.set(ws, session);

      sendJson(ws, {
        type: 'init',
        playerId,
        account,
        homestead,
        homesteads: worldStore.getWorldHomesteads(world.id),
        world,
        players: getWorldPlayers(world.id),
        worlds: worldStore.listWorlds(getOnlineCountsByWorld()),
        activeRooms: getActiveRoomsForWorld(world.id),
        nodeInfo: getNodeInfoPayload(),
      });

      broadcastWorld(
        world.id,
        {
          type: 'player_joined',
          player: {
            playerId: session.playerId,
            name: session.name,
            avatarColor: session.avatarColor,
            position: session.position,
            rotationY: session.rotationY,
            action: session.action,
            homesteadNumber: session.homesteadNumber,
          },
          homestead,
        },
        ws
      );
      return;
    }

    const session = sessions.get(ws);
    if (!session) return;

    if (msg.type === 'move') {
      if (msg.position && typeof msg.position.x === 'number') {
        session.position = {
          x: Math.max(-50000, Math.min(50000, msg.position.x)),
          y: Math.max(-2, Math.min(300, msg.position.y)),
          z: Math.max(-50000, Math.min(50000, msg.position.z)),
        };
      }
      if (typeof msg.rotationY === 'number') session.rotationY = msg.rotationY;
      if (typeof msg.action === 'string') session.action = msg.action.slice(0, 16);

      broadcastWorld(
        session.worldId,
        {
          type: 'player_moved',
          playerId: session.playerId,
          position: session.position,
          rotationY: session.rotationY,
          action: session.action,
        },
        ws
      );
      return;
    }

    if (msg.type === 'chat') {
      const text = String(msg.text || '').trim().slice(0, 260);
      if (!text) return;
      broadcastWorld(session.worldId, {
        type: 'chat',
        playerId: session.playerId,
        name: session.name,
        text,
        timestamp: Date.now(),
      });
      return;
    }

    if (msg.type === 'switch_world') {
      const targetWorld = worldStore.getWorld(msg.worldId);
      if (!targetWorld) return;
      if (session.worldId === targetWorld.id) return;

      cleanupPlayerRooms(session);
      broadcastWorld(session.worldId, { type: 'player_left', playerId: session.playerId }, ws);

      session.worldId = targetWorld.id;
      session.position = { ...targetWorld.spawn };
      session.rotationY = Math.PI;
      session.action = 'idle';

      const account = await ledger.getAccount(session.playerId, session.name);
      sendJson(ws, {
        type: 'world_switched',
        world: targetWorld,
        homesteads: worldStore.getWorldHomesteads(targetWorld.id),
        players: getWorldPlayers(targetWorld.id),
        worlds: worldStore.listWorlds(getOnlineCountsByWorld()),
        activeRooms: getActiveRoomsForWorld(targetWorld.id),
        account,
      });

      broadcastWorld(
        targetWorld.id,
        {
          type: 'player_joined',
          player: {
            playerId: session.playerId,
            name: session.name,
            avatarColor: session.avatarColor,
            position: session.position,
            rotationY: session.rotationY,
            action: session.action,
            homesteadNumber: session.homesteadNumber,
          },
        },
        ws
      );
      return;
    }

    // Unrestricted AI generation (3D model / image / interactive script / multiplayer game)
    if (msg.type === 'generate') {
      const prompt = String(msg.prompt || '').trim().slice(0, 220);
      const mode = String(msg.mode || 'auto');
      if (!prompt) return;

      const resolvedMode = aiEngine.detectMode(prompt, mode);
      const cost = MINT_COSTS[resolvedMode] || 20;
      const charge = await ledger.charge(session.playerId, cost, `掌握世界生成 (${resolvedMode}): ${prompt.slice(0, 24)}`, session.worldId);
      if (!charge.ok) {
        sendJson(ws, { type: 'toast', level: 'error', message: charge.error });
        return;
      }

      sendJson(ws, { type: 'balance_update', balance: charge.balance });

      const jobId = `job-${crypto.randomBytes(4).toString('hex')}`;
      const pos = msg.position || {
        x: session.position.x + Math.sin(session.rotationY) * 5.5,
        y: 0,
        z: session.position.z + Math.cos(session.rotationY) * 5.5,
      };
      const rotY = typeof msg.rotationY === 'number' ? msg.rotationY : session.rotationY + Math.PI;

      broadcastWorld(session.worldId, {
        type: 'gen_start',
        jobId,
        prompt,
        mode: resolvedMode,
        authorName: session.name,
        position: pos,
      });

      try {
        const result = await aiEngine.generate({ prompt, mode: resolvedMode });
        const entityId = scriptStore.generateId('ent');
        const generatedCode = result.generatedCode;
        delete result.generatedCode;

        let scriptMeta = result.scriptMeta || null;
        if (generatedCode && generatedCode.code) {
          const saved = scriptStore.saveScript(entityId, {
            runtime: generatedCode.runtime,
            code: generatedCode.code,
            sharedState: result.sharedState || {},
          });
          scriptMeta = {
            ...(scriptMeta || {}),
            runtime: generatedCode.runtime,
            codeUrl: saved.codeUrl,
            updatedAt: saved.updatedAt,
          };
        }

        const entity = {
          id: entityId,
          ...result,
          scriptMeta,
          scale: result.scale || 1,
          price: 0,
          multiplayerEnabled: result.multiplayerEnabled ?? (result.type === 'minigame'),
          authorId: session.playerId,
          authorName: session.name,
          position: { x: Number(pos.x) || 0, y: Number(pos.y) || 0, z: Number(pos.z) || 0 },
          rotationY: Number(rotY) || 0,
          likes: 0,
          createdAt: Date.now(),
        };
        worldStore.addEntity(session.worldId, entity);
        broadcastWorld(session.worldId, { type: 'entity_spawn', jobId, entity });
      } catch (err) {
        const refund = await ledger.reward(session.playerId, cost, `生成失败退款: ${prompt.slice(0, 20)}`, session.worldId);
        sendJson(ws, { type: 'balance_update', balance: refund.balance });
        broadcastWorld(session.worldId, { type: 'gen_failed', jobId, error: err.message });
      }
      return;
    }

    // Real-time vehicle driving / flying / boat / mech sync across all players!
    if (msg.type === 'entity_drive_sync') {
      const entity = worldStore.getEntity(session.worldId, msg.entityId);
      if (!entity) return;
      if (msg.position && typeof msg.position.x === 'number') {
        entity.position = {
          x: Math.max(-50000, Math.min(50000, Number(msg.position.x) || 0)),
          y: Math.max(0, Math.min(300, Number(msg.position.y) || 0)),
          z: Math.max(-50000, Math.min(50000, Number(msg.position.z) || 0)),
        };
      }
      if (typeof msg.rotationY === 'number') entity.rotationY = msg.rotationY;
      if (msg.persist) {
        worldStore._saveWorlds();
      }
      broadcastWorld(
        session.worldId,
        {
          type: 'entity_moved',
          entityId: entity.id,
          position: entity.position,
          rotationY: entity.rotationY,
          driverId: msg.driverId || null,
        },
        ws
      );
      return;
    }

    // Unrestricted Entity Transform & Custom Gold Price Update
    if (msg.type === 'entity_transform') {
      const entity = worldStore.getEntity(session.worldId, msg.entityId);
      if (!entity) return;
      const patch = {};
      if (msg.position) {
        patch.position = {
          x: Math.max(-50000, Math.min(50000, Number(msg.position.x) || 0)),
          y: Math.max(0, Math.min(300, Number(msg.position.y) || 0)),
          z: Math.max(-50000, Math.min(50000, Number(msg.position.z) || 0)),
        };
      }
      if (typeof msg.rotationY === 'number') patch.rotationY = msg.rotationY;
      if (typeof msg.scale === 'number') patch.scale = Math.max(0.2, Math.min(8, msg.scale));
      if (typeof msg.price === 'number') patch.price = Math.max(0, Math.min(100000, Math.round(msg.price)));

      const updated = worldStore.updateEntity(session.worldId, entity.id, patch);
      broadcastWorld(session.worldId, { type: 'entity_updated', entity: updated });
      return;
    }

    // One-Click Add Multiplayer Capability to ANY generated entity or game!
    if (msg.type === 'entity_toggle_mp') {
      const entity = worldStore.getEntity(session.worldId, msg.entityId);
      if (!entity) return;
      const enable = msg.enabled !== undefined ? Boolean(msg.enabled) : !entity.multiplayerEnabled;
      const patch = { multiplayerEnabled: enable };
      // If a plain 3D model/image gets multiplayer enabled without a minigame, give it a built-in multiplayer arcade or interactive room!
      if (enable && entity.type !== 'minigame' && !entity.scriptMeta) {
        const code = buildArcadeHtmlCartridge(entity.prompt);
        const saved = scriptStore.saveScript(entity.id, { runtime: 'arcade-html', code, sharedState: {} });
        patch.type = 'minigame';
        patch.scriptMeta = {
          runtime: 'arcade-html',
          template: 'mp-upgrade',
          summary: '已一键升级为全服多人联机互动游戏',
          codeUrl: saved.codeUrl,
          updatedAt: saved.updatedAt,
        };
        patch.minigame = {
          gameType: 'arcade',
          gameTypeLabel: '一键联机街机挑战',
          title: `${entity.prompt.slice(0, 18)} · 联机版`,
          difficulty: 'normal',
          duration: 35,
          rewardBase: 90,
          themeColor: '#38bdf8',
          accentColor: '#ff2a85',
        };
      }
      const updated = worldStore.updateEntity(session.worldId, entity.id, patch);
      broadcastWorld(session.worldId, { type: 'entity_updated', entity: updated });
      broadcastWorld(session.worldId, {
        type: 'toast',
        level: 'success',
        message: enable
          ? `🌐 ${session.name} 为「${updated.prompt.slice(0, 16)}」开启了多人联机模式！所有玩家可直接加入！`
          : `已关闭「${updated.prompt.slice(0, 16)}」的多人联机模式`,
      });
      return;
    }

    // Shared Interactive 3D Script State Sync (all players see doors/elevators/jump pads/colors update live!)
    if (msg.type === 'entity_script_state') {
      const entity = worldStore.patchEntitySharedState(session.worldId, msg.entityId, msg.patch || {});
      if (entity) {
        broadcastWorld(session.worldId, {
          type: 'entity_script_state',
          entityId: entity.id,
          sharedState: entity.sharedState,
          actorName: session.name,
        });
      }
      return;
    }

    // Server-Authoritative Gold Payment for paid interactive objects / creator shops / tickets
    if (msg.type === 'entity_pay') {
      const entity = worldStore.getEntity(session.worldId, msg.entityId);
      if (!entity) return;
      const amount = Math.max(1, Math.round(Number(msg.amount) || entity.price || 15));
      const memo = String(msg.memo || `使用「${entity.prompt.slice(0, 18)}」`).slice(0, 60);

      let res;
      if (entity.authorId && entity.authorId !== 'OMNI_SYSTEM' && entity.authorId !== session.playerId) {
        res = await ledger.transfer(session.playerId, entity.authorId, amount, memo, session.worldId);
        if (res.ok) {
          sendJson(ws, { type: 'balance_update', balance: res.fromBalance });
          for (const [peerWs, peer] of sessions.entries()) {
            if (peer.playerId === entity.authorId) {
              sendJson(peerWs, { type: 'balance_update', balance: res.toBalance });
              sendJson(peerWs, { type: 'toast', level: 'success', message: `💰 ${session.name} 支付了 ${amount} ◈ MWC (${memo})` });
            }
          }
        }
      } else {
        res = await ledger.charge(session.playerId, amount, memo, session.worldId);
        if (res.ok) sendJson(ws, { type: 'balance_update', balance: res.balance });
      }

      sendJson(ws, {
        type: 'entity_pay_result',
        requestId: msg.requestId,
        ok: Boolean(res?.ok),
        error: res?.error,
      });
      return;
    }

    // ==================== Universal Multiplayer Room Protocol ====================

    if (msg.type === 'room_join') {
      const entity = worldStore.getEntity(session.worldId, msg.entityId);
      if (!entity) return;
      cleanupPlayerRooms(session);

      if (!mpRooms.has(entity.id)) {
        mpRooms.set(entity.id, {
          entityId: entity.id,
          worldId: session.worldId,
          title: entity.minigame?.title || entity.prompt,
          members: new Map(),
          sharedState: {},
        });
      }
      const room = mpRooms.get(entity.id);
      room.members.set(session.playerId, {
        playerId: session.playerId,
        name: session.name,
        score: 0,
        joinedAt: Date.now(),
      });

      const serialized = serializeRoom(room);
      broadcastRoom(room, { type: 'room_update', room: serialized });
      broadcastWorld(session.worldId, { type: 'rooms_list_update', rooms: getActiveRoomsForWorld(session.worldId) });

      if (msg.inviteAll) {
        broadcastWorld(
          session.worldId,
          {
            type: 'room_invite',
            entityId: entity.id,
            title: room.title,
            hostName: session.name,
            memberCount: room.members.size,
          },
          ws
        );
      }
      return;
    }

    if (msg.type === 'room_action') {
      const room = mpRooms.get(msg.entityId);
      if (!room) return;
      const member = room.members.get(session.playerId);
      if (member && typeof msg.payload?.score === 'number') {
        member.score = Math.max(0, Math.min(999999, Math.round(msg.payload.score)));
      }
      if (msg.payload?.statePatch && typeof msg.payload.statePatch === 'object') {
        Object.assign(room.sharedState, msg.payload.statePatch);
      }
      broadcastRoom(room, {
        type: 'room_update',
        room: serializeRoom(room),
        lastAction: { playerId: session.playerId, name: session.name, payload: msg.payload },
      });
      return;
    }

    if (msg.type === 'room_leave') {
      cleanupPlayerRooms(session);
      return;
    }

    // Tip / Like creator using authoritative gold (◈ OMC)
    if (msg.type === 'entity_tip') {
      const entity = worldStore.getEntity(session.worldId, msg.entityId);
      if (!entity) return;
      const tipAmount = 25;
      let txOk = true;
      if (entity.authorId && entity.authorId !== 'OMNI_SYSTEM' && entity.authorId !== session.playerId) {
        const res = await ledger.transfer(session.playerId, entity.authorId, tipAmount, `赞赏作品「${entity.prompt.slice(0, 18)}」`, session.worldId);
        if (!res.ok) {
          sendJson(ws, { type: 'toast', level: 'error', message: res.error });
          txOk = false;
        } else {
          sendJson(ws, { type: 'balance_update', balance: res.fromBalance });
          for (const [peerWs, peer] of sessions.entries()) {
            if (peer.playerId === entity.authorId) {
              sendJson(peerWs, { type: 'balance_update', balance: res.toBalance });
              sendJson(peerWs, { type: 'toast', level: 'success', message: `${session.name} 赞赏了你的作品 +${tipAmount} ◈ MWC` });
            }
          }
        }
      }
      if (txOk) {
        const updated = worldStore.likeEntity(session.worldId, entity.id);
        broadcastWorld(session.worldId, { type: 'entity_updated', entity: updated });
        sendJson(ws, { type: 'toast', level: 'success', message: `❤️ 已点赞赞赏「${entity.prompt.slice(0, 16)}」！` });
      }
      return;
    }

    if (msg.type === 'entity_delete') {
      const entity = worldStore.getEntity(session.worldId, msg.entityId);
      if (!entity) return;
      scriptStore.deleteScript(entity.id);
      if (worldStore.removeEntity(session.worldId, entity.id)) {
        broadcastWorld(session.worldId, { type: 'entity_removed', entityId: entity.id });
      }
      return;
    }

    if (msg.type === 'minigame_finish') {
      const { entityId, score } = msg;
      const entity = worldStore.getEntity(session.worldId, entityId);
      if (!entity) return;

      const cleanScore = Math.max(0, Math.min(50000, Math.round(Number(score) || 0)));
      const room = mpRooms.get(entityId);
      const mpBonus = room && room.members.size > 1 ? 1.25 : 1.0;
      const base = entity.minigame?.rewardBase || 80;
      const reward = Math.max(15, Math.min(500, Math.round((base * 0.4 + cleanScore * 0.14) * mpBonus)));

      const rewardRes = await ledger.reward(
        session.playerId,
        reward,
        `游玩「${entity.minigame?.title || entity.prompt}」得分 ${cleanScore}`,
        session.worldId
      );
      if (rewardRes.ok) sendJson(ws, { type: 'balance_update', balance: rewardRes.balance });

      let royalty = 0;
      if (entity.authorId && entity.authorId !== 'OMNI_SYSTEM' && entity.authorId !== session.playerId) {
        royalty = Math.max(5, Math.round(reward * 0.15));
        const rRes = await ledger.reward(entity.authorId, royalty, `游戏创作者分成「${entity.minigame?.title || entity.prompt}」`, session.worldId);
        for (const [peerWs, peer] of sessions.entries()) {
          if (peer.playerId === entity.authorId && rRes.ok) {
            sendJson(peerWs, { type: 'balance_update', balance: rRes.balance });
            sendJson(peerWs, { type: 'toast', level: 'success', message: `${session.name} 游玩了你的游戏，获得分成 +${royalty} ◈ MWC` });
          }
        }
      }

      const leaderboard = worldStore.recordMinigameScore(session.worldId, entity.id, session.name, cleanScore);
      broadcastWorld(session.worldId, { type: 'entity_updated', entity });
      cleanupPlayerRooms(session);
      sendJson(ws, {
        type: 'minigame_settled',
        entityId: entity.id,
        score: cleanScore,
        reward,
        royalty,
        mpBonus: mpBonus > 1,
        leaderboard,
      });
    }
  });

  ws.on('close', () => {
    const session = sessions.get(ws);
    if (session) {
      cleanupPlayerRooms(session);
      sessions.delete(ws);
      broadcastWorld(session.worldId, { type: 'player_left', playerId: session.playerId });
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const lanIps = getLanAddresses();
  console.log(`\n==================================================`);
  console.log(`  MasterWorld · 掌握世界 — 本地生成式 AI 3D 开放世界节点`);
  console.log(`  节点名称 : ${NODE_NAME} [${worldStore.isServerOpen() ? '开放中' : '已关闭'}]`);
  console.log(`  本地访问 : http://127.0.0.1:${PORT}`);
  for (const ip of lanIps) console.log(`  局域网联机: http://${ip}:${PORT}`);
  console.log(`  统一金币账本: ${ledger.isFederatedChild() ? `联邦同步 -> ${ledger.remoteLedgerUrl}` : '本机主账本 (Primary Bank)'}`);
  console.log(`==================================================\n`);
});
