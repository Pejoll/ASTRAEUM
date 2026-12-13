import * as THREE from 'three';

function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

const THEME_PARTICLE_COLORS = {
  violet: { dust: 0xd9ccf5, streakHead: 0xf4f0ff, streakTail: 0xa995d8 },
  sapphire: { dust: 0xcbe0fa, streakHead: 0xf0f6ff, streakTail: 0x8baae3 },
  obsidian: { dust: 0xdfe2ec, streakHead: 0xf7f8fb, streakTail: 0xaeb3c7 },
  gilded: { dust: 0xede0c5, streakHead: 0xfaf6ec, streakTail: 0xcbb384 },
};

const DUST_VERTEX_SHADER = `
  attribute float aSize;
  attribute float aPhase;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uGlow;

  varying float vAlpha;

  void main() {
    float pulse = 0.5 + 0.5 * sin(uTime * 0.7 + aPhase);
    vAlpha = mix(0.18, 0.62, pulse) * mix(0.6, 1.15, clamp(uGlow, 0.0, 1.5) / 1.5);

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aSize * uPixelRatio * (220.0 / max(1.0, -mvPosition.z));
  }
`;

const DUST_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float soft = pow(smoothstep(0.5, 0.0, d), 2.1);
    gl_FragColor = vec4(uColor, soft * vAlpha);
  }
`;

function createStreakTexture() {
  const w = 128;
  const h = 16;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Tapered meteor streak: transparent tail on left -> luminous head on right
  const gradX = ctx.createLinearGradient(0, h / 2, w, h / 2);
  gradX.addColorStop(0, 'rgba(255, 255, 255, 0)');
  gradX.addColorStop(0.55, 'rgba(220, 210, 255, 0.28)');
  gradX.addColorStop(0.88, 'rgba(248, 244, 255, 0.86)');
  gradX.addColorStop(0.97, 'rgba(255, 255, 255, 1)');
  gradX.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = gradX;
  ctx.fillRect(0, 0, w, h);

  // Soft vertical Gaussian falloff so streak looks gossamer and sharp
  ctx.globalCompositeOperation = 'destination-in';
  const gradY = ctx.createLinearGradient(0, 0, 0, h);
  gradY.addColorStop(0, 'rgba(255,255,255,0)');
  gradY.addColorStop(0.36, 'rgba(255,255,255,0.45)');
  gradY.addColorStop(0.5, 'rgba(255,255,255,1)');
  gradY.addColorStop(0.64, 'rgba(255,255,255,0.45)');
  gradY.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradY;
  ctx.fillRect(0, 0, w, h);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Restrained 3D floating luminous dust motes + occasional graceful shooting stars.
 */
export function createParticleSystem(
  scene,
  { particleScale = 1.0, theme = 'violet', shootingStarsEnabled = true, glow = 1.0 } = {},
) {
  const group = new THREE.Group();
  const rand = createSeededRandom(314159);
  const colors = THEME_PARTICLE_COLORS[theme] || THEME_PARTICLE_COLORS.violet;

  // --- 1. Floating 3D Luminous Dust Motes ---
  const count = Math.max(18, Math.round(58 * particleScale));
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const velocities = new Float32Array(count * 3);

  const boundsX = 12.5;
  const boundsY = 7.2;

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rand() - 0.5) * boundsX * 2;
    positions[i * 3 + 1] = (rand() - 0.5) * boundsY * 2;
    positions[i * 3 + 2] = -5.5 + rand() * 7.2; // spans background to foreground depth

    sizes[i] = 0.16 + rand() * 0.42;
    phases[i] = rand() * Math.PI * 2;

    // Gentle upward-diagonal drift
    velocities[i * 3] = (0.04 + rand() * 0.08) * (rand() < 0.72 ? 1 : -0.6);
    velocities[i * 3 + 1] = 0.05 + rand() * 0.11;
    velocities[i * 3 + 2] = (rand() - 0.5) * 0.04;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  dustGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const dustMat = new THREE.ShaderMaterial({
    vertexShader: DUST_VERTEX_SHADER,
    fragmentShader: DUST_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
      uColor: { value: new THREE.Color(colors.dust) },
      uGlow: { value: glow },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  // --- 2. Occasional Shooting Stars (2 reusable pooled meshes, zero runtime allocations) ---
  const streakTexture = createStreakTexture();
  const streakGeo = new THREE.PlaneGeometry(1, 1);

  const meteors = [0, 1].map((idx) => {
    const mat = new THREE.MeshBasicMaterial({
      map: streakTexture,
      color: colors.streakHead,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(streakGeo, mat);
    mesh.visible = false;
    group.add(mesh);
    return {
      mesh,
      material: mat,
      active: false,
      age: 0,
      duration: 1.1,
      startX: 0,
      startY: 0,
      z: -3,
      vx: 0,
      vy: 0,
      cooldown: idx === 0 ? 4.5 : 11.5,
    };
  });

  scene.add(group);

  let simTime = 0;
  let streaksOn = Boolean(shootingStarsEnabled);
  let currentGlow = glow;

  function spawnMeteor(m) {
    // Graceful upper-sky diagonal trajectories (upper-left -> right or upper-right -> left)
    const leftToRight = Math.random() > 0.38;
    const angleDeg = leftToRight ? -(14 + Math.random() * 16) : -(150 + Math.random() * 16);
    const rad = (angleDeg * Math.PI) / 180;
    const speed = 7.5 + Math.random() * 4.5;
    const length = 2.0 + Math.random() * 1.4;

    m.startX = leftToRight ? -(6 + Math.random() * 6) : 6 + Math.random() * 6;
    m.startY = 2.4 + Math.random() * 3.6;
    m.z = -4.2 + Math.random() * 1.8;
    m.vx = Math.cos(rad) * speed;
    m.vy = Math.sin(rad) * speed;
    m.duration = 0.85 + Math.random() * 0.45;
    m.age = 0;
    m.active = true;

    m.mesh.scale.set(length, 0.085, 1);
    m.mesh.rotation.z = rad;
    m.mesh.position.set(m.startX, m.startY, m.z);
    m.mesh.visible = true;
  }

  return {
    group,
    setPixelRatio(dpr) {
      dustMat.uniforms.uPixelRatio.value = dpr;
    },
    setGlow(value) {
      currentGlow = value;
      dustMat.uniforms.uGlow.value = value;
    },
    setShootingStarsEnabled(enabled) {
      streaksOn = Boolean(enabled);
      if (!streaksOn) {
        for (const m of meteors) {
          m.active = false;
          m.mesh.visible = false;
        }
      }
    },
    setTheme(nextTheme) {
      const next = THEME_PARTICLE_COLORS[nextTheme] || THEME_PARTICLE_COLORS.violet;
      dustMat.uniforms.uColor.value.setHex(next.dust);
      for (const m of meteors) {
        m.material.color.setHex(next.streakHead);
      }
    },
    update(dt, speedMultiplier = 1) {
      if (speedMultiplier <= 0) return;
      const step = dt * speedMultiplier;
      simTime += step;
      dustMat.uniforms.uTime.value = simTime;

      // Update floating 3D dust positions with gentle sinusoidal sway
      const posAttr = dustGeo.getAttribute('position');
      const arr = posAttr.array;
      for (let i = 0; i < count; i++) {
        const ix = i * 3;
        arr[ix] += (velocities[ix] + Math.sin(simTime * 0.35 + phases[i]) * 0.035) * step;
        arr[ix + 1] += velocities[ix + 1] * step;
        arr[ix + 2] += velocities[ix + 2] * step;

        if (arr[ix] > boundsX) arr[ix] = -boundsX;
        if (arr[ix] < -boundsX) arr[ix] = boundsX;
        if (arr[ix + 1] > boundsY) {
          arr[ix + 1] = -boundsY;
          arr[ix] = (Math.sin(simTime + i * 2.1) * 0.5) * boundsX * 1.8;
        }
        if (arr[ix + 2] > 2.2) arr[ix + 2] = -5.5;
        if (arr[ix + 2] < -5.8) arr[ix + 2] = 1.8;
      }
      posAttr.needsUpdate = true;

      // Update occasional shooting stars
      if (!streaksOn) return;
      const glowFactor = Math.min(1.25, Math.max(0.25, currentGlow));
      for (const m of meteors) {
        if (!m.active) {
          m.cooldown -= step;
          if (m.cooldown <= 0) {
            spawnMeteor(m);
          }
          continue;
        }

        m.age += step;
        const t = m.age / m.duration;
        if (t >= 1) {
          m.active = false;
          m.mesh.visible = false;
          m.cooldown = 7.5 + Math.random() * 9.5;
          continue;
        }

        m.mesh.position.x = m.startX + m.vx * m.age;
        m.mesh.position.y = m.startY + m.vy * m.age;
        // Smooth bell-curve fade in & out
        const fade = Math.sin(t * Math.PI);
        m.material.opacity = Math.pow(fade, 0.75) * 0.82 * glowFactor;
      }
    },
    dispose() {
      dustGeo.dispose();
      dustMat.dispose();
      streakGeo.dispose();
      streakTexture.dispose();
      for (const m of meteors) {
        m.material.dispose();
      }
      scene.remove(group);
    },
  };
}
