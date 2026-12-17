import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createBrushedMetalShaderMaterial,
  createCrystalGlassShaderMaterial,
  createSapphireDomeMaterial,
  createStarGlintShaderMaterial,
} from './clock-shaders.js';

const THEME_3D_PALETTES = {
  violet: {
    caseBase: 0x2d244a,
    metalDark: 0x44396e,
    metalMid: 0x6a5ba1,
    metalBright: 0xeee9f8,
    rimColor: 0xc5b2f0,
    crystalDeep: 0x28204a,
    crystalMid: 0x524287,
    shardDeep: 0x584694,
    shardMid: 0xb19ce8,
    edgeBright: 0xf4f1fa,
    dispersion: 0xaad0ff,
    textHex: '#F0ECF9',
    accentHex: '#D0C1F2',
    bgDarkHex: '#1D1733',
    haloInner: 'rgba(198, 180, 242, 0.38)',
    haloMid: 'rgba(155, 136, 212, 0.16)',
    mechPlate: 0x1e1833,
    mechBridge: 0x5c5285,
    mechSilver: 0xa69ecd,
    mechAccent: 0x7762b8,
    mechJewelDeep: 0x4a1d7a,
    mechJewelMid: 0xb46ef5,
    mechJewelEdge: 0xf0e4ff,
  },
  sapphire: {
    caseBase: 0x1a2b4f,
    metalDark: 0x2a457d,
    metalMid: 0x476eb5,
    metalBright: 0xebf2fd,
    rimColor: 0xa8c6f7,
    crystalDeep: 0x18284d,
    crystalMid: 0x355596,
    shardDeep: 0x385ba1,
    shardMid: 0x8fb5f5,
    edgeBright: 0xf2f6fd,
    dispersion: 0xbfeaff,
    textHex: '#ECF2FC',
    accentHex: '#C5D7F7',
    bgDarkHex: '#121D33',
    haloInner: 'rgba(176, 204, 248, 0.36)',
    haloMid: 'rgba(126, 162, 224, 0.15)',
    mechPlate: 0x111d36,
    mechBridge: 0x3b578a,
    mechSilver: 0x9ab3de,
    mechAccent: 0x527cc7,
    mechJewelDeep: 0x173c7a,
    mechJewelMid: 0x5aa6f5,
    mechJewelEdge: 0xe3f2ff,
  },
  obsidian: {
    caseBase: 0x232634,
    metalDark: 0x383d52,
    metalMid: 0x5b627d,
    metalBright: 0xf3f5fa,
    rimColor: 0xcdd2e3,
    crystalDeep: 0x202330,
    crystalMid: 0x42475e,
    shardDeep: 0x4e5570,
    shardMid: 0xb1b7cc,
    edgeBright: 0xf7f8fc,
    dispersion: 0xd0dffa,
    textHex: '#F2F4F8',
    accentHex: '#DBDFeB',
    bgDarkHex: '#171922',
    haloInner: 'rgba(215, 220, 234, 0.32)',
    haloMid: 'rgba(165, 170, 192, 0.13)',
    mechPlate: 0x181b26,
    mechBridge: 0x4b5166,
    mechSilver: 0xb0b5c7,
    mechAccent: 0x767d96,
    mechJewelDeep: 0x3a4059,
    mechJewelMid: 0x9aa4c4,
    mechJewelEdge: 0xf2f5ff,
  },
  gilded: {
    caseBase: 0x282440,
    metalDark: 0x423b5e,
    metalMid: 0x7d6b80,
    metalBright: 0xf8f3e8,
    rimColor: 0xe6cfa2,
    crystalDeep: 0x252040,
    crystalMid: 0x514673,
    shardDeep: 0x6e5c4d,
    shardMid: 0xd9c091,
    edgeBright: 0xfcf7eb,
    dispersion: 0xf0dfff,
    textHex: '#F6F2EA',
    accentHex: '#E9DAB8',
    bgDarkHex: '#1B192E',
    haloInner: 'rgba(232, 214, 178, 0.36)',
    haloMid: 'rgba(194, 170, 128, 0.15)',
    mechPlate: 0x1c182e,
    mechBridge: 0x574c66,
    mechSilver: 0xc2b8cf,
    mechAccent: 0xb89658,
    mechJewelDeep: 0x6b1d45,
    mechJewelMid: 0xd9628a,
    mechJewelEdge: 0xffe6d6,
  },
  emerald: {
    caseBase: 0x132b26,
    metalDark: 0x1f453d,
    metalMid: 0x356e61,
    metalBright: 0xe8f7f2,
    rimColor: 0x99e0c8,
    crystalDeep: 0x112924,
    crystalMid: 0x285c50,
    shardDeep: 0x2a695a,
    shardMid: 0x7dd4b9,
    edgeBright: 0xf0fbf7,
    dispersion: 0xb8f5ff,
    textHex: '#EBF7F3',
    accentHex: '#B6E6D6',
    bgDarkHex: '#0C1D1A',
    haloInner: 'rgba(145, 224, 198, 0.34)',
    haloMid: 'rgba(92, 176, 150, 0.14)',
    mechPlate: 0x0d211d,
    mechBridge: 0x305950,
    mechSilver: 0x9dc9bc,
    mechAccent: 0x4ca68a,
    mechJewelDeep: 0x0f543c,
    mechJewelMid: 0x3bd49d,
    mechJewelEdge: 0xdffff4,
  },
  crimson: {
    caseBase: 0x301723,
    metalDark: 0x4d2437,
    metalMid: 0x7a3b56,
    metalBright: 0xfaedf0,
    rimColor: 0xf0aab8,
    crystalDeep: 0x2c1420,
    crystalMid: 0x632a42,
    shardDeep: 0x75324c,
    shardMid: 0xd98096,
    edgeBright: 0xfdf2f4,
    dispersion: 0xffd0c2,
    textHex: '#F8ECEF',
    accentHex: '#F0BAC5',
    bgDarkHex: '#1F0F17',
    haloInner: 'rgba(235, 152, 168, 0.34)',
    haloMid: 'rgba(184, 96, 118, 0.14)',
    mechPlate: 0x211019,
    mechBridge: 0x633348,
    mechSilver: 0xcfb0ba,
    mechAccent: 0xb85874,
    mechJewelDeep: 0x6e0f24,
    mechJewelMid: 0xf0486c,
    mechJewelEdge: 0xffe0e8,
  },
  amber: {
    caseBase: 0x2e2117,
    metalDark: 0x4a3525,
    metalMid: 0x7a593d,
    metalBright: 0xfaf2e8,
    rimColor: 0xf0c290,
    crystalDeep: 0x2b1e14,
    crystalMid: 0x61442c,
    shardDeep: 0x735032,
    shardMid: 0xd9a16c,
    edgeBright: 0xfdf6ed,
    dispersion: 0xffe8b8,
    textHex: '#F8F0E8',
    accentHex: '#F0CCA4',
    bgDarkHex: '#1E160F',
    haloInner: 'rgba(236, 188, 134, 0.35)',
    haloMid: 'rgba(186, 132, 78, 0.14)',
    mechPlate: 0x211710,
    mechBridge: 0x614834,
    mechSilver: 0xcfc0b0,
    mechAccent: 0xc4864b,
    mechJewelDeep: 0x6e2e0f,
    mechJewelMid: 0xeb8438,
    mechJewelEdge: 0xfff0d9,
  },
  arctic: {
    caseBase: 0x132736,
    metalDark: 0x1f4057,
    metalMid: 0x35698c,
    metalBright: 0xedf8fc,
    rimColor: 0xa6dff2,
    crystalDeep: 0x102433,
    crystalMid: 0x265473,
    shardDeep: 0x2a6185,
    shardMid: 0x82cbe3,
    edgeBright: 0xf2fbfe,
    dispersion: 0xd4f7ff,
    textHex: '#EDF7FA',
    accentHex: '#BBE6F5',
    bgDarkHex: '#0C1A24',
    haloInner: 'rgba(155, 218, 240, 0.35)',
    haloMid: 'rgba(98, 168, 196, 0.15)',
    mechPlate: 0x0d1d29,
    mechBridge: 0x2f546e,
    mechSilver: 0xa6cad9,
    mechAccent: 0x4da2c4,
    mechJewelDeep: 0x0f4969,
    mechJewelMid: 0x47c2eb,
    mechJewelEdge: 0xe3faff,
  },
  rosette: {
    caseBase: 0x3b2436,
    metalDark: 0x5c3854,
    metalMid: 0x945b82,
    metalBright: 0xfff2f7,
    rimColor: 0xffc4dc,
    crystalDeep: 0x361f33,
    crystalMid: 0x7d456b,
    shardDeep: 0x96547f,
    shardMid: 0xf5a9c9,
    edgeBright: 0xfff5f9,
    dispersion: 0xffd9f2,
    textHex: '#FFF2F7',
    accentHex: '#FFD0E3',
    bgDarkHex: '#241724',
    haloInner: 'rgba(255, 194, 222, 0.38)',
    haloMid: 'rgba(226, 146, 186, 0.16)',
    mechPlate: 0x2b1929,
    mechBridge: 0x7a4c6e,
    mechSilver: 0xebd0de,
    mechAccent: 0xd984ab,
    mechJewelDeep: 0x8a2458,
    mechJewelMid: 0xff7ab8,
    mechJewelEdge: 0xffe8f4,
  },
  nightvision: {
    caseBase: 0x1a0404,
    metalDark: 0x2e0808,
    metalMid: 0x521010,
    metalBright: 0xd94545,
    rimColor: 0xb82828,
    crystalDeep: 0x140303,
    crystalMid: 0x330808,
    shardDeep: 0x3d0a0a,
    shardMid: 0x9c1e1e,
    edgeBright: 0xe65555,
    dispersion: 0xc93434,
    textHex: '#E05252',
    accentHex: '#C93838',
    bgDarkHex: '#0A0202',
    haloInner: 'rgba(196, 36, 36, 0.30)',
    haloMid: 'rgba(130, 18, 18, 0.14)',
    mechPlate: 0x120303,
    mechBridge: 0x3d0b0b,
    mechSilver: 0xa83232,
    mechAccent: 0x8f1c1c,
    mechJewelDeep: 0x380505,
    mechJewelMid: 0xba1c1c,
    mechJewelEdge: 0xf05656,
  },
};

function drawCurvedText(ctx, text, cx, cy, radius, startDeg, endDeg, reverse = false) {
  const chars = Array.from(text);
  if (chars.length === 0) return;

  const totalSpan = endDeg - startDeg;
  const step = chars.length > 1 ? totalSpan / (chars.length - 1) : 0;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < chars.length; i++) {
    const deg = startDeg + i * step;
    const rad = ((deg - 90) * Math.PI) / 180;
    const x = cx + radius * Math.cos(rad);
    const y = cy + radius * Math.sin(rad);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((reverse ? deg + 180 : deg) * Math.PI) / 180);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function createOuterInscriptionTexture({ textHex, accentHex, maxAnisotropy }) {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  const pxPerUnit = (size * 0.5) / 1.24;

  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = 2.0;
  ctx.setLineDash([120, 34, 18, 34]);
  ctx.beginPath();
  ctx.arc(cx, cy, 1.185 * pxPerUnit, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = '400 26px "Inter", sans-serif';
  ctx.fillStyle = textHex;
  ctx.globalAlpha = 0.78;
  const rText = 1.045 * pxPerUnit;
  drawCurvedText(ctx, 'ZENITH MERIDIAN  ·  SECTOR I', cx, cy, rText, 14, 76, false);
  drawCurvedText(ctx, 'ECLIPTIC LONGITUDE  ·  EPOCH J2000', cx, cy, rText + 10, 168, 102, true);
  drawCurvedText(ctx, 'CELESTIAL EQUATOR  ·  SECTOR III', cx, cy, rText + 10, 258, 192, true);
  drawCurvedText(ctx, 'ASTRAEUM OBSERVATORY  ·  SIDEREAL', cx, cy, rText, 284, 346, false);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createInnerReteFiligreeTexture({ textHex, accentHex, maxAnisotropy }) {
  const size = 1536;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  const pxPerUnit = (size * 0.5) / 0.68;

  const pxy = (r, deg) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return [cx + r * pxPerUnit * Math.cos(rad), cy + r * pxPerUnit * Math.sin(rad)];
  };

  function strokePointedCrown(petals, rValley, rTip, rCtrl, offsetDeg, alpha, lw) {
    const step = 360 / petals;
    const half = step / 2;
    ctx.save();
    ctx.strokeStyle = accentHex;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let i = 0; i < petals; i++) {
      const c = i * step + offsetDeg;
      const [vxL, vyL] = pxy(rValley, c - half);
      const [tx, ty] = pxy(rTip, c);
      const [vxR, vyR] = pxy(rValley, c + half);
      const [cxL, cyL] = pxy(rCtrl, c - half * 0.42);
      const [cxR, cyR] = pxy(rCtrl, c + half * 0.42);
      if (i === 0) ctx.moveTo(vxL, vyL);
      ctx.quadraticCurveTo(cxL, cyL, tx, ty);
      ctx.quadraticCurveTo(cxR, cyR, vxR, vyR);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = accentHex;
  for (const [r, alpha, lw] of [
    [0.57, 0.34, 1.8],
    [0.48, 0.24, 1.4],
    [0.37, 0.16, 1.2],
    [0.26, 0.34, 1.6],
  ]) {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, cy, r * pxPerUnit, 0, Math.PI * 2);
    ctx.stroke();
  }

  strokePointedCrown(12, 0.26, 0.545, 0.39, 0, 0.48, 2.0);
  strokePointedCrown(12, 0.22, 0.445, 0.32, 15, 0.3, 1.5);
  strokePointedCrown(8, 0.19, 0.37, 0.27, 22.5, 0.22, 1.3);

  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    const [x1, y1] = pxy(0.14, i * 30);
    const [x2, y2] = pxy(0.57, i * 30);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  const hours = ['00h', '03h', '06h', '09h', '12h', '15h', '18h', '21h'];
  ctx.font = '300 22px "JetBrains Mono", monospace';
  ctx.fillStyle = textHex;
  ctx.globalAlpha = 0.64;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  hours.forEach((label, idx) => {
    const deg = idx * 45;
    const [x, y] = pxy(0.51, deg);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.fillText(label, 0, 0);
    ctx.restore();
  });

  ctx.fillStyle = textHex;
  ctx.globalAlpha = 0.88;
  for (let i = 0; i < 4; i++) {
    const [sx, sy] = pxy(0.57, i * 90);
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const r = k % 2 === 0 ? 15 : 3.2;
      const a = (k * 45 * Math.PI) / 180;
      const px = sx + Math.cos(a) * r;
      const py = sy + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createHaloGlowTexture({ haloInner, haloMid }) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, half * 0.45, half, half, half);
  grad.addColorStop(0, haloInner);
  grad.addColorStop(0.62, haloMid);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Splits a merged shard BufferGeometry into its individual disconnected 3D crystal pieces
 * via union-find and attaches per-shard centroid (`aShardCenter`) + deterministic random
 * motion seeds (`aShardSeed`) so all 181 shards drift and tumble independently on the GPU
 * in a single draw call.
 */
function attachPerShardAttributes(geometry) {
  const posAttr = geometry.attributes.position;
  const vertCount = posAttr.count;
  const parent = new Int32Array(vertCount);
  for (let i = 0; i < vertCount; i++) parent[i] = i;

  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const unite = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  if (geometry.index) {
    const idx = geometry.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      unite(idx[i], idx[i + 1]);
      unite(idx[i + 1], idx[i + 2]);
    }
  } else {
    const posMap = new Map();
    for (let i = 0; i < vertCount; i++) {
      const key = `${Math.round(posAttr.getX(i) * 10000)},${Math.round(posAttr.getY(i) * 10000)},${Math.round(posAttr.getZ(i) * 10000)}`;
      const prev = posMap.get(key);
      if (prev !== undefined) unite(prev, i);
      else posMap.set(key, i);
    }
    for (let i = 0; i < vertCount; i += 3) {
      unite(i, i + 1);
      unite(i + 1, i + 2);
    }
  }

  const comps = new Map();
  for (let i = 0; i < vertCount; i++) {
    const root = find(i);
    let c = comps.get(root);
    if (!c) {
      c = { sx: 0, sy: 0, sz: 0, count: 0 };
      comps.set(root, c);
    }
    c.sx += posAttr.getX(i);
    c.sy += posAttr.getY(i);
    c.sz += posAttr.getZ(i);
    c.count += 1;
  }

  // Deterministic per-shard random 4D seeds
  let seedState = 27182818;
  const nextRand = () => {
    seedState = (seedState * 1664525 + 1013904223) >>> 0;
    return seedState / 0xffffffff;
  };

  for (const c of comps.values()) {
    c.cx = c.sx / c.count;
    c.cy = c.sy / c.count;
    c.cz = c.sz / c.count;
    c.r0 = nextRand();
    c.r1 = nextRand();
    c.r2 = nextRand();
    c.r3 = nextRand();
  }

  const centers = new Float32Array(vertCount * 3);
  const seeds = new Float32Array(vertCount * 4);
  for (let i = 0; i < vertCount; i++) {
    const c = comps.get(find(i));
    centers[i * 3] = c.cx;
    centers[i * 3 + 1] = c.cy;
    centers[i * 3 + 2] = c.cz;
    seeds[i * 4] = c.r0;
    seeds[i * 4 + 1] = c.r1;
    seeds[i * 4 + 2] = c.r2;
    seeds[i * 4 + 3] = c.r3;
  }

  geometry.setAttribute('aShardCenter', new THREE.BufferAttribute(centers, 3));
  geometry.setAttribute('aShardSeed', new THREE.BufferAttribute(seeds, 4));
}

/**
 * Loads the v2 Build123d luxury horological 3D cylindrical astrolabe (`./assets/models/astraeum_clock.glb`)
 * shaded with custom GLSL brushed titanium, refractive cut amethyst & shattered crystal glass,
 * and a curved anti-reflective sapphire watch crystal dome.
 */
export function createClock3D(
  scene,
  renderer,
  camera,
  { theme = 'violet', glow = 1.0, fractureEnabled = true, shadowsEnabled = true, astroClockSync = true, showAstroClockRings = true } = {},
) {
  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const palette = THEME_3D_PALETTES[theme] || THEME_3D_PALETTES.violet;

  const clockRoot = new THREE.Group();
  clockRoot.name = 'astraeum_clock_3d_root';
  scene.add(clockRoot);

  // Custom GLSL horological shader materials (no CAD wireframe outlines!)
  const materials = {
    case: createBrushedMetalShaderMaterial({
      baseColor: palette.caseBase,
      highlightColor: palette.metalBright,
      rimColor: palette.rimColor,
      metalness: 0.78,
      roughness: 0.36,
      rimStrength: 0.72,
      brushStrength: 0.14,
    }),
    metalDark: createBrushedMetalShaderMaterial({
      baseColor: palette.metalDark,
      highlightColor: palette.metalBright,
      rimColor: palette.rimColor,
      metalness: 0.82,
      roughness: 0.32,
      rimStrength: 0.85,
      brushStrength: 0.12,
    }),
    metalMid: createBrushedMetalShaderMaterial({
      baseColor: palette.metalMid,
      highlightColor: palette.edgeBright,
      rimColor: palette.rimColor,
      metalness: 0.86,
      roughness: 0.26,
      rimStrength: 0.9,
      brushStrength: 0.16,
    }),
    hands: createBrushedMetalShaderMaterial({
      baseColor: palette.metalBright,
      highlightColor: 0xffffff,
      rimColor: palette.edgeBright,
      metalness: 0.68,
      roughness: 0.22,
      rimStrength: 0.55,
      brushStrength: 0.06,
    }),
    crystalMain: createCrystalGlassShaderMaterial({
      deepColor: palette.crystalDeep,
      midColor: palette.crystalMid,
      edgeColor: palette.rimColor,
      dispersionColor: palette.dispersion,
      opacity: 0.96,
      fresnelPower: 3.0,
      fresnelIntensity: 0.65,
      specIntensity: 0.38,
    }),
    shards: createCrystalGlassShaderMaterial({
      deepColor: palette.shardDeep,
      midColor: palette.shardMid,
      edgeColor: palette.edgeBright,
      dispersionColor: palette.dispersion,
      opacity: 0.78,
      fresnelPower: 2.2,
      fresnelIntensity: 1.15,
      specIntensity: 0.92,
      shardMotion: 1.0,
    }),
    sapphireDome: createSapphireDomeMaterial({ tintColor: palette.rimColor }),
    // Recessed brushed metallic inlay seated deep inside the 3D-engraved Roman numeral grooves
    engravingInlay: createBrushedMetalShaderMaterial({
      baseColor: palette.mechSilver,
      highlightColor: palette.edgeBright,
      rimColor: palette.rimColor,
      metalness: 0.86,
      roughness: 0.28,
      rimStrength: 0.68,
      brushStrength: 0.14,
    }),
    // Haute Horlogerie Skeleton Movement Materials (Cal. 01 — fully theme-matched)
    mechPlate: createBrushedMetalShaderMaterial({
      baseColor: palette.mechPlate,
      highlightColor: palette.metalBright,
      rimColor: palette.rimColor,
      metalness: 0.84,
      roughness: 0.36,
      rimStrength: 0.62,
      brushStrength: 0.14,
    }),
    mechBridge: createBrushedMetalShaderMaterial({
      baseColor: palette.mechBridge,
      highlightColor: palette.edgeBright,
      rimColor: palette.rimColor,
      metalness: 0.88,
      roughness: 0.24,
      rimStrength: 0.9,
      brushStrength: 0.16,
    }),
    mechSilver: createBrushedMetalShaderMaterial({
      baseColor: palette.mechSilver,
      highlightColor: 0xffffff,
      rimColor: palette.edgeBright,
      metalness: 0.92,
      roughness: 0.2,
      rimStrength: 0.88,
      brushStrength: 0.16,
    }),
    mechGold: createBrushedMetalShaderMaterial({
      baseColor: palette.mechAccent,
      highlightColor: palette.edgeBright,
      rimColor: palette.rimColor,
      metalness: 0.9,
      roughness: 0.22,
      rimStrength: 0.85,
      brushStrength: 0.18,
    }),
    mechHeroGold: createBrushedMetalShaderMaterial({
      baseColor: 0xbca06a,
      highlightColor: 0xfff6de,
      rimColor: 0xe6d2a4,
      metalness: 0.92,
      roughness: 0.2,
      rimStrength: 0.85,
      brushStrength: 0.16,
    }),
    mechRuby: createCrystalGlassShaderMaterial({
      deepColor: palette.mechJewelDeep,
      midColor: palette.mechJewelMid,
      edgeColor: palette.mechJewelEdge,
      dispersionColor: palette.dispersion,
      opacity: 0.96,
      fresnelPower: 2.0,
      fresnelIntensity: 1.15,
      specIntensity: 0.95,
    }),
  };

  // Soft lavender halo glow disc seated cleanly behind the 3D cylinder
  let haloTex = createHaloGlowTexture(palette);
  const haloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    transparent: true,
    opacity: 0.9 * Math.min(1.4, Math.max(0.15, glow)),
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 2.75), haloMat);
  haloMesh.position.z = -0.25;
  clockRoot.add(haloMesh);

  let currentTheme = theme;
  let currentFracture = Boolean(fractureEnabled);
  let currentGlow = glow;
  let currentShadowsEnabled = Boolean(shadowsEnabled);
  let currentAstroSync = Boolean(astroClockSync);
  let currentAstroRings = Boolean(showAstroClockRings);
  let currentSecondAngleDeg = 0;
  let astroState = {
    gmstDeg: 0,
    lmstDeg: 0,
    solarEclipticLonDeg: 0,
    lunarPhaseAngleDeg: 0,
    lunarIllumination: 0.5,
  };
  let targetFade = 1.0;
  let currentFade = 1.0;
  let baseClockScale = 1.0;
  let lastLightKey = '';
  let envKeyTint = new THREE.Color(0xffffff);
  let envKeyStrength = 0.0;

  let outerTextTex = createOuterInscriptionTexture({ ...palette, maxAnisotropy });
  const outerTextMat = new THREE.MeshBasicMaterial({ map: outerTextTex, transparent: true, depthWrite: false });
  const outerTextMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.48, 2.48), outerTextMat);
  outerTextMesh.position.z = -0.064;

  // Subtle celestial filigree reticle etched lightly over the open-heart skeleton movement
  let reteTex = createInnerReteFiligreeTexture({ ...palette, maxAnisotropy });
  const reteMat = new THREE.MeshBasicMaterial({
    map: reteTex,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const reteMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.36), reteMat);
  reteMesh.position.z = -0.012;
  clockRoot.add(reteMesh);

  // Subtle curved anti-reflective sapphire watch-crystal dome glazing over the inner chamber
  const domeGeo = new THREE.SphereGeometry(2.35, 48, 24, 0, Math.PI * 2, 0, 0.3);
  domeGeo.rotateX(Math.PI / 2);
  const domeMesh = new THREE.Mesh(domeGeo, materials.sapphireDome);
  domeMesh.position.z = -2.23; // Apex sits gently at z = +0.12 over the chamber and hands
  clockRoot.add(domeMesh);

  // 4-point crystalline diamond star-flare glints (cardinal bezel lugs + tourbillon + fractured shards)
  const glintMat = createStarGlintShaderMaterial({
    color: palette.edgeBright,
    accentColor: palette.rimColor,
    glow,
  });
  const makeGlintPoints = (specs) => {
    const pos = new Float32Array(specs.length * 3);
    const sz = new Float32Array(specs.length);
    const ph = new Float32Array(specs.length);
    const sp = new Float32Array(specs.length);
    specs.forEach(([deg, r, z, size, phase, speed], i) => {
      const rad = THREE.MathUtils.degToRad(90 - deg);
      pos[i * 3] = r * Math.cos(rad);
      pos[i * 3 + 1] = r * Math.sin(rad);
      pos[i * 3 + 2] = z;
      sz[i] = size;
      ph[i] = phase;
      sp[i] = speed;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(sp, 1));
    return new THREE.Points(geo, glintMat);
  };

  const bezelGlints = makeGlintPoints([
    [0, 1.13, 0.03, 1.55, 0.4, 0.95],
    [90, 1.13, 0.03, 1.35, 2.1, 0.85],
    [180, 1.13, 0.03, 1.45, 3.8, 0.9],
    [270, 1.13, 0.03, 1.35, 5.2, 1.05],
    [180, 0.33, 0.02, 1.15, 1.3, 1.45], // 6 o'clock golden balance wheel glint
    [42, 0.33, 0.01, 0.95, 4.4, 1.25],  // upper-right jewel glint
    [320, 0.36, 0.01, 0.95, 2.7, 1.3],  // upper-left barrel jewel glint
  ]);
  clockRoot.add(bezelGlints);

  const shardGlints = makeGlintPoints([
    [256, 0.89, 0.05, 1.65, 0.7, 1.35],
    [269, 1.01, 0.07, 1.85, 1.9, 1.15],
    [278, 1.18, 0.02, 1.45, 3.1, 1.55],
    [285, 0.90, 0.09, 1.75, 4.2, 1.25],
    [293, 1.30, 0.01, 1.50, 5.5, 1.40],
    [301, 0.78, 0.08, 1.95, 0.3, 1.10],
    [308, 1.04, 0.09, 1.60, 2.5, 1.50],
    [314, 1.36, 0.05, 1.40, 3.9, 1.20],
    [321, 0.96, 0.04, 1.55, 1.2, 1.60],
    [329, 0.77, 0.07, 1.80, 4.8, 1.15],
    [337, 1.10, 0.03, 1.45, 2.2, 1.35],
    [346, 0.93, 0.08, 1.65, 5.9, 1.25],
    [354, 1.18, 0.05, 1.30, 0.9, 1.45],
    [244, 1.12, 0.02, 1.25, 3.4, 1.30],
  ]);
  clockRoot.add(shardGlints);

  // --- 3D Sculpted Concentric Astronomical Complication Orbs (Sidereal / Solar / Lunar + Live Eclipse) ---
  const astroRingsGroup = new THREE.Group();
  astroRingsGroup.name = 'astraeum_astro_complication_rings';
  astroRingsGroup.visible = currentAstroRings;

  // Fine 3D machined sidereal track torus seated cleanly in the upper bezel plane
  const siderealTrackGeo = new THREE.TorusGeometry(0.657, 0.0035, 8, 96);
  const siderealTrackMat = new THREE.MeshBasicMaterial({
    color: palette.rimColor,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const siderealTrack = new THREE.Mesh(siderealTrackGeo, siderealTrackMat);
  siderealTrack.position.z = 0.036;
  astroRingsGroup.add(siderealTrack);

  // 1. Sidereal LMST 3D faceted diamond jewel seated at r = 0.657
  const siderealPivot = new THREE.Group();
  siderealPivot.position.z = 0.044;
  const siderealMarkerGeo = new THREE.OctahedronGeometry(0.025, 0);
  siderealMarkerGeo.scale(0.85, 1.25, 0.55);
  const siderealMarker = new THREE.Mesh(siderealMarkerGeo, materials.mechSilver);
  siderealMarker.position.y = 0.657;
  siderealPivot.add(siderealMarker);
  astroRingsGroup.add(siderealPivot);

  // 2. Solar Ecliptic 3D sculpted gold orb + 3D torus corona bezel at r = 0.612
  const solarPivot = new THREE.Group();
  solarPivot.position.z = 0.048;
  const solarDiscGeo = new THREE.SphereGeometry(0.026, 20, 16);
  const solarDisc = new THREE.Mesh(solarDiscGeo, materials.mechHeroGold);
  solarDisc.position.y = 0.612;
  const solarRingGeo = new THREE.TorusGeometry(0.036, 0.0042, 10, 28);
  const solarRingMat = new THREE.MeshBasicMaterial({
    color: 0xffd17a,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const solarRing = new THREE.Mesh(solarRingGeo, solarRingMat);
  solarRing.position.y = 0.612;
  solarPivot.add(solarDisc, solarRing);
  astroRingsGroup.add(solarPivot);

  // 3. Lunar Phase 3D metallic sphere orbiting slightly in front (z = +0.058) so it physically
  //    occults the 3D Sun during a real Solar Eclipse, and turns blood-copper during a Lunar Eclipse!
  const lunarPivot = new THREE.Group();
  lunarPivot.position.z = 0.058;
  const lunarOrbGeo = new THREE.SphereGeometry(0.022, 20, 16);
  const lunarOrbMat = createBrushedMetalShaderMaterial({
    baseColor: palette.mechSilver,
    highlightColor: 0xffffff,
    rimColor: palette.edgeBright,
    metalness: 0.85,
    roughness: 0.24,
    rimStrength: 0.9,
    brushStrength: 0.08,
  });
  materials.lunarOrb = lunarOrbMat;
  const lunarOrb = new THREE.Mesh(lunarOrbGeo, lunarOrbMat);
  lunarOrb.position.y = 0.612;
  lunarPivot.add(lunarOrb);
  astroRingsGroup.add(lunarPivot);

  clockRoot.add(astroRingsGroup);

  const parts = {};
  const shadowCasters = [];
  let loaded = false;

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x060410,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  // Elevated mechanical components that cast dynamic shadows onto deeper gear planes & mainplate
  const SHADOW_DROP_CONFIG = {
    mech_bridges_upper: { dz: 0.022, opacityScale: 1.0 },
    gear_upper_center_silver: { dz: 0.024, opacityScale: 0.95 },
    gear_upper_idler_gold: { dz: 0.022, opacityScale: 0.9 },
    gear_upper_idler_silver: { dz: 0.022, opacityScale: 0.9 },
    mech_tourbillon_cage: { dz: 0.018, opacityScale: 0.95 },
    gear_center_gold: { dz: 0.02, opacityScale: 0.85 },
    gear_barrel_silver: { dz: 0.02, opacityScale: 0.85 },
    gear_third_gold: { dz: 0.02, opacityScale: 0.8 },
    gear_aux_gold: { dz: 0.02, opacityScale: 0.8 },
    mech_balance_wheel: { dz: 0.02, opacityScale: 0.9 },
    hand_hour: { dz: 0.042, opacityScale: 0.85 },
    hand_minute: { dz: 0.052, opacityScale: 0.8 },
    hand_second: { dz: 0.058, opacityScale: 0.7 },
  };

  const loader = new GLTFLoader();
  loader.load(
    './assets/models/astraeum_clock.glb',
    (gltf) => {
      const model = gltf.scene;

      const partConfig = {
        cylinder_case: { mat: materials.case, creaseAngle: 0.44 },
        ring_outer_halo: { mat: materials.metalDark, creaseAngle: 0.44 },
        ring_vernier: { mat: materials.metalMid, creaseAngle: 0.44 },
        dial_intact_main: { mat: materials.crystalMain },
        dial_intact_upper_left: { mat: materials.crystalMain },
        dial_inlay_main: { mat: materials.engravingInlay },
        dial_inlay_upper_left: { mat: materials.engravingInlay },
        crystal_shards: { mat: materials.shards, perShardMotion: true },
        ring_celestial_glyphs: { mat: materials.metalDark, creaseAngle: 0.44 },
        hand_hour: { mat: materials.hands },
        hand_minute: { mat: materials.hands },
        hand_second: { mat: materials.hands },
        central_core: { mat: materials.case, creaseAngle: 0.44 },
        core_compass_star: { mat: materials.mechSilver, creaseAngle: 0.38 },
        core_compass_jewel: { mat: materials.mechRuby },
        // Skeletonized Tourbillon Calibre (ASTRAEUM Cal. 01)
        mech_mainplate: { mat: materials.mechPlate, creaseAngle: 0.44 },
        mech_bridges_upper: { mat: materials.mechBridge, creaseAngle: 0.44 },
        mech_rubies: { mat: materials.mechRuby },
        mech_screws: { mat: materials.mechSilver, creaseAngle: 0.44 },
        gear_center_gold: { mat: materials.mechGold, creaseAngle: 0.44 },
        gear_barrel_silver: { mat: materials.mechSilver, creaseAngle: 0.44 },
        gear_third_gold: { mat: materials.mechGold, creaseAngle: 0.44 },
        gear_fourth_silver: { mat: materials.mechSilver, creaseAngle: 0.44 },
        gear_aux_gold: { mat: materials.mechGold, creaseAngle: 0.44 },
        gear_sub_silver: { mat: materials.mechSilver, creaseAngle: 0.44 },
        gear_upper_center_silver: { mat: materials.mechSilver, creaseAngle: 0.44 },
        gear_upper_idler_gold: { mat: materials.mechGold, creaseAngle: 0.44 },
        gear_upper_idler_silver: { mat: materials.mechSilver, creaseAngle: 0.44 },
        mech_balance_wheel: { mat: materials.mechHeroGold, creaseAngle: 0.44 },
        mech_escape_wheel: { mat: materials.mechGold, creaseAngle: 0.44 },
        mech_tourbillon_cage: { mat: materials.mechSilver, creaseAngle: 0.44 },
      };

      model.traverse((obj) => {
        const cfg = partConfig[obj.name];
        if (!cfg) return;
        parts[obj.name] = obj;
        const applyToMesh = (mesh) => {
          mesh.material = cfg.mat;
          if (cfg.creaseAngle) {
            const oldGeo = mesh.geometry;
            mesh.geometry = toCreasedNormals(oldGeo, cfg.creaseAngle);
            oldGeo.dispose();
          }
          if (cfg.perShardMotion) {
            attachPerShardAttributes(mesh.geometry);
          }
        };
        if (obj.isMesh) applyToMesh(obj);
        else {
          obj.traverse((child) => {
            if (child.isMesh) applyToMesh(child);
          });
        }
      });

      if (parts.ring_outer_halo) {
        parts.ring_outer_halo.add(outerTextMesh);
      } else {
        clockRoot.add(outerTextMesh);
      }

      // Attach dynamic drop-shadow clones directly beneath elevated bridges, gears, tourbillon & hands
      for (const [name, scfg] of Object.entries(SHADOW_DROP_CONFIG)) {
        const src = parts[name];
        if (!src) continue;
        const shadowClone = src.clone();
        shadowClone.name = `${name}_shadow`;
        shadowClone.traverse((child) => {
          if (child.isMesh) {
            child.material = shadowMat;
            child.renderOrder = -1;
          }
        });
        shadowClone.position.copy(src.position);
        shadowClone.position.z -= scfg.dz;
        src.parent.add(shadowClone);
        shadowCasters.push({
          src,
          shadow: shadowClone,
          basePos: src.position.clone(),
          dz: scfg.dz,
        });
      }

      clockRoot.add(model);
      loaded = true;
      for (const sc of shadowCasters) {
        sc.shadow.visible = currentShadowsEnabled;
      }
      applyFractureVisibility();
    },
    undefined,
    (err) => {
      console.error('Failed to load ASTRAEUM 3D CAD GLB:', err);
    },
  );

  function applyFractureVisibility() {
    if (parts.dial_intact_upper_left) {
      parts.dial_intact_upper_left.visible = !currentFracture;
    }
    if (parts.dial_inlay_upper_left) {
      parts.dial_inlay_upper_left.visible = !currentFracture;
    }
    if (parts.crystal_shards) {
      parts.crystal_shards.visible = currentFracture;
    }
    shardGlints.visible = currentFracture;
  }

  function layoutToCamera() {
    const dist = camera.position.z;
    const frustumH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const frustumW = frustumH * camera.aspect;

    const stageH = Math.min(frustumH, (frustumW * 9) / 16);
    const stageW = (stageH * 16) / 9;

    const offsetX = (1340 / 2560 - 0.5) * stageW;
    const offsetY = (0.5 - 645 / 1440) * stageH;
    baseClockScale = 0.325 * stageH;

    clockRoot.position.set(offsetX, offsetY, 0);
    clockRoot.scale.setScalar(baseClockScale * Math.max(0.001, 0.84 + 0.16 * currentFade));
  }

  layoutToCamera();

  let targetX = 0;
  let targetY = 0;
  let smoothX = 0;
  let smoothY = 0;
  let simTime = 0;

  function onPointerMove(e) {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    targetX = Math.max(-1, Math.min(1, (e.clientX / w) * 2 - 1));
    targetY = Math.max(-1, Math.min(1, (e.clientY / h) * 2 - 1));
  }

  function onPointerLeave() {
    targetX = 0;
    targetY = 0;
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerleave', onPointerLeave, { passive: true });
  window.addEventListener('blur', onPointerLeave, { passive: true });

  const materialList = Object.values(materials);

  function syncGlowUniforms(val) {
    for (const mat of materialList) {
      if (mat.uniforms && mat.uniforms.uGlow) {
        mat.uniforms.uGlow.value = val;
      }
    }
    glintMat.uniforms.uGlow.value = val;
    haloMat.opacity = 0.9 * Math.min(1.4, Math.max(0.15, val));
  }

  syncGlowUniforms(currentGlow);

  return {
    root: clockRoot,
    isLoaded: () => loaded,
    layoutToCamera,
    setPixelRatio(dpr) {
      glintMat.uniforms.uPixelRatio.value = Math.min(2, Math.max(0.5, dpr || 1));
    },
    setClockAngles({ hour12AngleDeg, minuteAngleDeg, secondAngleDeg }) {
      currentSecondAngleDeg = secondAngleDeg;
      if (parts.hand_hour) parts.hand_hour.rotation.z = -THREE.MathUtils.degToRad(hour12AngleDeg);
      if (parts.hand_minute) parts.hand_minute.rotation.z = -THREE.MathUtils.degToRad(minuteAngleDeg);
      if (parts.hand_second) parts.hand_second.rotation.z = -THREE.MathUtils.degToRad(secondAngleDeg);
    },
    setAstronomicalState({
      gmstDeg,
      lmstDeg,
      solarEclipticLonDeg,
      lunarPhaseAngleDeg,
      lunarIllumination,
      eclipseState = null,
    }) {
      if (Number.isFinite(gmstDeg)) astroState.gmstDeg = gmstDeg;
      if (Number.isFinite(lmstDeg)) astroState.lmstDeg = lmstDeg;
      if (Number.isFinite(solarEclipticLonDeg)) astroState.solarEclipticLonDeg = solarEclipticLonDeg;
      if (Number.isFinite(lunarPhaseAngleDeg)) astroState.lunarPhaseAngleDeg = lunarPhaseAngleDeg;
      if (Number.isFinite(lunarIllumination)) astroState.lunarIllumination = lunarIllumination;

      // Update 3D sculpted concentric astronomical indicator orbs
      siderealPivot.rotation.z = -THREE.MathUtils.degToRad(astroState.lmstDeg);
      solarPivot.rotation.z = -THREE.MathUtils.degToRad(astroState.solarEclipticLonDeg);
      lunarPivot.rotation.z = -THREE.MathUtils.degToRad(astroState.solarEclipticLonDeg + astroState.lunarPhaseAngleDeg);

      const p = THEME_3D_PALETTES[currentTheme] || THEME_3D_PALETTES.violet;
      const isSolarEclipse = Boolean(eclipseState?.solarEclipseActive);
      const isLunarEclipse = Boolean(eclipseState?.lunarEclipseActive);

      if (isSolarEclipse) {
        // Real Solar Eclipse: dark obsidian Moon transiting directly over the Sun + bright golden corona flare!
        lunarOrbMat.uniforms.uBaseColor.value.setHex(0x100c1c);
        lunarOrbMat.uniforms.uRimColor.value.setHex(0xffe6a6);
        solarRingMat.color.setHex(0xfff4cf);
        solarRingMat.opacity = 0.96;
        solarRing.scale.setScalar(1.22);
      } else if (isLunarEclipse) {
        // Real Lunar Eclipse: deep copper blood-moon tint
        lunarOrbMat.uniforms.uBaseColor.value.setHex(0x9e3426);
        lunarOrbMat.uniforms.uRimColor.value.setHex(0xe87b56);
        solarRingMat.color.setHex(0xffd17a);
        solarRingMat.opacity = 0.58;
        solarRing.scale.setScalar(1.0);
      } else {
        // Normal lunar brightness modulated by true illumination fraction
        const illum = Math.max(0, Math.min(1, astroState.lunarIllumination));
        lunarOrbMat.uniforms.uBaseColor.value.setHex(p.mechSilver).multiplyScalar(0.45 + 0.65 * illum);
        lunarOrbMat.uniforms.uRimColor.value.setHex(p.edgeBright);
        solarRingMat.color.setHex(0xffd17a);
        solarRingMat.opacity = 0.58;
        solarRing.scale.setScalar(1.0);
      }
    },
    setAstroClockSync(enabled) {
      currentAstroSync = Boolean(enabled);
    },
    setAstroClockRingsVisible(visible) {
      currentAstroRings = Boolean(visible);
      astroRingsGroup.visible = currentAstroRings;
    },
    setShadowsEnabled(enabled) {
      currentShadowsEnabled = Boolean(enabled);
      for (const sc of shadowCasters) {
        sc.shadow.visible = currentShadowsEnabled;
      }
    },
    setTargetVisibility(visible) {
      targetFade = visible ? 1.0 : 0.0;
    },
    setEnvironmentLight({ tintHex = 0xffffff, strength = 0 } = {}) {
      envKeyTint.setHex(tintHex);
      envKeyStrength = Math.max(0, Math.min(0.4, strength));
      lastLightKey = '';
    },
    setFractureEnabled(enabled) {
      const next = Boolean(enabled);
      if (next === currentFracture) return;
      currentFracture = next;
      applyFractureVisibility();
    },
    setTheme(nextTheme) {
      if (nextTheme === currentTheme) return;
      currentTheme = nextTheme;
      const p = THEME_3D_PALETTES[currentTheme] || THEME_3D_PALETTES.violet;

      materials.case.uniforms.uBaseColor.value.setHex(p.caseBase);
      materials.case.uniforms.uHighlightColor.value.setHex(p.metalBright);
      materials.case.uniforms.uRimColor.value.setHex(p.rimColor);

      materials.metalDark.uniforms.uBaseColor.value.setHex(p.metalDark);
      materials.metalDark.uniforms.uHighlightColor.value.setHex(p.metalBright);
      materials.metalDark.uniforms.uRimColor.value.setHex(p.rimColor);

      materials.metalMid.uniforms.uBaseColor.value.setHex(p.metalMid);
      materials.metalMid.uniforms.uHighlightColor.value.setHex(p.edgeBright);
      materials.metalMid.uniforms.uRimColor.value.setHex(p.rimColor);

      materials.hands.uniforms.uBaseColor.value.setHex(p.metalBright);
      materials.hands.uniforms.uRimColor.value.setHex(p.edgeBright);

      materials.crystalMain.uniforms.uDeepColor.value.setHex(p.crystalDeep);
      materials.crystalMain.uniforms.uMidColor.value.setHex(p.crystalMid);
      materials.crystalMain.uniforms.uEdgeColor.value.setHex(p.rimColor);
      materials.crystalMain.uniforms.uDispersionColor.value.setHex(p.dispersion);

      materials.shards.uniforms.uDeepColor.value.setHex(p.shardDeep);
      materials.shards.uniforms.uMidColor.value.setHex(p.shardMid);
      materials.shards.uniforms.uEdgeColor.value.setHex(p.edgeBright);
      materials.shards.uniforms.uDispersionColor.value.setHex(p.dispersion);

      materials.sapphireDome.uniforms.uTint.value.setHex(p.rimColor);
      glintMat.uniforms.uColor.value.setHex(p.edgeBright);
      glintMat.uniforms.uAccent.value.setHex(p.rimColor);
      materials.engravingInlay.uniforms.uBaseColor.value.setHex(p.mechSilver);
      materials.engravingInlay.uniforms.uHighlightColor.value.setHex(p.edgeBright);
      materials.engravingInlay.uniforms.uRimColor.value.setHex(p.rimColor);

      materials.mechPlate.uniforms.uBaseColor.value.setHex(p.mechPlate);
      materials.mechPlate.uniforms.uHighlightColor.value.setHex(p.metalBright);
      materials.mechPlate.uniforms.uRimColor.value.setHex(p.rimColor);

      materials.mechBridge.uniforms.uBaseColor.value.setHex(p.mechBridge);
      materials.mechBridge.uniforms.uHighlightColor.value.setHex(p.edgeBright);
      materials.mechBridge.uniforms.uRimColor.value.setHex(p.rimColor);

      materials.mechSilver.uniforms.uBaseColor.value.setHex(p.mechSilver);
      materials.mechSilver.uniforms.uRimColor.value.setHex(p.edgeBright);

      materials.mechGold.uniforms.uBaseColor.value.setHex(p.mechAccent);
      materials.mechGold.uniforms.uHighlightColor.value.setHex(p.edgeBright);
      materials.mechGold.uniforms.uRimColor.value.setHex(p.rimColor);

      materials.mechRuby.uniforms.uDeepColor.value.setHex(p.mechJewelDeep);
      materials.mechRuby.uniforms.uMidColor.value.setHex(p.mechJewelMid);
      materials.mechRuby.uniforms.uEdgeColor.value.setHex(p.mechJewelEdge);
      materials.mechRuby.uniforms.uDispersionColor.value.setHex(p.dispersion);

      const swapTex = (mat, oldTex, nextTex) => {
        mat.map = nextTex;
        mat.needsUpdate = true;
        oldTex.dispose();
        return nextTex;
      };
      outerTextTex = swapTex(outerTextMat, outerTextTex, createOuterInscriptionTexture({ ...p, maxAnisotropy }));
      reteTex = swapTex(reteMat, reteTex, createInnerReteFiligreeTexture({ ...p, maxAnisotropy }));
      haloTex = swapTex(haloMat, haloTex, createHaloGlowTexture(p));
      siderealTrackMat.color.setHex(p.rimColor);
      lunarOrbMat.uniforms.uRimColor.value.setHex(p.edgeBright);
      lastLightKey = '';
    },
    setGlow(value) {
      currentGlow = Math.max(0, Math.min(1.5, value));
      syncGlowUniforms(currentGlow);
    },
    setAudioBass(bass = 0) {
      const b = Math.max(0, Math.min(1, bass));
      const baseOp = 0.9 * Math.min(1.4, Math.max(0.15, currentGlow));
      haloMat.opacity = Math.min(1.0, baseOp * (1 + b * 0.28));
      haloMesh.scale.setScalar(1 + b * 0.055);
    },
    update(dt, { animationSpeed = 1.0, mouseParallaxEnabled = true, parallaxStrength = 1.0 } = {}) {
      // Smooth Planetarium fade-in / fade-out transition (skips entire 3D draw when faded out!)
      const fadeAlpha = 1 - Math.exp(-5.5 * dt);
      currentFade += (targetFade - currentFade) * fadeAlpha;
      if (Math.abs(currentFade - targetFade) < 0.005) currentFade = targetFade;

      if (currentFade <= 0.005) {
        clockRoot.visible = false;
        return;
      }
      clockRoot.visible = true;
      clockRoot.scale.setScalar(baseClockScale * (0.84 + 0.16 * currentFade));

      const effStrength = mouseParallaxEnabled ? Math.max(0, Math.min(2, parallaxStrength)) : 0;
      const goalX = targetX * effStrength;
      const goalY = targetY * effStrength;

      const alpha = 1 - Math.exp(-4.4 * dt);
      smoothX += (goalX - smoothX) * alpha;
      smoothY += (goalY - smoothY) * alpha;
      if (Math.abs(smoothX) < 0.0004 && Math.abs(goalX) < 0.0004) smoothX = 0;
      if (Math.abs(smoothY) < 0.0004 && Math.abs(goalY) < 0.0004) smoothY = 0;

      clockRoot.rotation.y = smoothX * 0.42;
      clockRoot.rotation.x = smoothY * 0.32;

      // Interactive moonlight specular tracking (only update uniforms when cursor/environment changed)
      const keyX = -0.48 + smoothX * 0.32;
      const keyY = 0.58 - smoothY * 0.26;
      const rimX = 0.62 - smoothX * 0.55;
      const rimY = -0.46 + smoothY * 0.45;
      const lightKey = `${keyX.toFixed(4)}|${keyY.toFixed(4)}|${envKeyStrength.toFixed(2)}`;
      if (lightKey !== lastLightKey) {
        lastLightKey = lightKey;
        for (const mat of materialList) {
          if (mat.uniforms) {
            if (mat.uniforms.uKeyDir) mat.uniforms.uKeyDir.value.set(keyX, keyY, 0.66).normalize();
            if (mat.uniforms.uRimDir) mat.uniforms.uRimDir.value.set(rimX, rimY, 0.64).normalize();
            if (mat.uniforms.uLightDir) mat.uniforms.uLightDir.value.set(keyX, keyY, 0.56).normalize();
          }
        }
      }

      if (animationSpeed > 0) {
        simTime += dt * animationSpeed;
        // Keep GLSL float32 uTime bounded to prevent multi-day shard/glint precision stutter
        const shaderTime = simTime % 10000;

        materials.crystalMain.uniforms.uTime.value = shaderTime;
        materials.shards.uniforms.uTime.value = shaderTime;
        materials.mechRuby.uniforms.uTime.value = shaderTime;
        glintMat.uniforms.uTime.value = shaderTime;

        if (currentAstroSync) {
          // Astronomically synchronized concentric horological rings
          if (parts.ring_outer_halo) {
            parts.ring_outer_halo.rotation.z = -THREE.MathUtils.degToRad(astroState.gmstDeg);
          }
          if (parts.ring_celestial_glyphs) {
            parts.ring_celestial_glyphs.rotation.z = -THREE.MathUtils.degToRad(astroState.solarEclipticLonDeg);
          }
          reteMesh.rotation.z = -THREE.MathUtils.degToRad(astroState.lmstDeg);
        } else {
          if (parts.ring_outer_halo) {
            parts.ring_outer_halo.rotation.z = -THREE.MathUtils.degToRad(simTime * 0.35);
          }
          if (parts.ring_celestial_glyphs) {
            parts.ring_celestial_glyphs.rotation.z = THREE.MathUtils.degToRad(simTime * 0.9);
          }
          reteMesh.rotation.z = -THREE.MathUtils.degToRad(simTime * 1.35);
        }

        if (parts.ring_vernier) {
          parts.ring_vernier.rotation.z = THREE.MathUtils.degToRad(simTime * 0.6);
        }
        const compassSpin = THREE.MathUtils.degToRad(simTime * 12.0);
        if (parts.core_compass_star) parts.core_compass_star.rotation.z = compassSpin;
        if (parts.core_compass_jewel) parts.core_compass_jewel.rotation.z = compassSpin;

        // Mathematically meshing lower gear train (exact tooth ratios preserved!)
        const wCenter = -simTime * 0.24;
        if (parts.gear_center_gold) parts.gear_center_gold.rotation.z = wCenter;
        if (parts.gear_barrel_silver) parts.gear_barrel_silver.rotation.z = -wCenter * (36 / 37);
        if (parts.gear_third_gold) parts.gear_third_gold.rotation.z = -wCenter * (36 / 29);
        if (parts.gear_fourth_silver) parts.gear_fourth_silver.rotation.z = wCenter * (36 / 23);
        if (parts.gear_aux_gold) parts.gear_aux_gold.rotation.z = -wCenter * (36 / 31);
        if (parts.gear_sub_silver) parts.gear_sub_silver.rotation.z = wCenter * (36 / 22);

        // Mathematically meshing upper silver center train
        const wUpper = simTime * 0.32;
        if (parts.gear_upper_center_silver) parts.gear_upper_center_silver.rotation.z = wUpper;
        if (parts.gear_upper_idler_gold) parts.gear_upper_idler_gold.rotation.z = -wUpper * (30 / 22);
        if (parts.gear_upper_idler_silver) parts.gear_upper_idler_silver.rotation.z = -wUpper * (30 / 22);

        // 6 o'clock Flying Tourbillon: 2.5 Hz balance wheel + 5-beat/s escape wheel + real-second 60s cage
        if (parts.mech_balance_wheel) {
          parts.mech_balance_wheel.rotation.z = Math.sin(simTime * Math.PI * 5.0) * 0.92;
        }
        if (parts.mech_escape_wheel) {
          const beat = simTime * 5.0;
          const f = beat - Math.floor(beat);
          const smoothStep = f * f * (3 - 2 * f);
          parts.mech_escape_wheel.rotation.z = -(Math.floor(beat) + smoothStep) * ((Math.PI * 2) / 15);
        }
        if (parts.mech_tourbillon_cage) {
          parts.mech_tourbillon_cage.rotation.z = currentAstroSync
            ? -THREE.MathUtils.degToRad(currentSecondAngleDeg)
            : -simTime * ((Math.PI * 2) / 60);
        }
      }

      // Sync dynamic drop shadows beneath gears, bridges, tourbillon & hands (only when enabled)
      if (currentShadowsEnabled) {
        const shadowDx = -keyX * 0.78;
        const shadowDy = -keyY * 0.78;
        for (const sc of shadowCasters) {
          sc.shadow.rotation.copy(sc.src.rotation);
          sc.shadow.position.set(
            sc.basePos.x + shadowDx * sc.dz,
            sc.basePos.y + shadowDy * sc.dz,
            sc.basePos.z - sc.dz,
          );
        }
      }
    },
    dispose() {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
      outerTextTex.dispose();
      reteTex.dispose();
      haloTex.dispose();
      domeGeo.dispose();
      haloMesh.geometry.dispose();
      outerTextMesh.geometry.dispose();
      reteMesh.geometry.dispose();
      siderealTrackGeo.dispose();
      siderealTrackMat.dispose();
      siderealMarkerGeo.dispose();
      solarDiscGeo.dispose();
      solarRingGeo.dispose();
      solarRingMat.dispose();
      lunarOrbGeo.dispose();
      lunarOrbMat.dispose();
      bezelGlints.geometry.dispose();
      shardGlints.geometry.dispose();
      glintMat.dispose();
      shadowMat.dispose();
      for (const m of materialList) m.dispose();
      outerTextMat.dispose();
      reteMat.dispose();
      haloMat.dispose();
      clockRoot.traverse((obj) => {
        if (obj.isMesh && obj.geometry) obj.geometry.dispose();
      });
      scene.remove(clockRoot);
    },
  };
}
