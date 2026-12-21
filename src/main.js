import * as THREE from 'three';
import './styles/main.css';
import './styles/astrolabe.css';
import './styles/interface.css';
import { createSettingsStore } from './core/settings.js';
import { getClockHandAngles, getClockSnapshot } from './core/clock.js';
import { createAnimationLoop } from './core/animation.js';
import { computeEffectiveDpr, createBatteryMonitor, detectRecommendedQuality, getQualityProfile } from './core/performance.js';
import { createObserverLocationManager } from './astronomy/observer-location.js';
import { createObservatoryEngine } from './astronomy/observatory-engine.js';
import { createIssTracker } from './astronomy/satellite-passes.js';
import { loadAstronomicalCatalogs } from './astronomy/catalog-loader.js';
import { computeAstronomicalJumpTime, formatDateTimeInZone, formatUtcTime, makeObserver, normalizeDeg } from './astronomy/astronomy-core.js';
import { STAGE_H, STAGE_W, projectHorizontalToStage } from './astronomy/sky-projection.js';
import { buildAstrolabe } from './celestial/astrolabe.js';
import { createClock3D } from './celestial/clock-3d.js';
import { createMoonInstrument } from './celestial/moon-phase.js';
import { createCompassInstrument } from './celestial/compass.js';
import { createCelestialSkyLayer } from './celestial/celestial-sky.js';
import { createStarfield } from './celestial/starfield.js';
import { createNebulaSystem } from './effects/nebula.js';
import { createParticleSystem } from './effects/particles.js';
import { createAmbientGlowController } from './effects/glow.js';
import { createAudioVisualizer } from './effects/audio-visualizer.js';
import { createLyricsController } from './effects/lyrics.js';
import { createEnvironmentController } from './effects/environment.js';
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
  const detectedQuality = detectRecommendedQuality(renderer.getContext());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 100);
  camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, 0);

  let starfield = createStarfield(scene, {
    maxStars: profile.maxCatalogStars,
    theme: initial.colorTheme,
    glow: initial.ambientGlow,
    camera,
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

  const clock3d = createClock3D(scene, renderer, camera, {
    theme: initial.colorTheme,
    glow: initial.ambientGlow,
    fractureEnabled: initial.crystallineFracture,
    shadowsEnabled: profile.shadowsEnabled,
    astroClockSync: initial.astroClockSync,
    showAstroClockRings: initial.showAstroClockRings,
  });

  function resize(effectiveQuality = settingsStore.get().visualQuality) {
    const width = window.innerWidth;
    const height = Math.max(1, window.innerHeight);
    const dpr = computeEffectiveDpr(effectiveQuality);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    starfield.setPixelRatio(dpr);
    starfield.invalidateProjection();
    particles.setPixelRatio(dpr);
    clock3d.setPixelRatio(dpr);
    clock3d.layoutToCamera();

    // Adapt particle world bounds to actual camera frustum (supports 21:9 & 32:9 multi-monitor)
    const frustumH = 2 * 14 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const frustumW = frustumH * camera.aspect;
    particles.setBounds(frustumW * 0.52, frustumH * 0.52);

    renderer.render(scene, camera);
  }

  function applyQualityProfile(quality) {
    const state = settingsStore.get();
    const nextProfile = getQualityProfile(quality);

    starfield.setMaxStars(nextProfile.maxCatalogStars);
    clock3d.setShadowsEnabled(nextProfile.shadowsEnabled);

    nebula.dispose();
    particles.dispose();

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
    resize(quality);
  }

  function update(dt, state) {
    const speed = state.animationSpeed;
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

  resize(initial.visualQuality);

  return {
    camera,
    clock3d,
    starfield,
    getParticles: () => particles,
    resize,
    applyQualityProfile,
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
    detectedQuality,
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

  // Core Astronomy & Observer Location Engines
  const initialState = settings.get();
  const locationManager = createObserverLocationManager({
    name: initialState.observerName,
    lat: initialState.observerLat,
    lon: initialState.observerLon,
    elevationM: initialState.observerElevation,
    timeZone: initialState.observerTimezone,
  });
  const observatoryEngine = createObservatoryEngine(locationManager);
  const issTracker = createIssTracker({
    onLoaded() {
      syncAstronomicalState(true);
    },
  });
  issTracker.setEnabled(initialState.enableIss);
  const environment = createEnvironmentController();

  // Unified Sky View Camera (Observatory horizon panorama vs. Planetarium interactive dome)
  const skyView = {
    mode: 'panorama',
    centerAzDeg: locationManager.getActive().lat < 0 ? 0 : 180,
    centerAltDeg: 38,
    zoom: 1.0,
    fullView: false,
  };

  let dashboard = null;
  let celestialSky = null;
  let audioVisualizer = null;
  let cosmos = null;
  let moon = null;
  let compass = null;
  let activeQuality = initialState.visualQuality;
  let onBatteryNow = false;
  let lastActivityMs = performance.now();
  let lastSyncSec = -1;
  let lastSimWallMs = 0;
  let timeRate = 1;
  const TIME_RATES = [1, 60, 3600, 86400];
  let cachedBrightStars = null;
  let catalogNamedStars = [];

  // Build SVG Layers: Real Sky (88 Constellations, Reference Lines, Planets, Stars) + Arcs + Medallions
  celestialSky = createCelestialSkyLayer(svg, {
    onHover(payload) {
      if (dashboard) dashboard.showTooltip(payload);
    },
    onSelect(payload) {
      if (dashboard) dashboard.renderInspector(payload);
    },
  });

  const astrolabe = buildAstrolabe(svg);
  moon = createMoonInstrument(svg, { cx: 415, cy: 345, radius: 78, theme: initialState.colorTheme });
  compass = createCompassInstrument(svg, { cx: 2225, cy: 675, radius: 64 });

  // Build WebGL 3D Stage & Optimized Audio Visualizer
  cosmos = createCosmosStage(canvas, settings);
  if (cosmos.detectedQuality !== 'high' && settings.get().visualQuality === 'high') {
    settings.update({ visualQuality: cosmos.detectedQuality });
  }
  audioVisualizer = visualizerCanvas
    ? createAudioVisualizer(visualizerCanvas, {
        theme: initialState.colorTheme,
        glow: initialState.ambientGlow,
        intensity: initialState.audioIntensity,
        bassResponse: initialState.audioBassResponse,
        haloResponse: initialState.audioHaloResponse,
        initialDpr: computeEffectiveDpr(initialState.visualQuality),
      })
    : null;

  const ambientGlow = createAmbientGlowController({
    svg,
    moonDiscElement: moon.discElement,
    compassDiscElement: compass.discElement,
  });
  const lyrics = createLyricsController(document.getElementById('lyric-line'), {
    enabled: initialState.showLyrics,
  });

  function recomputeEffectivePowerState() {
    const st = settings.get();
    const batteryReduced = st.batterySaverMode && onBatteryNow;
    const nextQuality = batteryReduced && (st.visualQuality === 'high' || st.visualQuality === 'balanced' || st.visualQuality === 'medium')
      ? 'low'
      : st.visualQuality;

    if (nextQuality !== activeQuality) {
      activeQuality = nextQuality;
      cosmos.applyQualityProfile(activeQuality);
      if (audioVisualizer) audioVisualizer.resize(computeEffectiveDpr(activeQuality));
    }

    const idleNow = st.adaptiveFps && performance.now() - lastActivityMs > 30000;
    let targetFps = st.fpsLimit;
    if (activeQuality === 'minimal') targetFps = Math.min(targetFps, 15);
    else if (batteryReduced) targetFps = Math.min(targetFps, 30);
    else if (idleNow) targetFps = Math.min(targetFps, st.idleFpsLimit);
    loop.setFpsLimit(targetFps);
  }

  function refreshSkyProjection(snapshot, force = false, envState = null) {
    const st = settings.get();
    const isPlanetarium = dashboard && dashboard.getMode() === 'planetarium';
    skyView.fullView = Boolean(isPlanetarium && st.planetariumFullView);
    if (audioVisualizer) {
      audioVisualizer.setSuppressed(skyView.fullView);
    }
    const env = envState || environment.apply(snapshot.solar.altDeg, {
      enabled: st.dynamicDayNight,
      isPlanetarium,
      bortleClass: st.bortleClass,
    });
    const projectedBright = cosmos.starfield.projectSky(snapshot.matrices.eqjToHor, skyView, {
      force,
      camera: cosmos.camera,
      clockCleared: isPlanetarium,
      magLimit: env.magLimit,
    });
    cosmos.starfield.projectMilkyWay(snapshot.matrices.galToHor, skyView, {
      visible: st.showMilkyWay,
      opacity: env.milkyWayOpacity,
      force,
      camera: cosmos.camera,
      clockCleared: isPlanetarium,
    });
    if (projectedBright !== null) {
      cachedBrightStars = projectedBright;
    }
    // Project active meteor shower radiant to WebGL world space so shooting stars emanate from its real sky position
    const bestShower = (snapshot.activeShowers || []).find((s) => s.radiantAltDeg > 5);
    let radiantWorld = null;
    if (bestShower) {
      const rpt = projectHorizontalToStage(bestShower.radiantAltDeg, bestShower.radiantAzDeg, skyView);
      if (rpt.inFront && rpt.x > -240 && rpt.x < STAGE_W + 240 && rpt.y > -240 && rpt.y < STAGE_H + 240) {
        const dist = cosmos.camera.position.z - (-3.8);
        const visH = 2 * Math.tan((cosmos.camera.fov * Math.PI) / 360) * dist;
        const visW = visH * cosmos.camera.aspect;
        const stageAspect = STAGE_W / STAGE_H;
        const stageW = cosmos.camera.aspect >= stageAspect ? visH * stageAspect : visW;
        const stageH = cosmos.camera.aspect >= stageAspect ? visH : visW / stageAspect;
        radiantWorld = {
          x: (rpt.x / STAGE_W - 0.5) * stageW,
          y: (0.5 - rpt.y / STAGE_H) * stageH,
        };
      }
    }
    cosmos.getParticles().setShowerRadiant(radiantWorld);

    celestialSky.update(snapshot, skyView, st, cachedBrightStars, { force, magLimit: env.magLimit });
  }

  dashboard = createDashboardController({
    settingsStore: settings,
    locationManager,
    onModeChange(mode) {
      const isPlanetarium = mode === 'planetarium';
      cosmos.clock3d.setTargetVisibility(!isPlanetarium);
      if (isPlanetarium) {
        skyView.mode = 'dome';
        skyView.centerAltDeg = 90;
        skyView.centerAzDeg = locationManager.getActive().lat < 0 ? 0 : 180;
        skyView.zoom = 1.0;
      } else {
        skyView.mode = 'panorama';
        skyView.centerAltDeg = 38;
        skyView.centerAzDeg = locationManager.getActive().lat < 0 ? 0 : 180;
        skyView.zoom = 1.0;
      }
      if (audioVisualizer) {
        audioVisualizer.setMode(isPlanetarium ? 'dome' : 'ecliptic', skyView.zoom);
      }
      const snap = observatoryEngine.getSnapshot({ force: true, use24h: settings.get().clockFormat24h });
      refreshSkyProjection(snap, true);
    },
    onPlanetariumView({ preset, zoomDelta }) {
      if (preset === 'zenith') {
        skyView.centerAltDeg = 90;
        skyView.centerAzDeg = locationManager.getActive().lat < 0 ? 0 : 180;
      } else if (preset === 'N') {
        skyView.centerAltDeg = 28;
        skyView.centerAzDeg = 0;
      } else if (preset === 'E') {
        skyView.centerAltDeg = 28;
        skyView.centerAzDeg = 90;
      } else if (preset === 'S') {
        skyView.centerAltDeg = 28;
        skyView.centerAzDeg = 180;
      } else if (preset === 'W') {
        skyView.centerAltDeg = 28;
        skyView.centerAzDeg = 270;
      }
      if (zoomDelta) {
        skyView.zoom = Math.max(0.65, Math.min(2.6, skyView.zoom + zoomDelta));
      }
      if (audioVisualizer && dashboard.getMode() === 'planetarium') {
        audioVisualizer.setMode('dome', skyView.zoom);
      }
      const snap = observatoryEngine.getSnapshot({ use24h: settings.get().clockFormat24h });
      refreshSkyProjection(snap, true);
    },
    onCloseInspector() {
      celestialSky.clearSelection();
    },
    onTimeAction({ stepMs, jumpToMs, jumpPreset, resetLive, cycleSpeed }) {
      if (resetLive) {
        timeRate = 1;
        observatoryEngine.setTimeOffsetMs(0);
      } else if (jumpPreset) {
        const observer = makeObserver(locationManager.getActive());
        const targetDate = computeAstronomicalJumpTime(jumpPreset, observatoryEngine.getNowDate(), observer);
        if (targetDate) {
          timeRate = 1;
          observatoryEngine.setTimeOffsetMs(targetDate.getTime() - Date.now());
        }
      } else if (Number.isFinite(jumpToMs)) {
        timeRate = 1;
        observatoryEngine.setTimeOffsetMs(jumpToMs - Date.now());
      } else if (Number.isFinite(stepMs)) {
        observatoryEngine.setTimeOffsetMs(observatoryEngine.getTimeOffsetMs() + stepMs);
      } else if (cycleSpeed) {
        const idx = TIME_RATES.indexOf(timeRate);
        timeRate = TIME_RATES[(idx + 1) % TIME_RATES.length];
      }
      syncAstronomicalState(true);
    },
    onSkySearch(query) {
      const snap = observatoryEngine.getSnapshot({ use24h: settings.get().clockFormat24h });
      const res = celestialSky.searchObject(query, snap, catalogNamedStars);
      if (!res.found) return res;
      if (res.altDeg < 0 && !settings.get().planetariumFullView) {
        settings.update({ planetariumFullView: true });
      }
      skyView.centerAzDeg = res.azDeg;
      skyView.centerAltDeg = res.altDeg < 0 ? 90 : Math.max(12, Math.min(90, res.altDeg));
      refreshSkyProjection(snap, true);
      return res;
    },
  });

  const interactions = createInteractionController({
    astrolabe,
    moon,
    compass,
    dashboard,
    onUserActivity() {
      lastActivityMs = performance.now();
    },
    onPlanetariumDrag(dx, dy) {
      if (skyView.centerAltDeg >= 89.5 && Math.abs(dy) > 2) {
        skyView.centerAltDeg = 60;
      }
      skyView.centerAzDeg = normalizeDeg(skyView.centerAzDeg - dx * 0.18 / skyView.zoom);
      skyView.centerAltDeg = Math.max(5, Math.min(90, skyView.centerAltDeg + dy * 0.16 / skyView.zoom));
      const snap = observatoryEngine.getSnapshot({ use24h: settings.get().clockFormat24h });
      refreshSkyProjection(snap, true);
    },
  });

  const loop = createAnimationLoop({
    fpsLimit: initialState.fpsLimit,
    onPauseChange(paused) {
      if (audioVisualizer) audioVisualizer.setPaused(paused);
    },
  });

  function syncAstronomicalState(force = false) {
    const st = settings.get();
    const nowDate = observatoryEngine.getNowDate();
    const tz = st.useObserverTimezone ? locationManager.getActive().timeZone : null;

    // 60 Hz: Lightweight analog 3D horological clock hands (zero Intl/string allocations)
    cosmos.clock3d.setClockAngles(getClockHandAngles(nowDate, tz));

    // 1 Hz in real-time; ~15 Hz when fast-forwarding so sky/planets/clock animate smoothly
    const secStamp = Math.floor(nowDate.getTime() / 1000);
    const wallNow = performance.now();
    const isSim = Math.abs(observatoryEngine.getTimeOffsetMs()) > 1000 || timeRate > 1;
    if (!force) {
      if (timeRate > 1) {
        if (wallNow - lastSimWallMs < 66) return;
      } else if (secStamp === lastSyncSec) {
        return;
      }
    }
    lastSyncSec = secStamp;
    lastSimWallMs = wallNow;

    const clock = getClockSnapshot(nowDate, st.clockFormat24h, tz, st.language);

    const snapshot = observatoryEngine.getSnapshot({
      force: force || timeRate > 1,
      use24h: st.clockFormat24h,
      nowDate,
      fastForward: timeRate > 1,
    });
    const issObs = st.enableIss ? makeObserver(snapshot.location) : null;
    snapshot.iss = issObs ? issTracker.getState(nowDate, issObs) : null;
    if (issObs && snapshot.iss && Array.isArray(snapshot.events) && !snapshot.events.some((e) => e.id.startsWith('iss-pass-'))) {
      const nextPass = issTracker.getNextPass(nowDate, issObs);
      if (nextPass) {
        const passDate = nextPass.peakDate;
        const issEvent = {
          id: `iss-pass-${passDate.getTime()}`,
          category: 'satellite',
          name: `ISS Pass (Max Alt ${Math.round(nextPass.maxAltDeg)}°)`,
          date: passDate,
          localTime: formatDateTimeInZone(passDate, snapshot.location.timeZone, st.clockFormat24h),
          utcTime: `${passDate.toISOString().slice(0, 10)} ${formatUtcTime(passDate)}`,
          daysAway: Math.max(0, (passDate.getTime() - nowDate.getTime()) / 86400000),
          significance: 'high',
          description: `International Space Station pass reaching ${Math.round(nextPass.maxAltDeg)}° altitude (slant range ${Math.round(nextPass.rangeKm)} km).`,
          localVisibility: `Visible locally above horizon (Max Alt ${Math.round(nextPass.maxAltDeg)}°)`,
          locallyVisible: true,
        };
        snapshot.events = [issEvent, ...snapshot.events].sort((a, b) => a.date - b.date);
      }
    }

    moon.update(snapshot.lunar);
    compass.setSidereal(snapshot.time.lmstDeg, snapshot.time.lmstString, 'LMST');
    cosmos.clock3d.setAstronomicalState({
      gmstDeg: snapshot.time.gmstDeg,
      lmstDeg: snapshot.time.lmstDeg,
      solarEclipticLonDeg: snapshot.solar.eclipticLonDeg,
      lunarPhaseAngleDeg: snapshot.lunar.phaseAngleDeg,
      lunarIllumination: snapshot.lunar.illumination,
      eclipseState: snapshot.eclipseState,
    });

    // Dynamic solar-altitude & Bortle light-pollution environment
    const isPlanetarium = dashboard.getMode() === 'planetarium';
    const env = environment.apply(snapshot.solar.altDeg, {
      enabled: st.dynamicDayNight,
      isPlanetarium,
      bortleClass: st.bortleClass,
    });
    cosmos.starfield.setSkyVisibility(env.starVisibility);
    celestialSky.setSkyOpacity(env.skyOpacity);

    // Boost meteor activity gently when a real annual meteor shower radiant is above local horizon
    const bestShower = (snapshot.activeShowers || []).find((s) => s.radiantAltDeg > 5);
    cosmos.getParticles().setActiveShowerBoost(bestShower ? 1 + bestShower.activityFactor * 1.1 : 1.0);

    refreshSkyProjection(snapshot, force, env);
    dashboard.update({
      clock,
      lunar: snapshot.lunar,
      ephemeris: snapshot.ephemeris,
      snapshot,
    });
    dashboard.updateTimeTravelUi({
      isSimulated: isSim,
      speedRate: timeRate,
      simDate: nowDate,
      timeZone: snapshot.location.timeZone,
    });

    recomputeEffectivePowerState();
  }

  // Load real Hipparcos star catalog (4,105 stars) & all 88 IAU constellations offline
  loadAstronomicalCatalogs(observatoryEngine.getSnapshot({ force: true }).time.julianYearsSinceJ2000)
    .then(({ stars, constellations }) => {
      catalogNamedStars = stars.filter((s) => s.name || s.bf);
      cosmos.starfield.setCatalog(stars);
      celestialSky.setConstellationsCatalog(constellations);
      syncAstronomicalState(true);
    })
    .catch((err) => {
      console.error('Failed to load offline astronomical catalogs:', err);
    });

  // React instantly to Observer Location switches (presets, saved sites, manual edits, auto-detect)
  locationManager.subscribe((activeLoc) => {
    if (dashboard.getMode() !== 'planetarium') {
      skyView.centerAzDeg = activeLoc.lat < 0 ? 0 : 180;
    }
    syncAstronomicalState(true);
  });

  syncAstronomicalState(true);

  loop.subscribe((dt) => {
    const state = settings.get();
    if (timeRate > 1) {
      observatoryEngine.setTimeOffsetMs(observatoryEngine.getTimeOffsetMs() + dt * (timeRate - 1) * 1000);
    }
    syncAstronomicalState(false);
    celestialSky.animate(dt, state.animationSpeed, state.ambientGlow);
    if (audioVisualizer) {
      audioVisualizer.update(dt, state.animationSpeed);
      cosmos.clock3d.setAudioBass(audioVisualizer.getBassEnergy());
    }
    ambientGlow.update(dt, state.animationSpeed, state.ambientGlow);
    lyrics.update();
    cosmos.update(dt, state);
  });

  settings.subscribe((state, changed) => {
    if (changed.includes('fpsLimit') || changed.includes('adaptiveFps') || changed.includes('batterySaverMode') || changed.includes('visualQuality')) {
      recomputeEffectivePowerState();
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
    if (changed.includes('nebulaEnabled')) cosmos.setNebulaEnabled(state.nebulaEnabled);
    if (changed.includes('nebulaIntensity')) cosmos.setNebulaIntensity(state.nebulaIntensity);
    if (changed.includes('dustIntensity')) cosmos.setDustIntensity(state.dustIntensity);
    if (changed.includes('meteorIntensity')) cosmos.setMeteorIntensity(state.meteorIntensity);
    if (changed.includes('shootingStarsEnabled')) cosmos.setShootingStarsEnabled(state.shootingStarsEnabled);
    if (changed.includes('audioIntensity') && audioVisualizer) {
      audioVisualizer.setIntensity(state.audioIntensity);
      if (state.audioIntensity <= 0.001) cosmos.clock3d.setAudioBass(0);
    }
    if (changed.includes('audioBassResponse') && audioVisualizer) {
      audioVisualizer.setBassResponse(state.audioBassResponse);
    }
    if (changed.includes('audioHaloResponse') && audioVisualizer) {
      audioVisualizer.setHaloResponse(state.audioHaloResponse);
    }
    if (changed.includes('showLyrics')) {
      lyrics.setEnabled(state.showLyrics);
    }
    if (changed.includes('crystallineFracture')) {
      cosmos.setFractureEnabled(state.crystallineFracture);
    }
    if (changed.includes('astroClockSync')) {
      cosmos.clock3d.setAstroClockSync(state.astroClockSync);
    }
    if (changed.includes('showAstroClockRings')) {
      cosmos.clock3d.setAstroClockRingsVisible(state.showAstroClockRings);
    }
    if (changed.includes('observerPreset') && state.observerPreset !== 'custom') {
      locationManager.selectPreset(state.observerPreset);
    } else if (
      (changed.includes('observerPreset') && state.observerPreset === 'custom')
      || (state.observerPreset === 'custom'
        && (changed.includes('observerLat') || changed.includes('observerLon') || changed.includes('observerElevation')))
    ) {
      locationManager.setManual({
        lat: state.observerLat,
        lon: state.observerLon,
        elevationM: state.observerElevation,
      });
    }
    if (changed.includes('enableIss')) {
      issTracker.setEnabled(state.enableIss);
      syncAstronomicalState(true);
    }
    const skyKeys = [
      'language', 'clockFormat24h', 'dynamicDayNight', 'useObserverTimezone',
      'showConstellations', 'showConstellationLabels', 'showStarLabels',
      'showPlanets', 'showPlanetLabels', 'showCelestialEquator',
      'showEcliptic', 'showGalacticPlane', 'showCelestialPoles',
      'showMeridian', 'showHorizon', 'showZenithNadir', 'showAltAzGrid',
      'showDeepSky', 'tonightsBestDsoOnly', 'showMilkyWay', 'showStarTrails', 'planetariumFullView', 'bortleClass',
    ];
    if (changed.some((k) => skyKeys.includes(k))) {
      syncAstronomicalState(true);
    }
  });

  // Battery-aware laptop power management
  const batteryMonitor = createBatteryMonitor(({ onBattery }) => {
    onBatteryNow = onBattery;
    recomputeEffectivePowerState();
  });

  let resizeRafId = 0;
  window.addEventListener('resize', () => {
    if (resizeRafId) return;
    resizeRafId = requestAnimationFrame(() => {
      resizeRafId = 0;
      cosmos.resize(activeQuality);
      if (audioVisualizer) audioVisualizer.resize(computeEffectiveDpr(activeQuality));
      const snap = observatoryEngine.getSnapshot({ use24h: settings.get().clockFormat24h });
      refreshSkyProjection(snap, true);
    });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      loop.pause('hidden');
    } else {
      loop.resume('hidden');
    }
  });

  bindWallpaperEngine({ settings, loop });
  loop.start();

  if (import.meta.env.DEV) {
    window.__astraeumDev = {
      settings,
      loop,
      locationManager,
      observatoryEngine,
      astrolabe,
      celestialSky,
      moon,
      compass,
      cosmos,
      audioVisualizer,
      dashboard,
      interactions,
      batteryMonitor,
      setTheme: (colorTheme) => settings.update({ colorTheme }),
      setMode: (mode) => dashboard.setMode(mode),
    };
  }
}

bootstrap();
