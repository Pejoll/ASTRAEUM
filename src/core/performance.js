/**
 * ASTRAEUM — Performance Profiles, Adaptive FPS & Battery-Aware Power Management
 *
 * Supports 4 rendering profiles (high, balanced/medium, low, minimal) plus optional
 * battery-aware automatic downscaling via the Navigator Battery API when available.
 */

const QUALITY_PROFILES = Object.freeze({
  minimal: {
    id: 'minimal',
    maxDpr: 1.0,
    starScale: 0.45,
    maxCatalogStars: 1200,
    particleScale: 0.2,
    nebulaLayers: 1,
    shadowsEnabled: false,
    antialias: false,
    defaultFps: 15,
  },
  low: {
    id: 'low',
    maxDpr: 1.0,
    starScale: 0.6,
    maxCatalogStars: 2000,
    particleScale: 0.45,
    nebulaLayers: 2,
    shadowsEnabled: false,
    antialias: false,
    defaultFps: 30,
  },
  medium: {
    id: 'balanced',
    maxDpr: 1.25,
    starScale: 0.85,
    maxCatalogStars: 3000,
    particleScale: 0.75,
    nebulaLayers: 3,
    shadowsEnabled: true,
    antialias: true,
    defaultFps: 60,
  },
  balanced: {
    id: 'balanced',
    maxDpr: 1.25,
    starScale: 0.85,
    maxCatalogStars: 3000,
    particleScale: 0.75,
    nebulaLayers: 3,
    shadowsEnabled: true,
    antialias: true,
    defaultFps: 60,
  },
  high: {
    id: 'high',
    maxDpr: 1.5,
    starScale: 1.0,
    maxCatalogStars: 4200,
    particleScale: 1.0,
    nebulaLayers: 4,
    shadowsEnabled: true,
    antialias: true,
    defaultFps: 60,
  },
});

export function getQualityProfile(quality = 'high') {
  return QUALITY_PROFILES[quality] || QUALITY_PROFILES.high;
}

export const LOOK_PRESETS = Object.freeze({
  calm: Object.freeze({
    visualQuality: 'balanced',
    nebulaIntensity: 0.65,
    dustIntensity: 0.5,
    meteorIntensity: 0.6,
    audioIntensity: 0.6,
    showConstellations: false,
    showEcliptic: false,
    showHorizon: false,
    ambientGlow: 0.85,
  }),
  full: Object.freeze({
    visualQuality: 'high',
    nebulaIntensity: 1.0,
    dustIntensity: 1.0,
    meteorIntensity: 1.2,
    audioIntensity: 1.0,
    showConstellations: true,
    showPlanets: true,
    showEcliptic: true,
    showHorizon: true,
    showDeepSky: true,
    showMilkyWay: true,
    ambientGlow: 1.05,
  }),
  laptop: Object.freeze({
    visualQuality: 'low',
    fpsLimit: 30,
    adaptiveFps: true,
    batterySaverMode: true,
    nebulaIntensity: 0.5,
    dustIntensity: 0.4,
    meteorIntensity: 0.5,
  }),
});

export function getLookPresetPatch(presetId) {
  return LOOK_PRESETS[presetId] ? { ...LOOK_PRESETS[presetId] } : null;
}

/**
 * First-run GPU heuristic: recommends 'low' on software renderers, 'balanced' on
 * integrated graphics (Intel UHD/HD/Iris, AMD Vega iGPU), and 'high' on discrete GPUs.
 */
export function detectRecommendedQuality(glOrRenderer) {
  let renderer = typeof glOrRenderer === 'string' ? glOrRenderer : '';
  if (!renderer && glOrRenderer && typeof glOrRenderer.getExtension === 'function') {
    try {
      const dbg = glOrRenderer.getExtension('WEBGL_debug_renderer_info');
      if (dbg) renderer = String(glOrRenderer.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    } catch {
      return 'high';
    }
  }
  const r = renderer.toLowerCase();
  if (!r) return 'high';
  if (/swiftshader|llvmpipe|microsoft basic render|software/.test(r)) return 'low';
  if (/intel.*(uhd|hd graphics|iris)|radeon\(tm\) graphics|vega\s*[3-8]\b/.test(r)) return 'balanced';
  return 'high';
}

export function computeEffectiveDpr(quality = 'high') {
  const profile = getQualityProfile(quality);
  const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  return Math.min(nativeDpr, profile.maxDpr);
}

/**
 * Monitors laptop AC/battery status (when Navigator.getBattery is supported) and
 * notifies the caller when switching between battery-saving and normal power states.
 */
export function createBatteryMonitor(onChange) {
  let batteryObj = null;
  let onBattery = false;
  let level = 1.0;

  function emit() {
    onChange({ onBattery, level });
  }

  function handleUpdate() {
    if (!batteryObj) return;
    const nextOnBattery = !batteryObj.charging;
    const nextLevel = batteryObj.level;
    if (nextOnBattery !== onBattery || Math.abs(nextLevel - level) >= 0.05) {
      onBattery = nextOnBattery;
      level = nextLevel;
      emit();
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.getBattery === 'function') {
    navigator
      .getBattery()
      .then((bat) => {
        batteryObj = bat;
        onBattery = !bat.charging;
        level = bat.level;
        bat.addEventListener('chargingchange', handleUpdate);
        bat.addEventListener('levelchange', handleUpdate);
        emit();
      })
      .catch(() => {
        // Gracefully ignore when unavailable in host Chromium build
      });
  }

  return {
    isOnBattery: () => onBattery,
    getLevel: () => level,
    destroy() {
      if (batteryObj) {
        batteryObj.removeEventListener('chargingchange', handleUpdate);
        batteryObj.removeEventListener('levelchange', handleUpdate);
      }
    },
  };
}
