import * as THREE from 'three';
import './styles/main.css';
import './styles/astrolabe.css';
import { createSettingsStore } from './core/settings.js';
import { getClockSnapshot } from './core/clock.js';
import { createAnimationLoop } from './core/animation.js';
import { computeEffectiveDpr, getQualityProfile } from './core/performance.js';
import { createOrbitalRingRegistry } from './celestial/orbital-rings.js';
import { buildAstrolabe, ASTROLABE_CENTER } from './celestial/astrolabe.js';
import { createMoonInstrument } from './celestial/moon-phase.js';
import { createCompassInstrument } from './celestial/compass.js';
import { createConstellationLayer } from './celestial/constellations.js';
import { createStarfield } from './celestial/starfield.js';
import { createNebulaSystem } from './effects/nebula.js';
import { createParticleSystem } from './effects/particles.js';
import { createAmbientGlowController } from './effects/glow.js';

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

  function update(dt, state) {
    const speed = state.animationSpeed;
    if (speed > 0) {
      simTime += dt * speed;
      // Subtle organic 3D camera float for gentle cosmic parallax depth
      camera.position.x = Math.sin(simTime * 0.08) * 0.14;
      camera.position.y = Math.cos(simTime * 0.065) * 0.09;
      camera.lookAt(0, 0, -2);
    }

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

  if (!canvas || !svg) {
    throw new Error('ASTRAEUM root layers missing from DOM.');
  }

  svg.replaceChildren();

  // Build layered SVG celestial composition
  const ringRegistry = createOrbitalRingRegistry(ASTROLABE_CENTER.cx, ASTROLABE_CENTER.cy);
  const constellations = createConstellationLayer(svg);
  const astrolabe = buildAstrolabe(svg, ringRegistry);
  const moon = createMoonInstrument(svg, { cx: 415, cy: 345, radius: 78 });
  const compass = createCompassInstrument(svg, { cx: 2225, cy: 675, radius: 64 });

  // Build WebGL 3D atmospheric stage & ambient glow controller
  const cosmos = createCosmosStage(canvas, settings);
  const ambientGlow = createAmbientGlowController({
    svg,
    moonDiscElement: moon.discElement,
    compassDiscElement: compass.discElement,
  });
  const loop = createAnimationLoop({ fpsLimit: settings.get().fpsLimit });

  // Cache DOM refs for zero-redundancy updates
  const dom = {
    time: document.getElementById('readout-time'),
    seconds: document.getElementById('readout-seconds'),
    meridiem: document.getElementById('readout-meridiem'),
    day: document.getElementById('readout-day'),
    date: document.getElementById('readout-date'),
    utc: document.getElementById('readout-utc'),
    lunar: document.getElementById('readout-lunar'),
    meridian: document.getElementById('meridian-label'),
  };
  const prev = {};

  function setIfChanged(key, el, value) {
    if (el && prev[key] !== value) {
      el.textContent = value;
      prev[key] = value;
    }
  }

  function syncClockAndInstruments() {
    const snap = getClockSnapshot(new Date(), settings.get().clockFormat24h);

    setIfChanged('time', dom.time, snap.timeString);
    setIfChanged('seconds', dom.seconds, snap.secondsString);
    setIfChanged('meridiem', dom.meridiem, snap.meridiem);
    setIfChanged('day', dom.day, snap.dayName);
    setIfChanged('date', dom.date, snap.dateString);
    setIfChanged('utc', dom.utc, snap.utcOffset);
    setIfChanged('meridian', dom.meridian, `MERIDIAN · ${snap.utcOffset}`);

    // Real-time horological hands aligned to local OS time
    ringRegistry.setAngle('hand-hour', snap.hour12AngleDeg);
    ringRegistry.setAngle('hand-minute', snap.minuteAngleDeg);
    ringRegistry.setAngle('hand-second', snap.secondAngleDeg);

    // Offline calculated lunar phase
    const lunarData = moon.update(snap.julianDate);
    setIfChanged('lunar', dom.lunar, `${lunarData.phaseName} · ${lunarData.illuminationPercent.toFixed(0)}% LIT`);

    // Diurnal solar hour angle on celestial compass
    compass.setAzimuth(snap.hour24AngleDeg);
  }

  // Initial synchronized render
  syncClockAndInstruments();

  // Centralized delta-time animation tick driving all mechanical & atmospheric subsystems
  loop.subscribe((dt, elapsed) => {
    const state = settings.get();
    syncClockAndInstruments();
    ringRegistry.update(dt, elapsed, state.animationSpeed);
    ambientGlow.update(dt, state.animationSpeed, state.ambientGlow);
    cosmos.update(dt, state);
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
      syncClockAndInstruments();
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
      setTheme: (colorTheme) => settings.update({ colorTheme }),
    };
  }
}

bootstrap();
