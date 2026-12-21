import { VALID_THEMES } from './themes.js';
import { VALID_LANGUAGES } from './i18n.js';

export const DEFAULT_SETTINGS = Object.freeze({
  language: 'en',              // 'en' | 'ms'
  lookPreset: 'custom',        // 'custom' | 'calm' | 'full' | 'laptop'
  textScale: 1.0,              // 0.8 .. 1.4
  enableIss: false,            // Opt-in online ISS TLE pass tracking (strictly offline by default)
  showLyrics: true,            // Synced one-line music lyrics via WE Media API + LRCLIB
  animationSpeed: 1.0,
  visualQuality: 'high',       // 'minimal' | 'low' | 'balanced' | 'medium' | 'high'
  fpsLimit: 60,                // 15 | 30 | 60
  idleFpsLimit: 30,            // Adaptive idle FPS target
  adaptiveFps: true,           // Drop to idleFpsLimit after 30s of pointer inactivity
  batterySaverMode: true,      // Auto-step down quality/FPS on laptop battery
  colorTheme: 'violet',        // 'violet' | 'sapphire' | 'obsidian' | 'gilded'
  nebulaEnabled: true,
  nebulaIntensity: 1.0,        // 0.0 .. 2.0
  dustIntensity: 1.0,          // 0.0 .. 2.0
  shootingStarsEnabled: true,
  meteorIntensity: 1.0,        // 0.0 .. 5.0
  mouseParallaxEnabled: true,
  parallaxStrength: 1.0,       // 0.0 .. 2.0
  ambientGlow: 1.0,            // 0.0 .. 1.5
  dashboardVisible: true,
  clockFormat24h: true,
  crystallineFracture: true,
  audioIntensity: 1.0,         // 0.0 .. 2.0
  audioBassResponse: 1.0,      // 0.0 .. 2.0 (independent bass response)
  audioHaloResponse: 1.0,      // 0.0 .. 2.0 (independent 3D clock halo breath)
  // Observer location defaults (Sungai Petani, Kedah, Malaysia)
  observerPreset: 'sungai-petani',
  observerName: 'Sungai Petani, Kedah',
  observerLat: 5.647,
  observerLon: 100.4877,
  observerElevation: 25,
  observerTimezone: 'Asia/Kuala_Lumpur',
  useObserverTimezone: false,  // Show OS local time by default; opt-in to observer's zone
  // Celestial sky & reference layers
  showConstellations: true,
  showConstellationLabels: true,
  showStarLabels: true,
  showPlanets: true,
  showPlanetLabels: true,
  showCelestialEquator: false,
  showEcliptic: true,
  showGalacticPlane: false,
  showCelestialPoles: false,
  showMeridian: false,
  showHorizon: true,
  showZenithNadir: false,
  showAltAzGrid: false,
  showDeepSky: true,
  tonightsBestDsoOnly: false,
  showMilkyWay: true,
  showStarTrails: false,
  planetariumFullView: false,
  bortleClass: 4,              // 1 (Dark Sky) .. 9 (Inner City)
  // Astronomical clock & immersion controls
  astroClockSync: true,        // Synchronize mechanical rings & tourbillon to real astronomy
  showAstroClockRings: true,   // Show live sidereal/solar/lunar mechanical ring markers
  dynamicDayNight: true,       // Subtle solar-altitude atmospheric day/twilight/night lighting
  showEventsPanel: false,
  skyCenterAzDeg: 180,         // Default South-facing panorama (180°); auto-adjusts or user-steered
});

const VALID_QUALITIES = new Set(['minimal', 'low', 'medium', 'balanced', 'high']);

const BOOL_KEYS = [
  'nebulaEnabled',
  'shootingStarsEnabled',
  'mouseParallaxEnabled',
  'dashboardVisible',
  'clockFormat24h',
  'crystallineFracture',
  'adaptiveFps',
  'batterySaverMode',
  'useObserverTimezone',
  'showConstellations',
  'showConstellationLabels',
  'showStarLabels',
  'showPlanets',
  'showPlanetLabels',
  'showCelestialEquator',
  'showEcliptic',
  'showGalacticPlane',
  'showCelestialPoles',
  'showMeridian',
  'showHorizon',
  'showZenithNadir',
  'showAltAzGrid',
  'showDeepSky',
  'tonightsBestDsoOnly',
  'showMilkyWay',
  'showStarTrails',
  'planetariumFullView',
  'astroClockSync',
  'showAstroClockRings',
  'dynamicDayNight',
  'showEventsPanel',
  'enableIss',
  'showLyrics',
];

const CLAMPED_NUMBERS = {
  animationSpeed: [0, 3],
  nebulaIntensity: [0, 2],
  dustIntensity: [0, 2],
  meteorIntensity: [0, 5],
  parallaxStrength: [0, 2],
  ambientGlow: [0, 1.5],
  audioIntensity: [0, 2],
  audioBassResponse: [0, 2],
  audioHaloResponse: [0, 2],
  observerLat: [-89.999, 89.999],
  observerLon: [-180, 180],
  observerElevation: [-500, 12000],
  skyCenterAzDeg: [0, 360],
  bortleClass: [1, 9],
  textScale: [0.8, 1.4],
};

export function createSettingsStore(initial = {}) {
  let state = { ...DEFAULT_SETTINGS, ...initial };
  const listeners = new Set();

  function applyDomAttributes(next) {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dataset.theme = next.colorTheme;
    root.lang = next.language;
    root.style.setProperty('--glow-intensity', String(next.ambientGlow));
    root.style.setProperty('--hud-scale', String(next.textScale));

    const container = document.getElementById('astraeum-root');
    if (container) {
      container.classList.toggle('dashboard-hidden', !next.dashboardVisible);
    }
  }

  function sanitizePatch(patch) {
    const clean = {};

    if (VALID_QUALITIES.has(patch.visualQuality)) {
      clean.visualQuality = patch.visualQuality;
    }
    if (VALID_THEMES.has(patch.colorTheme)) {
      clean.colorTheme = patch.colorTheme;
    }
    if (VALID_LANGUAGES.has(patch.language)) {
      clean.language = patch.language;
    }
    if (typeof patch.lookPreset === 'string' && ['custom', 'calm', 'full', 'laptop'].includes(patch.lookPreset)) {
      clean.lookPreset = patch.lookPreset;
    }
    if (typeof patch.fpsLimit === 'number' && Number.isFinite(patch.fpsLimit)) {
      clean.fpsLimit = Math.max(10, Math.min(240, Math.round(patch.fpsLimit)));
    }
    if (typeof patch.idleFpsLimit === 'number' && Number.isFinite(patch.idleFpsLimit)) {
      clean.idleFpsLimit = Math.max(10, Math.min(60, Math.round(patch.idleFpsLimit)));
    }

    for (const key of BOOL_KEYS) {
      if (typeof patch[key] === 'boolean') {
        clean[key] = patch[key];
      }
    }

    for (const [key, [min, max]] of Object.entries(CLAMPED_NUMBERS)) {
      if (typeof patch[key] === 'number' && Number.isFinite(patch[key])) {
        clean[key] = Math.max(min, Math.min(max, patch[key]));
      }
    }

    if (typeof patch.observerPreset === 'string' && patch.observerPreset.trim()) {
      clean.observerPreset = patch.observerPreset.trim();
    }
    if (typeof patch.observerName === 'string' && patch.observerName.trim()) {
      clean.observerName = patch.observerName.trim();
    }
    if (typeof patch.observerTimezone === 'string' && patch.observerTimezone.trim()) {
      clean.observerTimezone = patch.observerTimezone.trim();
    }

    return clean;
  }

  applyDomAttributes(state);

  return {
    get() {
      return state;
    },
    update(patch) {
      const clean = sanitizePatch(patch);
      const changedKeys = Object.keys(clean).filter((k) => clean[k] !== state[k]);
      if (changedKeys.length === 0) return;

      state = { ...state, ...clean };
      applyDomAttributes(state);
      for (const listener of listeners) {
        listener(state, changedKeys);
      }
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
