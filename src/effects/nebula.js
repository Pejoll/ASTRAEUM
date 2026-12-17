import * as THREE from 'three';

function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

const THEME_NEBULA_COLORS = {
  violet: [0x6e58a8, 0x9b82d6, 0x453573, 0xbba7ea],
  sapphire: [0x3d629c, 0x6f94d6, 0x243b69, 0x9dbcf0],
  obsidian: [0x585d70, 0x858b9e, 0x353845, 0xb0b6c9],
  gilded: [0x826d54, 0xb3986d, 0x453a5e, 0xd4be95],
  emerald: [0x2f7a66, 0x5ab89d, 0x1c4a3e, 0x8ce0c6],
  crimson: [0x8c394d, 0xc7657b, 0x541f2d, 0xe899aa],
  amber: [0x8c5e35, 0xc78d56, 0x52351c, 0xe8ba89],
  arctic: [0x2e6f8c, 0x5ca8c9, 0x1b4559, 0x94d8f0],
  rosette: [0xb8688c, 0xeb9ec0, 0x733a58, 0xffc4dd],
  nightvision: [0x4a0808, 0x7a1212, 0x260404, 0xa81c1c],
};

/**
 * Generates an organic, non-repeating procedural cloud puff texture on an offscreen canvas.
 * Lightweight (256x256), created once per layer, zero external image dependencies.
 */
function createNebulaCloudTexture(seed) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = createSeededRandom(seed);

  ctx.clearRect(0, 0, size, size);

  // Compose 18 overlapping soft radial wisps for an organic, weightless cloud silhouette
  for (let i = 0; i < 18; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 0.7) * size * 0.24;
    const cx = size * 0.5 + Math.cos(angle) * dist;
    const cy = size * 0.5 + Math.sin(angle) * dist;
    const radius = size * (0.14 + rand() * 0.24);
    const alpha = 0.05 + rand() * 0.09;

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(255, 255, 255, ${(alpha * 0.42).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft elliptical vignette fade so plane edges are never visible
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  mask.addColorStop(0, 'rgba(255, 255, 255, 1)');
  mask.addColorStop(0.65, 'rgba(255, 255, 255, 0.55)');
  mask.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

const CLOUD_SLOTS = [
  { x: -4.4, y: 1.8, z: -7.5, w: 14.5, h: 9.2, opacity: 0.26, driftX: 0.55, driftY: 0.24, rotSpeed: 0.008, colorSlot: 0 },
  { x: 4.8, y: 1.2, z: -6.2, w: 13.8, h: 8.8, opacity: 0.24, driftX: -0.48, driftY: 0.2, rotSpeed: -0.007, colorSlot: 1 },
  { x: 0.4, y: -1.4, z: -5.0, w: 16.5, h: 9.5, opacity: 0.2, driftX: 0.36, driftY: -0.18, rotSpeed: 0.005, colorSlot: 2 },
  { x: -1.8, y: 2.6, z: -4.2, w: 12.2, h: 7.4, opacity: 0.18, driftX: -0.32, driftY: -0.22, rotSpeed: -0.009, colorSlot: 3 },
];

/**
 * Lightweight Three.js layered drifting nebula clouds.
 * Avoids heavy volumetric raymarching while maintaining silky 60 FPS atmospheric depth.
 */
export function createNebulaSystem(
  scene,
  { layerCount = 4, theme = 'violet', enabled = true, intensity = 1.0, glow = 1.0 } = {},
) {
  const group = new THREE.Group();
  let isEnabled = Boolean(enabled);
  let currentIntensity = Math.max(0, Math.min(2, intensity));
  group.visible = isEnabled && currentIntensity > 0.001;

  const palette = THEME_NEBULA_COLORS[theme] || THEME_NEBULA_COLORS.violet;
  const sharedGeometry = new THREE.PlaneGeometry(1, 1);
  const count = Math.max(1, Math.min(CLOUD_SLOTS.length, layerCount));

  const clouds = CLOUD_SLOTS.slice(0, count).map((slot, idx) => {
    const texture = createNebulaCloudTexture(90210 + idx * 1733);
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      color: palette[slot.colorSlot],
      transparent: true,
      opacity: slot.opacity * Math.min(1.3, Math.max(0.25, glow)),
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const mesh = new THREE.Mesh(sharedGeometry, material);
    mesh.scale.set(slot.w, slot.h, 1);
    mesh.position.set(slot.x, slot.y, slot.z);
    mesh.rotation.z = idx * 1.1;
    group.add(mesh);

    return { slot, texture, material, mesh, phase: idx * 1.65 };
  });

  scene.add(group);
  let simTime = 0;
  let currentGlow = glow;

  return {
    group,
    setEnabled(nextEnabled) {
      isEnabled = Boolean(nextEnabled);
      group.visible = isEnabled && currentIntensity > 0.001;
    },
    setIntensity(value) {
      currentIntensity = Math.max(0, Math.min(2, Number(value) || 0));
      group.visible = isEnabled && currentIntensity > 0.001;
    },
    setTheme(nextTheme) {
      const nextPalette = THEME_NEBULA_COLORS[nextTheme] || THEME_NEBULA_COLORS.violet;
      for (const cloud of clouds) {
        cloud.material.color.setHex(nextPalette[cloud.slot.colorSlot]);
      }
    },
    setGlow(value) {
      currentGlow = value;
    },
    update(dt, speedMultiplier = 1) {
      if (!group.visible || speedMultiplier <= 0) return;
      simTime += dt * speedMultiplier;

      const glowFactor = Math.min(1.35, Math.max(0.2, currentGlow));
      for (const cloud of clouds) {
        const { slot, mesh, material, phase } = cloud;
        mesh.position.x = slot.x + Math.sin(simTime * 0.045 + phase) * slot.driftX;
        mesh.position.y = slot.y + Math.cos(simTime * 0.036 + phase) * slot.driftY;
        mesh.rotation.z += slot.rotSpeed * dt * speedMultiplier;

        const breath = 0.88 + 0.12 * Math.sin(simTime * 0.14 + phase);
        material.opacity = Math.min(0.85, slot.opacity * breath * glowFactor * currentIntensity);
      }
    },
    dispose() {
      for (const cloud of clouds) {
        cloud.texture.dispose();
        cloud.material.dispose();
      }
      sharedGeometry.dispose();
      scene.remove(group);
    },
  };
}
