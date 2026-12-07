import * as THREE from 'three';

export function makeTextSprite(text, { bg = 'rgba(8,14,28,0.78)', border = '#00f0ff', color = '#ffffff', fontSize = 28 } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = `700 ${fontSize}px "Segoe UI", "Microsoft YaHei", sans-serif`;
  const metrics = ctx.measureText(text);
  const padX = 22;
  const w = Math.max(140, Math.ceil(metrics.width + padX * 2));
  const h = fontSize + 24;
  canvas.width = w;
  canvas.height = h;

  ctx.font = `700 ${fontSize}px "Segoe UI", "Microsoft YaHei", sans-serif`;
  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(3, 3, w - 6, h - 6, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  const aspect = w / h;
  sprite.scale.set(0.45 * aspect, 0.45, 1);
  return sprite;
}

export function createAvatarMesh({ name, avatarColor = '#0ea5e9', isLocal = false }) {
  const root = new THREE.Group();
  const primary = new THREE.Color(avatarColor);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: '#25344d',
    metalness: 0.35,
    roughness: 0.32,
    clearcoat: 0.45,
  });
  const jacketMat = new THREE.MeshPhysicalMaterial({
    color: '#f8fafc',
    metalness: 0.12,
    roughness: 0.28,
    clearcoat: 0.6,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: primary,
    emissive: primary,
    emissiveIntensity: 0.65,
    metalness: 0.6,
    roughness: 0.18,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: '#0c2340',
    emissive: primary,
    emissiveIntensity: 0.5,
    metalness: 0.3,
    roughness: 0.05,
    clearcoat: 1.0,
  });

  // Smooth Stylized Capsule Legs & Boots
  const legGeo = new THREE.CapsuleGeometry(0.115, 0.46, 8, 12);
  const leftLeg = new THREE.Mesh(legGeo, bodyMat);
  leftLeg.position.set(-0.15, 0.42, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, bodyMat);
  rightLeg.position.set(0.15, 0.42, 0);
  rightLeg.castShadow = true;

  // Sleek Tapered Futuristic Jacket Torso + Shoulder Pauldrons
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.22, 0.78, 16), jacketMat);
  torso.position.set(0, 1.16, 0);
  torso.castShadow = true;

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), accentMat);
  core.position.set(0, 1.24, 0.27);

  // Sleek Aero Wing-Pack
  const backpack = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.3, 8, 12), accentMat);
  backpack.position.set(0, 1.22, -0.25);
  backpack.castShadow = true;

  // Smooth Capsule Arms with Shoulder Spheres
  const armGeo = new THREE.CapsuleGeometry(0.09, 0.44, 8, 12);
  const leftArm = new THREE.Mesh(armGeo, jacketMat);
  leftArm.position.set(-0.39, 1.15, 0);
  leftArm.castShadow = true;
  const rightArm = new THREE.Mesh(armGeo, jacketMat);
  rightArm.position.set(0.39, 1.15, 0);
  rightArm.castShadow = true;

  // Socket on right hand for equipped weapons/tools
  const handSocket = new THREE.Group();
  handSocket.position.set(0, -0.32, 0.22);
  rightArm.add(handSocket);

  // Smooth Rounded Sci-Fi Helmet Head + Curved Glass Visor
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), jacketMat);
  head.position.set(0, 1.82, 0);
  head.castShadow = true;

  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 12, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.34, Math.PI * 0.3), visorMat);
  visor.position.set(0, 1.84, 0.04);
  visor.rotation.y = Math.PI / 2;

  if (isLocal) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.68, 32),
      new THREE.MeshBasicMaterial({ color: primary, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);
  }

  root.add(leftLeg, rightLeg, torso, core, backpack, leftArm, rightArm, head, visor);

  const nameTag = makeTextSprite(name || '创世者', { border: avatarColor });
  nameTag.position.set(0, 2.52, 0);
  root.add(nameTag);

  root.userData = {
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    handSocket,
    torso,
    head,
    nameTag,
    chatSprite: null,
    chatExpireAt: 0,
    walkPhase: 0,
    swingTimer: 0,
  };

  return root;
}

export function showAvatarChatBubble(avatarRoot, text) {
  if (avatarRoot.userData.chatSprite) {
    avatarRoot.remove(avatarRoot.userData.chatSprite);
    avatarRoot.userData.chatSprite.material.map?.dispose();
    avatarRoot.userData.chatSprite.material.dispose();
  }
  const bubble = makeTextSprite(text.slice(0, 26), {
    bg: 'rgba(15, 25, 52, 0.92)',
    border: '#ffd166',
    color: '#fff8dc',
    fontSize: 24,
  });
  bubble.position.set(0, 3.05, 0);
  avatarRoot.add(bubble);
  avatarRoot.userData.chatSprite = bubble;
  avatarRoot.userData.chatExpireAt = performance.now() + 5500;
}

export function animateAvatar(avatarRoot, action, dt) {
  const ud = avatarRoot.userData;
  if (!ud) return;

  if (ud.chatSprite && performance.now() > ud.chatExpireAt) {
    avatarRoot.remove(ud.chatSprite);
    ud.chatSprite.material.map?.dispose();
    ud.chatSprite.material.dispose();
    ud.chatSprite = null;
  }

  if (ud.swingTimer > 0) {
    ud.swingTimer = Math.max(0, ud.swingTimer - dt * 5);
    ud.rightArm.rotation.x = -1.6 + Math.sin(ud.swingTimer * Math.PI) * -1.4;
  }

  if (action === 'sit' || action === 'drive') {
    ud.leftLeg.rotation.x = -1.35;
    ud.rightLeg.rotation.x = -1.35;
    ud.leftArm.rotation.x = action === 'drive' ? -0.95 : -0.35;
    if (ud.swingTimer <= 0) ud.rightArm.rotation.x = action === 'drive' ? -0.95 : -0.35;
    return;
  }

  const speed = action === 'run' ? 14 : action === 'walk' ? 9 : 0;
  if (speed > 0) {
    ud.walkPhase += dt * speed;
    const swing = Math.sin(ud.walkPhase) * (action === 'run' ? 0.78 : 0.48);
    ud.leftLeg.rotation.x = swing;
    ud.rightLeg.rotation.x = -swing;
    ud.leftArm.rotation.x = -swing * 0.85;
    if (ud.swingTimer <= 0) ud.rightArm.rotation.x = swing * 0.85;
  } else if (action === 'jump') {
    ud.leftLeg.rotation.x = 0.32;
    ud.rightLeg.rotation.x = -0.25;
    ud.leftArm.rotation.x = -0.65;
    if (ud.swingTimer <= 0) ud.rightArm.rotation.x = -0.65;
  } else {
    ud.leftLeg.rotation.x *= 0.82;
    ud.rightLeg.rotation.x *= 0.82;
    ud.leftArm.rotation.x *= 0.82;
    if (ud.swingTimer <= 0) ud.rightArm.rotation.x *= 0.82;
  }
}

export class GtaThirdPersonController {
  constructor({ camera, domElement, avatar }) {
    this.camera = camera;
    this.domElement = domElement;
    this.avatar = avatar;

    this.keys = new Set();
    this.yaw = 0; // behind avatar looking into -Z
    this.pitch = 0.28;
    this.distance = 7.4;
    this.velocityY = 0;
    this.isGrounded = true;
    this.action = 'idle';
    this.aimLockMode = false;
    this.inputEnabled = true;
    this.speedBoost = 1.0;

    // Direct Usable Vehicle / Flight / Mech / Seating State
    this.activeVehicle = null; // { entityId, kind: 'drive'|'fly'|'boat'|'mech', mesh, spec, speed, heading, altitude, boosting }
    this.sittingEntity = null; // { entityId, seatPos, rotY }

    this._dragging = false;
    this._lastX = 0;
    this._lastY = 0;
    this._camTarget = new THREE.Vector3();
    this._camPos = new THREE.Vector3();

    this._bindEvents();
  }

  setAvatar(newAvatar) {
    this.avatar = newAvatar;
  }

  enterVehicle(entity, mesh) {
    this.exitSeat();
    const spec = entity.usable || { kind: 'drive', maxSpeed: 28, boostSpeed: 44, seatOffset: [0, 0.85, -0.1] };
    const heading = mesh.rotation.y || 0;
    this.activeVehicle = {
      entityId: entity.id,
      name: entity.prompt,
      kind: spec.kind || 'drive',
      mesh,
      spec,
      speed: 0,
      heading,
      altitude: Math.max(0, mesh.position.y || 0),
      boosting: false,
      drifting: false,
    };
    // Align GTA follow camera cleanly behind the vehicle
    this.yaw = heading + Math.PI;
    this.distance = Math.max(this.distance, 8.8);
  }

  exitVehicle() {
    if (!this.activeVehicle) return null;
    const v = this.activeVehicle;
    this.activeVehicle = null;
    // Place player neatly beside the vehicle door on ground
    const sideX = Math.cos(v.heading) * 2.6;
    const sideZ = -Math.sin(v.heading) * 2.6;
    this.avatar.position.set(
      v.mesh.position.x + sideX,
      Math.max(0, v.mesh.position.y),
      v.mesh.position.z + sideZ
    );
    this.velocityY = 0;
    this.distance = 7.4;
    return v;
  }

  enterSeat(entity, mesh) {
    if (this.activeVehicle) this.exitVehicle();
    const off = entity.usable?.seatOffset || [0, 0.9, 0.1];
    const seatWorld = new THREE.Vector3(off[0], off[1], off[2]).applyAxisAngle(new THREE.Vector3(0, 1, 0), mesh.rotation.y).add(mesh.position);
    this.sittingEntity = { entityId: entity.id, name: entity.prompt, seatWorld, rotY: mesh.rotation.y };
    this.avatar.position.copy(seatWorld);
    this.avatar.rotation.y = mesh.rotation.y;
    this.action = 'sit';
  }

  exitSeat() {
    if (!this.sittingEntity) return false;
    const s = this.sittingEntity;
    this.sittingEntity = null;
    this.avatar.position.y = 0;
    this.avatar.position.x += Math.sin(s.rotY) * 1.4;
    this.avatar.position.z += Math.cos(s.rotY) * 1.4;
    return true;
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (!this.inputEnabled) return;
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this._dragging = false; });

    this.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
    this.domElement.addEventListener('mousedown', (e) => {
      if (!this.inputEnabled) return;
      if (e.button === 2 || e.button === 1) {
        this._dragging = true;
        this._lastX = e.clientX;
        this._lastY = e.clientY;
      }
    });
    window.addEventListener('mouseup', () => { this._dragging = false; });
    window.addEventListener('mousemove', (e) => {
      if (!this.inputEnabled) return;
      if (document.pointerLockElement === this.domElement) {
        this.yaw -= e.movementX * 0.0026;
        this.pitch = Math.max(-0.22, Math.min(1.05, this.pitch + e.movementY * 0.0022));
      } else if (this._dragging) {
        const dx = e.clientX - this._lastX;
        const dy = e.clientY - this._lastY;
        this._lastX = e.clientX;
        this._lastY = e.clientY;
        this.yaw -= dx * 0.005;
        this.pitch = Math.max(-0.22, Math.min(1.05, this.pitch + dy * 0.004));
      }
    });

    this.domElement.addEventListener('wheel', (e) => {
      if (!this.inputEnabled) return;
      this.distance = Math.max(3.6, Math.min(18, this.distance + e.deltaY * 0.006));
    }, { passive: true });
  }

  clearInput() {
    this.keys.clear();
    this._dragging = false;
  }

  launch(vy = 18) {
    if (this.activeVehicle) return;
    this.exitSeat();
    this.velocityY = vy;
    this.isGrounded = false;
  }

  getForwardDirection() {
    return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
  }

  _updateVehicle(dt) {
    const v = this.activeVehicle;
    const mesh = v.mesh;
    const isFly = v.kind === 'fly';
    const isMech = v.kind === 'mech';

    const accelInput = this.inputEnabled
      ? (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0)
      : 0;
    const steerInput = this.inputEnabled
      ? (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) - (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0)
      : 0;
    const boost = this.inputEnabled && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    const spaceHeld = this.inputEnabled && this.keys.has('Space');
    const downHeld = this.inputEnabled && (this.keys.has('KeyC') || this.keys.has('ControlLeft'));

    v.boosting = boost && Math.abs(accelInput) > 0;
    v.drifting = !isFly && !isMech && spaceHeld && Math.abs(v.speed) > 6;

    const maxSpd = boost ? (v.spec.boostSpeed || 44) : (v.spec.maxSpeed || 28);
    const accelRate = boost ? 34 : 22;

    if (accelInput > 0) {
      v.speed = Math.min(maxSpd, v.speed + accelRate * dt);
    } else if (accelInput < 0) {
      v.speed = Math.max(-maxSpd * 0.45, v.speed - accelRate * 1.15 * dt);
    } else {
      // Natural friction slowdown
      const drag = v.drifting ? 14 : 9.5;
      if (Math.abs(v.speed) < drag * dt) v.speed = 0;
      else v.speed -= Math.sign(v.speed) * drag * dt;
    }

    // Realistic steering: car turns smoothly while rolling (or briskly in place for fly/mech)
    const steerRate = isFly ? 2.1 : isMech ? 2.4 : v.drifting ? 2.8 : 2.15;
    if (steerInput !== 0) {
      if (isFly || isMech) {
        v.heading += steerInput * steerRate * dt;
      } else {
        const dirSign = v.speed >= -0.2 ? 1 : -1;
        const speedFactor = Math.min(1, Math.abs(v.speed) / 4.5 + 0.25);
        v.heading += steerInput * steerRate * dirSign * speedFactor * dt;
      }
    }

    // Advance vehicle position freely into the endless horizon!
    const fwdX = Math.sin(v.heading);
    const fwdZ = Math.cos(v.heading);
    mesh.position.x = Math.max(-50000, Math.min(50000, mesh.position.x + fwdX * v.speed * dt));
    mesh.position.z = Math.max(-50000, Math.min(50000, mesh.position.z + fwdZ * v.speed * dt));

    if (isFly) {
      if (spaceHeld) v.altitude = Math.min(72, v.altitude + 14 * dt);
      else if (downHeld) v.altitude = Math.max(0, v.altitude - 14 * dt);
      else if (v.altitude < 2.2 && Math.abs(v.speed) > 4) v.altitude = Math.min(3.5, v.altitude + 4 * dt);
      mesh.position.y = v.altitude;
    } else if (isMech) {
      if (spaceHeld && mesh.position.y <= 0.05) this.velocityY = 14.5;
      this.velocityY -= 26 * dt;
      mesh.position.y = Math.max(0, mesh.position.y + this.velocityY * dt);
      if (mesh.position.y <= 0) this.velocityY = 0;
    } else {
      mesh.position.y = 0;
    }

    mesh.rotation.y = v.heading;
    // Slight realistic body tilt when steering or accelerating!
    mesh.userData.content.rotation.z = THREE.MathUtils.lerp(
      mesh.userData.content.rotation.z || 0,
      steerInput * (isFly ? -0.28 : 0.06) * Math.min(1, Math.abs(v.speed) / 12),
      Math.min(1, dt * 8)
    );

    // Spin wheels proportionally to speed & toggle Nitro flames!
    if (mesh.userData.wheels) {
      for (const w of mesh.userData.wheels) w.rotation.x += v.speed * dt * 2.1;
    }
    if (mesh.userData.flames) {
      for (const f of mesh.userData.flames) {
        f.visible = v.boosting || (isFly && Math.abs(v.speed) > 3);
        if (f.visible) f.scale.y = 0.8 + Math.random() * 0.65;
      }
    }

    // Position player avatar neatly inside the driver seat
    const off = v.spec.seatOffset || [0, 0.85, -0.1];
    const seatLocal = new THREE.Vector3(off[0], off[1], off[2]).applyAxisAngle(new THREE.Vector3(0, 1, 0), v.heading);
    this.avatar.position.copy(mesh.position).add(seatLocal);
    this.avatar.rotation.y = v.heading;
    this.action = 'drive';
    animateAvatar(this.avatar, 'drive', dt);

    // GTA auto-follow camera smoothly drifts behind vehicle unless player is manually orbiting
    if (!this._dragging && document.pointerLockElement !== this.domElement) {
      const targetYaw = v.heading + Math.PI;
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 3.8);
    }

    const camDist = this.distance + (v.boosting ? 1.8 : 0);
    const lookTarget = new THREE.Vector3(mesh.position.x, mesh.position.y + (isFly ? 2.8 : 1.9), mesh.position.z);
    const horiz = Math.cos(this.pitch) * camDist;
    const vert = Math.sin(this.pitch) * camDist;
    const desiredCam = new THREE.Vector3(
      lookTarget.x + Math.sin(this.yaw) * horiz,
      Math.max(1.2, lookTarget.y + vert),
      lookTarget.z + Math.cos(this.yaw) * horiz
    );
    this._camPos.lerp(desiredCam, Math.min(1, dt * 11));
    this._camTarget.lerp(lookTarget, Math.min(1, dt * 14));
    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._camTarget);
  }

  update(dt, platforms = []) {
    if (!this.avatar) return;

    if (this.activeVehicle) {
      this._updateVehicle(dt);
      return;
    }

    let moveX = 0;
    let moveZ = 0;
    if (this.inputEnabled) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    }

    // Stand up automatically if player presses WASD while sitting
    if (this.sittingEntity) {
      if (moveX !== 0 || moveZ !== 0 || (this.inputEnabled && this.keys.has('Space'))) {
        this.exitSeat();
      } else {
        this.action = 'sit';
        animateAvatar(this.avatar, 'sit', dt);
        this._updateFootCamera(dt);
        return;
      }
    }

    const sprinting = this.inputEnabled && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    const speed = (sprinting ? 14.5 : 8.4) * this.speedBoost;

    if (moveX !== 0 || moveZ !== 0) {
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const dir = new THREE.Vector3().addScaledVector(forward, moveZ).addScaledVector(right, moveX).normalize();

      this.avatar.position.x = Math.max(-50000, Math.min(50000, this.avatar.position.x + dir.x * speed * dt));
      this.avatar.position.z = Math.max(-50000, Math.min(50000, this.avatar.position.z + dir.z * speed * dt));

      if (!this.aimLockMode) {
        const targetRot = Math.atan2(dir.x, dir.z);
        let diff = targetRot - this.avatar.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.avatar.rotation.y += diff * Math.min(1, dt * 12);
      }
      this.action = this.isGrounded ? (sprinting ? 'run' : 'walk') : 'jump';
    } else {
      this.action = this.isGrounded ? 'idle' : 'jump';
    }

    if (this.aimLockMode) this.avatar.rotation.y = this.yaw + Math.PI;

    if (this.inputEnabled && this.keys.has('Space') && this.isGrounded) {
      this.velocityY = 10.6;
      this.isGrounded = false;
    }

    const prevY = this.avatar.position.y;
    this.velocityY -= 25.5 * dt;
    this.avatar.position.y += this.velocityY * dt;

    let floorY = 0;
    for (const p of platforms) {
      const dx = Math.abs(this.avatar.position.x - p.x);
      const dz = Math.abs(this.avatar.position.z - p.z);
      if (dx <= p.halfW + 0.38 && dz <= p.halfD + 0.38) {
        if (prevY >= p.topY - 0.35 && this.avatar.position.y <= p.topY + 0.15 && this.velocityY <= 0) {
          floorY = Math.max(floorY, p.topY);
        }
      }
    }

    if (this.avatar.position.y <= floorY) {
      this.avatar.position.y = floorY;
      this.velocityY = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    animateAvatar(this.avatar, this.action, dt);
    this._updateFootCamera(dt);
  }

  _updateFootCamera(dt) {
    const effectiveDist = this.aimLockMode ? 4.4 : this.distance;
    const shoulderOffset = this.aimLockMode ? 0.85 : 0.45;
    const rightVec = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const lookAtTarget = new THREE.Vector3(
      this.avatar.position.x + rightVec.x * shoulderOffset,
      this.avatar.position.y + 1.85,
      this.avatar.position.z + rightVec.z * shoulderOffset
    );

    const horizDist = Math.cos(this.pitch) * effectiveDist;
    const vertDist = Math.sin(this.pitch) * effectiveDist;
    const desiredCamPos = new THREE.Vector3(
      lookAtTarget.x + Math.sin(this.yaw) * horizDist,
      Math.max(0.8, lookAtTarget.y + vertDist),
      lookAtTarget.z + Math.cos(this.yaw) * horizDist
    );

    this._camPos.lerp(desiredCamPos, Math.min(1, dt * 14));
    this._camTarget.lerp(lookAtTarget, Math.min(1, dt * 16));
    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._camTarget);
  }
}
