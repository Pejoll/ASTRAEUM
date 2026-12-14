export const DEFAULT_SETTINGS = Object.freeze({
  animationSpeed: 1.0,
  visualQuality: 'high', // 'low' | 'medium' | 'high'
  fpsLimit: 60,          // 30 | 60
  colorTheme: 'violet',  // 'violet' | 'sapphire' | 'obsidian' | 'gilded'
  nebulaEnabled: true,
  nebulaIntensity: 1.0,  // 0.0 .. 2.0
  dustIntensity: 1.0,    // 0.0 .. 2.0
  shootingStarsEnabled: true,
  meteorIntensity: 1.0,  // 0.0 .. 5.0
  mouseParallaxEnabled: true,
  parallaxStrength: 1.0, // 0.0 .. 2.0
  ambientGlow: 1.0,      // 0.0 .. 1.5
  dashboardVisible: true,
  clockFormat24h: true,
  crystallineFracture: true,
  audioIntensity: 1.0,    // 0.0 .. 2.0
  observerLat: 3.139,     // Kuala Lumpur, Malaysia default
  observerLon: 101.6869,
});

const VALID_THEMES = new Set(['violet', 'sapphire', 'obsidian', 'gilded']);
const VALID_QUALITIES = new Set(['low', 'medium', 'high']);

export function createSettingsStore(initial = {}) {
  let state = { ...DEFAULT_SETTINGS, ...initial };
  const listeners = new Set();

  function applyDomAttributes(next) {
    const root = document.documentElement;
    root.dataset.theme = next.colorTheme;
    root.style.setProperty('--glow-intensity', String(next.ambientGlow));

    const container = document.getElementById('astraeum-root');
    if (container) {
      container.classList.toggle('dashboard-hidden', !next.dashboardVisible);
    }
  }

  function sanitizePatch(patch) {
    const clean = {};

    if (typeof patch.animationSpeed === 'number' && Number.isFinite(patch.animationSpeed)) {
      clean.animationSpeed = Math.max(0, Math.min(3, patch.animationSpeed));
    }
    if (VALID_QUALITIES.has(patch.visualQuality)) {
      clean.visualQuality = patch.visualQuality;
    }
    if (typeof patch.fpsLimit === 'number' && Number.isFinite(patch.fpsLimit)) {
      clean.fpsLimit = Math.max(15, Math.min(120, Math.round(patch.fpsLimit)));
    }
    if (VALID_THEMES.has(patch.colorTheme)) {
      clean.colorTheme = patch.colorTheme;
    }
    if (typeof patch.nebulaEnabled === 'boolean') {
      clean.nebulaEnabled = patch.nebulaEnabled;
    }
    if (typeof patch.nebulaIntensity === 'number' && Number.isFinite(patch.nebulaIntensity)) {
      clean.nebulaIntensity = Math.max(0, Math.min(2, patch.nebulaIntensity));
    }
    if (typeof patch.dustIntensity === 'number' && Number.isFinite(patch.dustIntensity)) {
      clean.dustIntensity = Math.max(0, Math.min(2, patch.dustIntensity));
    }
    if (typeof patch.shootingStarsEnabled === 'boolean') {
      clean.shootingStarsEnabled = patch.shootingStarsEnabled;
    }
    if (typeof patch.meteorIntensity === 'number' && Number.isFinite(patch.meteorIntensity)) {
      clean.meteorIntensity = Math.max(0, Math.min(5, patch.meteorIntensity));
    }
    if (typeof patch.mouseParallaxEnabled === 'boolean') {
      clean.mouseParallaxEnabled = patch.mouseParallaxEnabled;
    }
    if (typeof patch.parallaxStrength === 'number' && Number.isFinite(patch.parallaxStrength)) {
      clean.parallaxStrength = Math.max(0, Math.min(2, patch.parallaxStrength));
    }
    if (typeof patch.ambientGlow === 'number' && Number.isFinite(patch.ambientGlow)) {
      clean.ambientGlow = Math.max(0, Math.min(1.5, patch.ambientGlow));
    }
    if (typeof patch.dashboardVisible === 'boolean') {
      clean.dashboardVisible = patch.dashboardVisible;
    }
    if (typeof patch.clockFormat24h === 'boolean') {
      clean.clockFormat24h = patch.clockFormat24h;
    }
    if (typeof patch.crystallineFracture === 'boolean') {
      clean.crystallineFracture = patch.crystallineFracture;
    }
    if (typeof patch.audioIntensity === 'number' && Number.isFinite(patch.audioIntensity)) {
      clean.audioIntensity = Math.max(0, Math.min(2, patch.audioIntensity));
    }
    if (typeof patch.observerLat === 'number' && Number.isFinite(patch.observerLat)) {
      clean.observerLat = Math.max(-90, Math.min(90, patch.observerLat));
    }
    if (typeof patch.observerLon === 'number' && Number.isFinite(patch.observerLon)) {
      clean.observerLon = Math.max(-180, Math.min(180, patch.observerLon));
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
