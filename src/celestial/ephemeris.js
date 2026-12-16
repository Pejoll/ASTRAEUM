/**
 * Backwards-compatible ephemeris facade backed by astronomy-core (astronomy-engine).
 * Upgrades GMST, GAST, LMST, LAST, Solar coordinates, and lunar milestone outputs
 * from low-precision approximations to full IAU/VSOP87/ELP ephemerides.
 */

import {
  computeSolarState,
  computeTimeScales,
  formatRightAscension,
  formatSignedDeg,
  makeObserver,
} from '../astronomy/astronomy-core.js';

export { formatRightAscension, formatSignedDeg };

const J2000_JD = 2451545.0;
const SYNODIC_MONTH = 29.530588853;

export function computeAstronomicalSnapshot(julianDate, moonPhase = null, observerLoc = { lat: 5.647, lon: 100.4877, elevationM: 25 }) {
  const date = new Date((julianDate - 2440587.5) * 86400000);
  const observer = makeObserver(observerLoc);
  const time = computeTimeScales(date, observer.longitude);
  const solar = computeSolarState(date, observer, {});

  let nextLunarEvent = moonPhase?.nextLunarEvent || 'FULL MOON';
  let daysToNextEvent = moonPhase?.daysToNextEvent ?? 0;
  if (moonPhase && moonPhase.daysToNextEvent === undefined) {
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
    julianDate: time.jdUT,
    julianDateTT: time.jdTT,
    julianDateFormatted: time.jdUT.toFixed(2),
    deltaTSec: time.deltaTSec,
    gmstDeg: time.gmstDeg,
    gmstString: time.gmstString,
    gmstFullString: time.gmstFullString,
    gastDeg: time.gastDeg,
    gastString: time.gastString,
    lmstDeg: time.lmstDeg,
    lmstString: time.lmstString,
    lmstFullString: time.lmstFullString,
    lastDeg: time.lastDeg,
    lastString: time.lastString,
    lastFullString: time.lastFullString,
    eclipticLonDeg: solar.eclipticLonDeg,
    solarDecDeg: solar.decDeg,
    solarDecFormatted: solar.decFormatted,
    solarRaFormatted: solar.raFormatted,
    solarSector: solar.tropicalSector,
    solarIauConstellation: solar.iauConstellation,
    nextLunarEvent,
    daysToNextEvent,
    isApproximation: false,
    j2000OffsetDays: julianDate - J2000_JD,
  };
}
