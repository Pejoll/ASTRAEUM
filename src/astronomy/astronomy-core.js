/**
 * ASTRAEUM — Scientific Astronomy Core (Offline, powered by astronomy-engine)
 *
 * Explicitly separates time scales and coordinate frames:
 * - UTC: civil time from Date (used to construct AstroTime)
 * - TT:  Terrestrial Time (via Espenak-Meeus ΔT inside astronomy-engine)
 * - GMST / GAST / LMST / LAST: Greenwich & Local Mean / Apparent Sidereal Time
 * - EQJ (J2000.0): International Celestial Reference / J2000 catalog frame
 * - EQD (Epoch of Date): True equator and equinox of date (precession + nutation)
 * - HOR (Topocentric Horizontal): Observer-local Altitude & Azimuth (0°=N, 90°=E, 180°=S, 270°=W)
 *   with optional Bennett/astronomy-engine atmospheric refraction ('normal').
 */

import * as Astronomy from 'astronomy-engine';

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;
export const J2000_JD = 2451545.0;
export const KM_PER_AU = Astronomy.KM_PER_AU;

const ECLIPTIC_SECTORS = [
  'ARIES',
  'TAURUS',
  'GEMINI',
  'CANCER',
  'LEO',
  'VIRGO',
  'LIBRA',
  'SCORPIUS',
  'SAGITTARIUS',
  'CAPRICORNUS',
  'AQUARIUS',
  'PISCES',
];

export function normalizeDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

export function normalizeHours(hours) {
  return ((hours % 24) + 24) % 24;
}

export function pad2(n) {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

export function formatHMS(hours) {
  const hNorm = normalizeHours(hours);
  const totalSec = Math.floor(hNorm * 3600 + 1e-6);
  const h = Math.floor(totalSec / 3600) % 24;
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return {
    short: `${pad2(h)}h ${pad2(m)}m`,
    full: `${pad2(h)}h ${pad2(m)}m ${pad2(s)}s`,
    h,
    m,
    s,
  };
}

export function formatRightAscension(raHours) {
  return formatHMS(raHours).short;
}

export function formatSignedDeg(deg, decimals = 1) {
  const sign = deg >= 0 ? '+' : '−';
  return `${sign}${Math.abs(deg).toFixed(decimals)}°`;
}

export function formatDMS(deg) {
  const sign = deg >= 0 ? '+' : '−';
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const m = Math.floor((abs - d) * 60);
  return `${sign}${pad2(d)}° ${pad2(m)}′`;
}

export function formatCompassCardinal(azDeg) {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const idx = Math.round(normalizeDeg(azDeg) / 22.5) % 16;
  return dirs[idx];
}

export function makeObserver({ lat, lon, elevationM = 0 }) {
  const safeLat = Number.isFinite(Number(lat)) ? Math.max(-89.999, Math.min(89.999, Number(lat))) : 5.647;
  const safeLon = Number.isFinite(Number(lon)) ? Math.max(-180, Math.min(180, Number(lon))) : 100.4877;
  const safeElev = Number.isFinite(Number(elevationM)) ? Math.max(-500, Math.min(12000, Number(elevationM))) : 0;
  return new Astronomy.Observer(safeLat, safeLon, safeElev);
}

/**
 * Formats a JS Date into observer-local or UTC time string safely offline via Intl.
 */
export function formatTimeInZone(date, timeZone, use24h = true) {
  if (!date || !(date instanceof Date) || Number.isNaN(date.getTime())) return '—';
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: timeZone || undefined,
      hour: '2-digit',
      minute: '2-digit',
      hour12: !use24h,
    });
    return fmt.format(date).toUpperCase();
  } catch {
    const h = date.getHours();
    const m = date.getMinutes();
    if (use24h) return `${pad2(h)}:${pad2(m)}`;
    return `${pad2(h % 12 || 12)}:${pad2(m)} ${h >= 12 ? 'PM' : 'AM'}`;
  }
}

export function formatDateTimeInZone(date, timeZone, use24h = true) {
  if (!date || !(date instanceof Date) || Number.isNaN(date.getTime())) return '—';
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: timeZone || undefined,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: !use24h,
    });
    return fmt.format(date).toUpperCase();
  } catch {
    return date.toUTCString().slice(5, 22).toUpperCase();
  }
}

export function formatUtcTime(date) {
  if (!date || !(date instanceof Date) || Number.isNaN(date.getTime())) return '—';
  return `${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())} UTC`;
}

/**
 * Computes all separated astronomical time scales for a given instant and observer longitude.
 */
export function computeTimeScales(date = new Date(), lonDeg = 0) {
  const astroTime = Astronomy.MakeTime(date);
  const jdUT = astroTime.ut + J2000_JD;
  const jdTT = astroTime.tt + J2000_JD;
  const deltaTSec = (astroTime.tt - astroTime.ut) * 86400;
  const julianYearsSinceJ2000 = astroTime.tt / 365.25;

  // Astronomy.SiderealTime returns Greenwich Apparent Sidereal Time (GAST) in hours.
  const gastHours = normalizeHours(Astronomy.SiderealTime(astroTime));
  const tilt = Astronomy.e_tilt(astroTime);
  // tilt.ee is the Equation of the Equinoxes in seconds of time (GAST - GMST)
  const eqEquinoxesSec = tilt.ee;
  const gmstHours = normalizeHours(gastHours - eqEquinoxesSec / 3600);

  const lonHours = lonDeg / 15;
  const lmstHours = normalizeHours(gmstHours + lonHours);
  const lastHours = normalizeHours(gastHours + lonHours);

  const gmstFmt = formatHMS(gmstHours);
  const gastFmt = formatHMS(gastHours);
  const lmstFmt = formatHMS(lmstHours);
  const lastFmt = formatHMS(lastHours);

  return {
    date,
    astroTime,
    jdUT,
    jdTT,
    deltaTSec,
    julianYearsSinceJ2000,
    meanObliquityDeg: tilt.mobl,
    trueObliquityDeg: tilt.tobl,
    eqEquinoxesSec,
    gmstHours,
    gmstDeg: gmstHours * 15,
    gmstString: gmstFmt.short,
    gmstFullString: gmstFmt.full,
    gastHours,
    gastDeg: gastHours * 15,
    gastString: gastFmt.short,
    gastFullString: gastFmt.full,
    lmstHours,
    lmstDeg: lmstHours * 15,
    lmstString: lmstFmt.short,
    lmstFullString: lmstFmt.full,
    lastHours,
    lastDeg: lastHours * 15,
    lastString: lastFmt.short,
    lastFullString: lastFmt.full,
  };
}

/**
 * Applies J2000 proper motion (pmRA*cos(dec), pmDec in mas/yr) over dtYears since J2000.0
 * and returns a J2000 unit vector [x, y, z].
 */
export function j2000StarUnitVector(raDeg, decDeg, pmRaMasYr = 0, pmDecMasYr = 0, dtYears = 0) {
  let ra = raDeg;
  let dec = decDeg;
  if (dtYears !== 0 && (pmRaMasYr !== 0 || pmDecMasYr !== 0)) {
    const decRad0 = decDeg * DEG2RAD;
    const cosDec = Math.max(0.02, Math.cos(decRad0));
    // HYG stores pmra as proper motion in RA*cos(dec) in mas/yr
    ra = normalizeDeg(raDeg + (pmRaMasYr / cosDec) * dtYears / 3600000);
    dec = Math.max(-89.999, Math.min(89.999, decDeg + (pmDecMasYr * dtYears) / 3600000));
  }
  const raRad = ra * DEG2RAD;
  const decRad = dec * DEG2RAD;
  const c = Math.cos(decRad);
  return [c * Math.cos(raRad), c * Math.sin(raRad), Math.sin(decRad)];
}

/**
 * Builds 3x3 rotation matrices for ultra-fast vectorized sky transforms:
 * - eqjToHor: J2000 equatorial -> observer local horizontal (includes precession + nutation + GAST + lat/lon)
 * - eqdToHor: Epoch-of-date equatorial -> observer local horizontal
 * - eclToHor: True ecliptic of date -> observer local horizontal
 * - galToHor: IAU Galactic -> observer local horizontal
 */
export function buildSkyMatrices(astroTime, observer) {
  const eqjToHor = Astronomy.Rotation_EQJ_HOR(astroTime, observer);
  const eqdToHor = Astronomy.Rotation_EQD_HOR(astroTime, observer);
  const eclToHor = Astronomy.Rotation_ECL_HOR(astroTime, observer);
  const galToEqj = Astronomy.Rotation_GAL_EQJ();
  const galToHor = Astronomy.CombineRotation(galToEqj, eqjToHor);

  return {
    eqjToHor: eqjToHor.rot,
    eqdToHor: eqdToHor.rot,
    eclToHor: eclToHor.rot,
    galToHor: galToHor.rot,
  };
}

/**
 * Fast inline 3x3 rotation of a unit vector [x,y,z] -> horizontal { altDeg, azDeg, geometricAltDeg }.
 * astronomy-engine stores RotationMatrix.rot in column-major order (v_out = rot^T * v_in),
 * and HOR frame has +x = North, +y = West, +z = Zenith.
 */
export function rotateUnitToHorizontal(rot3x3, ux, uy, uz, applyRefraction = true) {
  const hx = rot3x3[0][0] * ux + rot3x3[1][0] * uy + rot3x3[2][0] * uz;
  const hy = rot3x3[0][1] * ux + rot3x3[1][1] * uy + rot3x3[2][1] * uz;
  const hz = rot3x3[0][2] * ux + rot3x3[1][2] * uy + rot3x3[2][2] * uz;

  const geometricAltDeg = Math.asin(Math.max(-1, Math.min(1, hz))) * RAD2DEG;
  const refractionDeg = applyRefraction && geometricAltDeg > -2.5
    ? Astronomy.Refraction('normal', geometricAltDeg)
    : 0;
  const altDeg = geometricAltDeg + refractionDeg;
  const azDeg = normalizeDeg(Math.atan2(-hy, hx) * RAD2DEG);

  return { altDeg, geometricAltDeg, azDeg };
}

/**
 * Converts a J2000 (raDeg, decDeg) point to topocentric apparent (altDeg, azDeg)
 * using full IAU precession, nutation, and atmospheric refraction.
 */
export function j2000ToHorizontal(raDeg, decDeg, astroTime, observer, pmRa = 0, pmDec = 0) {
  const dtYears = astroTime.tt / 365.25;
  const [ux, uy, uz] = j2000StarUnitVector(raDeg, decDeg, pmRa, pmDec, dtYears);
  const rot = Astronomy.Rotation_EQJ_HOR(astroTime, observer).rot;
  return rotateUnitToHorizontal(rot, ux, uy, uz, true);
}

export function formatEquationOfTime(minutes) {
  if (!Number.isFinite(minutes)) return '0m 00s';
  const sign = minutes >= 0 ? '+' : '−';
  const totalSec = Math.round(Math.abs(minutes) * 60);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${sign}${m}m ${String(s).padStart(2, '0')}s`;
}

/**
 * Computes comprehensive solar position, twilight phase, and local rise/set times.
 */
export function computeSolarState(date, observer, cachedDaily = null) {
  const astroTime = Astronomy.MakeTime(date);
  const eqApparent = Astronomy.Equator(Astronomy.Body.Sun, astroTime, observer, true, true);
  const eqJ2000 = Astronomy.Equator(Astronomy.Body.Sun, astroTime, observer, false, true);
  const hor = Astronomy.Horizon(astroTime, observer, eqApparent.ra, eqApparent.dec, 'normal');
  const ecl = Astronomy.SunPosition(astroTime);
  const iauCon = Astronomy.Constellation(eqJ2000.ra, eqJ2000.dec);

  const eclipticLonDeg = normalizeDeg(ecl.elon);
  const sectorIndex = Math.floor(eclipticLonDeg / 30) % 12;
  const tropicalSector = ECLIPTIC_SECTORS[sectorIndex];

  // Equation of Time (minutes): apparent solar time - mean solar time
  // Derived from mean sun longitude - apparent RA
  const d = astroTime.ut;
  const meanSunLonDeg = normalizeDeg(280.46061837 + 0.98564736629 * d);
  let eotDeg = ((meanSunLonDeg - eqApparent.ra * 15 + 540) % 360) - 180;
  const equationOfTimeMin = eotDeg * 4;

  // Determine twilight / daylight phase strictly from apparent solar altitude
  let twilightPhase = 'night';
  if (hor.altitude >= -0.833) twilightPhase = 'day';
  else if (hor.altitude >= -6) twilightPhase = 'civil';
  else if (hor.altitude >= -12) twilightPhase = 'nautical';
  else if (hor.altitude >= -18) twilightPhase = 'astronomical';

  // Daily rise / set / twilight times (cached by caller to avoid per-second search cost)
  let riseTime = cachedDaily?.riseTime ?? null;
  let setTime = cachedDaily?.setTime ?? null;
  let civilDawn = cachedDaily?.civilDawn ?? null;
  let civilDusk = cachedDaily?.civilDusk ?? null;
  let astroDawn = cachedDaily?.astroDawn ?? null;
  let astroDusk = cachedDaily?.astroDusk ?? null;

  if (!cachedDaily) {
    const startOfSearch = new Date(date.getTime() - 12 * 3600000);
    const searchTime = Astronomy.MakeTime(startOfSearch);
    const rise = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, searchTime, 2);
    const set = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, searchTime, 2);
    const cDawn = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, +1, searchTime, 2, -6);
    const cDusk = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, searchTime, 2, -6);
    const aDawn = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, +1, searchTime, 2, -18);
    const aDusk = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, searchTime, 2, -18);

    riseTime = rise ? rise.date : null;
    setTime = set ? set.date : null;
    civilDawn = cDawn ? cDawn.date : null;
    civilDusk = cDusk ? cDusk.date : null;
    astroDawn = aDawn ? aDawn.date : null;
    astroDusk = aDusk ? aDusk.date : null;
  }

  return {
    raHours: eqApparent.ra,
    raDeg: eqApparent.ra * 15,
    decDeg: eqApparent.dec,
    j2000RaHours: eqJ2000.ra,
    j2000DecDeg: eqJ2000.dec,
    altDeg: hor.altitude,
    azDeg: hor.azimuth,
    distanceAu: eqApparent.dist,
    distanceKm: eqApparent.dist * KM_PER_AU,
    eclipticLonDeg,
    eclipticLatDeg: ecl.elat,
    tropicalSector,
    iauConstellation: iauCon.name,
    iauSymbol: iauCon.symbol,
    equationOfTimeMin,
    equationOfTimeFormatted: formatEquationOfTime(equationOfTimeMin),
    twilightPhase,
    visible: hor.altitude > -0.833,
    riseTime,
    setTime,
    civilDawn,
    civilDusk,
    astroDawn,
    astroDusk,
    raFormatted: formatRightAscension(eqApparent.ra),
    decFormatted: formatSignedDeg(eqApparent.dec, 1),
  };
}

/**
 * Computes the next astronomical quick-jump timestamp (`sunset`, `dark`, `midnight`, `sunrise`)
 * strictly after `nowDate + 60s` so repeated clicks advance cleanly to the following day.
 */
export function computeAstronomicalJumpTime(preset, nowDate, observer) {
  const start = Astronomy.MakeTime(new Date(nowDate.getTime() + 60000));
  if (preset === 'sunset') {
    const res = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, start, 2);
    return res ? res.date : null;
  }
  if (preset === 'sunrise') {
    const res = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, start, 2);
    return res ? res.date : null;
  }
  if (preset === 'dark') {
    const astro = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, start, 2, -18);
    if (astro) return astro.date;
    // High-latitude summer fallback: nautical twilight (-12°)
    const naut = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, start, 2, -12);
    return naut ? naut.date : null;
  }
  if (preset === 'midnight') {
    const res = Astronomy.SearchHourAngle(Astronomy.Body.Sun, observer, 12, start, +1);
    return res?.time ? res.time.date : null;
  }
  return null;
}

export { Astronomy };
