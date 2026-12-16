/**
 * ASTRAEUM — Solar-Altitude Dynamic Environment & Atmospheric Lighting Controller
 *
 * Smoothly modulates cosmic sky tone, horizon warmth, and celestial star visibility
 * based on the observer's real apparent solar altitude (Day, Civil Twilight,
 * Nautical Twilight, Astronomical Twilight, Astronomical Night) while preserving
 * ASTRAEUM's refined dark-observatory identity.
 */

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export function computeEnvironmentState(solarAltDeg, { enabled = true, isPlanetarium = false } = {}) {
  if (!enabled || !Number.isFinite(solarAltDeg)) {
    return {
      phase: 'night',
      starVisibility: isPlanetarium ? 1.15 : 1.0,
      skyOpacity: 1.0,
      warmHorizonAlpha: 0.0,
      daySkyAlpha: 0.0,
      atmosphereOpacity: 1.0,
    };
  }

  // Smooth continuous ramps from solar altitude (-18° astro night -> 0° horizon -> +15° full day)
  // Twilight warmth peaks cleanly near solar altitude -4°..+4° (sunrise / sunset golden-violet horizon)
  const twilightBell = Math.exp(-Math.pow((solarAltDeg + 1.5) / 5.5, 2));
  const dayFactor = clamp01((solarAltDeg + 6) / 18); // 0 at civil twilight (-6°), 1 at +12°
  const darkFactor = clamp01((-solarAltDeg - 2) / 16); // 0 near sunset, 1 at -18° astronomical night

  // In Planetarium mode, keep stars crisp even during local daytime so the user can study the sky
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
    atmosphereOpacity: Number(lerp(0.84, 1.04, clamp01(dayFactor * 0.6 + twilightBell * 0.4)).toFixed(3)),
  };
}

export function createEnvironmentController() {
  const root = document.documentElement;
  const atmoEl = document.getElementById('atmosphere-layer');
  let lastKey = '';

  function apply(solarAltDeg, { enabled = true, isPlanetarium = false } = {}) {
    const state = computeEnvironmentState(solarAltDeg, { enabled, isPlanetarium });
    const key = `${state.phase}|${state.warmHorizonAlpha}|${state.daySkyAlpha}|${state.starVisibility.toFixed(2)}`;
    if (key === lastKey) return state;
    lastKey = key;

    root.style.setProperty('--env-warm-alpha', String(state.warmHorizonAlpha));
    root.style.setProperty('--env-day-alpha', String(state.daySkyAlpha));
    if (atmoEl) {
      atmoEl.style.opacity = String(state.atmosphereOpacity);
    }
    return state;
  }

  return { apply };
}
