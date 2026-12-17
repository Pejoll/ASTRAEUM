import * as THREE from 'three';
import { rotateUnitToHorizontal } from '../astronomy/astronomy-core.js';
import { STAGE_H, STAGE_W, projectHorizontalToStage } from '../astronomy/sky-projection.js';

const THEME_STAR_TINTS = {
  violet: new THREE.Color('#E7E0F7'),
  sapphire: new THREE.Color('#DDE9FB'),
  obsidian: new THREE.Color('#ECEEF4'),
  gilded: new THREE.Color('#F5EEDF'),
  emerald: new THREE.Color('#DFF5EE'),
  crimson: new THREE.Color('#F7E2E7'),
  amber: new THREE.Color('#F7EBD9'),
  arctic: new THREE.Color('#E2F5FA'),
  rosette: new THREE.Color('#FCE4EE'),
  nightvision: new THREE.Color('#D93838'),
};

const VERTEX_SHADER = `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aAlpha;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uGlow;
  uniform float uSkyVisibility;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    float wave = 0.5 + 0.5 * sin(uTime * aSpeed + aPhase);
    float twinkle = mix(0.62, 1.0, wave * wave);
    float glowScale = mix(0.65, 1.18, clamp(uGlow, 0.0, 1.5) / 1.5);
    vAlpha = aAlpha * twinkle * glowScale * uSkyVisibility;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aSize * uPixelRatio * (260.0 / max(1.0, -mvPosition.z));
  }
`;

const FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;

    float core = smoothstep(0.24, 0.0, dist);
    float halo = pow(smoothstep(0.5, 0.0, dist), 2.3) * 0.55;
    float alpha = (core + halo) * vAlpha;

    gl_FragColor = vec4(vColor, alpha);
  }
`;

const MW_VERTEX_SHADER = `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aSoftness;
  attribute vec3 aColor;

  uniform float uPixelRatio;
  uniform float uGlow;
  uniform float uMwOpacity;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSoftness;

  void main() {
    vColor = aColor;
    vSoftness = aSoftness;
    float glowScale = mix(0.65, 1.15, clamp(uGlow, 0.0, 1.5) / 1.5);
    vAlpha = aAlpha * glowScale * uMwOpacity;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aSize * uPixelRatio * (260.0 / max(1.0, -mvPosition.z));
  }
`;

const MW_FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSoftness;

  void main() {
    if (vAlpha <= 0.002) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;

    // Soft Gaussian cloud puff (aSoftness ~ 1.0) vs crisp unresolved Milky Way micro-star (aSoftness ~ 0.0)
    float cloud = exp(-dist * dist * 16.0) * smoothstep(0.5, 0.05, dist);
    float star = smoothstep(0.26, 0.0, dist) + pow(smoothstep(0.5, 0.0, dist), 2.5) * 0.4;
    float shape = mix(star, cloud, vSoftness);

    gl_FragColor = vec4(vColor, shape * vAlpha);
  }
`;

/**
 * Scientifically Accurate Real-Catalog GPU Starfield (HYG v3.8 / ESA Hipparcos).
 *
 * Maps every catalog star's J2000 unit vector through the observer's live IAU
 * precession+nutation+GAST horizontal matrix (`eqjToHor`) and projects it onto
 * the exact same 2560x1440 stage plane as `#astrolabe-svg` so real stars align
 * pixel-for-pixel with all 88 IAU constellations and solar system objects.
 *
 * Zero per-frame CPU position work: buffers only re-project when sky GMST shifts
 * by >= 0.04 deg, observer location changes, or Planetarium camera pans/zooms.
 */
export function createStarfield(
  scene,
  { maxStars = 4105, theme = 'violet', glow = 1.0, camera = null } = {},
) {
  const group = new THREE.Group();
  // Always allocate full catalog capacity so upgrading visualQuality at runtime unlocks all stars
  const capacity = Math.max(4200, maxStars);

  const positions = new Float32Array(capacity * 3);
  const colors = new Float32Array(capacity * 3);
  const sizes = new Float32Array(capacity);
  const phases = new Float32Array(capacity);
  const speeds = new Float32Array(capacity);
  const alphas = new Float32Array(capacity);

  // Deterministic twinkle phases & speeds per star index
  let seed = 7731942;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < capacity; i++) {
    phases[i] = rand() * Math.PI * 2;
    speeds[i] = 0.55 + rand() * 1.4;
    alphas[i] = 0;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geometry.setDrawRange(0, 0);

  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
      uGlow: { value: glow },
      uSkyVisibility: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  group.add(points);

  // --- Organic WebGL Milky Way Galactic Star-Dust Cloud (1 draw call, zero hard SVG edges) ---
  const MW_COUNT = 840;
  const mwGalVecs = new Float32Array(MW_COUNT * 3);
  const mwBaseAlpha = new Float32Array(MW_COUNT);
  const mwPos = new Float32Array(MW_COUNT * 3);
  const mwCol = new Float32Array(MW_COUNT * 3);
  const mwSize = new Float32Array(MW_COUNT);
  const mwAlpha = new Float32Array(MW_COUNT);
  const mwSoft = new Float32Array(MW_COUNT);
  const mwWarmth = new Float32Array(MW_COUNT);

  let mwSeed = 4206913;
  const mwRand = () => {
    mwSeed = (mwSeed * 1664525 + 1013904223) >>> 0;
    return mwSeed / 0xffffffff;
  };
  const gauss = () => (mwRand() + mwRand() + mwRand() - 1.5) * 1.15;

  for (let i = 0; i < MW_COUNT; i++) {
    const isCloud = i < 240; // 240 soft nebula puffs + 600 fine unresolved Milky Way micro-stars
    // Bias longitude gently toward Galactic Center (l = 0° Sagittarius/Scorpius)
    let lDeg = mwRand() * 360;
    if (mwRand() < 0.34) {
      lDeg = ((gauss() * 52) % 360 + 360) % 360;
    }
    const distFromCenter = Math.min(lDeg, 360 - lDeg); // 0° at Sagittarius, 180° at Auriga
    const bulgeFactor = Math.exp(-Math.pow(distFromCenter / 62, 2)); // 1 at core, 0 at anticenter
    const latSigma = (isCloud ? 6.2 : 8.5) + bulgeFactor * 4.5;
    const bDeg = Math.max(-28, Math.min(28, gauss() * latSigma));

    const lRad = (lDeg * Math.PI) / 180;
    const bRad = (bDeg * Math.PI) / 180;
    const cb = Math.cos(bRad);
    mwGalVecs[i * 3] = cb * Math.cos(lRad);
    mwGalVecs[i * 3 + 1] = cb * Math.sin(lRad);
    mwGalVecs[i * 3 + 2] = Math.sin(bRad);

    // Subtle Great Rift dust-lane attenuation near l = 0..75°, |b| < 2.3°
    const inRift = (lDeg < 75 || lDeg > 352) && Math.abs(bDeg) < 2.3;
    const riftDim = inRift ? 0.35 : 1.0;

    mwWarmth[i] = bulgeFactor * 0.75 + mwRand() * 0.25;
    mwSoft[i] = isCloud ? 1.0 : 0.0;
    mwSize[i] = isCloud ? 2.6 + mwRand() * 3.8 + bulgeFactor * 1.4 : 0.11 + mwRand() * 0.2;
    mwBaseAlpha[i] = (isCloud ? (0.026 + mwRand() * 0.028) : (0.14 + mwRand() * 0.26)) * (0.55 + 0.65 * bulgeFactor) * riftDim;
    mwAlpha[i] = 0;
  }

  const mwGeo = new THREE.BufferGeometry();
  mwGeo.setAttribute('position', new THREE.BufferAttribute(mwPos, 3));
  mwGeo.setAttribute('aColor', new THREE.BufferAttribute(mwCol, 3));
  mwGeo.setAttribute('aSize', new THREE.BufferAttribute(mwSize, 1));
  mwGeo.setAttribute('aAlpha', new THREE.BufferAttribute(mwAlpha, 1));
  mwGeo.setAttribute('aSoftness', new THREE.BufferAttribute(mwSoft, 1));

  const mwMat = new THREE.ShaderMaterial({
    vertexShader: MW_VERTEX_SHADER,
    fragmentShader: MW_FRAGMENT_SHADER,
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
      uGlow: { value: glow },
      uMwOpacity: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const mwPoints = new THREE.Points(mwGeo, mwMat);
  mwPoints.frustumCulled = false;
  group.add(mwPoints);

  scene.add(group);

  let catalogStars = [];
  let currentTheme = theme;
  let currentMaxStars = Math.max(256, Math.min(capacity, Math.round(maxStars)));
  let simTime = 0;
  let lastProjectKey = '';
  let lastMwKey = '';
  let lastCamera = camera;

  function applyMilkyWayColors() {
    const themeTint = THEME_STAR_TINTS[currentTheme] || THEME_STAR_TINTS.violet;
    for (let i = 0; i < MW_COUNT; i++) {
      const w = mwWarmth[i];
      // Core dust leans softly warm champagne-lavender; outer arms lean cool celestial silver-blue
      mwCol[i * 3] = themeTint.r * (0.86 + 0.14 * w);
      mwCol[i * 3 + 1] = themeTint.g * (0.84 + 0.1 * w);
      mwCol[i * 3 + 2] = themeTint.b * (0.98 - 0.12 * w);
    }
    mwGeo.getAttribute('aColor').needsUpdate = true;
  }
  applyMilkyWayColors();

  // World plane Z for the star dome matching SVG xMidYMid meet stage
  const STAR_Z = -8.0;

  function computeStageWorldMapping(cam) {
    const activeCam = cam || lastCamera;
    if (!activeCam) return { stageW: 24, stageH: 13.5 };
    const dist = activeCam.position.z - STAR_Z;
    const frustumH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(activeCam.fov * 0.5));
    const frustumW = frustumH * activeCam.aspect;
    const stageH = Math.min(frustumH, (frustumW * 9) / 16);
    const stageW = (stageH * 16) / 9;
    return { stageW, stageH };
  }

  function applyStarColors() {
    const themeTint = THEME_STAR_TINTS[currentTheme] || THEME_STAR_TINTS.violet;
    const count = Math.min(catalogStars.length, capacity);
    for (let i = 0; i < count; i++) {
      const s = catalogStars[i];
      // Blend 65% real B-V blackbody spectral color with 35% observatory theme tint
      colors[i * 3] = s.rgb[0] * 0.65 + themeTint.r * 0.35;
      colors[i * 3 + 1] = s.rgb[1] * 0.65 + themeTint.g * 0.35;
      colors[i * 3 + 2] = s.rgb[2] * 0.65 + themeTint.b * 0.35;
    }
    geometry.getAttribute('aColor').needsUpdate = true;
  }

  function setCatalog(stars) {
    catalogStars = Array.isArray(stars) ? stars : [];
    const count = Math.min(catalogStars.length, capacity);
    for (let i = 0; i < count; i++) {
      const mag = catalogStars[i].mag;
      // Physically scaled apparent magnitude -> subtle pinpoint star radius
      sizes[i] = Math.max(0.14, Math.min(0.95, 0.58 - mag * 0.082));
    }
    geometry.getAttribute('aSize').needsUpdate = true;
    applyStarColors();
    lastProjectKey = '';
  }

  /**
   * Projects all catalog stars using the precomputed `eqjToHor` 3x3 matrix and active view.
   * Also returns the array of visible projected bright stars for hover/click picking!
   */
  function projectSky(
    eqjToHor,
    view,
    { force = false, camera: camOverride = null, clockCleared = false, magLimit = 5.8 } = {},
  ) {
    if (camOverride) lastCamera = camOverride;
    if (!catalogStars.length || !eqjToHor) return [];

    const key = `${eqjToHor[0][0].toFixed(4)}|${eqjToHor[1][0].toFixed(4)}|${eqjToHor[2][2].toFixed(4)}|${view.mode}|${view.fullView ? 1 : 0}|${Math.round((view.centerAzDeg ?? 180) * 10)}|${Math.round((view.centerAltDeg ?? 90) * 10)}|${(view.zoom ?? 1).toFixed(2)}|${currentMaxStars}|${clockCleared ? 1 : 0}|${magLimit.toFixed(2)}`;
    if (!force && key === lastProjectKey) return null;
    lastProjectKey = key;

    const { stageW, stageH } = computeStageWorldMapping(lastCamera);
    const count = Math.min(catalogStars.length, currentMaxStars, capacity);
    const isDome = view.mode === 'dome';
    const fullView = Boolean(isDome && view.fullView);

    let visibleCount = 0;
    const pickableBright = [];

    for (let i = 0; i < count; i++) {
      const s = catalogStars[i];
      // Catalog is sorted brightest-first: hide stars fainter than the active Bortle limiting magnitude
      if (s.mag > magLimit) {
        alphas[i] = 0;
        positions[i * 3 + 2] = -999;
        continue;
      }
      const h = rotateUnitToHorizontal(eqjToHor, s.ux, s.uy, s.uz, !fullView);

      if (!fullView && h.altDeg < -0.25) {
        alphas[i] = 0;
        positions[i * 3 + 2] = -999;
        continue;
      }

      const pt = projectHorizontalToStage(h.altDeg, h.azDeg, view);
      if (!pt.inFront || pt.x < -80 || pt.x > STAGE_W + 80 || pt.y < -80 || pt.y > STAGE_H + 80) {
        alphas[i] = 0;
        positions[i * 3 + 2] = -999;
        continue;
      }

      // Convert SVG stage (0..2560, 0..1440) -> Three.js world (x, y, STAR_Z)
      const wx = (pt.x / STAGE_W - 0.5) * stageW;
      const wy = (0.5 - pt.y / STAGE_H) * stageH;
      positions[i * 3] = wx;
      positions[i * 3 + 1] = wy;
      positions[i * 3 + 2] = STAR_Z;

      // Atmospheric extinction near horizon (or soft 0.45 dimming below horizon in Full View)
      const horizonFade = fullView
        ? (h.altDeg >= 0 ? 1.0 : 0.45)
        : Math.max(0.08, Math.min(1.0, (h.altDeg + 0.25) / 11.0));
      const magBrightness = Math.max(0.24, Math.min(1.0, 0.94 - s.mag * 0.115));
      const bortleFade = Math.max(0.15, Math.min(1.0, (magLimit - s.mag + 0.45) / 0.85));

      // Gently dim stars directly behind the central 3D clock in Observatory mode
      let clockMask = 1.0;
      if (!isDome && !clockCleared) {
        const dClock = Math.hypot(pt.x - 1340, pt.y - 645);
        if (dClock < 340) clockMask = 0.2;
        else if (dClock < 460) clockMask = 0.2 + ((dClock - 340) / 120) * 0.8;
      }

      alphas[i] = horizonFade * magBrightness * bortleFade * clockMask;
      visibleCount++;

      // Collect named / bright stars (mag <= 2.4) for interactive hover & click inspection
      if (s.mag <= 2.4 && (s.name || s.bf) && (fullView || h.altDeg > 1.5) && pt.x > 60 && pt.x < STAGE_W - 60 && pt.y > 50 && pt.y < STAGE_H - 60) {
        pickableBright.push({
          star: s,
          x: pt.x,
          y: pt.y,
          altDeg: h.altDeg,
          azDeg: h.azDeg,
        });
      }
    }

    geometry.setDrawRange(0, count);
    geometry.getAttribute('position').needsUpdate = true;
    geometry.getAttribute('aAlpha').needsUpdate = true;
    return pickableBright;
  }

  function projectMilkyWay(
    galToHor,
    view,
    { visible = true, opacity = 1.0, force = false, camera: camOverride = null, clockCleared = false } = {},
  ) {
    if (camOverride) lastCamera = camOverride;
    const isOn = Boolean(visible) && opacity > 0.02 && Boolean(galToHor);
    mwPoints.visible = isOn;
    if (!isOn) return;

    mwMat.uniforms.uMwOpacity.value = opacity * (view.mode === 'dome' ? 1.0 : 0.72);
    const key = `${galToHor[0][0].toFixed(4)}|${galToHor[1][0].toFixed(4)}|${galToHor[2][2].toFixed(4)}|${view.mode}|${view.fullView ? 1 : 0}|${Math.round((view.centerAzDeg ?? 180) * 10)}|${Math.round((view.centerAltDeg ?? 90) * 10)}|${(view.zoom ?? 1).toFixed(2)}|${clockCleared ? 1 : 0}`;
    if (!force && key === lastMwKey) return;
    lastMwKey = key;

    const { stageW, stageH } = computeStageWorldMapping(lastCamera);
    const isDome = view.mode === 'dome';
    const fullView = Boolean(isDome && view.fullView);

    for (let i = 0; i < MW_COUNT; i++) {
      const h = rotateUnitToHorizontal(
        galToHor,
        mwGalVecs[i * 3],
        mwGalVecs[i * 3 + 1],
        mwGalVecs[i * 3 + 2],
        false,
      );
      if (!fullView && h.altDeg < 0.5) {
        mwAlpha[i] = 0;
        mwPos[i * 3 + 2] = -999;
        continue;
      }
      const pt = projectHorizontalToStage(h.altDeg, h.azDeg, view);
      if (!pt.inFront || pt.x < -120 || pt.x > STAGE_W + 120 || pt.y < -120 || pt.y > STAGE_H + 120) {
        mwAlpha[i] = 0;
        mwPos[i * 3 + 2] = -999;
        continue;
      }

      mwPos[i * 3] = (pt.x / STAGE_W - 0.5) * stageW;
      mwPos[i * 3 + 1] = (0.5 - pt.y / STAGE_H) * stageH;
      mwPos[i * 3 + 2] = STAR_Z - 0.15;

      const horizonFade = fullView
        ? (h.altDeg >= 0 ? 1.0 : 0.45)
        : Math.max(0.0, Math.min(1.0, (h.altDeg - 0.5) / 14.0));
      let clockMask = 1.0;
      if (!isDome && !clockCleared) {
        const dClock = Math.hypot(pt.x - 1340, pt.y - 645);
        if (dClock < 360) clockMask = 0.15;
        else if (dClock < 480) clockMask = 0.15 + ((dClock - 360) / 120) * 0.85;
      }
      mwAlpha[i] = mwBaseAlpha[i] * horizonFade * clockMask;
    }

    mwGeo.getAttribute('position').needsUpdate = true;
    mwGeo.getAttribute('aAlpha').needsUpdate = true;
  }

  return {
    group,
    setCatalog,
    projectSky,
    projectMilkyWay,
    setMaxStars(nextMax) {
      currentMaxStars = Math.max(256, Math.min(capacity, Math.round(nextMax)));
      lastProjectKey = '';
    },
    setPixelRatio(dpr) {
      material.uniforms.uPixelRatio.value = dpr;
      mwMat.uniforms.uPixelRatio.value = dpr;
    },
    setGlow(value) {
      material.uniforms.uGlow.value = value;
      mwMat.uniforms.uGlow.value = value;
    },
    setSkyVisibility(value) {
      material.uniforms.uSkyVisibility.value = Math.max(0.08, Math.min(1.35, value));
    },
    setTheme(nextTheme) {
      if (nextTheme === currentTheme) return;
      currentTheme = nextTheme;
      applyStarColors();
      applyMilkyWayColors();
    },
    invalidateProjection() {
      lastProjectKey = '';
      lastMwKey = '';
    },
    update(dt, speedMultiplier = 1) {
      if (speedMultiplier <= 0) return;
      // Keep GLSL float32 uTime bounded to prevent multi-day twinkle precision stutter
      simTime = (simTime + dt * speedMultiplier) % 10000;
      material.uniforms.uTime.value = simTime;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      mwGeo.dispose();
      mwMat.dispose();
      scene.remove(group);
    },
  };
}
