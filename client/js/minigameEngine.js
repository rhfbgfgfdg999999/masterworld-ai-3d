import * as THREE from 'three';

class SoundFX {
  constructor() {
    this.ctx = null;
  }
  _ensure() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }
  playTone(freq, duration = 0.12, type = 'sine', vol = 0.12, slideTo = null) {
    try {
      this._ensure();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + duration);
      }
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch {
      // ignore audio errors
    }
  }
  laser() {
    this.playTone(880, 0.11, 'sawtooth', 0.08, 220);
  }
  hit() {
    this.playTone(540, 0.09, 'triangle', 0.14, 980);
  }
  coin() {
    this.playTone(720, 0.08, 'sine', 0.12, 1280);
  }
  hurt() {
    this.playTone(180, 0.22, 'sawtooth', 0.12, 75);
  }
  victory() {
    this.playTone(523, 0.12, 'triangle', 0.12);
    setTimeout(() => this.playTone(659, 0.12, 'triangle', 0.12), 110);
    setTimeout(() => this.playTone(784, 0.16, 'triangle', 0.14), 220);
    setTimeout(() => this.playTone(1046, 0.3, 'triangle', 0.16), 340);
  }
}

export class MinigameRunner {
  constructor({ scene, camera, onHudUpdate, onComplete, onToast }) {
    this.scene = scene;
    this.camera = camera;
    this.onHudUpdate = onHudUpdate;
    this.onComplete = onComplete;
    this.onToast = onToast;
    this.sfx = new SoundFX();

    this.active = null;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.raycaster = new THREE.Raycaster();
    this.laserBeams = [];
    this.platforms = [];
  }

  isRunning() {
    return Boolean(this.active);
  }

  getActivePlatforms() {
    return this.active ? this.platforms : [];
  }

  start(entity, avatar) {
    this.stop(false);
    const spec = entity.minigame;
    if (!spec) return;

    const origin = new THREE.Vector3(entity.position.x, 0, entity.position.z);
    this.active = {
      entityId: entity.id,
      spec,
      origin,
      score: 0,
      combo: 0,
      timeLeft: spec.duration || 35,
      targets: [],
      orbs: [],
      beams: [],
      crown: null,
      collected: 0,
      hurtCooldown: 0,
    };
    this.platforms = [];
    this.group.clear();

    // Arena Boundary Ring
    const arenaRing = new THREE.Mesh(
      new THREE.RingGeometry(spec.arenaRadius - 0.35, spec.arenaRadius, 64),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(spec.themeColor || '#00f0ff'),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      })
    );
    arenaRing.rotation.x = -Math.PI / 2;
    arenaRing.position.set(origin.x, 0.06, origin.z);
    this.group.add(arenaRing);

    if (spec.gameType === 'shooter') {
      this._setupShooter();
    } else if (spec.gameType === 'collector') {
      this._setupCollector();
    } else if (spec.gameType === 'parkour') {
      this._setupParkour(avatar);
    } else if (spec.gameType === 'dodger') {
      this._setupDodger(avatar);
    }

    this.sfx.victory();
    this._emitHud();
  }

  _setupShooter() {
    const { spec, origin } = this.active;
    const count = spec.targetCount || 10;
    for (let i = 0; i < count; i++) {
      this._spawnTarget(origin, spec);
    }
  }

  _spawnTarget(origin, spec) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 6 + Math.random() * (spec.arenaRadius - 5);
    const y = 2.0 + Math.random() * 5.2;
    const isGolden = Math.random() > 0.78;
    const color = isGolden ? '#ffd166' : spec.themeColor || '#00f0ff';

    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(isGolden ? 0.55 : 0.75),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1 })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(isGolden ? 0.85 : 1.05, 0.07, 10, 28),
      new THREE.MeshBasicMaterial({ color: spec.accentColor || '#ff2a85' })
    );
    g.add(core, ring);
    g.position.set(origin.x + Math.cos(angle) * radius, y, origin.z + Math.sin(angle) * radius);
    g.userData = {
      isTarget: true,
      points: isGolden ? 150 : 80,
      angle,
      radius,
      baseY: y,
      speed: (isGolden ? 1.1 : 0.55) * (Math.random() > 0.5 ? 1 : -1),
      bobPhase: Math.random() * Math.PI * 2,
    };
    this.group.add(g);
    this.active.targets.push(g);
  }

  _setupCollector() {
    const { spec, origin } = this.active;
    const count = spec.targetCount || 12;
    for (let i = 0; i < count; i++) {
      this._spawnOrb(origin, spec);
    }
  }

  _spawnOrb(origin, spec) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 3.5 + Math.random() * (spec.arenaRadius - 3.5);
    const isSuper = Math.random() > 0.75;
    const y = isSuper ? 2.3 : 1.15;
    const color = isSuper ? '#ffd166' : spec.accentColor || '#00f0ff';

    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(isSuper ? 0.62 : 0.48),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.25 })
    );
    orb.position.set(origin.x + Math.cos(angle) * radius, y, origin.z + Math.sin(angle) * radius);
    orb.userData = { points: isSuper ? 140 : 75, baseY: y, phase: Math.random() * Math.PI * 2 };
    this.group.add(orb);
    this.active.orbs.push(orb);
  }

  _setupParkour(avatar) {
    const { spec, origin } = this.active;
    const steps = spec.targetCount || 9;
    const color = new THREE.Color(spec.themeColor || '#ffd166');
    const accent = new THREE.Color(spec.accentColor || '#00f5d4');

    // Place player near first platform
    avatar.position.set(origin.x + 3.2, 0.1, origin.z + 3.2);

    let lastPos = { x: origin.x + 5, y: 1.2, z: origin.z };
    for (let i = 0; i < steps; i++) {
      const a = i * 0.62;
      const r = 6.5 + (i % 2) * 1.4;
      const px = origin.x + Math.cos(a) * r;
      const pz = origin.z + Math.sin(a) * r;
      const py = 1.25 + i * 1.35;
      const w = 3.1;
      const d = 3.1;

      const plat = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.4, d),
        new THREE.MeshStandardMaterial({
          color: i === steps - 1 ? accent : color,
          emissive: i === steps - 1 ? accent : color,
          emissiveIntensity: 0.45,
          metalness: 0.4,
        })
      );
      plat.position.set(px, py - 0.2, pz);
      plat.receiveShadow = true;
      this.group.add(plat);

      this.platforms.push({ x: px, z: pz, topY: py, halfW: w / 2, halfD: d / 2, visited: false });

      // Bonus coin on alternating platforms
      if (i < steps - 1) {
        const coin = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.42),
          new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#ffaa00', emissiveIntensity: 1.2 })
        );
        coin.position.set(px, py + 1.0, pz);
        coin.userData = { points: 90, baseY: py + 1.0, phase: i };
        this.group.add(coin);
        this.active.orbs.push(coin);
      }
      lastPos = { x: px, y: py, z: pz };
    }

    // Crown trophy on top platform
    const crown = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.55, 0.18, 48, 10),
      new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#ffae00', emissiveIntensity: 1.4, metalness: 0.85 })
    );
    crown.position.set(lastPos.x, lastPos.y + 1.5, lastPos.z);
    this.group.add(crown);
    this.active.crown = crown;
  }

  _setupDodger(avatar) {
    const { spec, origin } = this.active;
    avatar.position.set(origin.x, 0.1, origin.z + 4.5);

    // 2 rotating laser sweep beams
    for (let i = 0; i < 2; i++) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(spec.arenaRadius * 1.9, 0.28, 0.28),
        new THREE.MeshStandardMaterial({ color: '#ff2a85', emissive: '#ff176b', emissiveIntensity: 1.8 })
      );
      beam.position.set(origin.x, 0.65, origin.z);
      beam.rotation.y = (i * Math.PI) / 2;
      beam.userData = { speed: i === 0 ? 1.15 : -0.82 };
      this.group.add(beam);
      this.active.beams.push(beam);
    }

    for (let i = 0; i < 8; i++) {
      this._spawnOrb(origin, spec);
    }
  }

  fireShot(avatar) {
    if (!this.active || this.active.spec.gameType !== 'shooter') return false;
    this.sfx.laser();

    // Raycast from center of camera crosshair
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const meshes = [];
    for (const t of this.active.targets) {
      t.traverse((c) => {
        if (c.isMesh) {
          c.userData._rootTarget = t;
          meshes.push(c);
        }
      });
    }
    const hits = this.raycaster.intersectObjects(meshes, false);
    const startPos = avatar.position.clone().add(new THREE.Vector3(0, 1.55, 0));
    const endPos = hits.length > 0
      ? hits[0].point.clone()
      : this.raycaster.ray.origin.clone().addScaledVector(this.raycaster.ray.direction, 45);

    this._spawnLaserLine(startPos, endPos, this.active.spec.accentColor || '#ff2a85');

    if (hits.length > 0) {
      const targetRoot = hits[0].object.userData._rootTarget;
      const idx = this.active.targets.indexOf(targetRoot);
      if (idx >= 0) {
        this.active.combo += 1;
        const pts = Math.round(targetRoot.userData.points * (1 + Math.min(1.5, this.active.combo * 0.12)));
        this.active.score += pts;
        this.active.collected += 1;
        this.group.remove(targetRoot);
        this.active.targets.splice(idx, 1);
        this.sfx.hit();
        this._spawnTarget(this.active.origin, this.active.spec);
        this._emitHud();
      }
    } else {
      this.active.combo = 0;
      this._emitHud();
    }
    return true;
  }

  _spawnLaserLine(start, end, colorHex) {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.laserBeams.push({ line, expireAt: performance.now() + 130 });
  }

  update(dt, avatar) {
    // Cleanup expired laser tracers
    const now = performance.now();
    for (let i = this.laserBeams.length - 1; i >= 0; i--) {
      if (now > this.laserBeams[i].expireAt) {
        this.scene.remove(this.laserBeams[i].line);
        this.laserBeams[i].line.geometry.dispose();
        this.laserBeams[i].line.material.dispose();
        this.laserBeams.splice(i, 1);
      }
    }

    if (!this.active) return;

    this.active.timeLeft -= dt;
    if (this.active.hurtCooldown > 0) this.active.hurtCooldown -= dt;

    const { spec, origin } = this.active;
    const tSec = now * 0.001;

    // Animate & update Shooter targets
    if (spec.gameType === 'shooter') {
      for (const target of this.active.targets) {
        target.userData.angle += dt * target.userData.speed;
        target.position.x = origin.x + Math.cos(target.userData.angle) * target.userData.radius;
        target.position.z = origin.z + Math.sin(target.userData.angle) * target.userData.radius;
        target.position.y = target.userData.baseY + Math.sin(tSec * 2.5 + target.userData.bobPhase) * 0.5;
        target.rotation.y += dt * 1.8;
      }
    }

    // Animate & collect Orbs (collector, parkour, dodger)
    for (let i = this.active.orbs.length - 1; i >= 0; i--) {
      const orb = this.active.orbs[i];
      orb.rotation.y += dt * 2.4;
      orb.position.y = orb.userData.baseY + Math.sin(tSec * 3.2 + orb.userData.phase) * 0.22;

      const dx = avatar.position.x - orb.position.x;
      const dy = (avatar.position.y + 1.0) - orb.position.y;
      const dz = avatar.position.z - orb.position.z;
      if (dx * dx + dy * dy + dz * dz < 2.2) {
        this.active.score += orb.userData.points;
        this.active.collected += 1;
        this.group.remove(orb);
        this.active.orbs.splice(i, 1);
        this.sfx.coin();
        if (spec.gameType === 'collector' || spec.gameType === 'dodger') {
          this._spawnOrb(origin, spec);
        }
      }
    }

    // Parkour Crown Victory Check
    if (spec.gameType === 'parkour' && this.active.crown) {
      this.active.crown.rotation.y += dt * 2.0;
      const dist = avatar.position.distanceTo(this.active.crown.position);
      if (dist < 2.2) {
        this.active.score += Math.round(500 + this.active.timeLeft * 20);
        this.sfx.victory();
        this.onToast?.('👑 成功登顶云端跑酷！获得额外时间奖励！', 'success');
        this.stop(true);
        return;
      }
    }

    // Dodger rotating laser beams check
    if (spec.gameType === 'dodger') {
      this.active.score += dt * 18;
      for (const beam of this.active.beams) {
        beam.rotation.y += dt * beam.userData.speed;
        if (this.active.hurtCooldown <= 0 && avatar.position.y < 1.05) {
          // Distance from player to beam line segment in XZ
          const relX = avatar.position.x - origin.x;
          const relZ = avatar.position.z - origin.z;
          const rDist = Math.hypot(relX, relZ);
          if (rDist < spec.arenaRadius) {
            const cos = Math.cos(-beam.rotation.y);
            const sin = Math.sin(-beam.rotation.y);
            const localZ = Math.abs(relX * sin + relZ * cos);
            if (localZ < 0.58) {
              this.active.hurtCooldown = 1.1;
              this.active.score = Math.max(0, this.active.score - 80);
              this.sfx.hurt();
              this.onToast?.('⚡ 被脉冲激光击中！-80 分（按 Space 跳起躲避）', 'error');
            }
          }
        }
      }
    }

    if (this.active.timeLeft <= 0) {
      this.stop(true);
      return;
    }

    this._emitHud();
  }

  _emitHud() {
    if (!this.active) {
      this.onHudUpdate(null);
      return;
    }
    const hints = {
      shooter: '点击画面锁定瞄准，鼠标左键射击全息靶标！连击越高得分越翻倍！',
      collector: 'WASD + Shift 冲刺收集场内悬浮能量球，金色球高分！',
      parkour: 'WASD + Space 跳上浮空发光平台，一路冲顶夺取金色王冠！',
      dodger: '按 Space 跳起躲避旋转红激光，同时收集能量球赢取高分！',
    };
    this.onHudUpdate({
      title: this.active.spec.title,
      typeLabel: this.active.spec.gameTypeLabel,
      score: Math.round(this.active.score),
      timeLeft: Math.max(0, Math.ceil(this.active.timeLeft)),
      progress: this.active.spec.gameType === 'shooter' ? `${this.active.combo}x 连击` : `${this.active.collected} 个`,
      hint: hints[this.active.spec.gameType] || '尽情游玩赢取 OASIS Credits!',
      gameType: this.active.spec.gameType,
    });
  }

  stop(submitScore = false) {
    if (!this.active) return;
    const finished = this.active;
    this.active = null;
    this.platforms = [];
    this.group.clear();
    this.onHudUpdate(null);
    if (submitScore && this.onComplete) {
      this.onComplete({ entityId: finished.entityId, score: Math.round(finished.score) });
    }
  }
}
