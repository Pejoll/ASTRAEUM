/**
 * Offline analytical astronomical calculations derived purely from local OS Julian Date.
 * All outputs are explicitly marked as analytical approximations (no external APIs or assumed GPS).
 *
 * Formulas:
 * - GMST: IAU 1982 mean sidereal time formula (accurate within ~0.1s)
 * - Solar position: USNO low-precision solar coordinates (accurate within ~0.01 deg, 1950-2050)
 */

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const J2000_JD = 2451545.0;
const SYNODIC_MONTH = 29.530588853;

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

function normalizeDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

function pad2(n) {
  return String(Math.floor(n)).padStart(2, '0');
}

export function formatRightAscension(deg) {
  const totalHours = normalizeDeg(deg) / 15;
  const h = Math.floor(totalHours);
  const m = Math.floor((totalHours - h) * 60);
  return `${pad2(h)}h ${pad2(m)}m`;
}

export function formatSignedDeg(deg) {
  const sign = deg >= 0 ? '+' : '−';
  return `${sign}${Math.abs(deg).toFixed(1)}°`;
}

/**
 * Computes Greenwich Mean Sidereal Time (GMST), approximate Solar ecliptic longitude & declination,
 * active ecliptic sector, and lunar milestone countdowns.
 */
export function computeAstronomicalSnapshot(julianDate, moonPhase) {
  const d = julianDate - J2000_JD;

  // 1. Greenwich Mean Sidereal Time in degrees (0..360)
  const gmstDeg = normalizeDeg(280.46061837 + 360.98564736629 * d);
  const gmstHours = gmstDeg / 15;
  const gmstH = Math.floor(gmstHours);
  const gmstM = Math.floor((gmstHours - gmstH) * 60);
  const gmstS = Math.floor(((gmstHours - gmstH) * 60 - gmstM) * 60);
  const gmstString = `${pad2(gmstH)}h ${pad2(gmstM)}m`;
  const gmstFullString = `${pad2(gmstH)}h ${pad2(gmstM)}m ${pad2(gmstS)}s`;

  // 2. Low-precision Solar ecliptic longitude & declination (USNO analytical approx.)
  const meanLong = normalizeDeg(280.46 + 0.9856474 * d);
  const meanAnom = normalizeDeg(357.528 + 0.9856003 * d);
  const meanAnomRad = meanAnom * DEG2RAD;

  const eclipticLonDeg = normalizeDeg(
    meanLong + 1.915 * Math.sin(meanAnomRad) + 0.02 * Math.sin(2 * meanAnomRad),
  );
  const obliquityDeg = 23.439 - 0.0000004 * d;

  const lonRad = eclipticLonDeg * DEG2RAD;
  const oblRad = obliquityDeg * DEG2RAD;

  const solarDecDeg = Math.asin(Math.sin(oblRad) * Math.sin(lonRad)) * RAD2DEG;
  const solarRaDeg = normalizeDeg(
    Math.atan2(Math.cos(oblRad) * Math.sin(lonRad), Math.cos(lonRad)) * RAD2DEG,
  );

  const sectorIndex = Math.floor(eclipticLonDeg / 30) % 12;
  const solarSector = ECLIPTIC_SECTORS[sectorIndex];

  // 3. Lunar milestone countdowns derived from synodic cycle fraction
  let nextLunarEvent = 'FULL MOON';
  let daysToNextEvent = 0;
  if (moonPhase) {
    const f = moonPhase.fraction;
    if (f < 0.5) {
      nextLunarEvent = 'FULL MOON';
      daysToNextEvent = (0.5 - f) * SYNODIC_MONTH;
    } else {
      nextLunarEvent = 'NEW MOON';
      daysToNextEvent = (1.0 - f) * SYNODIC_MONTH;
    }
  }

  return {
    julianDate,
    julianDateFormatted: julianDate.toFixed(2),
    gmstDeg,
    gmstString,
    gmstFullString,
    eclipticLonDeg,
    solarDecDeg,
    solarDecFormatted: formatSignedDeg(solarDecDeg),
    solarRaFormatted: formatRightAscension(solarRaDeg),
    solarSector,
    nextLunarEvent,
    daysToNextEvent,
    isApproximation: true,
  };
}
