import * as THREE from 'three';

function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function createStarSpriteTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.22, 'rgba(235, 226, 252, 0.82)');
  grad.addColorStop(0.55, 'rgba(169, 149, 216, 0.22)');
  grad.addColorStop(1, 'rgba(169, 149, 216, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

const STAR_PALETTE = [
  new THREE.Color('#F0EDF7'),
  new THREE.Color('#E7E2F2'),
  new THREE.Color('#C9B8EF'),
  new THREE.Color('#A995D8'),
  new THREE.Color('#B8C3EB'),
];

/**
 * Seeded multi-layer Three.js starfield (distant, mid-field, and rare bright stars).
 * Deterministic across sessions; supports per-layer twinkle modulation in Milestone 3.
 */
export function createStarfield(scene, { starScale = 1.0 } = {}) {
  const sprite = createStarSpriteTexture();
  const group = new THREE.Group();
  const rand = createSeededRandom(7731942);

  const layerSpecs = [
    { name: 'distant', count: Math.round(320 * starScale), size: 0.055, opacity: 0.45, zMin: -12, zMax: -6 },
    { name: 'mid', count: Math.round(145 * starScale), size: 0.095, opacity: 0.72, zMin: -6, zMax: -2.5 },
    { name: 'bright', count: Math.round(32 * starScale), size: 0.175, opacity: 0.9, zMin: -3.5, zMax: -1 },
  ];

  const layers = layerSpecs.map((spec) => {
    const positions = new Float32Array(spec.count * 3);
    const colors = new Float32Array(spec.count * 3);

    for (let i = 0; i < spec.count; i++) {
      // Spread smoothly across 16:9 / 21:9 camera frustum, biased toward the cosmic upper 75%
      const x = (rand() - 0.5) * 28;
      const yBias = Math.pow(rand(), 0.78); // denser toward upper cosmic sky
      const y = (yBias - 0.28) * 14.5;
      const z = spec.zMin + rand() * (spec.zMax - spec.zMin);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      const tint = STAR_PALETTE[Math.floor(rand() * STAR_PALETTE.length)];
      const brightness = 0.72 + rand() * 0.28;
      colors[i * 3] = tint.r * brightness;
      colors[i * 3 + 1] = tint.g * brightness;
      colors[i * 3 + 2] = tint.b * brightness;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: spec.size,
      map: sprite,
      vertexColors: true,
      transparent: true,
      opacity: spec.opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });

    const points = new THREE.Points(geometry, material);
    group.add(points);

    return {
      spec,
      geometry,
      material,
      points,
      baseOpacity: spec.opacity,
      phase: rand() * Math.PI * 2,
    };
  });

  scene.add(group);

  return {
    group,
    layers,
    update(elapsed, speedMultiplier = 1) {
      if (speedMultiplier <= 0) return;
      for (let i = 0; i < layers.length; i++) {
        const layer = layers[i];
        const wave = Math.sin(elapsed * (0.45 + i * 0.28) * speedMultiplier + layer.phase);
        layer.material.opacity = layer.baseOpacity * (0.84 + 0.16 * wave);
      }
      group.rotation.z = Math.sin(elapsed * 0.015 * speedMultiplier) * 0.012;
    },
    dispose() {
      for (const layer of layers) {
        layer.geometry.dispose();
        layer.material.dispose();
      }
      sprite.dispose();
      scene.remove(group);
    },
  };
}
