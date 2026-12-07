import * as THREE from 'three';
import { OmniNetwork } from './network.js';
import {
  createAvatarMesh,
  showAvatarChatBubble,
  animateAvatar,
  GtaThirdPersonController,
} from './avatarController.js';
import {
  buildWorldEnvironment,
  buildHomesteadMesh,
  buildPortalMesh,
  buildEntityMesh,
  createHoloBeam,
} from './worldBuilder.js';
import { buildSkyEnvironmentMap } from './textures.js';
import { MinigameRunner } from './minigameEngine.js';

// ==================== DOM References ====================
const viewport = document.getElementById('viewport');
const dropOverlay = document.getElementById('drop-overlay');
const crosshair = document.getElementById('crosshair');
const connDot = document.getElementById('conn-dot');
const worldNameEl = document.getElementById('world-name');
const worldSubEl = document.getElementById('world-subtitle');
const worldOnlineEl = document.getElementById('world-online');
const serverOpenPill = document.getElementById('server-open-pill');
const nodeNameEl = document.getElementById('node-name');
const nodeAddrEl = document.getElementById('node-address');
const walletBalEl = document.getElementById('wallet-balance');
const homesteadNumEl = document.getElementById('homestead-num');
const minimapCanvas = document.getElementById('minimap');
const minimapCtx = minimapCanvas.getContext('2d');

const mpRoomsBar = document.getElementById('mp-rooms-bar');
const vehicleHud = document.getElementById('vehicle-hud');
const vhSpeedEl = document.getElementById('vh-speed');
const vhNameEl = document.getElementById('vh-name');
const vhAltEl = document.getElementById('vh-alt');
const vhTurboEl = document.getElementById('vh-turbo');
const vhControlsEl = document.getElementById('vh-controls');
const btnVehicleExit = document.getElementById('btn-vehicle-exit');
const interactPrompt = document.getElementById('interact-prompt');
const interactKey = document.getElementById('interact-key');
const interactText = document.getElementById('interact-text');
const interactSub = document.getElementById('interact-sub');
const feedList = document.getElementById('feed-list');
const toastContainer = document.getElementById('toast-container');

const omniWrap = document.getElementById('omni-wrap');
const omniForm = document.getElementById('omni-form');
const omniInput = document.getElementById('omni-input');
const omniPrefix = document.getElementById('omni-prefix');
const modeChips = [...document.querySelectorAll('.mode-chip')];

const mgHud = document.getElementById('minigame-hud');
const mgTypeLabel = document.getElementById('mg-type-label');
const mgTitle = document.getElementById('mg-title');
const mgScore = document.getElementById('mg-score');
const mgTimer = document.getElementById('mg-timer');
const mgProgress = document.getElementById('mg-progress');
const mgMpBoard = document.getElementById('mg-mp-board');
const mgHint = document.getElementById('mg-hint');
const btnMgExit = document.getElementById('btn-mg-exit');
const btnMgInvite = document.getElementById('btn-mg-invite');

// Dialogs
const dialogWorlds = document.getElementById('dialog-worlds');
const dialogAi = document.getElementById('dialog-ai');
const dialogWallet = document.getElementById('dialog-wallet');
const dialogEntity = document.getElementById('dialog-entity');
const dialogArcade = document.getElementById('dialog-arcade');
const dialogProfile = document.getElementById('dialog-profile');
const allDialogs = [dialogWorlds, dialogAi, dialogWallet, dialogEntity, dialogArcade, dialogProfile];

const arcadeFrame = document.getElementById('arcade-frame');
const arcadeTitleEl = document.getElementById('arcade-dialog-title');
const arcadeMpStatus = document.getElementById('arcade-mp-status');
const btnArcadeInvite = document.getElementById('btn-arcade-invite');

// Modern Web Guidance: light-dismiss fallback for browsers without <dialog closedby="any">
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && isOutside(e, dialog)) dialog.close(); });
  }
}

// ==================== Three.js Scene Setup (Bright Natural Daylight!) ====================
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#bfe3fa', 0.0042);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1300);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
viewport.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight('#e8f5ff', '#5ea852', 1.35);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight('#fff6de', 1.75);
sunLight.position.set(55, 78, -45);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 220;
sunLight.shadow.camera.left = -85;
sunLight.shadow.camera.right = 85;
sunLight.shadow.camera.top = 85;
sunLight.shadow.camera.bottom = -85;
scene.add(sunLight);

const envRoot = new THREE.Group();
const homesteadsRoot = new THREE.Group();
const portalsRoot = new THREE.Group();
const entitiesRoot = new THREE.Group();
const playersRoot = new THREE.Group();
const holoRoot = new THREE.Group();
scene.add(envRoot, homesteadsRoot, portalsRoot, entitiesRoot, playersRoot, holoRoot);

// ==================== Game State ====================
let currentWorld = null;
let myHomestead = null;
let worldHomesteads = [];
let worldsCatalog = [];
let chainedPeers = [];
let nodeInfo = null;
let currentBalance = 1000;
let selectedMode = 'auto';
let animatedEnvProps = [];
let activeRooms = [];
let activeArcadeEntity = null;
let equippedItem = null; // { entityId, name, mesh }
let inEndlessPlain = false;
let pendingPayCallbacks = new Map();

const entityMeshes = new Map();
const portalMeshes = new Map();
const remotePlayers = new Map();
const holoBeams = new Map();
const scriptCooldowns = new Map();
let nearestInteractable = null;

// ==================== Helpers ====================
function showToast(message, level = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${level}`;
  el.textContent = message;
  toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3600);
}

function addFeed(htmlText, kind = '') {
  const item = document.createElement('div');
  item.className = `feed-item ${kind}`;
  item.innerHTML = htmlText;
  feedList.appendChild(item);
  while (feedList.children.length > 26) feedList.firstElementChild.remove();
  feedList.scrollTop = feedList.scrollHeight;
}

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function updateOnlineBadge() {
  worldOnlineEl.textContent = `${remotePlayers.size + 1} 人在线`;
}

function updateServerOpenUI(isOpen) {
  if (nodeInfo) nodeInfo.isOpen = isOpen;
  serverOpenPill.textContent = isOpen ? '🟢 开放中' : '🔴 已关闭';
  serverOpenPill.classList.toggle('closed', !isOpen);

  const badge = document.getElementById('modal-server-status-badge');
  const toggleBtn = document.getElementById('btn-toggle-server-open');
  if (badge) {
    badge.textContent = isOpen ? '🟢 对外开放中（允许串联与进入）' : '🔴 已关闭对外进入（维护模式）';
    badge.className = `status-pill ${isOpen ? 'open' : 'closed'}`;
  }
  if (toggleBtn) {
    toggleBtn.textContent = isOpen ? '🔒 关闭本服务器' : '🔓 重新开放服务器';
  }
}

function renderActiveRoomsBar() {
  if (!activeRooms.length || minigameRunner.isRunning() || dialogArcade.open) {
    mpRoomsBar.hidden = true;
    mpRoomsBar.innerHTML = '';
    return;
  }
  mpRoomsBar.hidden = false;
  mpRoomsBar.innerHTML = activeRooms
    .map(
      (r) => `<div class="mp-room-pill">
      <span>🌐 <strong>${escapeHtml(r.title)}</strong> (${r.members.length}人联机中)</span>
      <button type="button" data-join-room="${escapeHtml(r.entityId)}">⚡ 加入联机</button>
    </div>`
    )
    .join('');

  for (const btn of mpRoomsBar.querySelectorAll('[data-join-room]')) {
    btn.addEventListener('click', () => {
      const ent = currentWorld?.entities.find((e) => e.id === btn.dataset.joinRoom);
      if (ent) launchEntityGame(ent);
    });
  }
}

// ==================== Network & Local Avatar ====================
const network = new OmniNetwork({
  onStatus(status, url) {
    connDot.classList.toggle('offline', status !== 'online');
    try { nodeAddrEl.textContent = new URL(url).host; } catch { nodeAddrEl.textContent = url; }
  },
  onMessage(msg) { handleServerMessage(msg); },
});

let localAvatar = createAvatarMesh({
  name: network.profile.name,
  avatarColor: network.profile.avatarColor,
  isLocal: true,
});
localAvatar.position.set(0, 0, 22);
playersRoot.add(localAvatar);

const controller = new GtaThirdPersonController({
  camera,
  domElement: renderer.domElement,
  avatar: localAvatar,
});

const minigameRunner = new MinigameRunner({
  scene,
  camera,
  onHudUpdate(hud) {
    if (!hud) {
      mgHud.hidden = true;
      mgMpBoard.innerHTML = '';
      controller.aimLockMode = false;
      crosshair.classList.remove('active', 'shooting');
      renderActiveRoomsBar();
      return;
    }
    mgHud.hidden = false;
    mgTypeLabel.textContent = hud.typeLabel;
    mgTitle.textContent = hud.title;
    mgScore.textContent = hud.score;
    mgTimer.textContent = `${hud.timeLeft}s`;
    mgProgress.textContent = hud.progress;
    mgHint.textContent = hud.hint;
    const isShooter = hud.gameType === 'shooter';
    controller.aimLockMode = isShooter;
    crosshair.classList.toggle('active', isShooter || document.pointerLockElement === renderer.domElement);
    // Sync live score to multiplayer room!
    if (minigameRunner.active) {
      network.send({ type: 'room_action', entityId: minigameRunner.active.entityId, payload: { score: hud.score } });
    }
  },
  onComplete({ entityId, score }) {
    network.send({ type: 'minigame_finish', entityId, score });
  },
  onToast(msg, level) { showToast(msg, level); },
});

btnMgExit.addEventListener('click', () => minigameRunner.stop(true));
btnMgInvite.addEventListener('click', () => {
  if (!minigameRunner.active) return;
  network.send({ type: 'room_join', entityId: minigameRunner.active.entityId, inviteAll: true });
  showToast('📢 已向同世界所有玩家发出多人联机邀请！', 'success');
});

// ==================== World Hydration ====================
function syncHomesteads(list) {
  worldHomesteads = list || [];
  homesteadsRoot.clear();
  for (const h of worldHomesteads) {
    const isMine = myHomestead && h.playerId === myHomestead.playerId;
    homesteadsRoot.add(buildHomesteadMesh(h, isMine));
  }
}

function loadWorldIntoScene(world, players = [], homesteads = [], rooms = []) {
  minigameRunner.stop(false);
  if (controller.activeVehicle) controller.exitVehicle();
  controller.exitSeat();
  vehicleHud.hidden = true;
  controller.speedBoost = 1.0;
  currentWorld = world;
  activeRooms = rooms || [];

  envRoot.clear();
  homesteadsRoot.clear();
  portalsRoot.clear();
  entitiesRoot.clear();
  holoRoot.clear();
  entityMeshes.clear();
  portalMeshes.clear();
  holoBeams.clear();

  for (const [, p] of remotePlayers) playersRoot.remove(p.mesh);
  remotePlayers.clear();

  const isValley = (world.theme || 'valley') === 'valley' || world.theme === 'forest' || world.theme === 'sky';
  scene.environment = buildSkyEnvironmentMap(renderer, isValley);
  scene.fog = new THREE.FogExp2(world.fogColor || '#bfe3fa', isValley ? 0.0014 : 0.0068);
  hemiLight.color.set(world.ambientLight || '#e8f5ff');
  hemiLight.groundColor.set(world.groundColor || '#5ea852');
  hemiLight.intensity = isValley ? 1.4 : 1.1;
  sunLight.color.set(world.sunColor || '#fff6de');
  sunLight.intensity = isValley ? 1.75 : 1.35;

  const { envGroup, animatedProps } = buildWorldEnvironment(world);
  envRoot.add(envGroup);
  animatedEnvProps = animatedProps;

  const sp = world.spawn || { x: 0, y: 0, z: 22 };
  localAvatar.position.set(sp.x, sp.y || 0, sp.z);
  localAvatar.rotation.y = Math.PI;
  controller.yaw = 0;

  syncHomesteads(homesteads);
  syncPortals(world.portals || []);
  for (const ent of world.entities || []) spawnEntityInScene(ent);
  for (const p of players) {
    if (p.playerId !== network.profile.playerId) upsertRemotePlayer(p);
  }

  worldNameEl.textContent = world.name;
  worldSubEl.textContent = world.subtitle || '';
  updateOnlineBadge();
  renderActiveRoomsBar();
}

function syncPortals(portals) {
  portalsRoot.clear();
  portalMeshes.clear();
  for (const p of portals) {
    const mesh = buildPortalMesh(p);
    portalsRoot.add(mesh);
    portalMeshes.set(p.id, mesh);
  }
}

function spawnEntityInScene(entity) {
  if (entityMeshes.has(entity.id)) entitiesRoot.remove(entityMeshes.get(entity.id));
  const mesh = buildEntityMesh(entity, network.baseUrl);
  entitiesRoot.add(mesh);
  entityMeshes.set(entity.id, mesh);
}

function upsertRemotePlayer(p) {
  if (p.playerId === network.profile.playerId) return;
  if (remotePlayers.has(p.playerId)) {
    const existing = remotePlayers.get(p.playerId);
    existing.targetPos.set(p.position.x, p.position.y || 0, p.position.z);
    existing.targetRotY = p.rotationY || 0;
    existing.action = p.action || 'idle';
    return;
  }
  const mesh = createAvatarMesh({ name: p.name, avatarColor: p.avatarColor || '#ff4d8d', isLocal: false });
  mesh.position.set(p.position?.x || 0, p.position?.y || 0, p.position?.z || 0);
  mesh.rotation.y = p.rotationY || 0;
  playersRoot.add(mesh);
  remotePlayers.set(p.playerId, {
    playerId: p.playerId,
    name: p.name,
    mesh,
    targetPos: mesh.position.clone(),
    targetRotY: p.rotationY || 0,
    action: p.action || 'idle',
  });
  updateOnlineBadge();
}

// ==================== Server-Authoritative Gold Payment Helper ====================
function requestServerGoldPayment(entityId, amount, memo, onSuccess) {
  const reqId = `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  pendingPayCallbacks.set(reqId, onSuccess);
  network.send({ type: 'entity_pay', requestId: reqId, entityId, amount, memo });
}

// ==================== Launch 3D Minigame OR Server-Hosted Multiplayer Code Arcade ====================
async function launchEntityGame(entity) {
  const doStart = async () => {
    // Always join Universal Multiplayer Room so anyone can jump in together!
    network.send({ type: 'room_join', entityId: entity.id, inviteAll: true });

    if (entity.minigame?.gameType === 'arcade' || entity.scriptMeta?.runtime === 'arcade-html') {
      activeArcadeEntity = entity;
      arcadeTitleEl.textContent = `🎮 ${entity.minigame?.title || entity.prompt} [🌐 联机模式]`;
      arcadeMpStatus.textContent = '🌐 已进入全服联机房间，等待同步战况...';
      try {
        const res = await network.api(`/api/entities/${encodeURIComponent(currentWorld.id)}/${encodeURIComponent(entity.id)}/code`);
        arcadeFrame.srcdoc = res.code || '<h2 style="color:#fff;padding:20px">暂无代码</h2>';
      } catch {
        arcadeFrame.srcdoc = '<h2 style="color:#fff;padding:20px">加载服务端游戏代码失败</h2>';
      }
      openModal(dialogArcade);
      return;
    }

    minigameRunner.start(entity, localAvatar);
    showToast(`🎮 已开启多人联机「${entity.minigame?.title || entity.prompt}」！`, 'success');
  };

  // Enforce creator's custom Gold ticket price via authoritative server ledger!
  if (entity.price > 0 && entity.authorId !== network.profile.playerId) {
    requestServerGoldPayment(entity.id, entity.price, `游玩门票「${entity.prompt}」`, doStart);
  } else {
    doStart();
  }
}

// Listen to postMessage from sandboxed Server-Hosted HTML5 Multiplayer Game iframe
window.addEventListener('message', (ev) => {
  if (!activeArcadeEntity || ev.source !== arcadeFrame.contentWindow) return;
  const d = ev.data || {};
  if (d.type === 'omni:room_action') {
    network.send({ type: 'room_action', entityId: activeArcadeEntity.id, payload: d.payload || {} });
  } else if (d.type === 'omni:submit_score') {
    network.send({ type: 'minigame_finish', entityId: activeArcadeEntity.id, score: Number(d.score) || 0 });
    dialogArcade.close();
  }
});

btnArcadeInvite.addEventListener('click', () => {
  if (!activeArcadeEntity) return;
  network.send({ type: 'room_join', entityId: activeArcadeEntity.id, inviteAll: true });
  showToast('📢 已向全服发出联机街机邀请！', 'success');
});

dialogArcade.addEventListener('close', () => {
  arcadeFrame.srcdoc = '';
  if (activeArcadeEntity) {
    network.send({ type: 'room_leave' });
    activeArcadeEntity = null;
  }
});

// ==================== Server-Hosted 3D Interactive Script Runtime ====================
function exitActiveVehicle() {
  const exited = controller.exitVehicle();
  if (!exited) return;
  if (exited.mesh.userData.flames) {
    for (const f of exited.mesh.userData.flames) f.visible = false;
  }
  vehicleHud.hidden = true;
  const ent = exited.mesh.userData.entity;
  if (ent) {
    ent.position = {
      x: Number(exited.mesh.position.x.toFixed(2)),
      y: Number(exited.mesh.position.y.toFixed(2)),
      z: Number(exited.mesh.position.z.toFixed(2)),
    };
    ent.rotationY = Number(exited.mesh.rotation.y.toFixed(3));
    network.send({
      type: 'entity_drive_sync',
      entityId: ent.id,
      position: ent.position,
      rotationY: ent.rotationY,
      driverId: null,
      persist: true,
    });
  }
  showToast('🚶 已下车（载具已停放并同步全服）', 'info');
}

btnVehicleExit.addEventListener('click', exitActiveVehicle);

function equipWeaponFromEntity(entity, mesh) {
  const socket = localAvatar.userData.handSocket;
  if (!socket) return;
  socket.clear();
  const clone = mesh.userData.content.clone();
  clone.scale.setScalar(0.32);
  clone.rotation.set(Math.PI / 2, 0, 0);
  socket.add(clone);
  equippedItem = { entityId: entity.id, name: entity.prompt };
  showToast(`⚔️ 已装备「${entity.prompt}」！左键点击即可挥舞/发射能量光束！`, 'success');
}

function useDirectEntity(entity, mesh) {
  const usable = entity.usable || entity.blueprint?.usable;
  if (!usable) return false;
  if (['drive', 'fly', 'boat', 'mech'].includes(usable.kind)) {
    controller.enterVehicle(entity, mesh);
    const icons = { drive: '🏎', fly: '🚀', boat: '⛵', mech: '🤖' };
    const hints = {
      drive: 'W/S 加速倒车 · A/D 转向 · Shift 氮气涡轮 · Space 手刹漂移 · F 下车',
      fly: 'W/S 推进 · A/D 转向 · Space 爬升高度 · C/Ctrl 下降 · Shift 超音速 · F 降落下机',
      boat: 'W/S 航行 · A/D 掌舵 · Shift 疾速推进 · F 离船',
      mech: 'WASD 驾驶机甲 · Space 喷气大跳 · 左键发射等离子炮 · F 退出驾驶舱',
    };
    vhNameEl.textContent = `${icons[usable.kind] || '🚗'} ${entity.prompt}`;
    vhControlsEl.textContent = hints[usable.kind] || hints.drive;
    vhAltEl.hidden = usable.kind !== 'fly';
    vehicleHud.hidden = false;
    showToast(`${icons[usable.kind] || '🚗'} 已进入「${entity.prompt}」驾驶位！`, 'success');
    return true;
  }
  if (usable.kind === 'sit') {
    controller.enterSeat(entity, mesh);
    showToast(`🪑 已坐上「${entity.prompt}」（按 WASD 或 F 起身）`, 'info');
    return true;
  }
  if (usable.kind === 'equip') {
    equipWeaponFromEntity(entity, mesh);
    return true;
  }
  return false;
}

function executeInteractiveScript(entity, mesh, trigger = 'interact') {
  const tpl = entity.scriptMeta?.template;
  if (!tpl) return false;
  const state = entity.sharedState || {};

  if (tpl === 'jumppad') {
    const launches = (state.launches || 0) + 1;
    controller.launch(22);
    network.send({ type: 'entity_script_state', entityId: entity.id, patch: { launches } });
    showToast(`🚀 弹射云梯发射！（全服累计 ${launches} 次）`, 'success');
    return true;
  }

  if (tpl === 'elevator' && trigger === 'interact') {
    const lifted = !state.lifted;
    network.send({ type: 'entity_script_state', entityId: entity.id, patch: { lifted } });
    showToast(lifted ? '⬆️ 机关已全服同步升空！' : '⬇️ 机关已降回地面！', 'info');
    return true;
  }

  if (tpl === 'vehicle' && trigger === 'interact') {
    if (controller.activeVehicle?.entityId === entity.id) {
      exitActiveVehicle();
    } else {
      entity.usable = entity.usable || { kind: 'drive', label: '驾驶载具', maxSpeed: 30, boostSpeed: 46, seatOffset: [0, 0.85, -0.1] };
      useDirectEntity(entity, mesh);
    }
    return true;
  }

  if (tpl === 'vending' && trigger === 'interact') {
    const cost = entity.price > 0 ? entity.price : 15;
    requestServerGoldPayment(entity.id, cost, `开启盲盒「${entity.prompt}」`, () => {
      const opens = (state.opens || 0) + 1;
      network.send({ type: 'entity_script_state', entityId: entity.id, patch: { opens } });
      controller.launch(14);
      showToast(`🎁 花费 ${cost} ◈ MWC 开启盲盒成功！（全服第 ${opens} 次）`, 'success');
    });
    return true;
  }

  if (trigger === 'interact') {
    const clicks = (state.clicks || 0) + 1;
    const hue = ((state.hue || 195) + 47) % 360;
    network.send({ type: 'entity_script_state', entityId: entity.id, patch: { clicks, hue } });
    mesh.userData.content.traverse((c) => {
      if (c.isMesh && c.material?.color) c.material.color.set(`hsl(${hue}, 82%, 56%)`);
    });
    showToast(`✨ 触发了「${entity.prompt}」（全服同步互动 #${clicks}）`, 'success');
    return true;
  }
  return false;
}

// ==================== Server Message Handling ====================
function handleServerMessage(msg) {
  switch (msg.type) {
    case 'server_closed_reject': {
      showToast(`🔴 ${msg.message}`, 'error');
      addFeed(`🔴 ${escapeHtml(msg.message)}`, 'system');
      break;
    }
    case 'init': {
      nodeInfo = msg.nodeInfo;
      worldsCatalog = msg.worlds || [];
      chainedPeers = nodeInfo?.peers || [];
      myHomestead = msg.homestead || null;
      currentBalance = msg.account?.balance ?? 1000;
      walletBalEl.textContent = currentBalance;
      nodeNameEl.textContent = nodeInfo?.nodeName || '掌握世界主节点';
      if (myHomestead) homesteadNumEl.textContent = `#${myHomestead.plotNumber}`;
      updateServerOpenUI(nodeInfo?.isOpen !== false);
      loadWorldIntoScene(msg.world, msg.players || [], msg.homesteads || [], msg.activeRooms || []);
      addFeed(`🌤 已进入 <strong>MasterWorld · 掌握世界</strong>（${escapeHtml(nodeInfo?.nodeName)}）`, 'system');
      if (myHomestead) {
        addFeed(`🏡 已为你分配专属随机根据地 <strong>#${myHomestead.plotNumber}</strong>，点击右上角可一键回城！`, 'system');
      }
      break;
    }
    case 'world_switched': {
      worldsCatalog = msg.worlds || worldsCatalog;
      if (msg.account) {
        currentBalance = msg.account.balance;
        walletBalEl.textContent = currentBalance;
      }
      loadWorldIntoScene(msg.world, msg.players || [], msg.homesteads || [], msg.activeRooms || []);
      showToast(`✨ 已传送至「${msg.world.name}」`, 'success');
      addFeed(`🚪 传送进入「<strong>${escapeHtml(msg.world.name)}</strong>」`, 'system');
      break;
    }
    case 'server_status_changed': {
      updateServerOpenUI(msg.isOpen);
      showToast(msg.isOpen ? '🔓 本服务器已重新开放对外进入！' : '🔒 本服务器已关闭对外进入（新访客将被拦截）', msg.isOpen ? 'success' : 'info');
      break;
    }
    case 'peers_updated': {
      chainedPeers = msg.peers || [];
      if (dialogWorlds.open) renderPeersList();
      break;
    }
    case 'worlds_updated': {
      worldsCatalog = msg.worlds || [];
      if (dialogWorlds.open) renderWorldsModal();
      break;
    }
    case 'portals_updated': {
      if (currentWorld) {
        currentWorld.portals = msg.portals || [];
        syncPortals(currentWorld.portals);
      }
      break;
    }
    case 'player_joined': {
      upsertRemotePlayer(msg.player);
      if (msg.homestead && currentWorld?.id === msg.homestead.worldId) {
        const exists = worldHomesteads.some((h) => h.playerId === msg.homestead.playerId);
        if (!exists) {
          worldHomesteads.push(msg.homestead);
          homesteadsRoot.add(buildHomesteadMesh(msg.homestead, false));
        }
      }
      addFeed(`👤 <strong>${escapeHtml(msg.player.name)}</strong> (根据地 #${msg.player.homesteadNumber || '----'}) 加入世界`, 'system');
      break;
    }
    case 'player_moved': {
      const rp = remotePlayers.get(msg.playerId);
      if (rp) {
        rp.targetPos.set(msg.position.x, msg.position.y || 0, msg.position.z);
        rp.targetRotY = msg.rotationY;
        rp.action = msg.action || 'idle';
      }
      break;
    }
    case 'player_left': {
      const rp = remotePlayers.get(msg.playerId);
      if (rp) {
        playersRoot.remove(rp.mesh);
        remotePlayers.delete(msg.playerId);
        updateOnlineBadge();
      }
      break;
    }
    case 'chat': {
      addFeed(`<strong>${escapeHtml(msg.name)}</strong>：${escapeHtml(msg.text)}`);
      if (msg.playerId === network.profile.playerId) showAvatarChatBubble(localAvatar, msg.text);
      else {
        const rp = remotePlayers.get(msg.playerId);
        if (rp) showAvatarChatBubble(rp.mesh, msg.text);
      }
      break;
    }
    case 'gen_start': {
      const beam = createHoloBeam(msg.position, msg.prompt);
      holoRoot.add(beam);
      holoBeams.set(msg.jobId, beam);
      addFeed(`⚡ <strong>${escapeHtml(msg.authorName)}</strong> 正在自由生成：${escapeHtml(msg.prompt)}`, 'gen');
      break;
    }
    case 'entity_spawn': {
      if (msg.jobId && holoBeams.has(msg.jobId)) {
        holoRoot.remove(holoBeams.get(msg.jobId));
        holoBeams.delete(msg.jobId);
      }
      if (currentWorld) currentWorld.entities.push(msg.entity);
      spawnEntityInScene(msg.entity);
      const icon = msg.entity.type === 'minigame' ? '🎮' : msg.entity.scriptMeta ? '⚡' : msg.entity.type === 'image' ? '🎨' : '🧊';
      addFeed(`${icon} <strong>${escapeHtml(msg.entity.authorName)}</strong> 生成了「${escapeHtml(msg.entity.prompt)}」`, 'gen');
      if (msg.entity.authorId === network.profile.playerId) {
        showToast(`${icon} 生成完成并已托管至服务器！靠近按 E 可自由编辑/加联机/改代码`, 'success');
      }
      break;
    }
    case 'gen_failed': {
      if (msg.jobId && holoBeams.has(msg.jobId)) {
        holoRoot.remove(holoBeams.get(msg.jobId));
        holoBeams.delete(msg.jobId);
      }
      showToast(`生成失败：${msg.error || '未知错误'}（已退还金币）`, 'error');
      break;
    }
    case 'entity_updated': {
      if (currentWorld && msg.entity) {
        const idx = currentWorld.entities.findIndex((e) => e.id === msg.entity.id);
        if (idx >= 0) currentWorld.entities[idx] = msg.entity;
        spawnEntityInScene(msg.entity);
      }
      break;
    }
    case 'entity_script_state': {
      const mesh = entityMeshes.get(msg.entityId);
      if (mesh && mesh.userData.entity) {
        mesh.userData.entity.sharedState = msg.sharedState;
        if (msg.sharedState?.hue !== undefined) {
          mesh.userData.content.traverse((c) => {
            if (c.isMesh && c.material?.color) c.material.color.set(`hsl(${msg.sharedState.hue}, 82%, 56%)`);
          });
        }
      }
      break;
    }
    case 'entity_pay_result': {
      const cb = pendingPayCallbacks.get(msg.requestId);
      pendingPayCallbacks.delete(msg.requestId);
      if (msg.ok) cb?.();
      else showToast(msg.error || '掌握世界金币余额不足', 'error');
      break;
    }
    case 'entity_moved': {
      const mesh = entityMeshes.get(msg.entityId);
      if (mesh && controller.activeVehicle?.entityId !== msg.entityId) {
        mesh.position.set(msg.position.x, msg.position.y || 0, msg.position.z);
        mesh.rotation.y = msg.rotationY || 0;
        if (mesh.userData.entity) {
          mesh.userData.entity.position = msg.position;
          mesh.userData.entity.rotationY = msg.rotationY;
        }
      }
      break;
    }
    case 'entity_removed': {
      const mesh = entityMeshes.get(msg.entityId);
      if (mesh) {
        entitiesRoot.remove(mesh);
        entityMeshes.delete(msg.entityId);
      }
      if (currentWorld) currentWorld.entities = currentWorld.entities.filter((e) => e.id !== msg.entityId);
      if (controller.activeVehicle?.entityId === msg.entityId) exitActiveVehicle();
      break;
    }
    case 'rooms_list_update': {
      activeRooms = msg.rooms || [];
      renderActiveRoomsBar();
      break;
    }
    case 'room_update': {
      const room = msg.room;
      if (!room) break;
      if (minigameRunner.active && minigameRunner.active.entityId === room.entityId) {
        mgMpBoard.innerHTML = room.members
          .map((m, i) => `<span class="mg-mp-chip">#${i + 1} ${escapeHtml(m.name)}: ${m.score}分</span>`)
          .join('');
      }
      if (activeArcadeEntity && activeArcadeEntity.id === room.entityId) {
        arcadeMpStatus.textContent = `🌐 实时联机 (${room.members.length}人)：` + room.members.map((m) => `${m.name} ${m.score}分`).join(' · ');
        arcadeFrame.contentWindow?.postMessage({ type: 'omni:room_update', members: room.members, sharedState: room.sharedState }, '*');
      }
      break;
    }
    case 'room_invite': {
      showToast(`🌐 ${msg.hostName} 邀请大家加入联机游戏「${msg.title}」（右上角可一键加入）`, 'info');
      addFeed(`🌐 <strong>${escapeHtml(msg.hostName)}</strong> 开启了联机房间「<strong>${escapeHtml(msg.title)}</strong>」`, 'gen');
      break;
    }
    case 'balance_update': {
      currentBalance = msg.balance;
      walletBalEl.textContent = currentBalance;
      break;
    }
    case 'minigame_settled': {
      showToast(`🏆 结算得分 ${msg.score}！赢得 +${msg.reward} ◈ MWC${msg.mpBonus ? ' (含联机+25%加成!)' : ''}`, 'success');
      addFeed(`🏆 联机结算：得分 <strong>${msg.score}</strong>，获得 <strong>+${msg.reward} ◈ MWC</strong>`, 'system');
      break;
    }
    case 'toast': {
      showToast(msg.message, msg.level || 'info');
      break;
    }
  }
}

// ==================== Enter-to-Generate Omni Command Bar ====================
function setMode(mode) {
  selectedMode = mode;
  for (const chip of modeChips) chip.classList.toggle('active', chip.dataset.mode === mode);
  const placeholders = {
    auto: '按 Enter 输入文字自由生成：如“白色帆船”、“樱花别墅”、“弹射跳板脚本”、“代码街机联机游戏”...',
    model3d: '描述任意 3D 模型（无限制）：如“巨型白色游艇”、“樱花古亭”、“金色赛博跑车”、“飞龙”...',
    image: '描述任意 AI 图片/展板：如“雪山湖泊油画”、“赛博朋克霓虹海报”...',
    script: '描述任意可交互脚本物体：如“弹射跳板”、“全服同步电梯”、“可驾驶悬浮跑车”、“收费盲盒机”...',
    minigame: '描述任意多人联机游戏：如“激光打靶射击”、“云端跑酷”、“躲避激光”、“自定义代码街机”...',
    chat: '输入全服世界聊天消息（头顶聊天气泡实时同步）...',
  };
  omniInput.placeholder = placeholders[mode] || placeholders.auto;
  omniPrefix.textContent = mode === 'chat' ? 'CHAT' : 'GEN';
}
for (const chip of modeChips) chip.addEventListener('click', () => { setMode(chip.dataset.mode); omniInput.focus(); });

function focusOmniBar() {
  if (document.pointerLockElement) document.exitPointerLock();
  controller.inputEnabled = false;
  controller.clearInput();
  omniWrap.classList.add('focused');
  omniInput.focus();
}
function blurOmniBar() {
  omniInput.blur();
  omniWrap.classList.remove('focused');
  if (!isAnyDialogOpen()) controller.inputEnabled = true;
}

omniInput.addEventListener('focus', () => { controller.inputEnabled = false; controller.clearInput(); omniWrap.classList.add('focused'); });
omniInput.addEventListener('blur', () => { omniWrap.classList.remove('focused'); if (!isAnyDialogOpen()) controller.inputEnabled = true; });

function getSmartSpawnPoint() {
  const forward = controller.getForwardDirection();
  const right = new THREE.Vector3(-forward.z, 0, forward.x);
  let sx = localAvatar.position.x + forward.x * 6.0;
  let sz = localAvatar.position.z + forward.z * 6.0;
  for (let attempt = 0; attempt < 8; attempt++) {
    let occupied = false;
    for (const [, eMesh] of entityMeshes) {
      const p = eMesh.userData.entity?.position;
      if (p && Math.hypot(p.x - sx, p.z - sz) < 3.6) { occupied = true; break; }
    }
    if (!occupied) break;
    const step = (attempt % 2 === 0 ? 1 : -1) * Math.ceil((attempt + 1) / 2) * 4.0;
    sx = localAvatar.position.x + forward.x * 6.0 + right.x * step;
    sz = localAvatar.position.z + forward.z * 6.0 + right.z * step;
  }
  return {
    position: { x: Number(sx.toFixed(2)), y: 0, z: Number(sz.toFixed(2)) },
    rotationY: Math.atan2(-forward.x, -forward.z),
  };
}

omniForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = omniInput.value.trim();
  omniInput.value = '';
  blurOmniBar();
  if (!text) return;

  if (selectedMode === 'chat' || text.startsWith('/say ')) {
    network.send({ type: 'chat', text: text.replace(/^\/say\s+/i, '') });
    return;
  }
  const { position, rotationY } = getSmartSpawnPoint();
  network.send({ type: 'generate', prompt: text, mode: selectedMode, position, rotationY });
});

// ==================== Keyboard & Canvas Interactions ====================
function isAnyDialogOpen() { return allDialogs.some((d) => d.open); }
for (const d of allDialogs) {
  d.addEventListener('close', () => {
    d.returnValue = '';
    if (document.activeElement !== omniInput) controller.inputEnabled = true;
  });
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !isAnyDialogOpen() && document.activeElement !== omniInput) {
    e.preventDefault();
    focusOmniBar();
    return;
  }
  if (e.key === 'Escape') {
    if (document.activeElement === omniInput) { blurOmniBar(); return; }
    if (minigameRunner.isRunning()) { minigameRunner.stop(true); return; }
  }
  // GTA Classic: Press F to enter/exit vehicles, fly spaceships, sit, or equip weapons!
  if (e.code === 'KeyF' && controller.inputEnabled && !isAnyDialogOpen()) {
    if (controller.activeVehicle) {
      exitActiveVehicle();
      return;
    }
    if (controller.sittingEntity) {
      controller.exitSeat();
      showToast('🚶 已起身', 'info');
      return;
    }
    if (!nearestInteractable) return;
    if (nearestInteractable.kind === 'usable') {
      const ent = nearestInteractable.data;
      const mesh = entityMeshes.get(ent.id);
      if (mesh) useDirectEntity(ent, mesh);
      return;
    }
    if (nearestInteractable.kind === 'script') {
      const ent = nearestInteractable.data;
      const mesh = entityMeshes.get(ent.id);
      if (mesh) executeInteractiveScript(ent, mesh, 'interact');
      return;
    }
  }

  // Press E for portals, minigames, interactive scripts, or opening the Workshop & Code Editor!
  if (e.code === 'KeyE' && controller.inputEnabled && !isAnyDialogOpen()) {
    if (controller.activeVehicle) {
      exitActiveVehicle();
      return;
    }
    if (!nearestInteractable) return;
    if (nearestInteractable.kind === 'portal') {
      const portal = nearestInteractable.data;
      if (portal.remoteUrl) {
        jumpToRemoteServer(portal.remoteUrl, portal.targetWorldId || 'azure-valley');
      } else {
        network.send({ type: 'switch_world', worldId: portal.targetWorldId });
      }
    } else if (nearestInteractable.kind === 'minigame') {
      launchEntityGame(nearestInteractable.data);
    } else if (nearestInteractable.kind === 'script') {
      const ent = nearestInteractable.data;
      const mesh = entityMeshes.get(ent.id);
      if (mesh) executeInteractiveScript(ent, mesh, 'interact');
    } else if (nearestInteractable.kind === 'usable' || nearestInteractable.kind === 'entity') {
      openEntityWorkshop(nearestInteractable.data);
    }
  }
});

renderer.domElement.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || isAnyDialogOpen()) return;
  if (document.activeElement === omniInput) { blurOmniBar(); return; }
  if (minigameRunner.isRunning() && minigameRunner.active?.spec.gameType === 'shooter') {
    if (document.pointerLockElement !== renderer.domElement) renderer.domElement.requestPointerLock?.();
    minigameRunner.fireShot(localAvatar);
    crosshair.classList.add('shooting');
    setTimeout(() => crosshair.classList.remove('shooting'), 120);
    return;
  }
  // Fire plasma beam when piloting Mech OR swinging equipped weapon!
  if (controller.activeVehicle?.kind === 'mech' || equippedItem) {
    localAvatar.userData.swingTimer = 1.0;
    const fwd = controller.getForwardDirection();
    const start = localAvatar.position.clone().add(new THREE.Vector3(0, 1.8, 0));
    const end = start.clone().addScaledVector(fwd, 32);
    minigameRunner.sfx.laser();
    minigameRunner._spawnLaserLine(start, end, controller.activeVehicle?.kind === 'mech' ? '#ff4d8d' : '#38bdf8');
  }
});
renderer.domElement.addEventListener('dblclick', () => {
  if (!isAnyDialogOpen() && document.activeElement !== omniInput) renderer.domElement.requestPointerLock?.();
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === renderer.domElement;
  crosshair.classList.toggle('active', locked || (minigameRunner.isRunning() && minigameRunner.active?.spec.gameType === 'shooter'));
});

// ==================== Homestead 1-Click Teleport ====================
document.getElementById('btn-homestead').addEventListener('click', () => {
  if (!myHomestead) return showToast('正在加载你的随机根据地...', 'info');
  if (currentWorld?.id !== myHomestead.worldId) {
    network.send({ type: 'switch_world', worldId: myHomestead.worldId });
    setTimeout(() => {
      localAvatar.position.set(myHomestead.x, 0.2, myHomestead.z + 5.2);
      controller.yaw = 0;
    }, 350);
  } else {
    localAvatar.position.set(myHomestead.x, 0.2, myHomestead.z + 5.2);
    controller.yaw = 0;
  }
  showToast(`🏡 已瞬移回到你的专属根据地 #${myHomestead.plotNumber}！`, 'success');
});

// ==================== Unrestricted Drag-and-Drop / File Upload (.glb & Images) ====================
async function uploadAssetFile(file) {
  if (!file || !currentWorld) return;
  const isImage = /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name);
  showToast(`📦 正在上传${isImage ? '图片' : '3D模型'}「${file.name}」到服务器...`, 'info');
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const base64 = btoa(binary);
  const { position, rotationY } = getSmartSpawnPoint();

  const res = await network.api('/api/upload/asset', {
    method: 'POST',
    body: JSON.stringify({
      worldId: currentWorld.id,
      playerId: network.profile.playerId,
      playerName: network.profile.name,
      fileName: file.name,
      kind: isImage ? 'image' : 'glb',
      prompt: file.name.replace(/\.[^.]+$/, ''),
      base64,
      position,
      rotationY,
    }),
  });
  if (res.ok) {
    currentBalance = res.balance;
    walletBalEl.textContent = currentBalance;
    showToast(`✅ 「${file.name}」已由服务器永久承载并同步给所有人！`, 'success');
  } else {
    showToast(res.error || '上传失败', 'error');
  }
}

const assetInput = document.getElementById('asset-file-input');
document.getElementById('btn-upload-asset').addEventListener('click', () => assetInput.click());
assetInput.addEventListener('change', () => {
  const f = assetInput.files?.[0];
  assetInput.value = '';
  if (f) uploadAssetFile(f);
});

window.addEventListener('dragover', (e) => { e.preventDefault(); dropOverlay.hidden = false; });
window.addEventListener('dragleave', (e) => { if (e.relatedTarget === null) dropOverlay.hidden = true; });
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dropOverlay.hidden = true;
  const file = e.dataTransfer?.files?.[0];
  if (file) uploadAssetFile(file);
});

// ==================== Modals: Server Mesh, Open/Close, AI, Wallet, Workshop ====================
function openModal(dialog) {
  if (document.pointerLockElement) document.exitPointerLock();
  controller.inputEnabled = false;
  controller.clearInput();
  dialog.showModal();
}

async function jumpToRemoteServer(remoteUrl, worldId = 'azure-valley') {
  const clean = remoteUrl.replace(/\/+$/, '');
  try {
    const r = await fetch(`${clean}/api/node/info`, { signal: AbortSignal.timeout(3000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const info = await r.json();
    if (info.isOpen === false) {
      showToast(`🔴 服务器「${info.nodeName || clean}」当前已关闭对外开放，无法传送进入！`, 'error');
      return;
    }
    showToast(`🚀 正在跨服传送至「${info.nodeName}」(${clean})...`, 'success');
    network.connect(clean, worldId, { fromCrossServer: true });
    dialogWorlds.close();
  } catch (err) {
    showToast(`无法连接目标服务器 ${clean}：${err.message}`, 'error');
  }
}

function renderPeersList() {
  const el = document.getElementById('peers-list');
  if (!chainedPeers.length) {
    el.innerHTML = '<div class="muted-note">暂未串联其他服务器。在下方输入任意服务器地址（如 http://127.0.0.1:3281）点击「双向串联服务器」即可组网！</div>';
    return;
  }
  el.innerHTML = '';
  for (const p of chainedPeers) {
    const online = p.status !== 'offline';
    const open = online && p.isOpen !== false;
    const statusText = !online ? '⚪ 离线' : open ? '🟢 开放中' : '🔴 已关闭';
    const card = document.createElement('div');
    card.className = 'world-card';
    card.innerHTML = `
      <strong>${escapeHtml(p.nodeName || p.url)}</strong>
      <div class="world-card-meta">${escapeHtml(p.url)}</div>
      <div class="world-card-meta">${statusText} · 在线 ${p.onlineTotal || 0} 人 · ${p.worldsCount || 1} 个世界</div>
      <div class="btn-row">
        <button type="button" class="${open ? 'primary-btn' : 'secondary-btn'}" ${open ? '' : 'disabled'}>
          ${open ? '🚀 传送到此服务器' : !online ? '服务器离线' : '已关闭禁止进入'}
        </button>
      </div>
    `;
    if (open) {
      card.querySelector('button').addEventListener('click', () => jumpToRemoteServer(p.url, 'azure-valley'));
    }
    el.appendChild(card);
  }
}

async function renderWorldsModal() {
  updateServerOpenUI(nodeInfo?.isOpen !== false);
  const shareUrlsEl = document.getElementById('share-urls');
  const worldsListEl = document.getElementById('worlds-list');
  const urls = [network.baseUrl, ...(nodeInfo?.lanUrls || [])].filter((v, i, a) => a.indexOf(v) === i);
  shareUrlsEl.innerHTML = urls.map((u) => `<code>${escapeHtml(u)}</code>`).join('');

  try {
    const [wRes, pRes] = await Promise.all([network.api('/api/worlds'), network.api('/api/federation/peers')]);
    if (wRes.worlds) worldsCatalog = wRes.worlds;
    if (pRes.peers) chainedPeers = pRes.peers;
  } catch {
    // ignore
  }

  renderPeersList();

  worldsListEl.innerHTML = '';
  for (const w of worldsCatalog) {
    const isCur = currentWorld && w.id === currentWorld.id;
    const card = document.createElement('div');
    card.className = `world-card ${isCur ? 'current' : ''}`;
    card.innerHTML = `
      <strong>${escapeHtml(w.name)}</strong>
      <div class="world-card-meta">${escapeHtml(w.subtitle || '')}</div>
      <div class="world-card-meta">在线 ${w.onlineCount} 人 · 造物 ${w.entityCount} · 传送门 ${w.portalCount}</div>
      <button type="button" class="${isCur ? 'secondary-btn' : 'primary-btn'}" ${isCur ? 'disabled' : ''}>
        ${isCur ? '当前所在世界' : '传送进入'}
      </button>
    `;
    if (!isCur) {
      card.querySelector('button').addEventListener('click', () => {
        network.send({ type: 'switch_world', worldId: w.id });
        dialogWorlds.close();
      });
    }
    worldsListEl.appendChild(card);
  }
}

document.getElementById('btn-worlds').addEventListener('click', () => {
  renderWorldsModal();
  openModal(dialogWorlds);
});

document.getElementById('btn-toggle-server-open').addEventListener('click', async () => {
  const next = !(nodeInfo?.isOpen !== false);
  const res = await network.api('/api/server/status', { method: 'POST', body: JSON.stringify({ isOpen: next }) });
  if (res.ok) updateServerOpenUI(res.isOpen);
});

document.getElementById('btn-refresh-peers').addEventListener('click', async () => {
  const res = await network.api('/api/federation/peers');
  if (res.peers) {
    chainedPeers = res.peers;
    renderPeersList();
    showToast('🔄 已刷新所有串联服务器状态', 'info');
  }
});

document.getElementById('form-link-server').addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = e.target.remoteUrl.value.trim();
  if (!url) return;
  showToast(`🤝 正在与 ${url} 进行服务器双向串联握手...`, 'info');
  const res = await network.api('/api/federation/link', { method: 'POST', body: JSON.stringify({ url }) });
  if (res.ok) {
    chainedPeers = res.peers || chainedPeers;
    renderPeersList();
    showToast(`✅ 已成功串联服务器「${res.peer?.nodeName || url}」！`, 'success');
  } else {
    showToast(res.error || '串联失败', 'error');
  }
});

document.getElementById('btn-build-remote-portal').addEventListener('click', async () => {
  const form = document.getElementById('form-link-server');
  const remoteUrl = form.remoteUrl.value.trim();
  if (!remoteUrl || !currentWorld) return showToast('请先填写目标服务器地址', 'error');
  const label = form.label.value.trim() || `跨服 · ${remoteUrl}`;
  const { position } = getSmartSpawnPoint();
  const res = await network.api(`/api/worlds/${encodeURIComponent(currentWorld.id)}/portals`, {
    method: 'POST',
    body: JSON.stringify({ label, remoteUrl, targetWorldId: 'azure-valley', color: '#34d399', position }),
  });
  if (res.ok) {
    showToast('🌀 已在你前方立起跨服传送门！', 'success');
    dialogWorlds.close();
  }
});

document.getElementById('btn-direct-jump').addEventListener('click', () => {
  const url = document.getElementById('form-link-server').remoteUrl.value.trim();
  if (!url) return showToast('请输入目标服务器地址', 'error');
  jumpToRemoteServer(url, 'azure-valley');
});

document.getElementById('form-create-world').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const res = await network.api('/api/worlds', {
    method: 'POST',
    body: JSON.stringify({ name: fd.get('name'), theme: fd.get('theme'), subtitle: fd.get('subtitle'), creatorName: network.profile.name }),
  });
  if (res.ok && res.world) {
    e.target.reset();
    showToast(`✨ 新世界「${res.world.name}」已创建！`, 'success');
    network.send({ type: 'switch_world', worldId: res.world.id });
    dialogWorlds.close();
  }
});

// Local AI Config Modal
document.getElementById('btn-ai').addEventListener('click', async () => {
  const form = document.getElementById('form-ai-config');
  try {
    const { config } = await network.api('/api/ai/config');
    form.ollamaEnabled.checked = Boolean(config.ollamaEnabled);
    form.ollamaUrl.value = config.ollamaUrl || '';
    form.ollamaModel.value = config.ollamaModel || '';
    form.imageBackend.value = config.imageBackend || 'procedural';
    form.sdWebuiUrl.value = config.sdWebuiUrl || '';
    form.comfyuiUrl.value = config.comfyuiUrl || '';
    form.model3dBackend.value = config.model3dBackend || 'procedural';
    form.local3dApiUrl.value = config.local3dApiUrl || '';
  } catch { /* ignore */ }
  document.getElementById('ai-test-result').hidden = true;
  openModal(dialogAi);
});
document.getElementById('btn-test-ai').addEventListener('click', async () => {
  const box = document.getElementById('ai-test-result');
  box.hidden = false;
  box.textContent = '正在探测本机 AI 服务端口...';
  const res = await network.api('/api/ai/test', { method: 'POST' });
  const r = res.results || {};
  const fmt = (n, i) => i?.ok ? `✅ <strong>${n}</strong>：已就绪` : `⚪ <strong>${n}</strong>：未启动（自动使用内置引擎）`;
  box.innerHTML = [fmt('Ollama', r.ollama), fmt('SD WebUI', r.sdWebui), fmt('ComfyUI', r.comfyui), fmt('本地 3D GLB Bridge', r.local3dApi)].join('<br>');
});
document.getElementById('form-ai-config').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  await network.api('/api/ai/config', {
    method: 'POST',
    body: JSON.stringify({
      ollamaEnabled: f.ollamaEnabled.checked,
      ollamaUrl: f.ollamaUrl.value.trim(),
      ollamaModel: f.ollamaModel.value.trim(),
      imageBackend: f.imageBackend.value,
      sdWebuiUrl: f.sdWebuiUrl.value.trim(),
      comfyuiUrl: f.comfyuiUrl.value.trim(),
      model3dBackend: f.model3dBackend.value,
      local3dApiUrl: f.local3dApiUrl.value.trim(),
    }),
  });
  showToast('🤖 本地 AI 引擎配置已保存！', 'success');
  dialogAi.close();
});

// Unified Gold Ledger Modal
document.getElementById('btn-wallet').addEventListener('click', async () => {
  document.getElementById('wallet-modal-balance').textContent = currentBalance;
  document.getElementById('wallet-ledger-mode').textContent = nodeInfo?.ledgerMode === 'federated-client' ? '联邦跨服同步账本' : '本机主账本 (Primary Bank)';
  document.getElementById('wallet-ledger-url').textContent = nodeInfo?.ledgerUrl || network.baseUrl;
  const txListEl = document.getElementById('wallet-tx-list');
  const lbEl = document.getElementById('wallet-leaderboard');
  txListEl.innerHTML = '<div class="muted-note">加载中...</div>';
  lbEl.innerHTML = '<div class="muted-note">加载中...</div>';
  openModal(dialogWallet);

  try {
    const [hist, lb] = await Promise.all([
      network.api(`/api/ledger/history/${encodeURIComponent(network.profile.playerId)}?limit=25`),
      network.api('/api/ledger/leaderboard?limit=10'),
    ]);
    txListEl.innerHTML = (hist.transactions || []).length
      ? hist.transactions.map((tx) => {
          const isInc = tx.to === network.profile.playerId;
          return `<div class="list-row"><span>${escapeHtml(tx.memo || tx.type)}</span><span class="${isInc ? 'amt-plus' : 'amt-minus'}">${isInc ? '+' : '-'}${tx.amount} ◈</span></div>`;
        }).join('')
      : '<div class="muted-note">暂无流水</div>';
    lbEl.innerHTML = (lb.leaderboard || []).length
      ? lb.leaderboard.map((row, i) => `<div class="list-row"><span>#${i + 1} ${escapeHtml(row.name)}</span><strong style="color:var(--accent-gold)">${row.balance} ◈</strong></div>`).join('')
      : '<div class="muted-note">暂无排行</div>';
  } catch {
    txListEl.innerHTML = '<div class="muted-note">加载失败</div>';
  }
});

// ==================== Unrestricted Entity Workshop, One-Click Multiplayer & Server Code Editor ====================
async function openEntityWorkshop(entity) {
  const titleEl = document.getElementById('entity-dialog-title');
  const bodyEl = document.getElementById('entity-dialog-body');
  titleEl.textContent = `🛠 作品工坊 · ${entity.prompt.slice(0, 22)}`;

  let existingCode = '';
  let existingRuntime = entity.scriptMeta?.runtime || (entity.minigame?.gameType === 'arcade' ? 'arcade-html' : 'world3d');
  try {
    const res = await network.api(`/api/entities/${encodeURIComponent(currentWorld.id)}/${encodeURIComponent(entity.id)}/code`);
    if (res.ok) { existingCode = res.code || ''; existingRuntime = res.runtime || existingRuntime; }
  } catch { /* ignore */ }

  const imgPreview = entity.type === 'image' && entity.imageUrl
    ? `<img class="entity-preview-img" src="${escapeHtml(entity.imageUrl.startsWith('data:') || entity.imageUrl.startsWith('http') ? entity.imageUrl : network.baseUrl + entity.imageUrl)}" alt="" />`
    : '';

  bodyEl.innerHTML = `
    ${imgPreview}
    <div class="muted-note">
      创作者：<strong>${escapeHtml(entity.authorName || '旅者')}</strong> · 引擎：${escapeHtml(entity.engine || 'OmniRealm')} ·
      赞：❤️ ${entity.likes || 0} · 联机状态：<strong>${entity.multiplayerEnabled ? '🌐 已开启多人联机' : '单人展示'}</strong>
    </div>
    <div class="btn-row">
      ${entity.type === 'minigame' ? '<button type="button" id="ws-play-mp" class="primary-btn">🎮 立即进入联机游玩</button>' : ''}
      <button type="button" id="ws-toggle-mp" class="secondary-btn">${entity.multiplayerEnabled ? '🌐 关闭联机状态' : '🌐 一键添加多人联机功能'}</button>
      <button type="button" id="ws-tip" class="gold-btn">❤️ 打赏作者 (25 ◈ MWC)</button>
      <button type="button" id="ws-delete" class="danger-btn">🗑 移除</button>
    </div>

    <form id="ws-transform-form" class="sub-panel">
      <h3>📐 自由变换与自带金币定价（全服实时同步）</h3>
      <div class="three-col">
        <label>缩放倍数 (0.2~8x) <input type="number" step="0.1" min="0.2" max="8" name="scale" value="${entity.scale || 1}" /></label>
        <label>朝向角度 (弧度) <input type="number" step="0.2" name="rotationY" value="${Number(entity.rotationY || 0).toFixed(2)}" /></label>
        <label>游玩/使用价格 (◈ MWC) <input type="number" min="0" max="100000" name="price" value="${entity.price || 0}" /></label>
      </div>
      <button type="submit" class="secondary-btn">应用变换与金币定价</button>
    </form>

    <form id="ws-code-form" class="sub-panel">
      <h3>💻 服务端托管全部交互与游戏代码（零限制编辑）</h3>
      <div class="two-col">
        <label>运行模式
          <select name="runtime">
            <option value="world3d" ${existingRuntime === 'world3d' ? 'selected' : ''}>3D 世界互动脚本 (跳板/电梯/载具/盲盒/发光)</option>
            <option value="arcade-html" ${existingRuntime === 'arcade-html' ? 'selected' : ''}>完整 HTML5/JS 多人联机街机游戏代码</option>
          </select>
        </label>
        <label>快捷交互模板（一键填入代码）
          <select name="template">
            <option value="${entity.scriptMeta?.template || 'custom'}">保持当前</option>
            <option value="jumppad">🚀 超级弹射跳板</option>
            <option value="elevator">⬆️ 全服同步升降电梯</option>
            <option value="vehicle">🏎 可驾驶悬浮载具</option>
            <option value="vending">🎁 万象金币互动盲盒</option>
            <option value="beacon">✨ 全服互动变色信标</option>
          </select>
        </label>
      </div>
      <label>游戏/交互源代码（永久保存在服务器端并同步所有玩家）
        <textarea name="code" class="code-editor" placeholder="可自由编写 3D 交互脚本或完整 HTML5/Canvas 多人小游戏代码...">${escapeHtml(existingCode)}</textarea>
      </label>
      <button type="submit" class="primary-btn">💾 保存代码到服务器并同步全服</button>
    </form>
  `;

  bodyEl.querySelector('#ws-play-mp')?.addEventListener('click', () => {
    dialogEntity.close();
    launchEntityGame(entity);
  });

  bodyEl.querySelector('#ws-toggle-mp').addEventListener('click', () => {
    network.send({ type: 'entity_toggle_mp', entityId: entity.id, enabled: !entity.multiplayerEnabled });
    dialogEntity.close();
  });

  bodyEl.querySelector('#ws-tip').addEventListener('click', () => {
    network.send({ type: 'entity_tip', entityId: entity.id });
    dialogEntity.close();
  });

  bodyEl.querySelector('#ws-delete').addEventListener('click', () => {
    network.send({ type: 'entity_delete', entityId: entity.id });
    dialogEntity.close();
  });

  bodyEl.querySelector('#ws-transform-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    network.send({
      type: 'entity_transform',
      entityId: entity.id,
      scale: Number(f.scale.value) || 1,
      rotationY: Number(f.rotationY.value) || 0,
      price: Number(f.price.value) || 0,
    });
    showToast('✅ 已实时同步模型尺寸与金币定价！', 'success');
    dialogEntity.close();
  });

  bodyEl.querySelector('#ws-code-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const res = await network.api(`/api/entities/${encodeURIComponent(currentWorld.id)}/${encodeURIComponent(entity.id)}/code`, {
      method: 'POST',
      body: JSON.stringify({
        runtime: f.runtime.value,
        template: f.template.value,
        code: f.code.value,
        multiplayerEnabled: true,
      }),
    });
    if (res.ok) {
      showToast('💻 游戏与交互代码已托管到服务器并全服生效！', 'success');
      dialogEntity.close();
    }
  });

  openModal(dialogEntity);
}

// Profile Modal
document.getElementById('btn-profile').addEventListener('click', () => {
  const form = document.getElementById('form-profile');
  form.name.value = network.profile.name;
  form.avatarColor.value = network.profile.avatarColor;
  openModal(dialogProfile);
});
document.getElementById('form-profile').addEventListener('submit', (e) => {
  e.preventDefault();
  const updated = network.saveProfile({
    name: e.target.name.value.trim() || network.profile.name,
    avatarColor: e.target.avatarColor.value || '#0ea5e9',
  });
  const pos = localAvatar.position.clone();
  const rotY = localAvatar.rotation.y;
  playersRoot.remove(localAvatar);
  localAvatar = createAvatarMesh({ name: updated.name, avatarColor: updated.avatarColor, isLocal: true });
  localAvatar.position.copy(pos);
  localAvatar.rotation.y = rotY;
  playersRoot.add(localAvatar);
  controller.setAvatar(localAvatar);
  network.connect(network.baseUrl, network.currentWorldId);
  showToast('👤 化身与根据地外观已同步！', 'success');
  dialogProfile.close();
});

// ==================== Proximity Detection & Radar Minimap ====================
function updateProximityInteractable() {
  if (minigameRunner.isRunning() || controller.activeVehicle || controller.sittingEntity) {
    interactPrompt.hidden = true;
    nearestInteractable = null;
    return;
  }

  let best = null;
  let bestDist = 4.8;
  const px = localAvatar.position.x;
  const pz = localAvatar.position.z;

  for (const [, pMesh] of portalMeshes) {
    const portal = pMesh.userData.portal;
    const d = Math.hypot(px - portal.position.x, pz - portal.position.z);
    if (d < bestDist) {
      bestDist = d;
      best = { kind: 'portal', data: portal, label: portal.label, sub: portal.remoteUrl ? '跨服免费传送' : '本服世界切换' };
    }
  }

  for (const [, eMesh] of entityMeshes) {
    const ent = eMesh.userData.entity;
    const d = Math.hypot(px - (ent.position?.x || 0), pz - (ent.position?.z || 0));

    // Auto proximity trigger for jump pads!
    if (ent.scriptMeta?.template === 'jumppad' && d < 2.2) {
      const cd = scriptCooldowns.get(ent.id) || 0;
      if (performance.now() > cd) {
        scriptCooldowns.set(ent.id, performance.now() + 1400);
        executeInteractiveScript(ent, eMesh, 'proximity');
      }
    }

    if (d < bestDist) {
      bestDist = d;
      const usable = ent.usable || ent.blueprint?.usable;
      if (ent.type === 'minigame') {
        best = {
          kind: 'minigame',
          key: 'E',
          data: ent,
          label: `开始联机游玩 · ${ent.minigame?.title || ent.prompt}`,
          sub: `${ent.price > 0 ? `门票 ${ent.price}◈` : '免费游玩赢金币'}`,
        };
      } else if (usable) {
        best = {
          kind: 'usable',
          key: 'F',
          data: ent,
          label: `${usable.label} · ${ent.prompt.slice(0, 18)}`,
          sub: '按 F 直接上手 · 按 E 打开工坊/改代码',
        };
      } else if (ent.scriptMeta) {
        best = {
          kind: 'script',
          key: 'E',
          data: ent,
          label: `互动 · ${ent.prompt.slice(0, 18)}`,
          sub: `${ent.scriptMeta.summary?.slice(0, 22) || '服务端交互脚本'}`,
        };
      } else {
        best = {
          kind: 'entity',
          key: 'E',
          data: ent,
          label: `打开作品工坊「${ent.prompt.slice(0, 16)}」`,
          sub: `一键加联机 / 改代码 / 调大小 / 打赏 ❤️ ${ent.likes || 0}`,
        };
      }
    }
  }

  nearestInteractable = best;
  if (best) {
    interactPrompt.hidden = false;
    interactKey.textContent = best.key || 'E';
    interactText.textContent = best.label;
    interactSub.textContent = best.sub;
  } else {
    interactPrompt.hidden = true;
  }
}

function drawMinimap() {
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const scale = 1.2;

  minimapCtx.clearRect(0, 0, w, h);
  minimapCtx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  minimapCtx.lineWidth = 1;
  for (const r of [24, 48, 68]) {
    minimapCtx.beginPath();
    minimapCtx.arc(cx, cy, r, 0, Math.PI * 2);
    minimapCtx.stroke();
  }

  const px = localAvatar.position.x;
  const pz = localAvatar.position.z;

  const drawDot = (wx, wz, color, size = 3.5) => {
    const dx = (wx - px) * scale;
    const dz = (wz - pz) * scale;
    const clampedR = Math.hypot(dx, dz);
    const ratio = clampedR > 64 ? 64 / clampedR : 1;
    minimapCtx.fillStyle = color;
    minimapCtx.beginPath();
    minimapCtx.arc(cx + dx * ratio, cy + dz * ratio, size, 0, Math.PI * 2);
    minimapCtx.fill();
  };

  // Draw Homesteads (my own plot is bright gold!)
  for (const hs of worldHomesteads) {
    const isMine = myHomestead && hs.playerId === myHomestead.playerId;
    drawDot(hs.x, hs.z, isMine ? '#ffd166' : 'rgba(52, 211, 153, 0.7)', isMine ? 5 : 3.2);
  }
  for (const [, pMesh] of portalMeshes) drawDot(pMesh.userData.portal.position.x, pMesh.userData.portal.position.z, '#ff4d8d', 4.2);
  for (const [, eMesh] of entityMeshes) {
    const ent = eMesh.userData.entity;
    drawDot(ent.position.x, ent.position.z, ent.type === 'minigame' ? '#ffb703' : '#a855f7', 3);
  }
  for (const [, rp] of remotePlayers) drawDot(rp.mesh.position.x, rp.mesh.position.z, '#34d399', 4);

  const fwdX = -Math.sin(controller.yaw);
  const fwdZ = -Math.cos(controller.yaw);
  const ang = Math.atan2(fwdZ, fwdX);
  minimapCtx.fillStyle = 'rgba(56, 189, 248, 0.28)';
  minimapCtx.beginPath();
  minimapCtx.moveTo(cx, cy);
  minimapCtx.arc(cx, cy, 24, ang - 0.45, ang + 0.45);
  minimapCtx.closePath();
  minimapCtx.fill();

  minimapCtx.fillStyle = '#38bdf8';
  minimapCtx.beginPath();
  minimapCtx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  minimapCtx.fill();
}

// ==================== Main Loop ====================
let lastTime = performance.now();
let lastNetSync = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const tSec = now * 0.001;

  controller.update(dt, minigameRunner.getActivePlatforms());
  minigameRunner.update(dt, localAvatar);

  // Detect crossing the North Mountain Pass into the Endless Creative Plain!
  if (currentWorld?.id === 'azure-valley') {
    const outsideNow = localAvatar.position.z < -152 || Math.hypot(localAvatar.position.x, localAvatar.position.z) > 165;
    if (outsideNow && !inEndlessPlain) {
      inEndlessPlain = true;
      showToast('🌍 已穿出山谷通道，进入「一望无际自由创世平原」— 可在此无限自由建造！', 'success');
    } else if (!outsideNow && inEndlessPlain && localAvatar.position.z > -135 && Math.hypot(localAvatar.position.x, localAvatar.position.z) < 150) {
      inEndlessPlain = false;
    }
  }

  // Update GTA Vehicle Speedometer HUD while driving/flying/sailing/piloting
  if (controller.activeVehicle) {
    const v = controller.activeVehicle;
    vhSpeedEl.textContent = Math.round(Math.abs(v.speed) * 4.2);
    vhTurboEl.hidden = !v.boosting;
    if (v.kind === 'fly') {
      vhAltEl.hidden = false;
      vhAltEl.textContent = `高度 ${Math.round(v.altitude)}m`;
    }
  }

  for (const [, rp] of remotePlayers) {
    rp.mesh.position.lerp(rp.targetPos, Math.min(1, dt * 10));
    let diff = rp.targetRotY - rp.mesh.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rp.mesh.rotation.y += diff * Math.min(1, dt * 10);
    animateAvatar(rp.mesh, rp.action, dt);
  }

  // Animate Sunny Sky Clouds, Endless Horizon Ground, Water Shader, Windmill, Birds, Petals, Waterfall & Landmarks
  for (const prop of animatedEnvProps) {
    if (prop.followPlayer) {
      prop.followPlayer.position.x = localAvatar.position.x;
      prop.followPlayer.position.z = localAvatar.position.z;
    }
    if (prop.endlessGround) {
      const step = prop.tileStep || 10;
      prop.endlessGround.position.x = Math.round(localAvatar.position.x / step) * step;
      prop.endlessGround.position.z = Math.round(localAvatar.position.z / step) * step;
    }
    if (prop.driftSpeed) {
      prop.orbitAngle += dt * 0.012 * prop.driftSpeed;
      prop.mesh.position.x = Math.cos(prop.orbitAngle) * prop.orbitRadius;
      prop.mesh.position.z = Math.sin(prop.orbitAngle) * prop.orbitRadius;
    }
    if (prop.waterShader) {
      prop.waterShader.uniforms.uTime.value = tSec;
    }
    if (prop.windmillHub) {
      prop.windmillHub.rotation.z -= dt * 0.85;
    }
    if (prop.waterfall) {
      prop.waterfall.material.opacity = 0.44 + Math.sin(tSec * 5.0) * 0.1;
    }
    if (prop.bird) {
      prop.angle += dt * prop.speed;
      prop.bird.position.set(
        Math.cos(prop.angle) * prop.radius,
        prop.baseY + Math.sin(tSec * 1.4 + prop.phase) * 1.5,
        Math.sin(prop.angle) * prop.radius
      );
      prop.bird.rotation.y = -prop.angle;
      const flap = Math.sin(tSec * 7.5 + prop.phase) * 0.45;
      prop.leftW.rotation.z = flap;
      prop.rightW.rotation.z = -flap;
    }
    if (prop.petals) {
      const pAttr = prop.petals.geometry.attributes.position;
      for (let i = 0; i < pAttr.count; i++) {
        let py = pAttr.getY(i) - dt * 0.85;
        let px = pAttr.getX(i) + Math.sin(tSec + i) * dt * 0.55;
        if (py < 0.3) py = 20 + Math.random() * 6;
        pAttr.setXY(i, px, py);
      }
      pAttr.needsUpdate = true;
    }
    if (prop.rotY) prop.mesh.rotation.y += dt * prop.rotY;
    if (prop.bob) prop.mesh.position.y = prop.baseY + Math.sin(tSec * 1.6) * prop.bob;
  }

  for (const [, pMesh] of portalMeshes) {
    pMesh.userData.outerRing.rotation.z += dt * 0.85;
    pMesh.userData.innerRing.rotation.z -= dt * 1.4;
    pMesh.userData.vortex.material.opacity = 0.25 + Math.sin(tSec * 3.0) * 0.08;
  }

  for (const [, eMesh] of entityMeshes) {
    const ent = eMesh.userData.entity;
    const anim = eMesh.userData.animation;
    if (anim?.rotateY) eMesh.userData.content.rotation.y += dt * anim.rotateY;
    if (anim?.bob) eMesh.userData.content.position.y = Math.sin(tSec * 2.0 + eMesh.userData.spawnTime * 0.001) * anim.bob;
    if (eMesh.userData.minigameHolo) {
      eMesh.userData.minigameHolo.rotation.y += dt * 1.6;
      eMesh.userData.minigameHolo.position.y = 3.35 + Math.sin(tSec * 2.6) * 0.22;
    }
    // Live multiplayer elevator height lerp
    if (ent?.scriptMeta?.template === 'elevator') {
      const targetY = ent.sharedState?.lifted ? 6.2 : 0;
      eMesh.position.y += (targetY - eMesh.position.y) * Math.min(1, dt * 4);
    }
  }

  for (const [, beam] of holoBeams) {
    beam.userData.scanRing.position.y = 0.4 + ((tSec * 2.8) % 4.2);
    beam.userData.beam.rotation.y += dt * 2.5;
  }

  updateProximityInteractable();
  drawMinimap();

  if (now - lastNetSync > 66) {
    lastNetSync = now;
    network.send({
      type: 'move',
      position: {
        x: Number(localAvatar.position.x.toFixed(2)),
        y: Number(localAvatar.position.y.toFixed(2)),
        z: Number(localAvatar.position.z.toFixed(2)),
      },
      rotationY: Number(localAvatar.rotation.y.toFixed(3)),
      action: controller.action,
    });
    if (controller.activeVehicle) {
      const v = controller.activeVehicle;
      network.send({
        type: 'entity_drive_sync',
        entityId: v.entityId,
        position: {
          x: Number(v.mesh.position.x.toFixed(2)),
          y: Number(v.mesh.position.y.toFixed(2)),
          z: Number(v.mesh.position.z.toFixed(2)),
        },
        rotationY: Number(v.mesh.rotation.y.toFixed(3)),
        driverId: network.profile.playerId,
        persist: false,
      });
    }
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

network.connect(window.location.origin, 'azure-valley');
requestAnimationFrame(animate);
