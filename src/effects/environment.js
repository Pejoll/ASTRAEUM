/**
 * ASTRAEUM — Solar-Altitude Dynamic Environment & Bortle Light-Pollution Controller
 *
 * Smoothly modulates cosmic sky tone, horizon warmth, urban light-pollution skyglow,
 * Milky Way prominence, and limiting naked-eye magnitude (NELM) from both real solar
 * altitude and the user's Bortle class (1 = Dark Sky .. 9 = Inner City).
 */

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

// Bortle Class 1..9 -> catalog limiting magnitude (catalog ceiling is 5.8)
const BORTLE_MAG_LIMITS = [5.8, 5.8, 5.65, 5.45, 5.15, 4.75, 4.3, 3.85, 3.35, 2.85];

export function bortleToMagLimit(bortleClass = 4) {
  const idx = Math.max(1, Math.min(9, Math.round(Number(bortleClass) || 4)));
  return BORTLE_MAG_LIMITS[idx];
}

export function computeEnvironmentState(
  solarAltDeg,
  { enabled = true, isPlanetarium = false, bortleClass = 4 } = {},
) {
  const bortle = Math.max(1, Math.min(9, Math.round(Number(bortleClass) || 4)));
  const bortleNorm = (bortle - 1) / 8; // 0 (darkest) .. 1 (inner city)
  const magLimit = bortleToMagLimit(bortle);
  // Milky Way is vivid at Bortle 1-4, faint at 5-6, washed out at 7-9
  const milkyWayOpacity = Number(clamp01(1 - Math.max(0, bortle - 2.5) / 5.0).toFixed(3));
  const bortleGlowAlpha = Number((bortleNorm * 0.22).toFixed(3));

  if (!enabled || !Number.isFinite(solarAltDeg)) {
    return {
      phase: 'night',
      starVisibility: isPlanetarium ? 1.15 : 1.0,
      skyOpacity: 1.0,
      warmHorizonAlpha: 0.0,
      daySkyAlpha: 0.0,
      bortleGlowAlpha,
      magLimit,
      milkyWayOpacity,
      atmosphereOpacity: 1.0,
    };
  }

  const twilightBell = Math.exp(-Math.pow((solarAltDeg + 1.5) / 5.5, 2));
  const dayFactor = clamp01((solarAltDeg + 6) / 18);
  const darkFactor = clamp01((-solarAltDeg - 2) / 16);

  const starVisibility = isPlanetarium
    ? lerp(0.85, 1.2, darkFactor)
    : lerp(0.32, 1.12, darkFactor);

  const skyOpacity = isPlanetarium ? 1.0 : lerp(0.55, 1.0, darkFactor);

  let phase = 'night';
  if (solarAltDeg >= -0.833) phase = 'day';
  else if (solarAltDeg >= -6) phase = 'civil';
  else if (solarAltDeg >= -12) phase = 'nautical';
  else if (solarAltDeg >= -18) phase = 'astronomical';

  return {
    phase,
    starVisibility,
    skyOpacity,
    warmHorizonAlpha: Number((twilightBell * 0.28).toFixed(3)),
    daySkyAlpha: Number((dayFactor * 0.24).toFixed(3)),
    bortleGlowAlpha,
    magLimit,
    milkyWayOpacity: Number((milkyWayOpacity * lerp(isPlanetarium ? 0.6 : 0.15, 1.0, darkFactor)).toFixed(3)),
    atmosphereOpacity: Number(lerp(0.84, 1.04, clamp01(dayFactor * 0.6 + twilightBell * 0.4)).toFixed(3)),
  };
}

export function createEnvironmentController() {
  const root = document.documentElement;
  const atmoEl = document.getElementById('atmosphere-layer');
  let lastKey = '';

  function apply(solarAltDeg, { enabled = true, isPlanetarium = false, bortleClass = 4 } = {}) {
    const state = computeEnvironmentState(solarAltDeg, { enabled, isPlanetarium, bortleClass });
    const key = `${state.phase}|${state.warmHorizonAlpha}|${state.daySkyAlpha}|${state.bortleGlowAlpha}|${state.magLimit}|${state.milkyWayOpacity}`;
    if (key === lastKey) return state;
    lastKey = key;

    root.style.setProperty('--env-warm-alpha', String(state.warmHorizonAlpha));
    root.style.setProperty('--env-day-alpha', String(state.daySkyAlpha));
    root.style.setProperty('--env-bortle-glow', String(state.bortleGlowAlpha));
    if (atmoEl) {
      atmoEl.style.opacity = String(state.atmosphereOpacity);
    }
    return state;
  }

  return { apply };
}
