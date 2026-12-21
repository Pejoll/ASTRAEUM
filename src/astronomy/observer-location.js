/**
 * ASTRAEUM — Advanced Observer Location System (100% Offline-First)
 *
 * Supports three observing location methods:
 *   A. Automatic location (explicit opt-in browser geolocation, never silent, graceful fallback)
 *   B. Manual location (latitude, longitude, elevation meters, timezone, name)
 *   C. Saved observatories (add, rename, delete, switch, persisted offline in localStorage)
 */

const STORAGE_KEY = 'astraeum_observatories_v2';
const ACTIVE_KEY = 'astraeum_active_observatory_v2';

export const BUILTIN_OBSERVATORIES = Object.freeze([
  { id: 'sungai-petani', name: 'Sungai Petani, Kedah', lat: 5.647, lon: 100.4877, elevationM: 25, timeZone: 'Asia/Kuala_Lumpur' },
  { id: 'kuala-lumpur', name: 'Kuala Lumpur, MY', lat: 3.139, lon: 101.6869, elevationM: 56, timeZone: 'Asia/Kuala_Lumpur' },
  { id: 'singapore', name: 'Singapore, SG', lat: 1.3521, lon: 103.8198, elevationM: 15, timeZone: 'Asia/Singapore' },
  { id: 'tokyo', name: 'Tokyo, JP', lat: 35.6762, lon: 139.6503, elevationM: 40, timeZone: 'Asia/Tokyo' },
  { id: 'seoul', name: 'Seoul, KR', lat: 37.5665, lon: 126.978, elevationM: 38, timeZone: 'Asia/Seoul' },
  { id: 'sydney', name: 'Sydney, AU', lat: -33.8688, lon: 151.2093, elevationM: 58, timeZone: 'Australia/Sydney' },
  { id: 'auckland', name: 'Auckland, NZ', lat: -36.8485, lon: 174.7633, elevationM: 26, timeZone: 'Pacific/Auckland' },
  { id: 'greenwich', name: 'Royal Observatory Greenwich, UK', lat: 51.4769, lon: -0.0005, elevationM: 46, timeZone: 'Europe/London' },
  { id: 'paris', name: 'Paris Observatory, FR', lat: 48.8364, lon: 2.3365, elevationM: 67, timeZone: 'Europe/Paris' },
  { id: 'berlin', name: 'Berlin, DE', lat: 52.52, lon: 13.405, elevationM: 34, timeZone: 'Europe/Berlin' },
  { id: 'la-palma', name: 'Roque de los Muchachos, ES', lat: 28.7636, lon: -17.8947, elevationM: 2396, timeZone: 'Atlantic/Canary' },
  { id: 'reykjavik', name: 'Reykjavik, IS', lat: 64.1466, lon: -21.9426, elevationM: 14, timeZone: 'Atlantic/Reykjavik' },
  { id: 'cairo', name: 'Cairo, EG', lat: 30.0444, lon: 31.2357, elevationM: 23, timeZone: 'Africa/Cairo' },
  { id: 'cape-town', name: 'Cape Town, ZA', lat: -33.9249, lon: 18.4241, elevationM: 25, timeZone: 'Africa/Johannesburg' },
  { id: 'mumbai', name: 'Mumbai, IN', lat: 19.076, lon: 72.8777, elevationM: 14, timeZone: 'Asia/Kolkata' },
  { id: 'bangkok', name: 'Bangkok, TH', lat: 13.7563, lon: 100.5018, elevationM: 2, timeZone: 'Asia/Bangkok' },
  { id: 'dubai', name: 'Dubai, AE', lat: 25.2048, lon: 55.2708, elevationM: 5, timeZone: 'Asia/Dubai' },
  { id: 'new-york', name: 'New York, US', lat: 40.7128, lon: -74.006, elevationM: 10, timeZone: 'America/New_York' },
  { id: 'san-francisco', name: 'San Francisco, US', lat: 37.7749, lon: -122.4194, elevationM: 16, timeZone: 'America/Los_Angeles' },
  { id: 'mauna-kea', name: 'Mauna Kea Observatory, HI', lat: 19.8207, lon: -155.4681, elevationM: 4207, timeZone: 'Pacific/Honolulu' },
  { id: 'paranal', name: 'ESO Paranal Observatory, CL', lat: -24.6275, lon: -70.4044, elevationM: 2635, timeZone: 'America/Santiago' },
  { id: 'rio', name: 'Rio de Janeiro, BR', lat: -22.9068, lon: -43.1729, elevationM: 11, timeZone: 'America/Sao_Paulo' },
  { id: 'anchorage', name: 'Anchorage, AK', lat: 61.2181, lon: -149.9003, elevationM: 31, timeZone: 'America/Anchorage' },
]);

export function sanitizeLocation(loc, fallback = BUILTIN_OBSERVATORIES[0]) {
  const lat = Number(loc?.lat);
  const lon = Number(loc?.lon);
  const elev = Number(loc?.elevationM);
  return {
    id: typeof loc?.id === 'string' && loc.id.trim() ? loc.id.trim() : `custom-${Date.now()}`,
    name: typeof loc?.name === 'string' && loc.name.trim() ? loc.name.trim() : fallback.name,
    lat: Number.isFinite(lat) ? Math.max(-89.999, Math.min(89.999, lat)) : fallback.lat,
    lon: Number.isFinite(lon) ? Math.max(-180, Math.min(180, lon)) : fallback.lon,
    elevationM: Number.isFinite(elev) ? Math.max(-500, Math.min(12000, Math.round(elev))) : fallback.elevationM,
    timeZone: typeof loc?.timeZone === 'string' && loc.timeZone.trim() ? loc.timeZone.trim() : inferTimezoneForLon(Number.isFinite(lon) ? lon : fallback.lon),
    source: loc?.source || 'preset',
  };
}

/**
 * Estimates a valid Etc/GMT timezone when a custom location has no IANA timezone specified.
 */
export function inferTimezoneForLon(lonDeg) {
  const offsetHours = Math.round(lonDeg / 15);
  if (offsetHours === 0) return 'UTC';
  // POSIX Etc/GMT sign is inverted (Etc/GMT-8 is UTC+08:00)
  return offsetHours > 0 ? `Etc/GMT-${offsetHours}` : `Etc/GMT+${Math.abs(offsetHours)}`;
}

export function formatUtcOffsetForZone(date, timeZone) {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(date);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value || 'UTC';
    if (tzPart === 'GMT' || tzPart === 'UTC') return 'UTC+00:00';
    const m = tzPart.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    if (m) {
      return `UTC${m[1]}${m[2].padStart(2, '0')}:${(m[3] || '00').padStart(2, '0')}`;
    }
    return tzPart.replace('GMT', 'UTC');
  } catch {
    const totalMin = -date.getTimezoneOffset();
    const sign = totalMin >= 0 ? '+' : '-';
    const abs = Math.abs(totalMin);
    return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
  }
}

export function formatLatLon(lat, lon) {
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
  return `${latStr} · ${lonStr}`;
}

function readStorage(key, fallback) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function createObserverLocationManager(initial = {}) {
  const listeners = new Set();

  let saved = readStorage(STORAGE_KEY, null);
  if (!Array.isArray(saved) || saved.length === 0) {
    saved = BUILTIN_OBSERVATORIES.slice(0, 6).map((o) => ({ ...o, source: 'saved' }));
  } else {
    saved = saved.map((o) => sanitizeLocation(o));
  }

  const persistedActive = readStorage(ACTIVE_KEY, null);
  let active = persistedActive
    ? sanitizeLocation(persistedActive)
    : sanitizeLocation({ ...BUILTIN_OBSERVATORIES[0], ...initial });

  function notify() {
    writeStorage(ACTIVE_KEY, active);
    for (const fn of listeners) fn(active, saved);
  }

  function setManual({ name, lat, lon, elevationM, timeZone }) {
    const safeLat = Number.isFinite(Number(lat)) ? Number(lat) : active.lat;
    const safeLon = Number.isFinite(Number(lon)) ? Number(lon) : active.lon;
    const next = sanitizeLocation(
      {
        id: 'manual',
        name: (name && name.trim()) || `Custom (${formatLatLon(safeLat, safeLon)})`,
        lat: safeLat,
        lon: safeLon,
        elevationM: elevationM ?? active.elevationM ?? 0,
        timeZone: timeZone || inferTimezoneForLon(safeLon),
        source: 'manual',
      },
      active,
    );
    active = next;
    notify();
    return active;
  }

  function selectPreset(presetId) {
    const match =
      saved.find((s) => s.id === presetId) ||
      BUILTIN_OBSERVATORIES.find((p) => p.id === presetId);
    if (!match) return active;
    active = sanitizeLocation({ ...match });
    notify();
    return active;
  }

  function saveCurrent(customName) {
    const id = `obs-${Date.now()}`;
    const entry = sanitizeLocation({
      ...active,
      id,
      name: (customName && customName.trim()) || active.name,
      source: 'saved',
    });
    saved = [...saved, entry];
    active = entry;
    writeStorage(STORAGE_KEY, saved);
    notify();
    return entry;
  }

  function renameSaved(id, nextName) {
    if (!nextName || !nextName.trim()) return false;
    let found = false;
    saved = saved.map((s) => {
      if (s.id !== id) return s;
      found = true;
      return { ...s, name: nextName.trim() };
    });
    if (found) {
      if (active.id === id) active = { ...active, name: nextName.trim() };
      writeStorage(STORAGE_KEY, saved);
      notify();
    }
    return found;
  }

  function deleteSaved(id) {
    if (saved.length <= 1) return false;
    const next = saved.filter((s) => s.id !== id);
    if (next.length === saved.length) return false;
    saved = next;
    if (active.id === id) {
      active = sanitizeLocation(saved[0]);
    }
    writeStorage(STORAGE_KEY, saved);
    notify();
    return true;
  }

  /**
   * Explicit user-triggered geolocation (never invoked automatically without permission).
   */
  function requestAutomaticLocation() {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve({ ok: false, reason: 'Geolocation unavailable in this host environment.' });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          const elev = Number.isFinite(pos.coords.altitude) ? Math.round(pos.coords.altitude) : 0;
          let tz = inferTimezoneForLon(lon);
          try {
            tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz;
          } catch {
            // fallback already set
          }
          active = sanitizeLocation({
            id: 'auto-geo',
            name: `Local Observatory (${formatLatLon(lat, lon)})`,
            lat,
            lon,
            elevationM: elev,
            timeZone: tz,
            source: 'auto',
          });
          notify();
          resolve({ ok: true, location: active });
        },
        (err) => {
          resolve({ ok: false, reason: err?.message || 'Permission denied or location unavailable.' });
        },
        { enableHighAccuracy: false, timeout: 7000, maximumAge: 600000 },
      );
    });
  }

  return {
    getActive: () => ({ ...active }),
    getSaved: () => saved.map((s) => ({ ...s })),
    getBuiltins: () => BUILTIN_OBSERVATORIES,
    setManual,
    selectPreset,
    saveCurrent,
    renameSaved,
    deleteSaved,
    requestAutomaticLocation,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
