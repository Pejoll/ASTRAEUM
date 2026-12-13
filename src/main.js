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

function createCosmosStage(canvas, settingsStore) {
  const profile = getQualityProfile(settingsStore.get().visualQuality);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: profile.antialias,
    powerPreference: 'default',
  });
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.z = 10;

  let starfield = createStarfield(scene, { starScale: profile.starScale });

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(computeEffectiveDpr(settingsStore.get().visualQuality));
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
  }

  function rebuildForQuality(quality) {
    const nextProfile = getQualityProfile(quality);
    starfield.dispose();
    starfield = createStarfield(scene, { starScale: nextProfile.starScale });
    resize();
  }

  resize();

  return {
    resize,
    rebuildForQuality,
    render() {
      renderer.render(scene, camera);
    },
    getStarfield: () => starfield,
    dispose() {
      starfield.dispose();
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

  // Build layered SVG celestial composition (static-first precision)
  const ringRegistry = createOrbitalRingRegistry(ASTROLABE_CENTER.cx, ASTROLABE_CENTER.cy);
  const constellations = createConstellationLayer(svg);
  const astrolabe = buildAstrolabe(svg, ringRegistry);
  const moon = createMoonInstrument(svg, { cx: 415, cy: 345, radius: 78 });
  const compass = createCompassInstrument(svg, { cx: 2225, cy: 675, radius: 64 });

  // Build WebGL atmospheric starfield stage
  const cosmos = createCosmosStage(canvas, settings);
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

    // Align mechanical hands to real local OS time (12h Roman dial hour hand + 60m minute + 60s sweep)
    ringRegistry.setAngle('hand-hour', snap.hour12AngleDeg);
    ringRegistry.setAngle('hand-minute', snap.minuteAngleDeg);
    ringRegistry.setAngle('hand-second', snap.secondAngleDeg);

    // Update live offline lunar phase medallion & footer readout
    const lunarData = moon.update(snap.julianDate);
    setIfChanged('lunar', dom.lunar, `${lunarData.phaseName} · ${lunarData.illuminationPercent.toFixed(0)}% LIT`);

    // Align celestial compass azimuth to current solar hour angle (0 deg at 00:00, 180 deg at 12:00)
    compass.setAzimuth(snap.hour24AngleDeg);
  }

  // Initial static composition render
  syncClockAndInstruments();
  cosmos.render();

  // Milestone 2 keeps orbital ring animation paused to verify static composition quality;
  // only real-time clock hands and readout tick cleanly. Milestone 3 activates full motion.
  loop.subscribe(() => {
    syncClockAndInstruments();
  });

  settings.subscribe((state, changed) => {
    if (changed.includes('fpsLimit')) {
      loop.setFpsLimit(state.fpsLimit);
    }
    if (changed.includes('visualQuality')) {
      cosmos.rebuildForQuality(state.visualQuality);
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
      setTheme: (colorTheme) => settings.update({ colorTheme }),
    };
  }
}

bootstrap();
