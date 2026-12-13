import * as THREE from 'three';
import './styles/main.css';
import { createSettingsStore } from './core/settings.js';
import { getClockSnapshot } from './core/clock.js';
import { createAnimationLoop } from './core/animation.js';
import { computeEffectiveDpr, getQualityProfile } from './core/performance.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgElement(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
}

/**
 * Milestone 1 structural calibration guide inside the SVG stage.
 * Verifies exact 2560x1440 aspect-ratio scaling and layer alignment
 * before Milestone 2 builds the full multi-ring mechanical astrolabe.
 */
function mountCalibrationGuide(svg) {
  svg.replaceChildren();

  const cx = 1340;
  const cy = 650;
  const group = createSvgElement('g', {
    id: 'calibration-guide',
    fill: 'none',
    stroke: 'rgba(201, 184, 239, 0.32)',
  });

  // Concentric proportion guides (~62% viewport height outer radius = 445px in 1440 viewBox)
  for (const [r, dash, opacity] of [
    [455, '2 8', 0.28],
    [420, '', 0.42],
    [350, '', 0.25],
    [255, '4 6', 0.3],
    [140, '', 0.22],
    [26, '', 0.55],
  ]) {
    const circle = createSvgElement('circle', {
      cx,
      cy,
      r,
      'stroke-width': r === 420 ? '1.4' : '1',
      'stroke-opacity': opacity,
    });
    if (dash) circle.setAttribute('stroke-dasharray', dash);
    group.appendChild(circle);
  }

  // Meridian & Ecliptic guide axes
  group.appendChild(
    createSvgElement('line', {
      x1: cx - 560,
      y1: cy,
      x2: cx + 560,
      y2: cy,
      'stroke-width': '0.8',
      'stroke-opacity': '0.2',
    }),
  );
  group.appendChild(
    createSvgElement('line', {
      x1: cx,
      y1: cy - 520,
      x2: cx,
      y2: cy + 520,
      'stroke-width': '0.8',
      'stroke-opacity': '0.2',
    }),
  );

  // Diagonal celestial trajectory guide (inspiration from reference composition)
  group.appendChild(
    createSvgElement('line', {
      x1: 0,
      y1: 960,
      x2: 2560,
      y2: 240,
      'stroke-width': '1',
      'stroke-opacity': '0.18',
    }),
  );

  // Secondary medallion position guides (upper-left moon, right compass)
  group.appendChild(
    createSvgElement('circle', {
      cx: 410,
      cy: 345,
      r: 86,
      'stroke-width': '1',
      'stroke-dasharray': '3 6',
      'stroke-opacity': '0.32',
    }),
  );
  group.appendChild(
    createSvgElement('circle', {
      cx: 2220,
      cy: 690,
      r: 68,
      'stroke-width': '1',
      'stroke-dasharray': '3 6',
      'stroke-opacity': '0.32',
    }),
  );

  svg.appendChild(group);
}

function createCosmosFoundation(canvas, settingsStore) {
  const quality = settingsStore.get().visualQuality;
  const profile = getQualityProfile(quality);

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

  // Minimal seeded verification points to confirm WebGL pipeline renders cleanly in Milestone 1
  const count = Math.round(180 * profile.starScale);
  const positions = new Float32Array(count * 3);
  let seed = 42197;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (nextRand() - 0.5) * 22;
    positions[i * 3 + 1] = (nextRand() - 0.15) * 12; // biased toward upper cosmic sky
    positions[i * 3 + 2] = -nextRand() * 8;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xe7e2f2,
    size: 0.045,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const stars = new THREE.Points(geometry, material);
  scene.add(stars);

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(computeEffectiveDpr(settingsStore.get().visualQuality));
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
  }

  resize();

  return {
    resize,
    render() {
      renderer.render(scene, camera);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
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

  mountCalibrationGuide(svg);
  const cosmos = createCosmosFoundation(canvas, settings);
  const loop = createAnimationLoop({ fpsLimit: settings.get().fpsLimit });

  // Cache DOM refs and last rendered strings so we only touch DOM when text changes
  const dom = {
    time: document.getElementById('readout-time'),
    seconds: document.getElementById('readout-seconds'),
    meridiem: document.getElementById('readout-meridiem'),
    day: document.getElementById('readout-day'),
    date: document.getElementById('readout-date'),
    utc: document.getElementById('readout-utc'),
    meridian: document.getElementById('meridian-label'),
  };
  const prev = {};

  function setIfChanged(key, el, value) {
    if (el && prev[key] !== value) {
      el.textContent = value;
      prev[key] = value;
    }
  }

  function updateReadout() {
    const snap = getClockSnapshot(new Date(), settings.get().clockFormat24h);
    setIfChanged('time', dom.time, snap.timeString);
    setIfChanged('seconds', dom.seconds, snap.secondsString);
    setIfChanged('meridiem', dom.meridiem, snap.meridiem);
    setIfChanged('day', dom.day, snap.dayName);
    setIfChanged('date', dom.date, snap.dateString);
    setIfChanged('utc', dom.utc, snap.utcOffset);
    setIfChanged('meridian', dom.meridian, `MERIDIAN · ${snap.utcOffset}`);
  }

  updateReadout();

  loop.subscribe(() => {
    updateReadout();
    cosmos.render();
  });

  settings.subscribe((state, changed) => {
    if (changed.includes('fpsLimit')) {
      loop.setFpsLimit(state.fpsLimit);
    }
    if (changed.includes('visualQuality')) {
      cosmos.resize();
    }
    if (changed.includes('clockFormat24h')) {
      updateReadout();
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

  // Dev-only testing hook for QA without cluttering the wallpaper UI
  if (import.meta.env.DEV) {
    window.__astraeumDev = {
      settings,
      loop,
      setTheme: (colorTheme) => settings.update({ colorTheme }),
    };
  }
}

bootstrap();
