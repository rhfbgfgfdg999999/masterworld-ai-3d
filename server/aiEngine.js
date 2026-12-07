import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DEFAULT_AI_CONFIG = {
  ollamaEnabled: false,
  ollamaUrl: 'http://127.0.0.1:11434',
  ollamaModel: 'qwen2.5:7b',
  imageBackend: 'procedural', // 'procedural' | 'sd-webui'
  sdWebuiUrl: 'http://127.0.0.1:7860',
  comfyuiUrl: 'http://127.0.0.1:8188',
  model3dBackend: 'procedural', // 'procedural' | 'local-3d-api'
  local3dApiUrl: 'http://127.0.0.1:8001/generate-3d',
};

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function detectPalette(prompt) {
  const p = prompt.toLowerCase();
  const pairs = [
    { re: /霓虹|赛博|cyber|neon|机甲|未来/, primary: '#00d4ff', secondary: '#ff2a85', accent: '#ffe600', metalness: 0.7, roughness: 0.2, emissive: '#00b4ff', emissiveIntensity: 0.45 },
    { re: /金|黄金|皇家|王座|gold|royal|神殿/, primary: '#f5c542', secondary: '#fff1b8', accent: '#ff9900', metalness: 0.82, roughness: 0.18, emissive: '#d49000', emissiveIntensity: 0.25 },
    { re: /火|岩浆|熔岩|烈焰|红|red|fire|lava|龙/, primary: '#ff3b2f', secondary: '#ff9500', accent: '#ffe66d', metalness: 0.35, roughness: 0.35, emissive: '#ff4500', emissiveIntensity: 0.5 },
    { re: /冰|雪|水晶|钻石|玻璃|透明|ice|crystal|diamond|glass/, primary: '#7be8ff', secondary: '#d8f8ff', accent: '#ffffff', metalness: 0.15, roughness: 0.08, emissive: '#44d4ff', emissiveIntensity: 0.4, opacity: 0.8 },
    { re: /樱花|粉|浪漫|甜|pink|sakura|peach/, primary: '#ff7eb9', secondary: '#ffd1e8', accent: '#fff0f6', metalness: 0.12, roughness: 0.45, emissive: '#ff5ca8', emissiveIntensity: 0.2 },
    { re: /森林|翡翠|绿|草原|树|自然|green|forest|jade|emerald/, primary: '#2ecc71', secondary: '#1b7a43', accent: '#a8ff78', metalness: 0.15, roughness: 0.55, emissive: '#19b35b', emissiveIntensity: 0.16 },
    { re: /紫|魔法|星空|宇宙|魔幻|purple|magic|cosmic|galaxy/, primary: '#9b59ff', secondary: '#4c1d95', accent: '#00f5d4', metalness: 0.45, roughness: 0.25, emissive: '#8b3dff', emissiveIntensity: 0.45 },
    { re: /蓝|海洋|海|深海|湖|水|blue|ocean|water|sea/, primary: '#1e90ff', secondary: '#00d2ff', accent: '#b8f2ff', metalness: 0.35, roughness: 0.25, emissive: '#0077ff', emissiveIntensity: 0.28 },
    { re: /黑|暗黑|黑曜石|影|dark|black|obsidian/, primary: '#2b3245', secondary: '#4a556e', accent: '#ff3366', metalness: 0.72, roughness: 0.22, emissive: '#ff1f5a', emissiveIntensity: 0.3 },
    { re: /白|圣洁|云|珍珠|white|cloud|pearl/, primary: '#f0f6ff', secondary: '#c8d9f0', accent: '#38bdf8', metalness: 0.2, roughness: 0.28, emissive: '#7dd3fc', emissiveIntensity: 0.18 },
    { re: /木|复古|古典|中式|亭|桥|wood|ancient|rustic/, primary: '#b5743c', secondary: '#6e3f1c', accent: '#f0b86e', metalness: 0.1, roughness: 0.72, emissive: '#4a2500', emissiveIntensity: 0.04 },
  ];
  for (const item of pairs) {
    if (item.re.test(p)) return item;
  }
  const seed = hashSeed(prompt);
  const hue = seed % 360;
  return {
    primary: `hsl(${hue}, 76%, 54%)`,
    secondary: `hsl(${(hue + 48) % 360}, 68%, 40%)`,
    accent: `hsl(${(hue + 170) % 360}, 88%, 58%)`,
    metalness: 0.38,
    roughness: 0.32,
    emissive: `hsl(${hue}, 82%, 45%)`,
    emissiveIntensity: 0.24,
  };
}

function detectModifiers(prompt) {
  const p = prompt.toLowerCase();
  let scale = 1.0;
  if (/巨大|巨型|超大|宏伟|giant|huge|mega|colossal/.test(p)) scale = 1.85;
  else if (/大|高大|big|large|tall/.test(p)) scale = 1.35;
  else if (/迷你|小巧|微缩|mini|tiny|small/.test(p)) scale = 0.62;

  const animation = {
    rotateY: /旋转|自转|rotate|spin|摩天轮|飞碟|星球|魔法阵|水晶/.test(p) ? 0.8 : 0,
    bob: /悬浮|飘浮|漂浮|浮空|飞|float|hover|ufo|飞船|星球|水晶/.test(p) ? 0.35 : 0,
    pulse: /发光|霓虹|能量|魔法|脉冲|glow|neon|pulse/.test(p),
  };
  return { scale, animation };
}

function makePart(shape, pos, size, color, opts = {}) {
  return {
    shape,
    pos,
    rot: opts.rot || [0, 0, 0],
    size,
    color,
    metalness: opts.metalness ?? 0.32,
    roughness: opts.roughness ?? 0.38,
    emissive: opts.emissive || '#000000',
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    opacity: opts.opacity ?? 1,
  };
}

function detectUsableBehavior(prompt, archetype) {
  const p = prompt.toLowerCase();
  if (archetype === 'car' || /跑车|汽车|机车|摩托|坦克|卡车|越野|赛车|车|car|truck|bike|vehicle|tank/.test(p)) {
    return { kind: 'drive', label: '驾驶载具', maxSpeed: 28, boostSpeed: 44, seatOffset: [0, 0.85, -0.1] };
  }
  if (archetype === 'spaceship' || archetype === 'ufo' || archetype === 'dragon' || /飞船|星舰|战机|飞机|直升机|飞碟|火箭|龙|凤|spaceship|plane|jet|ufo|dragon|helicopter/.test(p)) {
    return { kind: 'fly', label: '升空驾驶', maxSpeed: 30, boostSpeed: 50, seatOffset: [0, 2.2, 0] };
  }
  if (archetype === 'boat' || /船|游艇|帆船|快艇|boat|ship|yacht/.test(p)) {
    return { kind: 'boat', label: '登船航行', maxSpeed: 24, boostSpeed: 36, seatOffset: [0, 1.35, -0.3] };
  }
  if (archetype === 'mech' || /机甲|机器人|高达|mech|gundam|robot/.test(p)) {
    return { kind: 'mech', label: '驾驶机甲', maxSpeed: 18, boostSpeed: 30, seatOffset: [0, 2.6, 0] };
  }
  if (archetype === 'furniture' || /椅|沙发|王座|凳|chair|sofa|throne|bench/.test(p)) {
    return { kind: 'sit', label: '坐下休息', seatOffset: [0, 0.95, 0.1] };
  }
  if (archetype === 'sword' || /剑|刀|光剑|枪|法杖|武器|sword|blade|gun|rifle|wand|weapon/.test(p)) {
    return { kind: 'equip', label: '装备使用' };
  }
  return null;
}

export function buildProcedural3DBlueprint(prompt) {
  const p = prompt.toLowerCase();
  const pal = detectPalette(prompt);
  const { scale, animation } = detectModifiers(prompt);
  const rand = seededRandom(hashSeed(prompt));
  const parts = [];
  let archetype = 'sculpture';

  if (/城堡|堡垒|宫殿|要塞|castle|palace|fortress/.test(p)) {
    archetype = 'castle';
    parts.push(makePart('box', [0, 1.4, 0], [4.4, 2.8, 4.4], pal.secondary, { metalness: 0.18, roughness: 0.58 }));
    parts.push(makePart('box', [0, 3.1, 0], [2.4, 1.8, 2.4], pal.primary));
    parts.push(makePart('cone', [0, 4.9, 0], [1.8, 2.0, 1.8], pal.accent, { emissive: pal.emissive, emissiveIntensity: 0.3 }));
    for (const [cx, cz] of [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]]) {
      parts.push(makePart('cylinder', [cx, 2.1, cz], [0.65, 4.2, 0.65], pal.primary));
      parts.push(makePart('cone', [cx, 4.8, cz], [0.95, 1.5, 0.95], pal.accent));
    }
    parts.push(makePart('box', [0, 0.9, 2.25], [1.2, 1.8, 0.25], '#2e2438', { emissive: pal.accent, emissiveIntensity: 0.45 }));
  } else if (/飞船|星舰|太空船|战机|火箭|spaceship|starship|rocket|fighter/.test(p)) {
    archetype = 'spaceship';
    animation.bob = Math.max(animation.bob, 0.3);
    parts.push(makePart('cylinder', [0, 2.2, 0], [0.8, 4.8, 0.8], pal.primary, { rot: [Math.PI / 2, 0, 0], metalness: 0.8, roughness: 0.18 }));
    parts.push(makePart('cone', [0, 2.2, 3.1], [0.85, 1.8, 0.85], pal.accent, { rot: [Math.PI / 2, 0, 0], metalness: 0.85 }));
    parts.push(makePart('sphere', [0, 2.65, 0.8], [0.65, 0.45, 1.2], '#7cf5ff', { emissive: '#00d9ff', emissiveIntensity: 0.7, opacity: 0.86 }));
    parts.push(makePart('box', [0, 2.1, -0.4], [5.8, 0.16, 1.6], pal.secondary, { metalness: 0.75 }));
    parts.push(makePart('box', [-2.8, 2.35, -0.6], [0.18, 0.9, 1.2], pal.accent));
    parts.push(makePart('box', [2.8, 2.35, -0.6], [0.18, 0.9, 1.2], pal.accent));
    parts.push(makePart('cylinder', [-0.7, 2.15, -2.55], [0.35, 0.6, 0.35], '#ff7700', { rot: [Math.PI / 2, 0, 0], emissive: '#00f0ff', emissiveIntensity: 1.3 }));
    parts.push(makePart('cylinder', [0.7, 2.15, -2.55], [0.35, 0.6, 0.35], '#ff7700', { rot: [Math.PI / 2, 0, 0], emissive: '#00f0ff', emissiveIntensity: 1.3 }));
  } else if (/跑车|汽车|机车|摩托|载具|车|car|vehicle|bike/.test(p)) {
    archetype = 'car';
    parts.push(makePart('box', [0, 0.75, 0], [2.1, 0.65, 4.5], pal.primary, { metalness: 0.82, roughness: 0.18 }));
    parts.push(makePart('box', [0, 1.32, -0.2], [1.75, 0.58, 2.2], '#1c2b45', { metalness: 0.9, roughness: 0.1, opacity: 0.85 }));
    parts.push(makePart('box', [0, 0.75, 2.28], [1.9, 0.14, 0.08], '#ffffff', { emissive: '#00f6ff', emissiveIntensity: 1.4 }));
    parts.push(makePart('box', [0, 0.82, -2.28], [1.95, 0.14, 0.08], '#ff2244', { emissive: '#ff1133', emissiveIntensity: 1.4 }));
    parts.push(makePart('box', [0, 1.25, -2.1], [2.15, 0.1, 0.38], pal.accent, { metalness: 0.8 }));
    for (const [wx, wy, wz] of [[-1.08, 0.42, 1.35], [1.08, 0.42, 1.35], [-1.08, 0.42, -1.35], [1.08, 0.42, -1.35]]) {
      parts.push(makePart('cylinder', [wx, wy, wz], [0.42, 0.32, 0.42], '#22222c', { rot: [0, 0, Math.PI / 2], roughness: 0.8 }));
      parts.push(makePart('torus', [wx + (wx > 0 ? 0.12 : -0.12), wy, wz], [0.24, 0.05, 0.24], pal.accent, { rot: [0, Math.PI / 2, 0], emissive: pal.accent, emissiveIntensity: 0.85 }));
    }
  } else if (/机甲|机器人|高达|npc|robot|mech|gundam|android/.test(p)) {
    archetype = 'mech';
    parts.push(makePart('box', [-0.6, 1.0, 0], [0.55, 2.0, 0.65], pal.secondary, { metalness: 0.72 }));
    parts.push(makePart('box', [0.6, 1.0, 0], [0.55, 2.0, 0.65], pal.secondary, { metalness: 0.72 }));
    parts.push(makePart('box', [0, 2.8, 0], [2.0, 1.8, 1.2], pal.primary, { metalness: 0.78 }));
    parts.push(makePart('octahedron', [0, 2.9, 0.65], [0.35, 0.35, 0.35], pal.accent, { emissive: pal.accent, emissiveIntensity: 1.4 }));
    parts.push(makePart('box', [-1.45, 2.8, 0], [0.65, 1.7, 0.65], pal.primary, { metalness: 0.72 }));
    parts.push(makePart('box', [1.45, 2.8, 0], [0.65, 1.7, 0.65], pal.primary, { metalness: 0.72 }));
    parts.push(makePart('box', [0, 4.15, 0], [0.95, 0.85, 0.95], pal.primary, { metalness: 0.82 }));
    parts.push(makePart('box', [0, 4.2, 0.49], [0.75, 0.22, 0.08], '#00ffff', { emissive: '#00ffff', emissiveIntensity: 1.6 }));
  } else if (/树|樱花|松树|森林|植物|tree|sakura|pine/.test(p)) {
    archetype = 'tree';
    const isSakura = /樱花|粉|sakura|pink/.test(p);
    const leafColor = isSakura ? '#ff94c9' : pal.primary;
    parts.push(makePart('cylinder', [0, 1.7, 0], [0.36, 3.4, 0.48], '#7c4d2b', { roughness: 0.85, metalness: 0.05 }));
    parts.push(makePart('dodecahedron', [0, 3.9, 0], [1.75, 1.5, 1.75], leafColor));
    parts.push(makePart('dodecahedron', [-1.15, 3.35, 0.65], [1.1, 1.0, 1.1], pal.secondary));
    parts.push(makePart('dodecahedron', [1.15, 3.45, -0.55], [1.15, 1.05, 1.15], leafColor));
    parts.push(makePart('dodecahedron', [0.2, 4.95, 0.15], [1.0, 0.95, 1.0], pal.accent));
  } else if (/屋|房|建筑|店|咖啡|酒吧|别墅|亭|house|shop|cafe|villa|pavilion/.test(p)) {
    archetype = 'house';
    parts.push(makePart('box', [0, 1.5, 0], [4.2, 3.0, 3.6], pal.primary, { roughness: 0.5 }));
    parts.push(makePart('cone', [0, 3.85, 0], [3.3, 1.9, 3.3], pal.secondary, { rot: [0, Math.PI / 4, 0], roughness: 0.55 }));
    parts.push(makePart('box', [0, 0.95, 1.84], [0.95, 1.9, 0.12], '#5c3a21'));
    parts.push(makePart('box', [-1.25, 1.7, 1.84], [0.9, 0.9, 0.1], '#ffe9a8', { emissive: '#ffcf66', emissiveIntensity: 0.85 }));
    parts.push(makePart('box', [1.25, 1.7, 1.84], [0.9, 0.9, 0.1], '#ffe9a8', { emissive: '#ffcf66', emissiveIntensity: 0.85 }));
  } else if (/跳板|蹦床|电梯|升降|门|商店|盲盒|售货机|jumppad|elevator|door|vending/.test(p)) {
    archetype = 'device';
    parts.push(makePart('cylinder', [0, 0.25, 0], [2.1, 0.5, 2.3], '#e2e8f0', { metalness: 0.4 }));
    parts.push(makePart('torus', [0, 0.65, 0], [1.75, 0.15, 1.75], pal.primary, { rot: [Math.PI / 2, 0, 0], emissive: pal.primary, emissiveIntensity: 1.1 }));
    parts.push(makePart('box', [0, 1.55, -1.2], [1.4, 2.1, 0.5], pal.secondary, { metalness: 0.6 }));
    parts.push(makePart('octahedron', [0, 2.9, -1.2], [0.45, 0.65, 0.45], pal.accent, { emissive: pal.accent, emissiveIntensity: 1.2 }));
  } else if (/龙|神兽|凤|dragon|phoenix/.test(p)) {
    archetype = 'dragon';
    animation.bob = Math.max(animation.bob, 0.25);
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const y = 1.4 + Math.sin(t * Math.PI * 1.4) * 1.3;
      const z = -2.4 + t * 4.8;
      const r = 0.65 - Math.abs(t - 0.45) * 0.45;
      parts.push(makePart('sphere', [0, y, z], [r, r * 0.9, r * 1.15], i % 2 === 0 ? pal.primary : pal.secondary));
    }
    parts.push(makePart('box', [0, 2.55, 2.85], [0.95, 0.72, 1.25], pal.primary));
    parts.push(makePart('cone', [-0.35, 3.2, 2.5], [0.16, 0.9, 0.16], pal.accent, { rot: [-0.4, 0, 0.3] }));
    parts.push(makePart('cone', [0.35, 3.2, 2.5], [0.16, 0.9, 0.16], pal.accent, { rot: [-0.4, 0, -0.3] }));
    parts.push(makePart('box', [-2.2, 2.7, 0.4], [3.2, 0.12, 1.5], pal.accent, { rot: [0.2, 0.25, 0.35], opacity: 0.88 }));
    parts.push(makePart('box', [2.2, 2.7, 0.4], [3.2, 0.12, 1.5], pal.accent, { rot: [0.2, -0.25, -0.35], opacity: 0.88 }));
  } else if (/船|游艇|帆船|boat|ship|yacht/.test(p)) {
    archetype = 'boat';
    parts.push(makePart('box', [0, 0.55, 0], [2.2, 0.8, 5.2], '#f8fafc', { roughness: 0.3 }));
    parts.push(makePart('box', [0, 1.25, -0.6], [1.6, 0.9, 2.2], pal.primary));
    parts.push(makePart('cylinder', [0, 2.8, 0.5], [0.1, 3.6, 0.1], '#7c4d2b'));
    parts.push(makePart('box', [0, 3.1, 1.1], [0.1, 2.3, 1.6], pal.accent, { opacity: 0.92 }));
  } else {
    archetype = 'sculpture';
    animation.rotateY = Math.max(animation.rotateY, 0.35);
    animation.bob = Math.max(animation.bob, 0.18);
    parts.push(makePart('cylinder', [0, 0.28, 0], [1.5, 0.56, 1.75], '#e2e8f0', { metalness: 0.35, roughness: 0.3 }));
    const shapes = ['box', 'sphere', 'octahedron', 'dodecahedron', 'cone', 'torus'];
    const coreShape = shapes[Math.floor(rand() * shapes.length)];
    parts.push(makePart(coreShape, [0, 2.0, 0], [1.25, 1.25, 1.25], pal.primary, {
      metalness: pal.metalness,
      roughness: pal.roughness,
      emissive: pal.emissive,
      emissiveIntensity: pal.emissiveIntensity + 0.15,
      opacity: pal.opacity ?? 1,
    }));
    const count = 4 + Math.floor(rand() * 4);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const dist = 1.1 + rand() * 0.65;
      const y = 1.3 + rand() * 1.8;
      const s = 0.32 + rand() * 0.42;
      const sh = shapes[Math.floor(rand() * shapes.length)];
      parts.push(makePart(sh, [Math.cos(a) * dist, y, Math.sin(a) * dist], [s, s, s], i % 2 ? pal.accent : pal.secondary, {
        rot: [rand() * 1.5, rand() * 1.5, rand() * 1.5],
        emissive: pal.accent,
        emissiveIntensity: 0.35,
      }));
    }
    parts.push(makePart('torus', [0, 2.0, 0], [1.9, 0.08, 1.9], pal.accent, {
      rot: [Math.PI / 2.6, rand(), 0],
      emissive: pal.accent,
      emissiveIntensity: 0.75,
    }));
  }

  return { archetype, scale, animation, parts, usable: detectUsableBehavior(prompt, archetype) };
}

function escapeXml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildProceduralArtworkSvg(prompt) {
  const pal = detectPalette(prompt);
  const rand = seededRandom(hashSeed(prompt));
  const title = escapeXml(prompt.slice(0, 26));
  const subtitle = escapeXml('OMNIREALM LOCAL AI ART · PROCEDURAL ENGINE');
  const p = prompt.toLowerCase();

  let sceneElements = '';
  if (/赛博|城市|霓虹|街|cyber|city|neon/.test(p)) {
    sceneElements += `<circle cx="320" cy="210" r="95" fill="url(#sunGrad)" opacity="0.92"/>`;
    for (let i = 0; i < 14; i++) {
      const bw = 28 + Math.floor(rand() * 38);
      const bh = 80 + Math.floor(rand() * 170);
      const bx = i * 48 - 10;
      const by = 370 - bh;
      sceneElements += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="#0c1024" stroke="${pal.primary}" stroke-width="1.5" opacity="0.95"/>`;
      for (let wy = by + 12; wy < 355; wy += 18) {
        if (rand() > 0.35) {
          sceneElements += `<rect x="${bx + 6}" y="${wy}" width="${Math.max(8, bw - 12)}" height="5" fill="${rand() > 0.5 ? pal.primary : pal.accent}" opacity="0.8"/>`;
        }
      }
    }
  } else {
    // Sunny sky / mountain / lake scenic art composition
    sceneElements += `<circle cx="${200 + Math.floor(rand() * 240)}" cy="140" r="76" fill="url(#sunGrad)" opacity="0.95"/>`;
    for (let layer = 0; layer < 3; layer++) {
      const baseY = 275 + layer * 48;
      let d = `M 0 512 L 0 ${baseY}`;
      for (let x = 0; x <= 640; x += 64) {
        const y = baseY - (22 + rand() * (80 - layer * 16));
        d += ` L ${x} ${y.toFixed(1)}`;
      }
      d += ` L 640 512 Z`;
      const colors = [pal.secondary, '#1e4e68', '#10314a'];
      sceneElements += `<path d="${d}" fill="${colors[layer]}" opacity="${(0.76 + layer * 0.08).toFixed(2)}"/>`;
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="512" viewBox="0 0 640 512">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1966c2"/>
      <stop offset="55%" stop-color="${pal.primary}"/>
      <stop offset="100%" stop-color="${pal.secondary}"/>
    </linearGradient>
    <radialGradient id="sunGrad" cx="40%" cy="35%" r="65%">
      <stop offset="0%" stop-color="#fff8d6"/>
      <stop offset="60%" stop-color="${pal.accent}"/>
      <stop offset="100%" stop-color="${pal.primary}"/>
    </radialGradient>
  </defs>
  <rect width="640" height="512" fill="url(#bgGrad)"/>
  ${sceneElements}
  <rect x="18" y="18" width="604" height="476" fill="none" stroke="#ffffff" stroke-opacity="0.45" stroke-width="2" rx="14"/>
  <rect x="28" y="424" width="584" height="58" fill="#081426" fill-opacity="0.78" rx="10"/>
  <text x="46" y="452" fill="#ffffff" font-family="sans-serif" font-size="22" font-weight="700">${title}</text>
  <text x="46" y="472" fill="#7dd3fc" font-family="monospace" font-size="11" letter-spacing="2">${subtitle}</text>
</svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

function buildInteractive3DScript(prompt) {
  const p = prompt.toLowerCase();
  if (/跳板|蹦床|弹射|飞天|jumppad|bounce/.test(p)) {
    return {
      template: 'jumppad',
      summary: '多人互动弹射跳板：靠近或按 E 将玩家弹射至晴空高处并同步计数',
      sharedState: { launches: 0 },
      code: `// 万象境服务端托管 3D 交互脚本 · 超级弹射跳板
export function onInteract(player, api) {
  const count = (api.state.launches || 0) + 1;
  api.setState({ launches: count });
  api.launchPlayer(0, 21, 0);
  api.toast('🚀 ' + player.name + ' 触发弹射云梯！全服累计发射 ' + count + ' 次');
}
export function onProximity(player, dist, api) {
  if (dist < 2.2 && !api.cooldown('jump', 1200)) {
    onInteract(player, api);
  }
}`,
    };
  }
  if (/电梯|升降|门|开关|elevator|door/.test(p)) {
    return {
      template: 'elevator',
      summary: '全服同步机关：按 E 切换升空/降落状态，同世界所有玩家实时看到',
      sharedState: { lifted: false },
      code: `// 万象境服务端托管 3D 交互脚本 · 全服同步升降机关
export function onInteract(player, api) {
  const lifted = !api.state.lifted;
  api.setState({ lifted });
  api.toast(lifted ? '⬆️ 机关已升起（全服同步）' : '⬇️ 机关已降回地面');
}
export function onUpdate(dt, api) {
  const targetY = api.state.lifted ? 6.5 : 0;
  api.lerpHeight(targetY, dt * 3.5);
}`,
    };
  }
  if (/盲盒|商店|售货机|抽奖|付费|shop|box|vending/.test(p)) {
    return {
      template: 'vending',
      summary: '万象金币互动盲盒机：消耗 15 OMC 抽取随机彩蛋或金币回馈',
      sharedState: { opens: 0 },
      code: `// 万象境服务端托管 3D 交互脚本 · 万象金币互动盲盒
export function onInteract(player, api) {
  api.payCreator(15, '开启盲盒', () => {
    const opens = (api.state.opens || 0) + 1;
    api.setState({ opens });
    api.launchPlayer(0, 12, 0);
    api.toast('🎁 盲盒已开启（全服第 ' + opens + ' 次）！获得晴空冲刺祝福！');
  });
}`,
    };
  }
  if (/骑|驾驶|载具|车|飞船|摩托|drive|ride|mount/.test(p)) {
    return {
      template: 'vehicle',
      summary: '可驾驶悬浮载具：按 E 上车/下车，WASD 极速巡航全地图',
      sharedState: { driver: null },
      code: `// 万象境服务端托管 3D 交互脚本 · 可驾驶悬浮载具
export function onInteract(player, api) {
  api.toggleRide();
}`,
    };
  }
  return {
    template: 'beacon',
    summary: '全服共享互动装置：按 E 切换色彩、脉冲跃动并累加全服互动次数',
    sharedState: { clicks: 0, hue: 195 },
    code: `// 万象境服务端托管 3D 交互脚本 · 自由可编程互动体
export function onInteract(player, api) {
  const clicks = (api.state.clicks || 0) + 1;
  const hue = ((api.state.hue || 195) + 47) % 360;
  api.setState({ clicks, hue });
  api.setColor('hsl(' + hue + ', 85%, 56%)');
  api.toast('✨ ' + player.name + ' 激活了「' + api.entity.prompt + '」（全服互动 #' + clicks + '）');
}`,
  };
}

export function buildArcadeHtmlCartridge(prompt) {
  const title = escapeXml(prompt.slice(0, 24) || '万象多人联机街机');
  const pal = detectPalette(prompt);
  // Complete self-contained multiplayer-ready HTML5/Canvas game hosted on server!
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: radial-gradient(circle at top, #0f2544, #070d1a); color: #fff; font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; overflow: hidden; }
  header { width: 100%; max-width: 720px; display: flex; justify-content: space-between; align-items: center; padding: 8px 14px; font-size: 14px; }
  .pill { background: rgba(255,255,255,0.1); padding: 4px 10px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.2); }
  canvas { border: 2px solid ${pal.primary}; border-radius: 14px; background: #071122; box-shadow: 0 0 30px rgba(0,212,255,0.25); cursor: crosshair; }
  .peers { margin-top: 8px; font-size: 12px; color: #93c5fd; }
  button { margin-top: 8px; padding: 8px 18px; border-radius: 10px; border: none; background: linear-gradient(135deg, ${pal.primary}, ${pal.secondary}); color: #fff; font-weight: 700; cursor: pointer; }
</style>
</head>
<body>
  <header>
    <strong>🎮 ${title}</strong>
    <div class="pill">得分: <span id="sc">0</span> · 时间: <span id="tm">30</span>s</div>
    <div class="pill" id="mp">🌐 联机人数: 1</div>
  </header>
  <canvas id="cv" width="680" height="400"></canvas>
  <div class="peers" id="peers">点击发光星核得分！所有房间玩家实时共享连击与战况，结束自动结算万象金币 (◈ OMC)</div>
  <button id="btn-settle">🏆 立即结算得分并领取万象金币</button>
<script>
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
let score = 0, timeLeft = 30, running = true;
let peers = {};
const orbs = Array.from({ length: 7 }, () => spawnOrb());

function spawnOrb() {
  return {
    x: 40 + Math.random() * (cv.width - 80),
    y: 40 + Math.random() * (cv.height - 80),
    vx: (Math.random() - 0.5) * 3.4,
    vy: (Math.random() - 0.5) * 3.4,
    r: 18 + Math.random() * 14,
    gold: Math.random() > 0.72,
  };
}

cv.addEventListener('pointerdown', (e) => {
  if (!running) return;
  const rect = cv.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (cv.width / rect.width);
  const my = (e.clientY - rect.top) * (cv.height / rect.height);
  for (let i = 0; i < orbs.length; i++) {
    const o = orbs[i];
    if (Math.hypot(mx - o.x, my - o.y) <= o.r + 8) {
      score += o.gold ? 150 : 60;
      document.getElementById('sc').textContent = score;
      orbs[i] = spawnOrb();
      window.parent.postMessage({ type: 'omni:room_action', payload: { score, hitX: mx, hitY: my } }, '*');
      break;
    }
  }
});

window.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type === 'omni:room_update') {
    document.getElementById('mp').textContent = '🌐 联机人数: ' + (d.members?.length || 1);
    const list = (d.members || []).map(m => m.name + '(' + (m.score || 0) + ')').join(' · ');
    document.getElementById('peers').textContent = '实时联机战况: ' + list;
  }
});

function finish() {
  if (!running) return;
  running = false;
  window.parent.postMessage({ type: 'omni:submit_score', score }, '*');
}
document.getElementById('btn-settle').addEventListener('click', finish);

setInterval(() => {
  if (!running) return;
  timeLeft--;
  document.getElementById('tm').textContent = Math.max(0, timeLeft);
  if (timeLeft <= 0) finish();
}, 1000);

function loop() {
  ctx.fillStyle = 'rgba(7, 17, 34, 0.35)';
  ctx.fillRect(0, 0, cv.width, cv.height);
  for (const o of orbs) {
    o.x += o.vx; o.y += o.vy;
    if (o.x < o.r || o.x > cv.width - o.r) o.vx *= -1;
    if (o.y < o.r || o.y > cv.height - o.r) o.vy *= -1;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    ctx.fillStyle = o.gold ? '#ffd166' : '${pal.primary}';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  }
  requestAnimationFrame(loop);
}
loop();
</script>
</body>
</html>`;
}

function buildMinigameSpec(prompt) {
  const p = prompt.toLowerCase();
  const pal = detectPalette(prompt);
  let gameType = 'collector';
  if (/射击|打靶|枪|狙击|激光|shoot|target|fps|aim/.test(p)) gameType = 'shooter';
  else if (/跑酷|跳跃|平台|爬塔|攀爬|parkour|obby|jump|climb/.test(p)) gameType = 'parkour';
  else if (/躲避|生存|障碍|激光阵|dodge|survive|laser|avoid/.test(p)) gameType = 'dodger';
  else if (/街机|代码|网页|弹幕|贪吃蛇|html|canvas|arcade|code/.test(p)) gameType = 'arcade';

  const difficulty = /地狱|困难|极限|hard|extreme/.test(p) ? 'hard' : (/简单|休闲|easy/.test(p) ? 'easy' : 'normal');
  const typeLabelMap = {
    shooter: '全息靶场射击（联机）',
    collector: '光环能量竞速（联机）',
    parkour: '浮空云端跑酷（联机）',
    dodger: '脉冲激光生存（联机）',
    arcade: '自定义代码街机（联机）',
  };

  const cleanTitle = prompt.replace(/^\/(game|play|code|arcade|script)\s*/i, '').trim() || typeLabelMap[gameType];

  return {
    gameType,
    gameTypeLabel: typeLabelMap[gameType],
    title: cleanTitle.slice(0, 24),
    difficulty,
    duration: difficulty === 'hard' ? 40 : 35,
    rewardBase: difficulty === 'hard' ? 120 : (difficulty === 'easy' ? 60 : 85),
    themeColor: pal.primary,
    accentColor: pal.accent,
    targetCount: gameType === 'parkour' ? 9 : (difficulty === 'hard' ? 14 : 10),
    arenaRadius: gameType === 'parkour' ? 14 : 16,
  };
}

export class HybridAIEngine {
  constructor({ dataDir, assetsDir, port }) {
    this.dataDir = dataDir;
    this.assetsDir = assetsDir;
    this.configPath = path.join(dataDir, `ai-config-${port}.json`);
    this.config = { ...DEFAULT_AI_CONFIG };
    fs.mkdirSync(this.assetsDir, { recursive: true });
    this._loadConfig();
  }

  _loadConfig() {
    if (fs.existsSync(this.configPath)) {
      try {
        const saved = JSON.parse(fs.readFileSync(this.configPath, 'utf8'));
        this.config = { ...DEFAULT_AI_CONFIG, ...saved };
      } catch {
        // ignore
      }
    }
  }

  getConfig() {
    return { ...this.config };
  }

  updateConfig(patch) {
    for (const k of Object.keys(DEFAULT_AI_CONFIG)) {
      if (patch[k] !== undefined) this.config[k] = patch[k];
    }
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2), 'utf8');
    return this.getConfig();
  }

  async testConnections() {
    const results = {};
    const probe = async (key, url, parse) => {
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(2500) });
        results[key] = r.ok ? (parse ? await parse(r) : { ok: true }) : { ok: false, error: `HTTP ${r.status}` };
      } catch (err) {
        results[key] = { ok: false, error: err.message };
      }
    };
    await Promise.all([
      probe('ollama', `${this.config.ollamaUrl.replace(/\/+$/, '')}/api/tags`, async (r) => {
        const d = await r.json();
        return { ok: true, models: (d.models || []).map((m) => m.name) };
      }),
      probe('sdWebui', `${this.config.sdWebuiUrl.replace(/\/+$/, '')}/sdapi/v1/sd-models`),
      probe('comfyui', `${this.config.comfyuiUrl.replace(/\/+$/, '')}/system_stats`),
      probe('local3dApi', `${this.config.local3dApiUrl.replace(/\/generate-3d.*$/, '')}/health`),
    ]);
    return results;
  }

  detectMode(prompt, explicitMode = 'auto') {
    const trimmed = prompt.trim();
    if (explicitMode && explicitMode !== 'auto') return explicitMode;
    if (/^\/(img|image|pic|画|图)\b/i.test(trimmed)) return 'image';
    if (/^\/(game|play|小游戏|游戏|arcade)\b/i.test(trimmed)) return 'minigame';
    if (/^\/(script|code|交互|脚本)\b/i.test(trimmed)) return 'script';
    if (/^\/(3d|model|模型)\b/i.test(trimmed)) return 'model3d';
    if (/画一|海报|壁纸|画作|插画|广告牌|图片|image|poster|painting|artwork/i.test(trimmed)) return 'image';
    if (/小游戏|靶场|跑酷|射击游戏|躲避游戏|收集游戏|街机|联机游戏|minigame|parkour|shooter|arcade/i.test(trimmed)) return 'minigame';
    if (/跳板|蹦床|电梯|开关|盲盒|售货机|可驾驶|骑乘|互动装置|脚本/i.test(trimmed)) return 'script';
    return 'model3d';
  }

  cleanPrompt(prompt) {
    return prompt.replace(/^\/(img|image|pic|画|图|game|play|小游戏|游戏|arcade|script|code|交互|脚本|3d|model|模型)\s*/i, '').trim();
  }

  async _tryOllamaBlueprint(prompt) {
    if (!this.config.ollamaEnabled) return null;
    try {
      const system = `You are a 3D architect. Convert the user's description into JSON: {"scale":0.6..2.5,"animation":{"rotateY":0..1.5,"bob":0..0.5,"pulse":boolean},"parts":[{"shape":"box"|"sphere"|"cylinder"|"cone"|"torus"|"octahedron"|"dodecahedron","pos":[x,y,z],"rot":[rx,ry,rz],"size":[sx,sy,sz],"color":"#rrggbb","metalness":0..1,"roughness":0..1,"emissive":"#rrggbb","emissiveIntensity":0..1.5,"opacity":0.2..1}]}. Return ONLY JSON.`;
      const res = await fetch(`${this.config.ollamaUrl.replace(/\/+$/, '')}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: this.config.ollamaModel, prompt: `${system}\n\n${prompt}`, stream: false, format: 'json' }),
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) return null;
      const data = await res.json();
      const parsed = JSON.parse(data.response);
      if (parsed && Array.isArray(parsed.parts) && parsed.parts.length >= 2) {
        return {
          archetype: 'ollama-llm',
          scale: Math.min(3.0, Math.max(0.4, Number(parsed.scale) || 1)),
          animation: parsed.animation || { rotateY: 0.2, bob: 0, pulse: false },
          parts: parsed.parts.slice(0, 32),
        };
      }
    } catch {
      // fallback
    }
    return null;
  }

  async _tryLocal3DApi(prompt) {
    if (this.config.model3dBackend !== 'local-3d-api') return null;
    try {
      const res = await fetch(this.config.local3dApiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
        signal: AbortSignal.timeout(120000),
      });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 64) return null;
      const fileName = `model-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.glb`;
      fs.writeFileSync(path.join(this.assetsDir, fileName), buf);
      return `/assets/${fileName}`;
    } catch {
      return null;
    }
  }

  async _trySdWebuiImage(prompt) {
    if (this.config.imageBackend !== 'sd-webui') return null;
    try {
      const res = await fetch(`${this.config.sdWebuiUrl.replace(/\/+$/, '')}/sdapi/v1/txt2img`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: `${prompt}, masterpiece, high detail`, steps: 18, width: 512, height: 512 }),
        signal: AbortSignal.timeout(60000),
      });
      if (!res.ok) return null;
      const data = await res.json();
      const b64 = data?.images?.[0];
      if (!b64) return null;
      const fileName = `img-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.png`;
      fs.writeFileSync(path.join(this.assetsDir, fileName), Buffer.from(b64, 'base64'));
      return `/assets/${fileName}`;
    } catch {
      return null;
    }
  }

  async generate({ prompt, mode = 'auto' }) {
    const resolvedMode = this.detectMode(prompt, mode);
    const cleaned = this.cleanPrompt(prompt) || '晴空水晶雕塑';

    if (resolvedMode === 'image') {
      const sdUrl = await this._trySdWebuiImage(cleaned);
      if (sdUrl) {
        return {
          type: 'image',
          engine: 'Local SD WebUI',
          prompt: cleaned,
          imageUrl: sdUrl,
          frameColor: detectPalette(cleaned).primary,
        };
      }
      return {
        type: 'image',
        engine: 'OmniRealm Local Art Engine',
        prompt: cleaned,
        imageUrl: buildProceduralArtworkSvg(cleaned),
        frameColor: detectPalette(cleaned).primary,
      };
    }

    if (resolvedMode === 'minigame') {
      const spec = buildMinigameSpec(cleaned);
      const isArcade = spec.gameType === 'arcade';
      return {
        type: 'minigame',
        engine: isArcade ? 'OmniRealm Code Arcade' : 'OmniRealm Game Forge',
        prompt: cleaned,
        multiplayerEnabled: true,
        minigame: spec,
        leaderboard: [],
        generatedCode: isArcade ? { runtime: 'arcade-html', code: buildArcadeHtmlCartridge(cleaned) } : null,
      };
    }

    if (resolvedMode === 'script') {
      const script = buildInteractive3DScript(cleaned);
      return {
        type: 'model3d',
        engine: 'OmniRealm Script Forge',
        prompt: cleaned,
        multiplayerEnabled: true,
        blueprint: buildProcedural3DBlueprint(cleaned),
        scriptMeta: { runtime: 'world3d', template: script.template, summary: script.summary },
        sharedState: script.sharedState,
        generatedCode: { runtime: 'world3d', code: script.code },
      };
    }

    // model3d
    const glbUrl = await this._tryLocal3DApi(cleaned);
    if (glbUrl) {
      return {
        type: 'glb',
        engine: 'Local 3D GLB Bridge',
        prompt: cleaned,
        glbUrl,
        scale: detectModifiers(cleaned).scale,
        usable: detectUsableBehavior(cleaned, ''),
      };
    }

    const ollamaBlueprint = await this._tryOllamaBlueprint(cleaned);
    if (ollamaBlueprint) {
      return {
        type: 'model3d',
        engine: `Ollama (${this.config.ollamaModel})`,
        prompt: cleaned,
        blueprint: ollamaBlueprint,
        usable: detectUsableBehavior(cleaned, ''),
      };
    }

    const bp = buildProcedural3DBlueprint(cleaned);
    return {
      type: 'model3d',
      engine: 'OmniRealm Procedural 3D',
      prompt: cleaned,
      blueprint: bp,
      usable: bp.usable || null,
    };
  }
}
