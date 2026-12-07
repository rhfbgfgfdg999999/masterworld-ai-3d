import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeTextSprite } from './avatarController.js';
import {
  getGrassTexture,
  getPlazaStoneTexture,
  getRoadTexture,
  getWoodTexture,
  createAnimatedWaterMaterial,
} from './textures.js';

const gltfLoader = new GLTFLoader();
const textureLoader = new THREE.TextureLoader();

function createSkyDome(topHex, horizonHex) {
  const geo = new THREE.SphereGeometry(950, 36, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(topHex || '#1b6cd4') },
      horizonColor: { value: new THREE.Color(horizonHex || '#c6ecff') },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vWorldPosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        float t = clamp(pow(max(h, 0.0), 0.54), 0.0, 1.0);
        vec3 col = mix(horizonColor, topColor, t);
        float horizonGlow = exp(-abs(h) * 8.5) * 0.14;
        col += vec3(1.0, 0.96, 0.86) * horizonGlow;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

// Continuous mountain ring surrounding the valley, WITH a wide scenic North Pass (z < -20, |x| < 20)
// that opens out into the truly ENDLESS creative frontier plain beyond z = -148!
function buildScenicTerrain() {
  const size = 340;
  const segs = 128;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cMeadow = new THREE.Color('#ffffff');
  const cHill = new THREE.Color('#6db365');
  const cRock = new THREE.Color('#788794');
  const cSnow = new THREE.Color('#f7fbff');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);

    // Mountain ring sits smoothly between r = 78 and r = 158, then fades cleanly back down to y = 0
    // so outside the ring (and straight through the North Pass) lies the infinite flat meadow!
    let h = 0;
    if (r > 78 && r < 164) {
      const innerT = Math.min(1, (r - 78) / 38);
      const outerT = Math.min(1, (164 - r) / 32);
      const ringMask = innerT * innerT * (3 - 2 * innerT) * (outerT * outerT * (3 - 2 * outerT));

      // Carve a grand flat scenic canyon pass heading straight North (-Z) at x ≈ 0!
      let passMask = 1.0;
      if (z < -20) {
        const absX = Math.abs(x);
        if (absX < 15) {
          passMask = 0.0;
        } else if (absX < 38) {
          const pt = (absX - 15) / 23;
          passMask = pt * pt * (3 - 2 * pt);
        }
      }

      const n1 = Math.sin(x * 0.032 + 0.5) * Math.cos(z * 0.028 - 0.3);
      const n2 = Math.sin(x * 0.068 - z * 0.058) * 0.5;
      const n3 = Math.cos(x * 0.12 + z * 0.1) * 0.25;
      const ridge = 1.0 - Math.abs(Math.sin(x * 0.025 - z * 0.026));
      h = Math.max(0, (24 + ridge * 40 + (n1 + n2 + n3) * 18) * ringMask * passMask);
    }

    pos.setY(i, h);

    if (h < 1.2) tmp.copy(cMeadow);
    else if (h < 18) tmp.copy(cMeadow).lerp(cHill, (h - 1.2) / 16.8);
    else if (h < 34) tmp.copy(cHill).lerp(cRock, (h - 18) / 16);
    else tmp.copy(cRock).lerp(cSnow, Math.min(1, (h - 34) / 10));

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: getGrassTexture(),
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.01;
  mesh.receiveShadow = true;
  return mesh;
}

// Endless Horizon Gateway & Highway leading North through the mountain pass into the infinite plain!
function buildEndlessPassGateway(envGroup) {
  // Highway stretching from the Plaza Ring Road (z = -24) through the canyon pass far into the Endless Plain!
  const highwayLen = 520;
  const hwTex = getRoadTexture().clone();
  hwTex.needsUpdate = true;
  hwTex.repeat.set(32, 1);
  const hwGeo = new THREE.PlaneGeometry(highwayLen, 10.5);
  hwGeo.rotateX(-Math.PI / 2);
  hwGeo.rotateY(Math.PI / 2);
  const highway = new THREE.Mesh(
    hwGeo,
    new THREE.MeshStandardMaterial({ map: hwTex, roughness: 0.62, metalness: 0.08 })
  );
  highway.position.set(0, 0.04, -24 - highwayLen / 2);
  highway.receiveShadow = true;
  envGroup.add(highway);

  // Grand Luminous Archway at the Canyon Pass Entrance (z = -56)
  const archGroup = new THREE.Group();
  archGroup.position.set(0, 0, -56);
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#f1ede4', roughness: 0.42, metalness: 0.15 });
  const glowMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 1.35 });

  for (const sx of [-7.5, 7.5]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 11.5, 12), stoneMat);
    pillar.position.set(sx, 5.75, 0);
    pillar.castShadow = true;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 9.8, 0.28), glowMat);
    strip.position.set(sx > 0 ? sx - 0.92 : sx + 0.92, 5.6, 0.4);
    archGroup.add(pillar, strip);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(17.8, 1.4, 2.2), stoneMat);
  topBeam.position.set(0, 11.4, 0);
  topBeam.castShadow = true;
  const topGlow = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.28, 2.35), glowMat);
  topGlow.position.set(0, 10.65, 0);
  archGroup.add(topBeam, topGlow);

  const archSign = makeTextSprite('∞ 无限创世通道 · 驶出一望无际自由平原', {
    bg: 'rgba(10, 24, 48, 0.92)',
    border: '#38bdf8',
    color: '#ffffff',
    fontSize: 28,
  });
  archSign.position.set(0, 13.6, 0);
  archSign.scale.multiplyScalar(1.45);
  archGroup.add(archSign);
  envGroup.add(archGroup);

  // Guiding Light Pylons along the Canyon Pass & into the Endless Plain!
  const pylonMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65, roughness: 0.3 });
  const orbMat = new THREE.MeshStandardMaterial({ color: '#e0f2fe', emissive: '#38bdf8', emissiveIntensity: 1.5 });
  for (let z = -34; z >= -240; z -= 22) {
    for (const sx of [-6.4, 6.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 4.4, 8), pylonMat);
      p.position.set(sx, 2.2, z);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), orbMat);
      orb.position.set(sx, 4.55, z);
      envGroup.add(p, orb);
    }
  }

  // Exit Arch Marker where the Endless Plain opens up completely (z = -152)
  const frontierSign = makeTextSprite('🌍 一望无际自由创世平原 · 无边界任意生成', {
    bg: 'rgba(6, 78, 59, 0.9)',
    border: '#34d399',
    color: '#ecfdf5',
    fontSize: 26,
  });
  frontierSign.position.set(0, 8.5, -152);
  frontierSign.scale.multiplyScalar(1.4);
  envGroup.add(frontierSign);
}

function createFluffyClouds(animatedProps) {
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#e6f5ff',
    emissiveIntensity: 0.42,
    roughness: 0.94,
    transparent: true,
    opacity: 0.92,
  });

  for (let i = 0; i < 28; i++) {
    const cluster = new THREE.Group();
    const puffs = 4 + (i % 4);
    for (let j = 0; j < puffs; j++) {
      const r = 3.8 + ((i * 7 + j * 13) % 10) * 0.42;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), cloudMat);
      puff.position.set((j - puffs / 2) * 3.8, (j % 2) * 1.4, ((j * 3) % 3 - 1) * 2.1);
      puff.scale.set(1.4, 0.62, 1.05);
      cluster.add(puff);
    }
    const angle = (i / 28) * Math.PI * 2 + (i % 3) * 0.14;
    const radius = 58 + (i % 5) * 34;
    const y = 44 + (i % 4) * 11;
    cluster.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    cloudGroup.add(cluster);
    animatedProps.push({
      mesh: cluster,
      driftSpeed: 0.65 + (i % 4) * 0.25,
      orbitRadius: radius,
      orbitAngle: angle,
      baseY: y,
    });
  }
  return cloudGroup;
}

function createFloatingPetals(animatedProps) {
  const count = 160;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 120;
    positions[i * 3 + 1] = 1.5 + Math.random() * 22;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 120;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: '#ffd6eb', size: 0.36, transparent: true, opacity: 0.85 });
  const points = new THREE.Points(geo, mat);
  animatedProps.push({ petals: points });
  return points;
}

function createSoaringBirds(animatedProps) {
  const group = new THREE.Group();
  const birdMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) {
    const bird = new THREE.Group();
    const wingGeo = new THREE.PlaneGeometry(0.95, 0.28);
    const leftW = new THREE.Mesh(wingGeo, birdMat);
    leftW.position.x = -0.45;
    leftW.rotation.x = -Math.PI / 2;
    const rightW = new THREE.Mesh(wingGeo, birdMat);
    rightW.position.x = 0.45;
    rightW.rotation.x = -Math.PI / 2;
    bird.add(leftW, rightW);
    const radius = 28 + (i % 3) * 14;
    const angle = (i / 8) * Math.PI * 2;
    const y = 19 + (i % 4) * 4;
    bird.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    group.add(bird);
    animatedProps.push({ bird, leftW, rightW, radius, angle, speed: 0.22 + (i % 3) * 0.06, baseY: y, phase: i * 1.1 });
  }
  return group;
}

function createDetailedTree(isSakura, scale = 1) {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#704423', roughness: 0.88 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.36 * scale, 3.2 * scale, 8), trunkMat);
  trunk.position.y = 1.6 * scale;
  trunk.castShadow = true;
  tree.add(trunk);

  // Sculpted branches
  for (let b = 0; b < 2; b++) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.14 * scale, 1.4 * scale, 6), trunkMat);
    br.position.set(b === 0 ? 0.42 * scale : -0.42 * scale, 2.5 * scale, 0);
    br.rotation.z = b === 0 ? -0.65 : 0.65;
    tree.add(br);
  }

  const palette = isSakura ? ['#ff9ecd', '#ffb8db', '#ffe0f0'] : ['#2b8f47', '#3ea654', '#58bd63'];
  const clusters = [
    [0, 3.9, 0, 1.75],
    [-1.05, 3.25, 0.45, 1.2],
    [1.05, 3.35, -0.35, 1.25],
    [0.15, 4.95, 0.1, 1.1],
    [-0.35, 3.4, -0.95, 1.05],
  ];
  clusters.forEach(([cx, cy, cz, cr], idx) => {
    const leafMat = new THREE.MeshStandardMaterial({ color: palette[idx % palette.length], roughness: 0.72 });
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(cr * scale, 1), leafMat);
    puff.position.set(cx * scale, cy * scale, cz * scale);
    puff.castShadow = true;
    puff.receiveShadow = true;
    tree.add(puff);
  });
  return tree;
}

function createLakesideWindmill(animatedProps) {
  const wm = new THREE.Group();
  wm.position.set(-34, 0, -28);
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 2.8, 11.5, 12),
    new THREE.MeshStandardMaterial({ color: '#f8f4ec', roughness: 0.65 })
  );
  tower.position.y = 5.75;
  tower.castShadow = true;
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(2.15, 2.8, 12),
    new THREE.MeshStandardMaterial({ color: '#c84b31', roughness: 0.55 })
  );
  roof.position.y = 12.8;
  roof.castShadow = true;
  wm.add(tower, roof);

  const hub = new THREE.Group();
  hub.position.set(0, 10.6, 2.0);
  const sailMat = new THREE.MeshStandardMaterial({ color: '#fff8e7', roughness: 0.6 });
  const woodMat = new THREE.MeshStandardMaterial({ map: getWoodTexture(), roughness: 0.75 });
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.2, 0.14), woodMat);
    spar.position.y = 2.6;
    const sail = new THREE.Mesh(new THREE.BoxGeometry(1.15, 4.0, 0.05), sailMat);
    sail.position.set(0.62, 3.0, 0.04);
    arm.add(spar, sail);
    hub.add(arm);
  }
  wm.add(hub);
  animatedProps.push({ windmillHub: hub });
  return wm;
}

function addValleyNature(envGroup, animatedProps) {
  // Radiant Golden Sun & Atmospheric Halo
  const sun = new THREE.Mesh(new THREE.SphereGeometry(12, 24, 20), new THREE.MeshBasicMaterial({ color: '#fffbe6' }));
  sun.position.set(110, 125, -180);
  envGroup.add(sun);
  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(22, 20, 16),
    new THREE.MeshBasicMaterial({ color: '#ffe89e', transparent: true, opacity: 0.24 })
  );
  sunHalo.position.copy(sun.position);
  envGroup.add(sunHalo);

  // Drifting Fluffy Clouds, Soaring Birds & Drifting Cherry Petals
  envGroup.add(createFluffyClouds(animatedProps));
  envGroup.add(createSoaringBirds(animatedProps));
  envGroup.add(createFloatingPetals(animatedProps));

  // Sunlit Marble Compass Central Plaza
  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(16.8, 17.6, 0.18, 64),
    new THREE.MeshStandardMaterial({ map: getPlazaStoneTexture(), roughness: 0.48, metalness: 0.08 })
  );
  plaza.position.y = 0.05;
  plaza.receiveShadow = true;
  envGroup.add(plaza);

  // Scenic Circular Driving Boulevard around the Plaza (r = 21.5 ~ 27.5)
  const roadGeo = new THREE.RingGeometry(21.5, 27.5, 96);
  roadGeo.rotateX(-Math.PI / 2);
  // Radial UVs so lane markings follow the circle!
  const rPos = roadGeo.attributes.position;
  const rUv = roadGeo.attributes.uv;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const z = rPos.getZ(i);
    const ang = (Math.atan2(z, x) + Math.PI) / (Math.PI * 2);
    const rad = (Math.hypot(x, z) - 21.5) / 6.0;
    rUv.setXY(i, ang, rad);
  }
  const roadMesh = new THREE.Mesh(
    roadGeo,
    new THREE.MeshStandardMaterial({ map: getRoadTexture(), roughness: 0.62, metalness: 0.08 })
  );
  roadMesh.position.y = 0.035;
  roadMesh.receiveShadow = true;
  envGroup.add(roadMesh);

  // Warm Classical Street Lamps along the Plaza Ring
  const lampPostMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.3 });
  const lampBulbMat = new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: '#ffcf66', emissiveIntensity: 1.4 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.35;
    const lx = Math.cos(a) * 18.2;
    const lz = Math.sin(a) * 18.2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 4.2, 8), lampPostMat);
    post.position.set(lx, 2.1, lz);
    post.castShadow = true;
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), lampBulbMat);
    globe.position.set(lx, 4.3, lz);
    envGroup.add(post, globe);
  }

  // Grand Marble Fountain + Floating Sky Crystal at center-north of plaza
  const fountainOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 4.2, 0.75, 24),
    new THREE.MeshStandardMaterial({ color: '#f3efe6', roughness: 0.35, metalness: 0.1 })
  );
  fountainOuter.position.set(0, 0.45, -3);
  fountainOuter.castShadow = true;
  fountainOuter.receiveShadow = true;
  envGroup.add(fountainOuter);

  const fountainWaterMat = createAnimatedWaterMaterial();
  const fountainWater = new THREE.Mesh(new THREE.CircleGeometry(3.15, 32), fountainWaterMat);
  fountainWater.rotation.x = -Math.PI / 2;
  fountainWater.position.set(0, 0.85, -3);
  envGroup.add(fountainWater);
  animatedProps.push({ waterShader: fountainWaterMat });

  const spireCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.35, 0),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 0.65, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.9 })
  );
  spireCrystal.scale.set(0.82, 1.85, 0.82);
  spireCrystal.position.set(0, 3.8, -3);
  envGroup.add(spireCrystal);
  animatedProps.push({ mesh: spireCrystal, baseY: 3.8, rotY: 0.65, bob: 0.35 });

  // Shimmering Animated Turquoise Lake + Sandy Shore + Wooden Pier + Mountain Waterfall!
  const lakeShore = new THREE.Mesh(
    new THREE.CircleGeometry(21.5, 48),
    new THREE.MeshStandardMaterial({ color: '#e2cea6', roughness: 0.86 })
  );
  lakeShore.rotation.x = -Math.PI / 2;
  lakeShore.position.set(42, 0.03, -8);
  lakeShore.receiveShadow = true;
  envGroup.add(lakeShore);

  const lakeWaterMat = createAnimatedWaterMaterial();
  const lakeGeo = new THREE.CircleGeometry(19.2, 48);
  const lakeWater = new THREE.Mesh(lakeGeo, lakeWaterMat);
  lakeWater.rotation.x = -Math.PI / 2;
  lakeWater.position.set(42, 0.11, -8);
  envGroup.add(lakeWater);
  animatedProps.push({ waterShader: lakeWaterMat });

  // Scenic Wooden Pier with Textured Planks
  const woodMat = new THREE.MeshStandardMaterial({ map: getWoodTexture(), roughness: 0.72 });
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.24, 3.2), woodMat);
  pierDeck.position.set(27.5, 0.38, -8);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  envGroup.add(pierDeck);
  for (const px of [23.8, 27.5, 31.2]) {
    for (const pz of [-9.4, -6.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.2, 8), woodMat);
      post.position.set(px, 0.5, pz);
      envGroup.add(post);
    }
  }

  // Distant Sparkling Mountain Waterfall feeding the valley!
  const waterfall = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.4, 32, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.52, side: THREE.DoubleSide })
  );
  waterfall.position.set(78, 16, -68);
  envGroup.add(waterfall);
  animatedProps.push({ waterfall });

  // Scenic Lakeside Windmill Landmark
  envGroup.add(createLakesideWindmill(animatedProps));

  // Grand North Mountain Pass Highway & Gateway into the Endless Creative Plain!
  buildEndlessPassGateway(envGroup);

  // Lush Multi-Cluster Trees & Sakura Blossoms (keep pass highway clear!)
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + (i % 3) * 0.07;
    const r = 30 + ((i * 23) % 52);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.hypot(x - 42, z + 8) < 22) continue;
    if (Math.hypot(x, z) < 28.5) continue;
    if (Math.hypot(x + 34, z + 28) < 8) continue;
    if (z < -18 && Math.abs(x) < 16) continue; // keep North Endless Pass completely clear!

    const tree = createDetailedTree(i % 4 === 0, 0.85 + (i % 4) * 0.18);
    tree.position.set(x, 0, z);
    envGroup.add(tree);
  }
}

export function buildWorldEnvironment(world) {
  const envGroup = new THREE.Group();
  const animatedProps = [];
  const theme = world.theme || 'valley';

  const skyDome = createSkyDome(world.skyTop, world.skyHorizon || world.skyBottom);
  envGroup.add(skyDome);
  animatedProps.push({ followPlayer: skyDome });

  if (theme === 'valley' || theme === 'forest') {
    // Truly Endless Horizon Ground Sheet that smoothly follows the player to infinity!
    const endlessGrassTex = getGrassTexture().clone();
    endlessGrassTex.needsUpdate = true;
    endlessGrassTex.repeat.set(220, 220);
    const endlessGround = new THREE.Mesh(
      new THREE.PlaneGeometry(2400, 2400),
      new THREE.MeshStandardMaterial({ map: endlessGrassTex, roughness: 0.9, metalness: 0.02 })
    );
    endlessGround.rotation.x = -Math.PI / 2;
    endlessGround.position.y = -0.02;
    endlessGround.receiveShadow = true;
    envGroup.add(endlessGround);
    animatedProps.push({ endlessGround, tileStep: 2400 / 220 });

    envGroup.add(buildScenicTerrain());
    addValleyNature(envGroup, animatedProps);
  } else {
    const groundMat = new THREE.MeshStandardMaterial({
      color: world.groundColor || '#0c0b16',
      roughness: theme === 'cyber' ? 0.35 : 0.85,
      metalness: theme === 'cyber' ? 0.45 : 0.04,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(380, 380), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    envGroup.add(ground);

    if (theme === 'cyber') {
      const grid = new THREE.GridHelper(260, 65, new THREE.Color('#ff2a85'), new THREE.Color('#2c1654'));
      grid.position.y = 0.02;
      grid.material.opacity = 0.38;
      grid.material.transparent = true;
      envGroup.add(grid);
      for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * Math.PI * 2;
        const radius = 44 + (i % 3) * 14;
        const h = 18 + ((i * 19) % 38);
        const w = 6 + (i % 4) * 2;
        const b = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, w),
          new THREE.MeshStandardMaterial({ color: '#141229', metalness: 0.72, roughness: 0.22 })
        );
        b.position.set(Math.cos(angle) * radius, h / 2, Math.sin(angle) * radius);
        envGroup.add(b);
        const stripColor = i % 2 === 0 ? '#ff2a85' : '#00f0ff';
        const stripMat = new THREE.MeshStandardMaterial({ color: stripColor, emissive: stripColor, emissiveIntensity: 1.6 });
        const stripTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.4, w + 0.2), stripMat);
        stripTop.position.set(b.position.x, h - 1.5, b.position.z);
        const stripMid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.25, w + 0.16), stripMat);
        stripMid.position.set(b.position.x, h * 0.55, b.position.z);
        envGroup.add(stripTop, stripMid);
      }
    } else {
      envGroup.add(createFluffyClouds(animatedProps));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r = 34 + (i % 2) * 14;
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(1.1, 1.4, 14 + (i % 3) * 4, 12),
          new THREE.MeshStandardMaterial({ color: '#f2ece1', roughness: 0.4 })
        );
        col.position.set(Math.cos(a) * r, 7, Math.sin(a) * r);
        col.castShadow = true;
        envGroup.add(col);
      }
    }
  }

  return { envGroup, animatedProps };
}

// Upgraded Cozy Stylized Homestead Villa + Garden Fence + Warm Glow!
export function buildHomesteadMesh(homestead, isMine = false) {
  const group = new THREE.Group();
  group.position.set(homestead.x, 0, homestead.z);

  const color = new THREE.Color(homestead.color || '#38bdf8');
  const radius = homestead.radius || 8.5;

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius + 0.5, 0.18, 40),
    new THREE.MeshStandardMaterial({ map: getPlazaStoneTexture(), roughness: 0.62 })
  );
  pad.position.y = 0.06;
  pad.receiveShadow = true;
  group.add(pad);

  const border = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.32, radius + 0.08, 48),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: isMine ? 0.92 : 0.55 })
  );
  border.rotation.x = -Math.PI / 2;
  border.position.y = 0.16;
  group.add(border);

  // Warm Lantern Posts
  const woodMat = new THREE.MeshStandardMaterial({ map: getWoodTexture(), roughness: 0.78 });
  const lampMat = new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: color, emissiveIntensity: 1.3 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const px = Math.cos(a) * (radius - 0.5);
    const pz = Math.sin(a) * (radius - 0.5);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.3, 8), woodMat);
    post.position.set(px, 1.15, pz);
    post.castShadow = true;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), lampMat);
    lamp.position.set(px, 2.4, pz);
    group.add(post, lamp);
  }

  // Stylized Cozy Villa Cottage with Porch, Warm Windows & Chimney
  const cabin = new THREE.Group();
  cabin.position.set(0, 0.14, -4.1);
  const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.45, 3.8), new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.7 }));
  stoneBase.position.y = 0.22;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.7, 3.3), new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.55 }));
  walls.position.y = 1.75;
  walls.castShadow = true;
  walls.receiveShadow = true;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.65, 2.0, 4), new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.15 }));
  roof.position.y = 4.05;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.4, 0.55), new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.8 }));
  chimney.position.set(1.2, 4.1, -0.5);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.8, 0.12), woodMat);
  door.position.set(0, 1.32, 1.68);
  const winMat = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffcf66', emissiveIntensity: 0.95 });
  const winL = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.12), winMat);
  winL.position.set(-1.3, 1.9, 1.68);
  const winR = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.12), winMat);
  winR.position.set(1.3, 1.9, 1.68);
  cabin.add(stoneBase, walls, roof, chimney, door, winL, winR);
  group.add(cabin);

  const badge = makeTextSprite(
    `${isMine ? '⭐ 我的根据地' : '🏡 根据地'} #${homestead.plotNumber} · ${homestead.ownerName}`,
    {
      bg: isMine ? 'rgba(14, 116, 144, 0.92)' : 'rgba(15, 23, 42, 0.84)',
      border: isMine ? '#ffd166' : homestead.color || '#38bdf8',
      color: '#ffffff',
      fontSize: 22,
    }
  );
  badge.position.set(0, 5.8, -4.1);
  group.add(badge);

  group.userData = { homestead };
  return group;
}

export function buildPortalMesh(portal) {
  const group = new THREE.Group();
  group.position.set(portal.position.x, portal.position.y || 0, portal.position.z);
  const color = new THREE.Color(portal.color || '#38bdf8');

  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.1, 0.38, 32),
    new THREE.MeshStandardMaterial({ color: '#f1ede4', metalness: 0.2, roughness: 0.4 })
  );
  pedestal.position.y = 0.19;
  pedestal.receiveShadow = true;
  group.add(pedestal);

  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.25, 0.2, 20, 56),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.95, metalness: 0.7, roughness: 0.18 })
  );
  outerRing.position.y = 2.7;
  group.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.78, 0.08, 14, 42),
    new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: color, emissiveIntensity: 1.3 })
  );
  innerRing.position.y = 2.7;
  group.add(innerRing);

  const vortex = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 36),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
  );
  vortex.position.y = 2.7;
  group.add(vortex);

  const label = makeTextSprite(portal.label || '跨世界传送门', {
    bg: 'rgba(12, 22, 42, 0.88)',
    border: portal.color || '#38bdf8',
    color: '#ffffff',
    fontSize: 23,
  });
  label.position.set(0, 5.5, 0);
  group.add(label);

  group.userData = { portal, outerRing, innerRing, vortex };
  return group;
}

// ==================== High-Detail Sculpted 3D Vehicle & Model Builders ====================

function buildSculptedSupercar(primaryHex, accentHex = '#ffd166') {
  const g = new THREE.Group();
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(primaryHex || '#0ea5e9'),
    metalness: 0.72,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const carbonMat = new THREE.MeshStandardMaterial({ color: '#1a1f2c', metalness: 0.55, roughness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0f2238',
    metalness: 0.15,
    roughness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.78,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.85, roughness: 0.18 });

  // Sculpted low-slung wedge chassis (ExtrudeGeometry side profile!)
  const shape = new THREE.Shape();
  shape.moveTo(-2.35, 0.32);
  shape.lineTo(2.35, 0.32);
  shape.lineTo(2.42, 0.56);
  shape.lineTo(1.85, 0.84);
  shape.lineTo(0.85, 0.96);
  shape.lineTo(0.15, 1.38);
  shape.lineTo(-1.18, 1.36);
  shape.lineTo(-2.15, 0.98);
  shape.lineTo(-2.42, 0.72);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.94,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.1,
    bevelSegments: 4,
  });
  extrudeGeo.center();
  // Rotate so +Z is forward nose!
  extrudeGeo.rotateY(-Math.PI / 2);
  const body = new THREE.Mesh(extrudeGeo, paintMat);
  body.position.set(0, 0.84, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Lower carbon splitter & side skirts
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.12, 4.95), carbonMat);
  splitter.position.set(0, 0.34, 0.04);
  g.add(splitter);

  // Panoramic curved cockpit canopy
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.96, 24, 16), glassMat);
  canopy.scale.set(0.92, 0.52, 1.48);
  canopy.position.set(0, 1.24, -0.22);
  g.add(canopy);

  // Aggressive LED headlights & full-width neon taillight bar
  const headMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e0f7ff', emissiveIntensity: 2.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#ff1e42', emissive: '#ff1e42', emissiveIntensity: 2.2 });
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.12), headMat);
  hlL.position.set(-0.72, 0.72, 2.42);
  const hlR = hlL.clone();
  hlR.position.x = 0.72;
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.1, 0.08), tailMat);
  tailBar.position.set(0, 0.84, -2.44);
  g.add(hlL, hlR, tailBar);

  // GT Carbon Dual-Pylon Rear Spoiler
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.42), carbonMat);
  wing.position.set(0, 1.44, -2.18);
  wing.rotation.x = 0.12;
  const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.24), accentMat);
  strutL.position.set(-0.62, 1.2, -2.12);
  const strutR = strutL.clone();
  strutR.position.x = 0.62;
  g.add(wing, strutL, strutR);

  // 4 Detailed Multi-Spoke Alloy Wheels with Brake Calipers!
  const tireMat = new THREE.MeshStandardMaterial({ color: '#16181f', roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.92, roughness: 0.15 });
  const wheels = [];
  for (const [wx, wz] of [[-1.12, 1.46], [1.12, 1.46], [-1.12, -1.46], [1.12, -1.46]]) {
    const wGrp = new THREE.Group();
    wGrp.position.set(wx, 0.44, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.34, 24), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.36, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 8, 16), accentMat);
    hub.rotation.y = Math.PI / 2;
    hub.position.x = wx > 0 ? 0.16 : -0.16;
    wGrp.add(tire, rim, hub);
    g.add(wGrp);
    wheels.push(wGrp);
  }

  // Dual Nitro Exhaust Flame Cones (illuminated dynamically during Shift Nitro!)
  const flameMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.88 });
  const flameL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.4, 12), flameMat);
  flameL.rotation.x = -Math.PI / 2;
  flameL.position.set(-0.42, 0.46, -3.15);
  flameL.visible = false;
  const flameR = flameL.clone();
  flameR.position.x = 0.42;
  g.add(flameL, flameR);

  g.userData.wheels = wheels;
  g.userData.flames = [flameL, flameR];
  return g;
}

function buildSculptedSpaceship(primaryHex, accentHex = '#38bdf8') {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshPhysicalMaterial({ color: primaryHex || '#e2e8f0', metalness: 0.78, roughness: 0.18, clearcoat: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.3 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#38bdf8', metalness: 0.2, roughness: 0.06, transparent: true, opacity: 0.82 });
  const glowMat = new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 1.6 });

  const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 3.8, 12, 20), hullMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.scale.set(1.15, 1.0, 0.65);
  fuselage.position.set(0, 2.2, 0.2);
  fuselage.castShadow = true;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.1, 16), hullMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 2.18, 3.15);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.58, 20, 14), glassMat);
  canopy.scale.set(0.95, 0.65, 1.9);
  canopy.position.set(0, 2.55, 1.05);

  // Swept Delta Wings
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 1.5);
  wingShape.lineTo(3.6, -1.6);
  wingShape.lineTo(3.4, -2.1);
  wingShape.lineTo(0, -1.4);
  wingShape.lineTo(-3.4, -2.1);
  wingShape.lineTo(-3.6, -1.6);
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04 });
  wingGeo.rotateX(Math.PI / 2);
  const wings = new THREE.Mesh(wingGeo, darkMat);
  wings.position.set(0, 2.15, 0);
  wings.castShadow = true;

  const finL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 1.5), hullMat);
  finL.position.set(-1.35, 2.7, -1.65);
  finL.rotation.z = 0.25;
  const finR = finL.clone();
  finR.position.x = 1.35;
  finR.rotation.z = -0.25;

  const flames = [];
  for (const ex of [-0.65, 0.65]) {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.65, 16), darkMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(ex, 2.18, -2.25);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.8, 14), glowMat);
    core.rotation.x = -Math.PI / 2;
    core.position.set(ex, 2.18, -3.35);
    g.add(nozzle, core);
    flames.push(core);
  }
  g.add(fuselage, nose, canopy, wings, finL, finR);
  g.userData.flames = flames;
  return g;
}

function buildSculptedYacht(primaryHex, accentHex = '#0ea5e9') {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshPhysicalMaterial({ color: primaryHex || '#f8fafc', metalness: 0.25, roughness: 0.18, clearcoat: 0.9 });
  const deckMat = new THREE.MeshStandardMaterial({ map: getWoodTexture(), roughness: 0.65 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#0f2942', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.8 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35 });

  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 3.2);
  hullShape.quadraticCurveTo(1.4, 1.5, 1.25, -2.6);
  hullShape.lineTo(-1.25, -2.6);
  hullShape.quadraticCurveTo(-1.4, 1.5, 0, 3.2);
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.9, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1 });
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 1.0;
  hull.castShadow = true;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 4.4), deckMat);
  deck.position.set(0, 1.08, -0.3);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.85, 2.3), hullMat);
  cabin.position.set(0, 1.55, -0.5);
  cabin.castShadow = true;
  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.45, 1.45), glassMat);
  bridgeGlass.position.set(0, 1.65, 0.1);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 4.6), accentMat);
  stripe.position.set(0, 0.72, -0.2);

  g.add(hull, deck, cabin, bridgeGlass, stripe);
  return g;
}

function createGeometryForPart(part) {
  const [sx, sy, sz] = part.size || [1, 1, 1];
  switch (part.shape) {
    case 'sphere': return new THREE.SphereGeometry(Math.max(0.1, sx), 22, 18);
    case 'capsule': return new THREE.CapsuleGeometry(Math.max(0.1, sx), Math.max(0.1, sy), 10, 18);
    case 'cylinder': return new THREE.CylinderGeometry(Math.max(0.05, sx), Math.max(0.05, sz || sx), Math.max(0.1, sy), 20);
    case 'cone': return new THREE.ConeGeometry(Math.max(0.1, sx), Math.max(0.1, sy), 18);
    case 'torus': return new THREE.TorusGeometry(Math.max(0.1, sx), Math.max(0.03, sy || 0.12), 16, 40);
    case 'octahedron': return new THREE.OctahedronGeometry(Math.max(0.1, sx), 0);
    case 'dodecahedron': return new THREE.DodecahedronGeometry(Math.max(0.1, sx), 0);
    default: return new THREE.BoxGeometry(Math.max(0.05, sx), Math.max(0.05, sy), Math.max(0.05, sz));
  }
}

export function buildEntityMesh(entity, baseUrl = '') {
  const root = new THREE.Group();
  root.position.set(entity.position?.x || 0, entity.position?.y || 0, entity.position?.z || 0);
  root.rotation.y = entity.rotationY || 0;

  const content = new THREE.Group();
  content.scale.setScalar(entity.scale || 1);
  root.add(content);

  let labelY = 4.2;

  if (entity.type === 'model3d' && entity.blueprint) {
    const bp = entity.blueprint;
    const bpScale = (bp.scale || 1) * (entity.scale || 1);
    content.scale.setScalar(bpScale);

    // Use high-detail sculpted meshes for cars, spaceships & yachts!
    const primaryCol = bp.parts?.[0]?.color || '#0ea5e9';
    const accentCol = bp.parts?.[4]?.color || bp.parts?.[1]?.color || '#ffd166';

    if (bp.archetype === 'car') {
      const car = buildSculptedSupercar(primaryCol, accentCol);
      content.add(car);
      root.userData.wheels = car.userData.wheels;
      root.userData.flames = car.userData.flames;
      labelY = 2.75 * bpScale;
    } else if (bp.archetype === 'spaceship') {
      const ship = buildSculptedSpaceship(primaryCol, accentCol);
      content.add(ship);
      root.userData.flames = ship.userData.flames;
      labelY = 4.2 * bpScale;
    } else if (bp.archetype === 'boat') {
      const yacht = buildSculptedYacht(primaryCol, accentCol);
      content.add(yacht);
      labelY = 3.2 * bpScale;
    } else {
      for (const part of bp.parts || []) {
        const geo = createGeometryForPart(part);
        const mat = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(part.color || '#38bdf8'),
          metalness: part.metalness ?? 0.32,
          roughness: part.roughness ?? 0.34,
          clearcoat: (part.metalness ?? 0.3) > 0.5 ? 0.6 : 0.15,
          emissive: new THREE.Color(part.emissive || '#000000'),
          emissiveIntensity: part.emissiveIntensity ?? 0,
          transparent: (part.opacity ?? 1) < 1,
          opacity: part.opacity ?? 1,
        });
        const mesh = new THREE.Mesh(geo, mat);
        const [px, py, pz] = part.pos || [0, 1, 0];
        const [rx, ry, rz] = part.rot || [0, 0, 0];
        mesh.position.set(px, py, pz);
        mesh.rotation.set(rx, ry, rz);
        if (part.shape === 'sphere' || part.shape === 'octahedron' || part.shape === 'dodecahedron') {
          const [sx, sy, sz] = part.size || [1, 1, 1];
          if (sx > 0) mesh.scale.set(1, sy / sx, sz / sx);
        }
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        content.add(mesh);
      }
      const box = new THREE.Box3().setFromObject(content);
      labelY = Math.max(3.1, box.max.y + 0.9);
    }
  } else if (entity.type === 'glb' && entity.glbUrl) {
    const placeholder = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.9),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', wireframe: true })
    );
    placeholder.position.y = 1.4;
    content.add(placeholder);

    const fullUrl = entity.glbUrl.startsWith('http') ? entity.glbUrl : `${baseUrl}${entity.glbUrl}`;
    gltfLoader.load(
      fullUrl,
      (gltf) => {
        content.remove(placeholder);
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        model.scale.setScalar(3.2 / maxDim);
        const scaledBox = new THREE.Box3().setFromObject(model);
        model.position.y -= scaledBox.min.y;
        model.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
        content.add(model);
      },
      undefined,
      (err) => console.warn('[WorldBuilder] GLB load failed:', fullUrl, err)
    );
    labelY = 4.2 * (entity.scale || 1);
  } else if (entity.type === 'image') {
    const frameColor = new THREE.Color(entity.frameColor || '#38bdf8');
    const stand = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, 0.9), new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.3, roughness: 0.4 }));
    stand.position.y = 0.14;
    content.add(stand);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(4.45, 3.6, 0.18), new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: frameColor, emissiveIntensity: 0.3, metalness: 0.5 }));
    frame.position.y = 2.45;
    frame.castShadow = true;
    content.add(frame);

    const fullImgUrl = entity.imageUrl?.startsWith('data:') || entity.imageUrl?.startsWith('http') ? entity.imageUrl : `${baseUrl}${entity.imageUrl}`;
    const tex = textureLoader.load(fullImgUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    const canvasMat = new THREE.MeshBasicMaterial({ map: tex });
    const frontPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.15, 3.3), canvasMat);
    frontPlane.position.set(0, 2.45, 0.1);
    const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.15, 3.3), canvasMat);
    backPlane.position.set(0, 2.45, -0.1);
    backPlane.rotation.y = Math.PI;
    content.add(frontPlane, backPlane);
    labelY = 4.85 * (entity.scale || 1);
  } else if (entity.type === 'minigame') {
    const mg = entity.minigame || {};
    const themeColor = new THREE.Color(mg.themeColor || '#00a8e8');
    const accentColor = new THREE.Color(mg.accentColor || '#ff4d8d');

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.24, 32), new THREE.MeshStandardMaterial({ color: '#f1f5f9', metalness: 0.25, roughness: 0.4 }));
    pad.position.y = 0.12;
    content.add(pad);

    const padRing = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.09, 12, 48), new THREE.MeshStandardMaterial({ color: themeColor, emissive: themeColor, emissiveIntensity: 1.1 }));
    padRing.rotation.x = Math.PI / 2;
    padRing.position.y = 0.26;
    content.add(padRing);

    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.9), new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.25 }));
    kiosk.position.set(0, 1.4, -0.8);
    kiosk.castShadow = true;
    content.add(kiosk);

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.9), new THREE.MeshBasicMaterial({ color: accentColor }));
    screen.position.set(0, 1.85, -0.34);
    content.add(screen);

    const holo = new THREE.Mesh(new THREE.OctahedronGeometry(0.65), new THREE.MeshStandardMaterial({ color: accentColor, emissive: accentColor, emissiveIntensity: 1.1 }));
    holo.position.set(0, 3.35, -0.8);
    content.add(holo);
    root.userData.minigameHolo = holo;
    labelY = 4.55 * (entity.scale || 1);
  }

  const haloColor = entity.type === 'minigame' ? '#ffb703' : entity.scriptMeta ? '#34d399' : entity.type === 'image' ? '#ff4d8d' : '#0ea5e9';
  const baseHalo = new THREE.Mesh(
    new THREE.RingGeometry(1.6, 1.75, 32),
    new THREE.MeshBasicMaterial({ color: haloColor, side: THREE.DoubleSide, transparent: true, opacity: 0.35 })
  );
  baseHalo.rotation.x = -Math.PI / 2;
  baseHalo.position.y = 0.04;
  root.add(baseHalo);

  const usable = entity.usable || entity.blueprint?.usable;
  const usableIcons = { drive: '🏎', fly: '🚀', boat: '⛵', mech: '🤖', sit: '🪑', equip: '⚔️' };
  const usableTag = usable ? ` [按F${usable.label}]` : '';
  const mpTag = !usable && entity.multiplayerEnabled ? ' [🌐联机]' : '';
  const priceTag = entity.price > 0 ? ` (${entity.price}◈)` : '';
  const icon = usable ? (usableIcons[usable.kind] || '✨') : entity.type === 'minigame' ? '🎮' : entity.scriptMeta ? '⚡' : entity.type === 'image' ? '🎨' : '🧊';
  const titleText = entity.type === 'minigame' ? (entity.minigame?.title || entity.prompt) : entity.prompt;

  const label = makeTextSprite(`${icon} ${titleText.slice(0, 16)}${usableTag}${mpTag}${priceTag}`, {
    bg: 'rgba(12, 22, 42, 0.86)',
    border: haloColor,
    color: '#ffffff',
    fontSize: 21,
  });
  label.position.set(0, labelY, 0);
  root.add(label);

  root.userData = {
    ...root.userData,
    entity,
    content,
    spawnTime: performance.now(),
    animation: entity.blueprint?.animation || { rotateY: 0, bob: 0, pulse: false },
  };
  return root;
}

export function createHoloBeam(position, prompt) {
  const group = new THREE.Group();
  group.position.set(position.x, 0, position.z);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.8, 12, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.28, side: THREE.DoubleSide })
  );
  beam.position.y = 6;
  group.add(beam);

  const scanRing = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.08, 12, 36), new THREE.MeshBasicMaterial({ color: '#ff4d8d' }));
  scanRing.rotation.x = Math.PI / 2;
  scanRing.position.y = 0.5;
  group.add(scanRing);

  const label = makeTextSprite(`⚡ 掌握世界生成中: ${prompt.slice(0, 16)}...`, {
    bg: 'rgba(12, 22, 42, 0.9)',
    border: '#38bdf8',
    color: '#e0f2fe',
    fontSize: 22,
  });
  label.position.set(0, 4.8, 0);
  group.add(label);

  group.userData = { beam, scanRing, createdAt: performance.now() };
  return group;
}
