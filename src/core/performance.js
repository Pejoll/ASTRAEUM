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
