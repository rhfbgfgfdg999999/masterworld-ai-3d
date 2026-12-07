import * as THREE from 'three';

const cache = new Map();

function makeCanvas(w, h, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

export function getGrassTexture() {
  if (cache.has('grass')) return cache.get('grass');
  const tex = makeCanvas(512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#5fb854');
    grad.addColorStop(0.5, '#4ea649');
    grad.addColorStop(1, '#59b252');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Rich painterly grass blades & clover patches
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const len = 4 + Math.random() * 10;
      const shade = Math.random();
      ctx.strokeStyle = shade > 0.65 ? 'rgba(138, 224, 108, 0.35)' : shade > 0.3 ? 'rgba(42, 118, 46, 0.28)' : 'rgba(95, 190, 82, 0.32)';
      ctx.lineWidth = 1 + Math.random() * 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 4, y - len);
      ctx.stroke();
    }
    // Delicate tiny wildflowers
    const flowerColors = ['#fff7cc', '#ffd1e8', '#bae6fd', '#ffffff'];
    for (let i = 0; i < 95; i++) {
      ctx.fillStyle = flowerColors[i % flowerColors.length];
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
  tex.repeat.set(34, 34);
  cache.set('grass', tex);
  return tex;
}

export function getPlazaStoneTexture() {
  if (cache.has('plaza')) return cache.get('plaza');
  const tex = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#ebe5d8';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    // Concentric marble tile rings
    for (let r = 36; r < 252; r += 36) {
      ctx.strokeStyle = 'rgba(148, 136, 118, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Radial stone joints
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.strokeStyle = 'rgba(148, 136, 118, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 36, cy + Math.sin(a) * 36);
      ctx.lineTo(cx + Math.cos(a) * 252, cy + Math.sin(a) * 252);
      ctx.stroke();
    }
    // Golden compass star inlay
    ctx.strokeStyle = 'rgba(217, 165, 58, 0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(220, 175, 74, 0.28)';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a - 0.08) * 90, cy + Math.sin(a - 0.08) * 90);
      ctx.lineTo(cx + Math.cos(a) * 185, cy + Math.sin(a) * 185);
      ctx.lineTo(cx + Math.cos(a + 0.08) * 90, cy + Math.sin(a + 0.08) * 90);
      ctx.closePath();
      ctx.fill();
    }
    // Subtle stone grain
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(120,110,95,0.12)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cache.set('plaza', tex);
  return tex;
}

export function getRoadTexture() {
  if (cache.has('road')) return cache.get('road');
  const tex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.14)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    // Clean scenic road curbs & center dashed line
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, w, 10);
    ctx.fillRect(0, h - 10, w, 10);
    ctx.fillStyle = '#fde047';
    for (let x = 16; x < w; x += 64) {
      ctx.fillRect(x, h / 2 - 3, 34, 6);
    }
  });
  tex.repeat.set(28, 1);
  cache.set('road', tex);
  return tex;
}

export function getWoodTexture() {
  if (cache.has('wood')) return cache.get('wood');
  const tex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#9a633b';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? '#a86e44' : '#8e5a34';
      ctx.fillRect(0, y, w, 30);
      ctx.fillStyle = '#5c361b';
      ctx.fillRect(0, y + 30, w, 2);
    }
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = 'rgba(72, 40, 18, 0.16)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 24 + Math.random() * 40, 1.5);
    }
  });
  tex.repeat.set(3, 2);
  cache.set('wood', tex);
  return tex;
}

export function createAnimatedWaterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color('#38d9e8') },
      uDeepColor: { value: new THREE.Color('#0c68b8') },
      uSunDir: { value: new THREE.Vector3(0.45, 0.65, -0.6).normalize() },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float wave = sin(pos.x * 0.45 + uTime * 2.1) * 0.08 + cos(pos.y * 0.55 - uTime * 1.7) * 0.07;
        pos.z += wave;
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        float distFromCenter = length(vUv - vec2(0.5)) * 2.0;
        vec3 baseCol = mix(uDeepColor, uShallowColor, clamp(distFromCenter * 1.15, 0.0, 1.0));

        // Animated dual-layer water caustics & ripples
        float r1 = sin(vWorldPos.x * 0.85 + uTime * 2.2) * cos(vWorldPos.z * 0.9 - uTime * 1.8);
        float r2 = sin((vWorldPos.x + vWorldPos.z) * 0.6 - uTime * 2.6);
        float ripple = (r1 + r2) * 0.5;

        // Crisp sun specular sparkle
        vec3 normal = normalize(vec3(ripple * 0.18, 1.0, r2 * 0.18));
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(normal, halfVec), 0.0), 48.0);

        // Soft shoreline white foam
        float foam = smoothstep(0.84, 0.99, distFromCenter + ripple * 0.04);

        vec3 finalCol = baseCol + vec3(0.06, 0.14, 0.18) * ripple + vec3(1.0, 0.98, 0.88) * spec * 1.15;
        finalCol = mix(finalCol, vec3(0.95, 0.99, 1.0), foam * 0.72);
        gl_FragColor = vec4(finalCol, 0.91);
      }
    `,
  });
}

export function buildSkyEnvironmentMap(renderer, isDay = true) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const skyGeo = new THREE.SphereGeometry(50, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      top: { value: new THREE.Color(isDay ? '#2277dd' : '#0a0720') },
      mid: { value: new THREE.Color(isDay ? '#b8e5ff' : '#32104f') },
      bot: { value: new THREE.Color(isDay ? '#5ea852' : '#0f1224') },
    },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP;
      void main() {
        float y = normalize(vP).y;
        vec3 c = y > 0.0 ? mix(mid, top, pow(y, 0.6)) : mix(mid, bot, pow(-y, 0.45));
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // Bright sun highlight sphere for crisp metallic car reflections
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(5, 12, 12),
    new THREE.MeshBasicMaterial({ color: isDay ? '#fffbe6' : '#ff5ea8' })
  );
  sunDisc.position.set(22, 26, -24);
  envScene.add(sunDisc);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}
