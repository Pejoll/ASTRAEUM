import * as THREE from 'three';
import { THEME_PARTICLE_COLORS } from '../core/themes.js';

function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

const DUST_VERTEX_SHADER = `
  attribute float aSize;
  attribute float aPhase;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uGlow;
  uniform float uDustIntensity;

  varying float vAlpha;

  void main() {
    float pulse = 0.5 + 0.5 * sin(uTime * 0.7 + aPhase);
    vAlpha = mix(0.18, 0.62, pulse) * mix(0.6, 1.15, clamp(uGlow, 0.0, 1.5) / 1.5) * uDustIntensity;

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
  {
    particleScale = 1.0,
    theme = 'violet',
    shootingStarsEnabled = true,
    dustIntensity = 1.0,
    meteorIntensity = 1.0,
    glow = 1.0,
  } = {},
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

  let boundsX = 14.5;
  let boundsY = 7.6;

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
      uDustIntensity: { value: Math.max(0, Math.min(2, dustIntensity)) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  // --- 1b. Ecliptic Stardust Stream (luminous stardust band drifting along the diagonal ecliptic ribbon) ---
  const streamCount = Math.max(48, Math.round(150 * particleScale));
  const streamPositions = new Float32Array(streamCount * 3);
  const streamSizes = new Float32Array(streamCount);
  const streamPhases = new Float32Array(streamCount);
  const streamProgress = new Float32Array(streamCount);
  const streamOffsets = new Float32Array(streamCount);
  const streamSpeeds = new Float32Array(streamCount);
  const streamDepths = new Float32Array(streamCount);

  // Upper-right -> lower-left ecliptic corridor matching the SVG sweeping ribbons
  const streamStartX = 13.8;
  const streamStartY = 3.85;
  const streamEndX = -13.8;
  const streamEndY = -3.05;
  const streamDx = streamEndX - streamStartX;
  const streamDy = streamEndY - streamStartY;
  const streamLen = Math.hypot(streamDx, streamDy);
  const perpX = -streamDy / streamLen;
  const perpY = streamDx / streamLen;

  const updateStreamPoint = (i) => {
    const u = streamProgress[i];
    const off = streamOffsets[i];
    const wave = Math.sin(u * Math.PI * 3.0 + streamPhases[i]) * 0.14;
    streamPositions[i * 3] = streamStartX + streamDx * u + perpX * (off + wave);
    streamPositions[i * 3 + 1] = streamStartY + streamDy * u + perpY * (off + wave);
    streamPositions[i * 3 + 2] = streamDepths[i];
  };

  for (let i = 0; i < streamCount; i++) {
    streamProgress[i] = rand();
    // Gaussian-like cross-ribbon distribution (denser near the luminous ecliptic spine)
    const g = (rand() + rand() + rand() - 1.5) * 0.72;
    streamOffsets[i] = g * 1.15;
    streamSizes[i] = 0.08 + rand() * 0.24;
    streamPhases[i] = rand() * Math.PI * 2;
    streamSpeeds[i] = 0.012 + rand() * 0.022;
    streamDepths[i] = -3.8 + rand() * 1.6;
    updateStreamPoint(i);
  }

  const streamGeo = new THREE.BufferGeometry();
  streamGeo.setAttribute('position', new THREE.BufferAttribute(streamPositions, 3));
  streamGeo.setAttribute('aSize', new THREE.BufferAttribute(streamSizes, 1));
  streamGeo.setAttribute('aPhase', new THREE.BufferAttribute(streamPhases, 1));

  const streamPoints = new THREE.Points(streamGeo, dustMat);
  group.add(streamPoints);

  // --- 2. Shooting Stars / Meteor Shower (8 reusable pooled meshes, zero runtime allocations) ---
  const streakTexture = createStreakTexture();
  const streakGeo = new THREE.PlaneGeometry(1, 1);

  const meteors = Array.from({ length: 8 }, (_, idx) => {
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
      cooldown: idx === 0 ? 3.5 : 6.0 + idx * 3.8,
    };
  });

  scene.add(group);

  let simTime = 0;
  let streaksOn = Boolean(shootingStarsEnabled);
  let currentDustIntensity = Math.max(0, Math.min(2, dustIntensity));
  let currentMeteorIntensity = Math.max(0, Math.min(5, meteorIntensity));
  let currentGlow = glow;
  let showerBoost = 1.0;
  let showerRadiant = null;

  dustPoints.visible = currentDustIntensity > 0.001;
  streamPoints.visible = currentDustIntensity > 0.001;

  function spawnMeteor(m) {
    if (showerRadiant && Math.random() < 0.72) {
      // True radiant-origin shower meteor radiating outward from projected sky radiant
      const rad = Math.random() * Math.PI * 2;
      const offset = 0.65 + Math.random() * 2.2;
      const speed = 6.2 + Math.random() * 4.4;
      const length = 1.6 + Math.random() * 1.4;

      m.startX = showerRadiant.x + Math.cos(rad) * offset;
      m.startY = showerRadiant.y + Math.sin(rad) * offset;
      m.z = -3.8;
      m.vx = Math.cos(rad) * speed;
      m.vy = Math.sin(rad) * speed;
      m.duration = 0.75 + Math.random() * 0.45;
      m.age = 0;
      m.active = true;

      m.mesh.scale.set(length, 0.08, 1);
      m.mesh.rotation.z = rad;
      m.mesh.position.set(m.startX, m.startY, m.z);
      m.mesh.visible = true;
      return;
    }

    // Unified celestial flow: glide smoothly from upper-right toward lower-left parallel to the ecliptic sweep
    const angleDeg = -(158 + Math.random() * 10);
    const rad = (angleDeg * Math.PI) / 180;
    const speed = 7.2 + Math.random() * 3.8;
    const length = 2.1 + Math.random() * 1.3;

    m.startX = 5.5 + Math.random() * 6.5;
    m.startY = 2.6 + Math.random() * 3.4;
    m.z = -4.2 + Math.random() * 1.8;
    m.vx = Math.cos(rad) * speed;
    m.vy = Math.sin(rad) * speed;
    m.duration = 0.9 + Math.random() * 0.45;
    m.age = 0;
    m.active = true;

    m.mesh.scale.set(length, 0.085, 1);
    m.mesh.rotation.z = rad;
    m.mesh.position.set(m.startX, m.startY, m.z);
    m.mesh.visible = true;
  }

  return {
    group,
    setBounds(halfW, halfH) {
      boundsX = Math.max(12.5, halfW);
      boundsY = Math.max(7.2, halfH);
    },
    setActiveShowerBoost(factor = 1.0) {
      showerBoost = Math.max(1.0, Math.min(2.5, Number(factor) || 1.0));
    },
    setShowerRadiant(radiant = null) {
      showerRadiant = radiant && Number.isFinite(radiant.x) && Number.isFinite(radiant.y)
        ? { x: radiant.x, y: radiant.y }
        : null;
    },
    setPixelRatio(dpr) {
      dustMat.uniforms.uPixelRatio.value = dpr;
    },
    setGlow(value) {
      currentGlow = value;
      dustMat.uniforms.uGlow.value = value;
    },
    setDustIntensity(value) {
      currentDustIntensity = Math.max(0, Math.min(2, Number(value) || 0));
      dustMat.uniforms.uDustIntensity.value = currentDustIntensity;
      const visible = currentDustIntensity > 0.001;
      dustPoints.visible = visible;
      streamPoints.visible = visible;
    },
    setMeteorIntensity(value) {
      currentMeteorIntensity = Math.max(0, Math.min(5, Number(value) || 0));
      if (currentMeteorIntensity <= 0.001) {
        for (const m of meteors) {
          m.active = false;
          m.mesh.visible = false;
        }
      }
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
      // Exact common period (2000π) for 0.35x, 0.7x, and 1.0x sine phases; keeps GLSL float32 crisp
      simTime = (simTime + step) % (Math.PI * 2 * 1000);
      dustMat.uniforms.uTime.value = simTime;

      // Skip floating dust & ecliptic stream CPU loops + GPU buffer uploads when dust is turned off!
      if (currentDustIntensity > 0.001) {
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
            arr[ix] = Math.sin(simTime + i * 2.1) * 0.5 * boundsX * 1.8;
          }
          if (arr[ix + 2] > 2.2) arr[ix + 2] = -5.5;
          if (arr[ix + 2] < -5.8) arr[ix + 2] = 1.8;
        }
        posAttr.needsUpdate = true;

        const streamPosAttr = streamGeo.getAttribute('position');
        for (let i = 0; i < streamCount; i++) {
          streamProgress[i] += streamSpeeds[i] * step;
          if (streamProgress[i] > 1) streamProgress[i] -= 1;
          updateStreamPoint(i);
        }
        streamPosAttr.needsUpdate = true;
      }

      // Update shooting stars / meteor shower (boosted gently during active annual meteor showers)
      if (!streaksOn || currentMeteorIntensity <= 0.001) return;
      const effectiveMeteor = currentMeteorIntensity * showerBoost;
      const activePoolLimit = Math.max(1, Math.min(meteors.length, Math.round(1 + effectiveMeteor * 1.4)));
      const cooldownScale = 1 / Math.max(0.25, effectiveMeteor);
      const glowFactor = Math.min(1.25, Math.max(0.25, currentGlow));

      for (let idx = 0; idx < meteors.length; idx++) {
        const m = meteors[idx];
        if (idx >= activePoolLimit) {
          if (m.active) {
            m.active = false;
            m.mesh.visible = false;
          }
          continue;
        }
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
          m.cooldown = (5.5 + Math.random() * 8.5) * cooldownScale;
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
      streamGeo.dispose();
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
