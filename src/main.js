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
import { createClock3D } from './celestial/clock-3d.js';
import { createMoonInstrument } from './celestial/moon-phase.js';
import { createCompassInstrument } from './celestial/compass.js';
import { createConstellationLayer } from './celestial/constellations.js';
import { computeAstronomicalSnapshot } from './celestial/ephemeris.js';
import { createStarfield } from './celestial/starfield.js';
import { createNebulaSystem } from './effects/nebula.js';
import { createParticleSystem } from './effects/particles.js';
import { createAmbientGlowController } from './effects/glow.js';
import { createAudioVisualizer } from './effects/audio-visualizer.js';
import { createDashboardController } from './interface/dashboard.js';
import { createInteractionController } from './interface/interactions.js';
import { bindWallpaperEngine } from './wallpaper/wallpaper-engine.js';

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
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, 0);

  let starfield = createStarfield(scene, {
    starScale: profile.starScale,
    theme: initial.colorTheme,
    glow: initial.ambientGlow,
  });
  let nebula = createNebulaSystem(scene, {
    layerCount: profile.nebulaLayers,
    theme: initial.colorTheme,
    enabled: initial.nebulaEnabled,
    intensity: initial.nebulaIntensity,
    glow: initial.ambientGlow,
  });
  let particles = createParticleSystem(scene, {
    particleScale: profile.particleScale,
    theme: initial.colorTheme,
    shootingStarsEnabled: initial.shootingStarsEnabled,
    dustIntensity: initial.dustIntensity,
    meteorIntensity: initial.meteorIntensity,
    glow: initial.ambientGlow,
  });

  // Real parametric Build123d 3D cylindrical astrolabe loaded offline from ./assets/models/astraeum_clock.glb
  const clock3d = createClock3D(scene, renderer, camera, {
    theme: initial.colorTheme,
    glow: initial.ambientGlow,
    fractureEnabled: initial.crystallineFracture,
  });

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
    clock3d.layoutToCamera();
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
      intensity: state.nebulaIntensity,
      glow: state.ambientGlow,
    });
    particles = createParticleSystem(scene, {
      particleScale: nextProfile.particleScale,
      theme: state.colorTheme,
      shootingStarsEnabled: state.shootingStarsEnabled,
      dustIntensity: state.dustIntensity,
      meteorIntensity: state.meteorIntensity,
      glow: state.ambientGlow,
    });
    resize();
  }

  function update(dt, state) {
    const speed = state.animationSpeed;
    // Background cosmos & camera remain calm and unaffected by mouse hover;
    // ONLY the real 3D cylindrical CAD clock responds to cursor tilt!
    starfield.update(dt, speed);
    nebula.update(dt, speed);
    particles.update(dt, speed);
    clock3d.update(dt, {
      animationSpeed: speed,
      mouseParallaxEnabled: state.mouseParallaxEnabled,
      parallaxStrength: state.parallaxStrength,
    });
    renderer.render(scene, camera);
  }

  resize();

  return {
    camera,
    clock3d,
    resize,
    rebuildForQuality,
    update,
    setTheme(theme) {
      starfield.setTheme(theme);
      nebula.setTheme(theme);
      particles.setTheme(theme);
      clock3d.setTheme(theme);
    },
    setGlow(glow) {
      starfield.setGlow(glow);
      nebula.setGlow(glow);
      particles.setGlow(glow);
      clock3d.setGlow(glow);
    },
    setNebulaEnabled(enabled) {
      nebula.setEnabled(enabled);
    },
    setNebulaIntensity(value) {
      nebula.setIntensity(value);
    },
    setDustIntensity(value) {
      particles.setDustIntensity(value);
    },
    setMeteorIntensity(value) {
      particles.setMeteorIntensity(value);
    },
    setShootingStarsEnabled(enabled) {
      particles.setShootingStarsEnabled(enabled);
    },
    setFractureEnabled(enabled) {
      clock3d.setFractureEnabled(enabled);
    },
    dispose() {
      starfield.dispose();
      nebula.dispose();
      particles.dispose();
      clock3d.dispose();
      renderer.dispose();
    },
  };
}

function bootstrap() {
  const settings = createSettingsStore();
  const canvas = document.getElementById('cosmos-canvas');
  const visualizerCanvas = document.getElementById('audio-visualizer-canvas');
  const svg = document.getElementById('astrolabe-svg');

  if (!canvas || !svg) {
    throw new Error('ASTRAEUM root layers missing from DOM.');
  }

  svg.replaceChildren();

  // Build stationary SVG celestial sky (constellations, sweeping arcs, Moon medallion, Sidereal compass)
  const ringRegistry = createOrbitalRingRegistry(ASTROLABE_CENTER.cx, ASTROLABE_CENTER.cy);
  const constellations = createConstellationLayer(svg);
  const astrolabe = buildAstrolabe(svg, ringRegistry, {
    crystallineFracture: settings.get().crystallineFracture,
    use3DClock: true,
  });
  const moon = createMoonInstrument(svg, { cx: 415, cy: 345, radius: 78, theme: settings.get().colorTheme });
  const compass = createCompassInstrument(svg, { cx: 2225, cy: 675, radius: 64 });

  // Build WebGL 3D atmospheric stage + Build123d 3D cylindrical astrolabe
  const cosmos = createCosmosStage(canvas, settings);
  const audioVisualizer = visualizerCanvas
    ? createAudioVisualizer(visualizerCanvas, {
        theme: settings.get().colorTheme,
        glow: settings.get().ambientGlow,
        intensity: settings.get().audioIntensity,
      })
    : null;
  const ambientGlow = createAmbientGlowController({
    svg,
    moonDiscElement: moon.discElement,
    compassDiscElement: compass.discElement,
  });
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

    // Drive real 3D CAD horological clock hands
    cosmos.clock3d.setClockAngles(clock);

    const lunar = moon.update(clock.julianDate);
    const ephemeris = computeAstronomicalSnapshot(clock.julianDate, lunar);

    constellations.update(ephemeris.gmstDeg);
    compass.setSidereal(ephemeris.gmstDeg, ephemeris.gmstString);
    dashboard.update({ clock, lunar, ephemeris });
  }

  syncAstronomicalState();

  loop.subscribe((dt) => {
    const state = settings.get();
    syncAstronomicalState();
    constellations.animate(dt, state.animationSpeed, state.ambientGlow);
    if (audioVisualizer) {
      audioVisualizer.update(dt, state.animationSpeed);
      cosmos.clock3d.setAudioBass(audioVisualizer.getBassEnergy());
    }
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
      moon.setTheme(state.colorTheme);
      if (audioVisualizer) audioVisualizer.setTheme(state.colorTheme);
    }
    if (changed.includes('ambientGlow')) {
      cosmos.setGlow(state.ambientGlow);
      if (audioVisualizer) audioVisualizer.setGlow(state.ambientGlow);
    }
    if (changed.includes('nebulaEnabled')) {
      cosmos.setNebulaEnabled(state.nebulaEnabled);
    }
    if (changed.includes('nebulaIntensity')) {
      cosmos.setNebulaIntensity(state.nebulaIntensity);
    }
    if (changed.includes('dustIntensity')) {
      cosmos.setDustIntensity(state.dustIntensity);
    }
    if (changed.includes('meteorIntensity')) {
      cosmos.setMeteorIntensity(state.meteorIntensity);
    }
    if (changed.includes('shootingStarsEnabled')) {
      cosmos.setShootingStarsEnabled(state.shootingStarsEnabled);
    }
    if (changed.includes('audioIntensity') && audioVisualizer) {
      audioVisualizer.setIntensity(state.audioIntensity);
      if (state.audioIntensity <= 0.001) {
        cosmos.clock3d.setAudioBass(0);
      }
    }
    if (changed.includes('clockFormat24h')) {
      syncAstronomicalState();
    }
    if (changed.includes('crystallineFracture')) {
      cosmos.setFractureEnabled(state.crystallineFracture);
    }
    if (changed.includes('observerLat') || changed.includes('observerLon')) {
      constellations.setLocation(state.observerLat, state.observerLon);
    }
  });

  window.addEventListener('resize', () => {
    cosmos.resize();
    if (audioVisualizer) audioVisualizer.resize(computeEffectiveDpr(settings.get().visualQuality));
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      loop.pause();
    } else {
      loop.resume();
    }
  });

  bindWallpaperEngine({ settings, loop });
  loop.start();

  if (import.meta.env.DEV) {
    window.__astraeumDev = {
      settings,
      loop,
      astrolabe,
      constellations,
      moon,
      compass,
      cosmos,
      audioVisualizer,
      dashboard,
      interactions,
      setTheme: (colorTheme) => settings.update({ colorTheme }),
      setMode: (mode) => dashboard.setMode(mode),
    };
  }
}

bootstrap();
