import * as THREE from 'three';
import './styles/main.css';
import './styles/astrolabe.css';
import './styles/interface.css';
import { createSettingsStore } from './core/settings.js';
import { getClockSnapshot } from './core/clock.js';
import { createAnimationLoop } from './core/animation.js';
import { computeEffectiveDpr, getQualityProfile } from './core/performance.js';
import { createOrbitalRingRegistry } from './celestial/orbital-rings.js';
import { buildAstrolabe, ASTROLABE_CENTER } from './celestial/astrolabe.js';
import { createMoonInstrument } from './celestial/moon-phase.js';
import { createCompassInstrument } from './celestial/compass.js';
import { createConstellationLayer } from './celestial/constellations.js';
import { computeAstronomicalSnapshot } from './celestial/ephemeris.js';
import { createStarfield } from './celestial/starfield.js';
import { createNebulaSystem } from './effects/nebula.js';
import { createParticleSystem } from './effects/particles.js';
import { createAmbientGlowController } from './effects/glow.js';
import { createParallaxController } from './effects/parallax.js';
import { createDashboardController } from './interface/dashboard.js';
import { createInteractionController } from './interface/interactions.js';

function createCosmosStage(canvas, settingsStore) {
  const initial = settingsStore.get();
  const profile = getQualityProfile(initial.visualQuality);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: profile.antialias,
    powerPreference: 'default',
  });
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 10);

  let starfield = createStarfield(scene, {
    starScale: profile.starScale,
    theme: initial.colorTheme,
    glow: initial.ambientGlow,
  });
  let nebula = createNebulaSystem(scene, {
    layerCount: profile.nebulaLayers,
    theme: initial.colorTheme,
    enabled: initial.nebulaEnabled,
    glow: initial.ambientGlow,
  });
  let particles = createParticleSystem(scene, {
    particleScale: profile.particleScale,
    theme: initial.colorTheme,
    shootingStarsEnabled: initial.shootingStarsEnabled,
    glow: initial.ambientGlow,
  });

  let simTime = 0;

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = computeEffectiveDpr(settingsStore.get().visualQuality);
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    starfield.setPixelRatio(dpr);
    particles.setPixelRatio(dpr);
    renderer.render(scene, camera);
  }

  function rebuildForQuality(quality) {
    const state = settingsStore.get();
    const nextProfile = getQualityProfile(quality);
    starfield.dispose();
    nebula.dispose();
    particles.dispose();

    starfield = createStarfield(scene, {
      starScale: nextProfile.starScale,
      theme: state.colorTheme,
      glow: state.ambientGlow,
    });
    nebula = createNebulaSystem(scene, {
      layerCount: nextProfile.nebulaLayers,
      theme: state.colorTheme,
      enabled: state.nebulaEnabled,
      glow: state.ambientGlow,
    });
    particles = createParticleSystem(scene, {
      particleScale: nextProfile.particleScale,
      theme: state.colorTheme,
      shootingStarsEnabled: state.shootingStarsEnabled,
      glow: state.ambientGlow,
    });
    resize();
  }

  function update(dt, state, parallax = { x: 0, y: 0 }) {
    const speed = state.animationSpeed;
    if (speed > 0) {
      simTime += dt * speed;
    }

    // Layered 3D camera movement: subtle ambient float + damped mouse parallax
    const ambientX = speed > 0 ? Math.sin(simTime * 0.08) * 0.14 : 0;
    const ambientY = speed > 0 ? Math.cos(simTime * 0.065) * 0.09 : 0;
    camera.position.x = ambientX + parallax.x * 0.65;
    camera.position.y = ambientY - parallax.y * 0.42;
    camera.lookAt(0, 0, -2.5);

    starfield.update(dt, speed);
    nebula.update(dt, speed);
    particles.update(dt, speed);
    renderer.render(scene, camera);
  }

  resize();

  return {
    camera,
    resize,
    rebuildForQuality,
    update,
    setTheme(theme) {
      starfield.setTheme(theme);
      nebula.setTheme(theme);
      particles.setTheme(theme);
    },
    setGlow(glow) {
      starfield.setGlow(glow);
      nebula.setGlow(glow);
      particles.setGlow(glow);
    },
    setNebulaEnabled(enabled) {
      nebula.setEnabled(enabled);
    },
    setShootingStarsEnabled(enabled) {
      particles.setShootingStarsEnabled(enabled);
    },
    dispose() {
      starfield.dispose();
      nebula.dispose();
      particles.dispose();
      renderer.dispose();
    },
  };
}

function bootstrap() {
  const settings = createSettingsStore();
  const canvas = document.getElementById('cosmos-canvas');
  const svg = document.getElementById('astrolabe-svg');
  const celestialStage = document.getElementById('celestial-stage');
  const atmosphereLayer = document.querySelector('.layer-atmosphere');

  if (!canvas || !svg) {
    throw new Error('ASTRAEUM root layers missing from DOM.');
  }

  svg.replaceChildren();

  // Build layered SVG celestial instruments
  const ringRegistry = createOrbitalRingRegistry(ASTROLABE_CENTER.cx, ASTROLABE_CENTER.cy);
  const constellations = createConstellationLayer(svg);
  const astrolabe = buildAstrolabe(svg, ringRegistry, {
    crystallineFracture: settings.get().crystallineFracture,
  });
  const moon = createMoonInstrument(svg, { cx: 415, cy: 345, radius: 78 });
  const compass = createCompassInstrument(svg, { cx: 2225, cy: 675, radius: 64 });

  // Build WebGL 3D atmospheric stage, glow, parallax, dashboard & interactions
  const cosmos = createCosmosStage(canvas, settings);
  const ambientGlow = createAmbientGlowController({
    svg,
    moonDiscElement: moon.discElement,
    compassDiscElement: compass.discElement,
  });
  const parallax = createParallaxController({ celestialStage, atmosphereLayer });
  const dashboard = createDashboardController();
  const interactions = createInteractionController({
    svg,
    astrolabe,
    ringRegistry,
    moon,
    compass,
    constellations,
    dashboard,
  });
  const loop = createAnimationLoop({ fpsLimit: settings.get().fpsLimit });

  function syncAstronomicalState() {
    const clock = getClockSnapshot(new Date(), settings.get().clockFormat24h);

    ringRegistry.setAngle('hand-hour', clock.hour12AngleDeg);
    ringRegistry.setAngle('hand-minute', clock.minuteAngleDeg);
    ringRegistry.setAngle('hand-second', clock.secondAngleDeg);

    const lunar = moon.update(clock.julianDate);
    const ephemeris = computeAstronomicalSnapshot(clock.julianDate, lunar);

    compass.setSidereal(ephemeris.gmstDeg, ephemeris.gmstString);
    dashboard.update({ clock, lunar, ephemeris });
  }

  syncAstronomicalState();

  loop.subscribe((dt, elapsed) => {
    const state = settings.get();
    syncAstronomicalState();

    const pOffset = parallax.update(dt, {
      enabled: state.mouseParallaxEnabled,
      strength: state.parallaxStrength,
    });

    ringRegistry.update(dt, elapsed, state.animationSpeed);
    astrolabe.fracture.update(dt, state.animationSpeed);
    ambientGlow.update(dt, state.animationSpeed, state.ambientGlow, pOffset);
    cosmos.update(dt, state, pOffset);
  });

  settings.subscribe((state, changed) => {
    if (changed.includes('fpsLimit')) {
      loop.setFpsLimit(state.fpsLimit);
    }
    if (changed.includes('visualQuality')) {
      cosmos.rebuildForQuality(state.visualQuality);
    }
    if (changed.includes('colorTheme')) {
      cosmos.setTheme(state.colorTheme);
    }
    if (changed.includes('ambientGlow')) {
      cosmos.setGlow(state.ambientGlow);
    }
    if (changed.includes('nebulaEnabled')) {
      cosmos.setNebulaEnabled(state.nebulaEnabled);
    }
    if (changed.includes('shootingStarsEnabled')) {
      cosmos.setShootingStarsEnabled(state.shootingStarsEnabled);
    }
    if (changed.includes('clockFormat24h')) {
      syncAstronomicalState();
    }
    if (changed.includes('crystallineFracture')) {
      astrolabe.setFractureEnabled(state.crystallineFracture);
    }
  });

  window.addEventListener('resize', () => cosmos.resize());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      loop.pause();
    } else {
      loop.resume();
    }
  });

  loop.start();

  if (import.meta.env.DEV) {
    window.__astraeumDev = {
      settings,
      loop,
      ringRegistry,
      astrolabe,
      constellations,
      moon,
      compass,
      cosmos,
      dashboard,
      parallax,
      interactions,
      setTheme: (colorTheme) => settings.update({ colorTheme }),
      setMode: (mode) => dashboard.setMode(mode),
    };
  }
}

bootstrap();
