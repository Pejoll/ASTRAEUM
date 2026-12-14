import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const THEME_3D_PALETTES = {
  violet: {
    caseColor: 0x29233f,
    caseEmissive: 0x19142b,
    metalDark: 0x43386b,
    metalMid: 0x625394,
    metalBright: 0xe7e2f2,
    crystalMain: 0x362d59,
    crystalEmissive: 0x201a38,
    shardColor: 0x8673bd,
    shardEmissive: 0x3b2f66,
    edgeHex: 0xc9b8ef,
    edgeBrightHex: 0xf0edf7,
    keyLight: 0xf0edf7,
    rimLight: 0xa995d8,
    coreLight: 0xc9b8ef,
    textHex: '#ECE7F8',
    accentHex: '#C9B8EF',
    bgDarkHex: '#1D1730',
    haloInner: 'rgba(185, 166, 232, 0.34)',
    haloMid: 'rgba(145, 125, 200, 0.14)',
  },
  sapphire: {
    caseColor: 0x111c33,
    caseEmissive: 0x060c18,
    metalDark: 0x1d2e52,
    metalMid: 0x314a7d,
    metalBright: 0xdbe6fa,
    crystalMain: 0x162647,
    crystalEmissive: 0x0a1326,
    shardColor: 0x395894,
    shardEmissive: 0x17294d,
    edgeHex: 0xbcd0f5,
    edgeBrightHex: 0xeef4fc,
    keyLight: 0xe8f1ff,
    rimLight: 0x8baae3,
    coreLight: 0xbcd0f5,
    textHex: '#E8EFFB',
    accentHex: '#BCD0F5',
    bgDarkHex: '#0E1628',
    haloInner: 'rgba(166, 195, 242, 0.28)',
    haloMid: 'rgba(116, 150, 214, 0.11)',
  },
  obsidian: {
    caseColor: 0x15171f,
    caseEmissive: 0x07080c,
    metalDark: 0x262936,
    metalMid: 0x404559,
    metalBright: 0xe6e8f0,
    crystalMain: 0x1d202b,
    crystalEmissive: 0x0d0e14,
    shardColor: 0x4d5266,
    shardEmissive: 0x20232e,
    edgeHex: 0xcbd0de,
    edgeBrightHex: 0xf4f5f9,
    keyLight: 0xf4f5fa,
    rimLight: 0xaeb3c7,
    coreLight: 0xd3d7e4,
    textHex: '#EFF1F6',
    accentHex: '#D3D7E4',
    bgDarkHex: '#12131A',
    haloInner: 'rgba(205, 210, 224, 0.25)',
    haloMid: 'rgba(155, 160, 180, 0.10)',
  },
  gilded: {
    caseColor: 0x19172b,
    caseEmissive: 0x080712,
    metalDark: 0x2d2842,
    metalMid: 0x574c63,
    metalBright: 0xf0e6d2,
    crystalMain: 0x211d36,
    crystalEmissive: 0x0f0d1c,
    shardColor: 0x6b5c49,
    shardEmissive: 0x2b2319,
    edgeHex: 0xdfd0b0,
    edgeBrightHex: 0xf7f2e6,
    keyLight: 0xfaf3e3,
    rimLight: 0xcbb384,
    coreLight: 0xe3d3b1,
    textHex: '#F3EFE6',
    accentHex: '#E3D3B1',
    bgDarkHex: '#151424',
    haloInner: 'rgba(222, 203, 166, 0.28)',
    haloMid: 'rgba(184, 160, 118, 0.11)',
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

/**
 * Generates high-DPI transparent Roman numeral texture (12h dial, XII..XI)
 * aligned directly onto the 3D beveled smoked-amethyst crystal cartouches.
 */
function createRomanDialTexture({ textHex, accentHex, fractureEnabled, maxAnisotropy }) {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  const rMid = size * 0.5 * 0.797;
  const romanHours = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

  for (let i = 0; i < 12; i++) {
    const isFractured = fractureEnabled && (i === 9 || i === 10 || i === 11);
    const deg = i * 30;
    const rad = ((deg - 90) * Math.PI) / 180;

    const rUse = isFractured ? rMid + (i === 10 ? -24 : i === 9 ? 20 : -12) : rMid;
    const x = cx + rUse * Math.cos(rad);
    const y = cy + rUse * Math.sin(rad);

    ctx.save();
    ctx.translate(x, y);
    const baseRot = deg > 90 && deg < 270 ? deg + 180 : deg;
    const tilt = isFractured ? (i === 9 ? 14 : i === 10 ? 18 : 10) : 0;
    ctx.rotate(((baseRot + tilt) * Math.PI) / 180);

    ctx.font = isFractured ? '400 68px "Cormorant Garamond", Georgia, serif' : '400 80px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textHex;
    ctx.globalAlpha = isFractured ? 0.8 : 0.94;
    ctx.fillText(romanHours[i], 0, 0);

    if (!isFractured) {
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.65;
      for (const dx of [-124, 124]) {
        ctx.beginPath();
        ctx.moveTo(dx, -6);
        ctx.lineTo(dx + 6, 0);
        ctx.lineTo(dx, 6);
        ctx.lineTo(dx - 6, 0);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates high-DPI curved astronomical inscriptions + fine outer orbital hairlines
 * attached to the 3D `ring_outer_halo`.
 */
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
  ctx.arc(cx, cy, 1.195 * pxPerUnit, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = '400 26px "Inter", sans-serif';
  ctx.fillStyle = textHex;
  ctx.globalAlpha = 0.78;
  const rText = 1.052 * pxPerUnit;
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

/**
 * Generates razor-fine pointed 12-petal Gothic lancet filigree + sidereal markings
 * rotating cleanly inside the deep recessed 3D chamber.
 */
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

  // Concentric fine altitude rings
  ctx.strokeStyle = accentHex;
  for (const [r, alpha, lw] of [
    [0.57, 0.32, 1.8],
    [0.48, 0.22, 1.4],
    [0.37, 0.16, 1.2],
    [0.26, 0.34, 1.6],
  ]) {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, cy, r * pxPerUnit, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sharp-pointed Gothic lancet filigree crowns
  strokePointedCrown(12, 0.26, 0.545, 0.39, 0, 0.46, 2.0);
  strokePointedCrown(12, 0.22, 0.445, 0.32, 15, 0.28, 1.5);
  strokePointedCrown(8, 0.19, 0.37, 0.27, 22.5, 0.22, 1.3);

  // 12 ultra-fine radial meridian lines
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

  // Sidereal hour-angle micro markings (00h..21h) + 4-point star sparkles
  const hours = ['00h', '03h', '06h', '09h', '12h', '15h', '18h', '21h'];
  ctx.font = '300 22px "JetBrains Mono", monospace';
  ctx.fillStyle = textHex;
  ctx.globalAlpha = 0.62;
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

  // 4 cardinal luminous four-point star nodes
  ctx.fillStyle = textHex;
  ctx.globalAlpha = 0.85;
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

/**
 * Generates the signature dark obsidian observatory eye/aperture emblem seated on the 3D central hub.
 */
function createCoreEmblemTexture({ textHex, accentHex, bgDarkHex, maxAnisotropy }) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Dark obsidian circular aperture face
  ctx.fillStyle = bgDarkHex;
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.fill();

  // Concentric luminous aperture rings
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 224, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 16]);
  ctx.beginPath();
  ctx.arc(cx, cy, 192, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = textHex;
  ctx.globalAlpha = 0.84;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 152, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle 8-point compass star burst
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.2;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 4 === 0 ? 140 : i % 2 === 0 ? 82 : 34;
    const a = ((i * 22.5 - 90) * Math.PI) / 180;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  // Signature stylized observatory eye aperture
  ctx.fillStyle = bgDarkHex;
  ctx.strokeStyle = textHex;
  ctx.globalAlpha = 0.96;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - 102, cy);
  ctx.quadraticCurveTo(cx, cy - 76, cx + 102, cy);
  ctx.quadraticCurveTo(cx, cy + 76, cx - 102, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Luminous iris & central 4-point starlight pupil
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.32;
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.globalAlpha = 1;
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const r = k % 2 === 0 ? 36 : 9;
    const a = (k * 45 * Math.PI) / 180;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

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
 * Loads the Build123d parametric 3D cylindrical astrolabe (`./assets/models/astraeum_clock.glb`)
 * into the Three.js scene with dark nocturnal smoked-amethyst PBR materials, crisp bevel
 * edge-highlights, high-DPI engraved filigree/Roman/core overlays, live hands, and damped 3D tilt.
 */
export function createClock3D(
  scene,
  renderer,
  camera,
  { theme = 'violet', glow = 1.0, fractureEnabled = true } = {},
) {
  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const palette = THEME_3D_PALETTES[theme] || THEME_3D_PALETTES.violet;

  // Subdued nocturnal studio reflections (avoid blinding white lightbox blowouts!)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.28;

  const clockRoot = new THREE.Group();
  clockRoot.name = 'astraeum_clock_3d_root';
  scene.add(clockRoot);

  // Restrained nocturnal moonlight lighting rig (prevents specular white blowouts on flat Roman cells)
  const ambientLight = new THREE.AmbientLight(palette.rimLight, 0.68);
  const keyLight = new THREE.DirectionalLight(palette.keyLight, 0.92);
  keyLight.position.set(-4.5, 5.5, 8.5);

  const rimLight = new THREE.DirectionalLight(palette.rimLight, 0.95);
  rimLight.position.set(5.5, -4.5, 4.0);

  const backRimLight = new THREE.DirectionalLight(palette.coreLight, 0.75);
  backRimLight.position.set(0.0, 4.0, -5.0);

  const corePointLight = new THREE.PointLight(palette.coreLight, 1.15 * glow, 5.5, 1.8);
  corePointLight.position.set(0, 0, 0.48);
  clockRoot.add(corePointLight);

  scene.add(ambientLight, keyLight, rimLight, backRimLight);

  // Color-true cosmic violet-lavender PBR materials harmonized with the SVG observatory
  const materials = {
    case: new THREE.MeshStandardMaterial({
      color: palette.caseColor,
      emissive: palette.caseEmissive,
      emissiveIntensity: 0.72,
      metalness: 0.48,
      roughness: 0.42,
      envMapIntensity: 0.42,
    }),
    metalDark: new THREE.MeshStandardMaterial({
      color: palette.metalDark,
      emissive: palette.caseEmissive,
      emissiveIntensity: 0.52,
      metalness: 0.52,
      roughness: 0.38,
      envMapIntensity: 0.42,
    }),
    metalMid: new THREE.MeshStandardMaterial({
      color: palette.metalMid,
      emissive: palette.caseEmissive,
      emissiveIntensity: 0.42,
      metalness: 0.5,
      roughness: 0.36,
      envMapIntensity: 0.45,
    }),
    // Anti-glare smoked amethyst crystal so XII..VIII numerals stay crisp at every tilt angle
    crystalMain: new THREE.MeshPhysicalMaterial({
      color: palette.crystalMain,
      emissive: palette.crystalEmissive,
      emissiveIntensity: 0.74,
      metalness: 0.12,
      roughness: 0.44,
      clearcoat: 0.22,
      clearcoatRoughness: 0.32,
      flatShading: true,
      envMapIntensity: 0.36,
    }),
    shards: new THREE.MeshPhysicalMaterial({
      color: palette.shardColor,
      emissive: palette.shardEmissive,
      emissiveIntensity: 0.58,
      metalness: 0.14,
      roughness: 0.18,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
      flatShading: true,
      transparent: true,
      opacity: 0.76,
      envMapIntensity: 0.6,
    }),
    hands: new THREE.MeshStandardMaterial({
      color: palette.metalBright,
      emissive: palette.edgeHex,
      emissiveIntensity: 0.38,
      metalness: 0.45,
      roughness: 0.26,
      envMapIntensity: 0.5,
    }),
    core: new THREE.MeshStandardMaterial({
      color: palette.caseColor,
      emissive: palette.caseEmissive,
      emissiveIntensity: 0.65,
      metalness: 0.5,
      roughness: 0.34,
      envMapIntensity: 0.42,
    }),
  };

  // Crisp luminous silver-lavender bevel edge lines
  const edgeMaterials = {
    subtle: new THREE.LineBasicMaterial({
      color: palette.edgeHex,
      transparent: true,
      opacity: 0.3,
    }),
    soft: new THREE.LineBasicMaterial({
      color: palette.edgeHex,
      transparent: true,
      opacity: 0.58,
    }),
    bright: new THREE.LineBasicMaterial({
      color: palette.edgeBrightHex,
      transparent: true,
      opacity: 0.84,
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
  haloMesh.position.z = -0.27;
  clockRoot.add(haloMesh);

  let currentTheme = theme;
  let currentFracture = Boolean(fractureEnabled);
  let currentGlow = glow;

  let romanTex = createRomanDialTexture({ ...palette, fractureEnabled: currentFracture, maxAnisotropy });
  const romanMat = new THREE.MeshBasicMaterial({ map: romanTex, transparent: true, depthWrite: false });
  const romanMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), romanMat);
  romanMesh.position.z = 0.028;
  clockRoot.add(romanMesh);

  let outerTextTex = createOuterInscriptionTexture({ ...palette, maxAnisotropy });
  const outerTextMat = new THREE.MeshBasicMaterial({ map: outerTextTex, transparent: true, depthWrite: false });
  const outerTextMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.48, 2.48), outerTextMat);
  outerTextMesh.position.z = -0.068;

  // Razor-crisp pointed Gothic lancet filigree disc rotating inside the deep 3D chamber
  let reteTex = createInnerReteFiligreeTexture({ ...palette, maxAnisotropy });
  const reteMat = new THREE.MeshBasicMaterial({ map: reteTex, transparent: true, depthWrite: false });
  const reteMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.36), reteMat);
  reteMesh.position.z = -0.09;
  clockRoot.add(reteMesh);

  // Signature obsidian observatory eye emblem cleanly above the 14.2mm central hub top
  let coreTex = createCoreEmblemTexture({ ...palette, maxAnisotropy });
  const coreEmblemMat = new THREE.MeshBasicMaterial({ map: coreTex, transparent: true, depthWrite: false });
  const coreEmblemMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.245, 0.245), coreEmblemMat);
  coreEmblemMesh.position.z = 0.146;
  clockRoot.add(coreEmblemMesh);

  const parts = {};
  const edgeGeometries = [];
  let loaded = false;

  function addCrispEdges(mesh, lineMat, thresholdDeg = 20) {
    const eGeo = new THREE.EdgesGeometry(mesh.geometry, thresholdDeg);
    edgeGeometries.push(eGeo);
    const lines = new THREE.LineSegments(eGeo, lineMat);
    mesh.add(lines);
  }

  const loader = new GLTFLoader();
  loader.load(
    './assets/models/astraeum_clock.glb',
    (gltf) => {
      const model = gltf.scene;

      const partConfig = {
        cylinder_case: { mat: materials.case, creaseAngle: 0.45, edgeMat: edgeMaterials.subtle, edgeAngle: 42 },
        ring_outer_halo: { mat: materials.metalDark, creaseAngle: 0.45, edgeMat: edgeMaterials.soft, edgeAngle: 32 },
        ring_vernier: { mat: materials.metalMid, creaseAngle: 0.45, edgeMat: edgeMaterials.subtle, edgeAngle: 35 },
        dial_intact_main: { mat: materials.crystalMain, edgeMat: edgeMaterials.soft, edgeAngle: 22 },
        dial_intact_upper_left: { mat: materials.crystalMain, edgeMat: edgeMaterials.soft, edgeAngle: 22 },
        crystal_shards: { mat: materials.shards, edgeMat: edgeMaterials.bright, edgeAngle: 18 },
        ring_celestial_glyphs: { mat: materials.metalDark, creaseAngle: 0.45, edgeMat: edgeMaterials.soft, edgeAngle: 30 },
        ring_inner_rete: { mat: materials.metalDark, hidden: true },
        hand_hour: { mat: materials.hands, edgeMat: edgeMaterials.bright, edgeAngle: 24 },
        hand_minute: { mat: materials.hands, edgeMat: edgeMaterials.bright, edgeAngle: 24 },
        hand_second: { mat: materials.hands },
        central_core: { mat: materials.core, creaseAngle: 0.45, edgeMat: edgeMaterials.subtle, edgeAngle: 36 },
      };

      model.traverse((obj) => {
        const cfg = partConfig[obj.name];
        if (!cfg) return;
        parts[obj.name] = obj;
        if (cfg.hidden) {
          obj.visible = false;
          return;
        }
        const applyToMesh = (mesh) => {
          mesh.material = cfg.mat;
          // Creased normals keep curved cylinder flutes silky smooth while preserving 100% razor-sharp 90 deg rims!
          if (cfg.creaseAngle) {
            const oldGeo = mesh.geometry;
            mesh.geometry = toCreasedNormals(oldGeo, cfg.creaseAngle);
            oldGeo.dispose();
          }
          if (cfg.edgeMat) {
            addCrispEdges(mesh, cfg.edgeMat, cfg.edgeAngle);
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

      clockRoot.add(model);
      loaded = true;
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
    if (parts.crystal_shards) {
      parts.crystal_shards.visible = currentFracture;
    }
  }

  function rebuildRomanTexture() {
    const p = THEME_3D_PALETTES[currentTheme] || THEME_3D_PALETTES.violet;
    const next = createRomanDialTexture({ ...p, fractureEnabled: currentFracture, maxAnisotropy });
    romanMat.map = next;
    romanMat.needsUpdate = true;
    romanTex.dispose();
    romanTex = next;
  }

  function layoutToCamera() {
    const dist = camera.position.z;
    const frustumH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const frustumW = frustumH * camera.aspect;

    const stageH = Math.min(frustumH, (frustumW * 9) / 16);
    const stageW = (stageH * 16) / 9;

    const offsetX = (1340 / 2560 - 0.5) * stageW;
    const offsetY = (0.5 - 645 / 1440) * stageH;
    const clockScale = 0.325 * stageH;

    clockRoot.position.set(offsetX, offsetY, 0);
    clockRoot.scale.setScalar(clockScale);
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

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => rebuildRomanTexture());
  }

  return {
    root: clockRoot,
    isLoaded: () => loaded,
    layoutToCamera,
    setClockAngles({ hour12AngleDeg, minuteAngleDeg, secondAngleDeg }) {
      if (parts.hand_hour) parts.hand_hour.rotation.z = -THREE.MathUtils.degToRad(hour12AngleDeg);
      if (parts.hand_minute) parts.hand_minute.rotation.z = -THREE.MathUtils.degToRad(minuteAngleDeg);
      if (parts.hand_second) parts.hand_second.rotation.z = -THREE.MathUtils.degToRad(secondAngleDeg);
    },
    setFractureEnabled(enabled) {
      const next = Boolean(enabled);
      if (next === currentFracture) return;
      currentFracture = next;
      applyFractureVisibility();
      rebuildRomanTexture();
    },
    setTheme(nextTheme) {
      if (nextTheme === currentTheme) return;
      currentTheme = nextTheme;
      const p = THEME_3D_PALETTES[currentTheme] || THEME_3D_PALETTES.violet;

      materials.case.color.setHex(p.caseColor);
      materials.case.emissive.setHex(p.caseEmissive);
      materials.metalDark.color.setHex(p.metalDark);
      materials.metalDark.emissive.setHex(p.caseEmissive);
      materials.metalMid.color.setHex(p.metalMid);
      materials.metalMid.emissive.setHex(p.caseEmissive);
      materials.crystalMain.color.setHex(p.crystalMain);
      materials.crystalMain.emissive.setHex(p.crystalEmissive);
      materials.shards.color.setHex(p.shardColor);
      materials.shards.emissive.setHex(p.shardEmissive);
      materials.hands.color.setHex(p.metalBright);
      materials.hands.emissive.setHex(p.edgeHex);
      materials.core.color.setHex(p.caseColor);
      materials.core.emissive.setHex(p.caseEmissive);

      edgeMaterials.subtle.color.setHex(p.edgeHex);
      edgeMaterials.soft.color.setHex(p.edgeHex);
      edgeMaterials.bright.color.setHex(p.edgeBrightHex);

      ambientLight.color.setHex(p.rimLight);
      keyLight.color.setHex(p.keyLight);
      rimLight.color.setHex(p.rimLight);
      backRimLight.color.setHex(p.coreLight);
      corePointLight.color.setHex(p.coreLight);

      rebuildRomanTexture();

      const swapTex = (mat, oldTex, nextTex) => {
        mat.map = nextTex;
        mat.needsUpdate = true;
        oldTex.dispose();
        return nextTex;
      };
      outerTextTex = swapTex(outerTextMat, outerTextTex, createOuterInscriptionTexture({ ...p, maxAnisotropy }));
      reteTex = swapTex(reteMat, reteTex, createInnerReteFiligreeTexture({ ...p, maxAnisotropy }));
      coreTex = swapTex(coreEmblemMat, coreTex, createCoreEmblemTexture({ ...p, maxAnisotropy }));
      haloTex = swapTex(haloMat, haloTex, createHaloGlowTexture(p));
    },
    setGlow(value) {
      currentGlow = Math.max(0, Math.min(1.5, value));
      corePointLight.intensity = 1.5 * currentGlow;
      haloMat.opacity = 0.9 * Math.min(1.4, Math.max(0.15, currentGlow));
    },
    update(dt, { animationSpeed = 1.0, mouseParallaxEnabled = true, parallaxStrength = 1.0 } = {}) {
      const effStrength = mouseParallaxEnabled ? Math.max(0, Math.min(2, parallaxStrength)) : 0;
      const goalX = targetX * effStrength;
      const goalY = targetY * effStrength;

      const alpha = 1 - Math.exp(-4.4 * dt);
      smoothX += (goalX - smoothX) * alpha;
      smoothY += (goalY - smoothY) * alpha;
      if (Math.abs(smoothX) < 0.0004 && Math.abs(goalX) < 0.0004) smoothX = 0;
      if (Math.abs(smoothY) < 0.0004 && Math.abs(goalY) < 0.0004) smoothY = 0;

      // True 3D cylindrical turn around Y & X exposing machined flutes, recessed chamber & 3D shards
      clockRoot.rotation.y = smoothX * 0.42;
      clockRoot.rotation.x = smoothY * 0.32;

      if (animationSpeed > 0) {
        simTime += dt * animationSpeed;

        if (parts.ring_outer_halo) {
          parts.ring_outer_halo.rotation.z = -THREE.MathUtils.degToRad(simTime * 0.35);
        }
        if (parts.ring_vernier) {
          parts.ring_vernier.rotation.z = THREE.MathUtils.degToRad(simTime * 0.6);
        }
        if (parts.ring_celestial_glyphs) {
          parts.ring_celestial_glyphs.rotation.z = THREE.MathUtils.degToRad(simTime * 0.9);
        }
        reteMesh.rotation.z = -THREE.MathUtils.degToRad(simTime * 1.35);

        if (parts.crystal_shards && currentFracture) {
          parts.crystal_shards.position.z = Math.sin(simTime * 0.65) * 0.014;
        }
        corePointLight.intensity = (1.35 + 0.25 * Math.sin(simTime * 0.7)) * currentGlow;
      }
    },
    dispose() {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
      romanTex.dispose();
      outerTextTex.dispose();
      reteTex.dispose();
      coreTex.dispose();
      haloTex.dispose();
      envTex.dispose();
      pmrem.dispose();
      for (const g of edgeGeometries) g.dispose();
      for (const m of Object.values(materials)) m.dispose();
      for (const m of Object.values(edgeMaterials)) m.dispose();
      romanMat.dispose();
      outerTextMat.dispose();
      reteMat.dispose();
      coreEmblemMat.dispose();
      haloMat.dispose();
      scene.remove(clockRoot, ambientLight, keyLight, rimLight, backRimLight);
    },
  };
}
