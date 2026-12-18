/**
 * ASTRAEUM — Advanced Lunar Information System (Offline, ELP/MPP02 via astronomy-engine)
 *
 * Computes accurate topocentric lunar position, true illumination, lunar age since last New Moon,
 * instantaneous Earth-Moon distance, apparent angular diameter, exact bright-limb orientation
 * relative to the local zenith (handling Northern, Equatorial, and Southern sky orientations),
 * moonrise/moonset, and upcoming lunar milestones (Full/New Moon, Perigee/Apogee, Supermoon).
 */

import {
  Astronomy,
  DEG2RAD,
  RAD2DEG,
  formatRightAscension,
  formatSignedDeg,
  normalizeDeg,
} from './astronomy-core.js';

const PHASE_NAMES = [
  'NEW MOON',
  'WAXING CRESCENT',
  'FIRST QUARTER',
  'WAXING GIBBOUS',
  'FULL MOON',
  'WANING GIBBOUS',
  'LAST QUARTER',
  'WANING CRESCENT',
];

const SUPERMOON_THRESHOLD_KM = 360000;

/**
 * Computes daily-cached lunar rise/set and upcoming phase/apsis events
 * so real-time 1 Hz updates remain sub-millisecond.
 */
export function computeLunarDailyCache(date, observer) {
  const astroTime = Astronomy.MakeTime(date);
  const searchStart = Astronomy.MakeTime(new Date(date.getTime() - 12 * 3600000));

  const rise = Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, +1, searchStart, 2);
  const set = Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, -1, searchStart, 2);

  // Previous New Moon (search backwards from 31 days ago to find the latest New Moon <= date)
  const backStart = Astronomy.MakeTime(new Date(date.getTime() - 31 * 86400000));
  let prevNewMoon = null;
  let q = Astronomy.SearchMoonQuarter(backStart);
  for (let i = 0; i < 10 && q; i++) {
    if (q.quarter === 0 && q.time.date.getTime() <= date.getTime()) {
      prevNewMoon = q.time.date;
    }
    q = Astronomy.NextMoonQuarter(q);
  }

  // Next New Moon, First Quarter, Full Moon, Last Quarter
  let nextNewMoon = null;
  let nextFirstQuarter = null;
  let nextFullMoon = null;
  let nextLastQuarter = null;
  let mq = Astronomy.SearchMoonQuarter(astroTime);
  for (let i = 0; i < 8 && mq; i++) {
    if (mq.quarter === 0 && !nextNewMoon) nextNewMoon = mq.time.date;
    if (mq.quarter === 1 && !nextFirstQuarter) nextFirstQuarter = mq.time.date;
    if (mq.quarter === 2 && !nextFullMoon) nextFullMoon = mq.time.date;
    if (mq.quarter === 3 && !nextLastQuarter) nextLastQuarter = mq.time.date;
    mq = Astronomy.NextMoonQuarter(mq);
  }

  // Next Perigee & Apogee
  let nextPerigee = null;
  let nextApogee = null;
  let apsis = Astronomy.SearchLunarApsis(astroTime);
  for (let i = 0; i < 4 && apsis; i++) {
    if (apsis.kind === Astronomy.ApsisKind.Pericenter && !nextPerigee) {
      nextPerigee = { date: apsis.time.date, distKm: apsis.dist_km };
    } else if (apsis.kind === Astronomy.ApsisKind.Apocenter && !nextApogee) {
      nextApogee = { date: apsis.time.date, distKm: apsis.dist_km };
    }
    apsis = Astronomy.NextLunarApsis(apsis);
  }

  // Check if next Full Moon qualifies as a Supermoon (perigee proximity <= 360,000 km)
  let nextFullMoonDistKm = null;
  let isNextFullSupermoon = false;
  if (nextFullMoon) {
    const libFull = Astronomy.Libration(Astronomy.MakeTime(nextFullMoon));
    nextFullMoonDistKm = libFull.dist_km;
    isNextFullSupermoon = libFull.dist_km <= SUPERMOON_THRESHOLD_KM;
  }

  return {
    moonrise: rise ? rise.date : null,
    moonset: set ? set.date : null,
    prevNewMoon,
    nextNewMoon,
    nextFirstQuarter,
    nextFullMoon,
    nextLastQuarter,
    nextPerigee,
    nextApogee,
    nextFullMoonDistKm,
    isNextFullSupermoon,
  };
}

/**
 * Computes exact clockwise bright-limb angle from local Zenith (0° = straight up, +90° = right)
 * using spherical position angle χ (Sun from Moon) minus parallactic angle q (observer).
 */
export function computeLunarBrightLimbZenithAngle(moonRaHours, moonDecDeg, sunRaHours, sunDecDeg, lastHours, latDeg) {
  const am = moonRaHours * 15 * DEG2RAD;
  const dm = moonDecDeg * DEG2RAD;
  const as = sunRaHours * 15 * DEG2RAD;
  const ds = sunDecDeg * DEG2RAD;
  const lat = latDeg * DEG2RAD;

  // Position angle χ of Sun from Moon (East of North, counter-clockwise on sky)
  const dAlpha = as - am;
  const chi = Math.atan2(
    Math.cos(ds) * Math.sin(dAlpha),
    Math.sin(ds) * Math.cos(dm) - Math.cos(ds) * Math.sin(dm) * Math.cos(dAlpha),
  );

  // Parallactic angle q (angle between local Zenith vertical and North Celestial Pole)
  const ha = ((lastHours - moonRaHours) * 15) * DEG2RAD;
  const q = Math.atan2(
    Math.sin(ha),
    Math.tan(lat) * Math.cos(dm) - Math.sin(dm) * Math.cos(ha),
  );

  // Clockwise angle on sky from local Zenith (+Up) toward the sunlit limb:
  // North lies at +q clockwise from Zenith; East of North is counter-clockwise (-chi)
  const brightLimbCwFromZenithDeg = normalizeDeg((q - chi) * RAD2DEG);
  return {
    chiDeg: chi * RAD2DEG,
    parallacticDeg: q * RAD2DEG,
    brightLimbCwFromZenithDeg,
  };
}

/**
 * Computes full real-time lunar telemetry for a given Date, Observer, and optional daily cache.
 */
export function computeLunarState(date, observer, dailyCache = null) {
  const astroTime = Astronomy.MakeTime(date);
  const cache = dailyCache || computeLunarDailyCache(date, observer);

  const eqMoon = Astronomy.Equator(Astronomy.Body.Moon, astroTime, observer, true, true);
  const eqMoonJ2000 = Astronomy.Equator(Astronomy.Body.Moon, astroTime, observer, false, true);
  const eqSun = Astronomy.Equator(Astronomy.Body.Sun, astroTime, observer, true, true);
  const hor = Astronomy.Horizon(astroTime, observer, eqMoon.ra, eqMoon.dec, 'normal');
  const illum = Astronomy.Illumination(Astronomy.Body.Moon, astroTime);
  const lib = Astronomy.Libration(astroTime);
  const con = Astronomy.Constellation(eqMoonJ2000.ra, eqMoonJ2000.dec);

  // Phase longitude 0..360 (0=New, 90=First Quarter, 180=Full, 270=Last Quarter)
  const phaseAngleDeg = normalizeDeg(Astronomy.MoonPhase(astroTime));
  const fraction = phaseAngleDeg / 360;
  const isWaxing = phaseAngleDeg < 180;
  const phaseIndex = Math.floor(((fraction + 1 / 16) % 1) * 8);
  const phaseName = PHASE_NAMES[phaseIndex];

  // Exact lunar age since last New Moon; fall back to synodic fraction if date leaves cached lunation (e.g. fast-forward)
  const rawAgeDays = cache.prevNewMoon
    ? (date.getTime() - cache.prevNewMoon.getTime()) / 86400000
    : NaN;
  const ageDays = Number.isFinite(rawAgeDays) && rawAgeDays >= 0 && rawAgeDays < 29.6
    ? rawAgeDays
    : fraction * 29.530588853;

  const illumination = illum.phase_fraction;
  const illuminationPercent = Math.round(illumination * 1000) / 10;

  // Local Apparent Sidereal Time for parallactic angle
  const gastHours = Astronomy.SiderealTime(astroTime);
  const lastHours = ((gastHours + observer.longitude / 15) % 24 + 24) % 24;
  const orient = computeLunarBrightLimbZenithAngle(
    eqMoon.ra,
    eqMoon.dec,
    eqSun.ra,
    eqSun.dec,
    lastHours,
    observer.latitude,
  );

  // SVG crescent path draws lit limb on right (+90° CW) when waxing, left (270° CW) when waning
  const svgBaseLimbCw = isWaxing ? 90 : 270;
  const svgRotationDeg = ((orient.brightLimbCwFromZenithDeg - svgBaseLimbCw + 540) % 360) - 180;

  // Next primary syzygy milestone (fall back to synodic fraction if cached milestone has already passed)
  const msNow = date.getTime();
  const daysToFull = cache.nextFullMoon ? (cache.nextFullMoon.getTime() - msNow) / 86400000 : -1;
  const daysToNew = cache.nextNewMoon ? (cache.nextNewMoon.getTime() - msNow) / 86400000 : -1;
  let nextLunarEvent;
  let daysToNextEvent;
  if (daysToFull >= 0 && daysToNew >= 0) {
    nextLunarEvent = daysToFull <= daysToNew ? 'FULL MOON' : 'NEW MOON';
    daysToNextEvent = Math.min(daysToFull, daysToNew);
  } else {
    nextLunarEvent = fraction < 0.5 ? 'FULL MOON' : 'NEW MOON';
    daysToNextEvent = (fraction < 0.5 ? 0.5 - fraction : 1.0 - fraction) * 29.530588853;
  }

  return {
    phaseAngleDeg,
    fraction,
    ageDays,
    illumination,
    illuminationPercent,
    mag: illum.mag,
    phaseName,
    isWaxing,
    distanceKm: lib.dist_km,
    angularDiameterDeg: lib.diam_deg,
    angularDiameterArcmin: lib.diam_deg * 60,
    librationLatDeg: lib.elat,
    librationLonDeg: lib.elon,
    raHours: eqMoon.ra,
    raDeg: eqMoon.ra * 15,
    decDeg: eqMoon.dec,
    raFormatted: formatRightAscension(eqMoon.ra),
    decFormatted: formatSignedDeg(eqMoon.dec, 1),
    altDeg: hor.altitude,
    azDeg: hor.azimuth,
    constellation: con.name,
    constellationSymbol: con.symbol,
    visible: hor.altitude > 0,
    brightLimbCwFromZenithDeg: orient.brightLimbCwFromZenithDeg,
    parallacticDeg: orient.parallacticDeg,
    svgRotationDeg,
    moonrise: cache.moonrise,
    moonset: cache.moonset,
    nextNewMoon: cache.nextNewMoon,
    nextFirstQuarter: cache.nextFirstQuarter,
    nextFullMoon: cache.nextFullMoon,
    nextLastQuarter: cache.nextLastQuarter,
    nextPerigee: cache.nextPerigee,
    nextApogee: cache.nextApogee,
    isSupermoonNow: illumination > 0.98 && lib.dist_km <= SUPERMOON_THRESHOLD_KM,
    isNextFullSupermoon: cache.isNextFullSupermoon,
    nextLunarEvent,
    daysToNextEvent,
    isApproximation: false,
  };
}
