import * as THREE from 'three';

function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

const THEME_STAR_PALETTES = {
  violet: ['#F0EDF7', '#E7E2F2', '#C9B8EF', '#A995D8', '#B8C3EB'],
  sapphire: ['#EEF4FC', '#DCE8FA', '#BCD0F5', '#8BAAE3', '#A6C4F0'],
  obsidian: ['#F4F5F8', '#E2E4EC', '#C8CCD8', '#A5AAB8', '#D7DAE4'],
  gilded: ['#F7F3EA', '#EDE4D1', '#E3D3B1', '#CBB384', '#D9CEE8'],
};

const VERTEX_SHADER = `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uGlow;

  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vColor = aColor;
    // Individual organic twinkle per star (soft shimmer, never harsh strobing)
    float wave = 0.5 + 0.5 * sin(uTime * aSpeed + aPhase);
    vTwinkle = mix(0.42, 1.0, wave * wave) * mix(0.65, 1.15, clamp(uGlow, 0.0, 1.5) / 1.5);

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aSize * uPixelRatio * (260.0 / max(1.0, -mvPosition.z));
  }
`;

const FRAGMENT_SHADER = `
  uniform float uBaseOpacity;
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;

    // Crisp bright pinpoint core + soft atmospheric lavender halo
    float core = smoothstep(0.22, 0.0, dist);
    float halo = pow(smoothstep(0.5, 0.0, dist), 2.4) * 0.58;
    float alpha = (core + halo) * uBaseOpacity * vTwinkle;

    gl_FragColor = vec4(vColor, alpha);
  }
`;

/**
 * Seeded 3-layer Three.js starfield with GPU per-star independent twinkling.
 * Single BufferGeometry draw call per depth layer; zero per-frame CPU buffer uploads.
 */
export function createStarfield(scene, { starScale = 1.0, theme = 'violet', glow = 1.0 } = {}) {
  const group = new THREE.Group();
  const rand = createSeededRandom(7731942);

  const layerSpecs = [
    { name: 'distant', count: Math.round(340 * starScale), sizeMin: 0.14, sizeMax: 0.28, opacity: 0.52, zMin: -13, zMax: -7, drift: 0.004 },
    { name: 'mid', count: Math.round(160 * starScale), sizeMin: 0.24, sizeMax: 0.44, opacity: 0.78, zMin: -7, zMax: -3, drift: 0.008 },
    { name: 'bright', count: Math.round(36 * starScale), sizeMin: 0.42, sizeMax: 0.78, opacity: 0.96, zMin: -3.5, zMax: -1.2, drift: 0.012 },
  ];

  const palette = (THEME_STAR_PALETTES[theme] || THEME_STAR_PALETTES.violet).map((hex) => new THREE.Color(hex));

  const layers = layerSpecs.map((spec) => {
    const positions = new Float32Array(spec.count * 3);
    const colors = new Float32Array(spec.count * 3);
    const sizes = new Float32Array(spec.count);
    const phases = new Float32Array(spec.count);
    const speeds = new Float32Array(spec.count);
    const colorIndices = new Uint8Array(spec.count);
    const brightnesses = new Float32Array(spec.count);

    for (let i = 0; i < spec.count; i++) {
      // Spread smoothly across 16:9 & 21:9 camera frustum, biased toward cosmic upper sky
      const x = (rand() - 0.5) * 32;
      const yBias = Math.pow(rand(), 0.78);
      const y = (yBias - 0.26) * 15.5;
      const z = spec.zMin + rand() * (spec.zMax - spec.zMin);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      const cIdx = Math.floor(rand() * palette.length);
      const brightness = 0.74 + rand() * 0.26;
      colorIndices[i] = cIdx;
      brightnesses[i] = brightness;

      const tint = palette[cIdx];
      colors[i * 3] = tint.r * brightness;
      colors[i * 3 + 1] = tint.g * brightness;
      colors[i * 3 + 2] = tint.b * brightness;

      sizes[i] = spec.sizeMin + rand() * (spec.sizeMax - spec.sizeMin);
      phases[i] = rand() * Math.PI * 2;
      speeds[i] = 0.55 + rand() * 1.45;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
        uBaseOpacity: { value: spec.opacity },
        uGlow: { value: glow },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geometry, material);
    group.add(points);

    return { spec, geometry, material, points, colorIndices, brightnesses };
  });

  scene.add(group);
  let simTime = 0;

  return {
    group,
    setPixelRatio(dpr) {
      for (const layer of layers) {
        layer.material.uniforms.uPixelRatio.value = dpr;
      }
    },
    setGlow(value) {
      for (const layer of layers) {
        layer.material.uniforms.uGlow.value = value;
      }
    },
    setTheme(nextTheme) {
      const nextPalette = (THEME_STAR_PALETTES[nextTheme] || THEME_STAR_PALETTES.violet).map(
        (hex) => new THREE.Color(hex),
      );
      for (const layer of layers) {
        const attr = layer.geometry.getAttribute('aColor');
        const arr = attr.array;
        for (let i = 0; i < layer.spec.count; i++) {
          const tint = nextPalette[layer.colorIndices[i]];
          const b = layer.brightnesses[i];
          arr[i * 3] = tint.r * b;
          arr[i * 3 + 1] = tint.g * b;
          arr[i * 3 + 2] = tint.b * b;
        }
        attr.needsUpdate = true;
      }
    },
    update(dt, speedMultiplier = 1) {
      if (speedMultiplier <= 0) return;
      simTime += dt * speedMultiplier;
      for (let i = 0; i < layers.length; i++) {
        const layer = layers[i];
        layer.material.uniforms.uTime.value = simTime;
        // Subtle depth-separated celestial drift
        layer.points.position.x = Math.sin(simTime * 0.035 + i * 1.4) * (0.06 + i * 0.04);
        layer.points.position.y = Math.cos(simTime * 0.028 + i * 0.9) * (0.04 + i * 0.03);
      }
      group.rotation.z = Math.sin(simTime * 0.012) * 0.014;
    },
    dispose() {
      for (const layer of layers) {
        layer.geometry.dispose();
        layer.material.dispose();
      }
      scene.remove(group);
    },
  };
}
