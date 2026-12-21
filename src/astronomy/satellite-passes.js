/**
 * Opt-in ISS (NORAD 25544) live position & pass predictor for ASTRAEUM using full NORAD SGP4 (`satellite.js`).
 * Strictly inert (zero network calls) unless the user explicitly enables `enableIss`.
 */

import * as satellite from 'satellite.js';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const TLE_CACHE_KEY = 'astraeum.iss.tle.v1';
const TLE_TTL_MS = 12 * 3600 * 1000;
const ISS_TLE_URL = 'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE';
const ISS_TLE_FALLBACK_URL = 'https://api.wheretheiss.at/v1/satellites/25544/tles';

export function parseTle(name, line1, line2) {
  if (!line1 || !line2 || line1.length < 68 || line2.length < 68) return null;
  try {
    const satrec = satellite.twoline2satrec(line1.trim(), line2.trim());
    if (!satrec || satrec.error) return null;
    return {
      name: (name || 'ISS (ZARYA)').trim(),
      satrec,
      meanMotionRevDay: Number(line2.slice(52, 63)),
    };
  } catch {
    return null;
  }
}

/**
 * Propagates a parsed TLE via full SGP4 to topocentric Alt/Az, slant range, and geodetic altitude.
 */
export function propagateTleToHorizontal(tle, date, observer) {
  if (!tle?.satrec || !observer) return null;
  const pv = satellite.propagate(tle.satrec, date);
  if (!pv || !pv.position || typeof pv.position === 'boolean') return null;

  const gmst = satellite.gstime(date);
  const posEcf = satellite.eciToEcf(pv.position, gmst);
  const posGd = satellite.eciToGeodetic(pv.position, gmst);
  const obsGd = {
    longitude: observer.longitude * DEG2RAD,
    latitude: observer.latitude * DEG2RAD,
    height: (observer.height || 0) / 1000,
  };
  const look = satellite.ecfToLookAngles(obsGd, posEcf);
  const altDeg = look.elevation * RAD2DEG;
  const azDeg = ((look.azimuth * RAD2DEG) % 360 + 360) % 360;

  return {
    name: tle.name,
    altDeg,
    azDeg,
    rangeKm: look.rangeSat,
    altitudeKm: posGd.height,
    visible: altDeg > 0,
  };
}

/**
 * Scans ahead up to `hoursAhead` (2-minute steps) to find the next ISS pass above `minAltDeg`.
 */
export function predictNextPass(tle, startDate, observer, { hoursAhead = 24, minAltDeg = 10 } = {}) {
  if (!tle?.satrec || !observer) return null;
  const startMs = startDate.getTime();
  const stepMs = 120000;
  const steps = Math.floor((hoursAhead * 3600000) / stepMs);
  let best = null;
  for (let i = 0; i <= steps; i++) {
    const d = new Date(startMs + i * stepMs);
    const st = propagateTleToHorizontal(tle, d, observer);
    if (!st) continue;
    if (st.altDeg >= minAltDeg) {
      if (!best || st.altDeg > best.maxAltDeg) {
        best = { peakDate: d, maxAltDeg: st.altDeg, azDeg: st.azDeg, rangeKm: st.rangeKm };
      }
    } else if (best) {
      return best;
    }
  }
  return best;
}

/**
 * Opt-in ISS TLE manager: performs zero network activity until `setEnabled(true)` is called.
 */
export function createIssTracker({ onLoaded = null } = {}) {
  let enabled = false;
  let tle = null;
  let fetching = false;

  function loadCached() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(TLE_CACHE_KEY) : null;
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (Date.now() - parsed.fetchedAt > TLE_TTL_MS) return null;
      return parseTle(parsed.name, parsed.l1, parsed.l2);
    } catch {
      return null;
    }
  }

  function storeTle(name, l1, l2) {
    const parsed = parseTle(name, l1, l2);
    if (!parsed) return false;
    tle = parsed;
    try {
      localStorage.setItem(TLE_CACHE_KEY, JSON.stringify({ name, l1, l2, fetchedAt: Date.now() }));
    } catch { /* ignore storage quota */ }
    if (onLoaded) onLoaded(tle);
    return true;
  }

  async function refreshTle() {
    if (!enabled || fetching || typeof fetch !== 'function') return;
    const cached = loadCached();
    if (cached) {
      tle = cached;
      if (onLoaded) onLoaded(tle);
      return;
    }
    fetching = true;
    try {
      const res = await fetch(ISS_TLE_URL);
      if (res.ok) {
        const text = await res.text();
        const lines = text.trim().split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        if (lines.length >= 3 && storeTle(lines[0], lines[1], lines[2])) return;
      }
      // Fallback CORS-enabled JSON TLE endpoint
      const fb = await fetch(ISS_TLE_FALLBACK_URL);
      if (fb.ok) {
        const data = await fb.json();
        if (data?.line1 && data?.line2) storeTle(data.name || 'ISS (ZARYA)', data.line1, data.line2);
      }
    } catch {
      // Offline / blocked: stay silently inactive
    } finally {
      fetching = false;
    }
  }

  return {
    setEnabled(next) {
      enabled = Boolean(next);
      if (enabled && !tle) refreshTle();
      if (!enabled) tle = null;
    },
    getState(date, observer) {
      if (!enabled || !tle) return null;
      return propagateTleToHorizontal(tle, date, observer);
    },
    getNextPass(date, observer) {
      if (!enabled || !tle) return null;
      return predictNextPass(tle, date, observer, { hoursAhead: 24, minAltDeg: 10 });
    },
  };
}
