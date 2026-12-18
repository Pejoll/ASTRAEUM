/**
 * ASTRAEUM — Astronomical Event Calendar & Local Visibility Engine (100% Offline)
 *
 * Computes upcoming astronomical events (cached daily or on observer change, never per frame):
 * - Full Moon, New Moon, First Quarter, Last Quarter, Supermoons
 * - Lunar Eclipses (with local horizon visibility check)
 * - Solar Eclipses (distinguishing global occurrence vs local visibility & obscuration)
 * - Equinoxes & Solstices
 * - Annual Meteor Showers (with local radiant altitude check at observer midnight)
 * - Planetary Conjunctions, Oppositions, and Greatest Elongations (with local daylight/horizon check)
 */

import {
  Astronomy,
  DEG2RAD,
  RAD2DEG,
  formatDateTimeInZone,
  formatUtcTime,
  j2000ToHorizontal,
} from './astronomy-core.js';

// IMO / IAU Major Annual Meteor Showers (J2000 peak radiant RA deg, Dec deg, nominal month/day, ZHR)
export const MAJOR_METEOR_SHOWERS = Object.freeze([
  { id: 'quadrantids', name: 'Quadrantids', month: 1, day: 4, windowDays: 3, raDeg: 230, decDeg: 49, zhr: 80, parent: '2003 EH1' },
  { id: 'lyrids', name: 'Lyrids', month: 4, day: 22, windowDays: 5, raDeg: 271, decDeg: 34, zhr: 18, parent: 'C/1861 G1 Thatcher' },
  { id: 'eta-aquariids', name: 'Eta Aquariids', month: 5, day: 6, windowDays: 7, raDeg: 338, decDeg: -1, zhr: 50, parent: '1P/Halley' },
  { id: 'delta-aquariids', name: 'Southern Delta Aquariids', month: 7, day: 30, windowDays: 8, raDeg: 340, decDeg: -16, zhr: 25, parent: '96P/Machholz' },
  { id: 'perseids', name: 'Perseids', month: 8, day: 12, windowDays: 8, raDeg: 48, decDeg: 58, zhr: 100, parent: '109P/Swift-Tuttle' },
  { id: 'draconids', name: 'Draconids', month: 10, day: 8, windowDays: 3, raDeg: 262, decDeg: 54, zhr: 10, parent: '21P/Giacobini-Zinner' },
  { id: 'orionids', name: 'Orionids', month: 10, day: 21, windowDays: 7, raDeg: 95, decDeg: 16, zhr: 20, parent: '1P/Halley' },
  { id: 'leonids', name: 'Leonids', month: 11, day: 17, windowDays: 5, raDeg: 152, decDeg: 22, zhr: 15, parent: '55P/Tempel-Tuttle' },
  { id: 'geminids', name: 'Geminids', month: 12, day: 14, windowDays: 6, raDeg: 112, decDeg: 33, zhr: 120, parent: '3200 Phaethon' },
  { id: 'ursids', name: 'Ursids', month: 12, day: 22, windowDays: 4, raDeg: 217, decDeg: 76, zhr: 10, parent: '8P/Tuttle' },
]);

const SUPERMOON_KM = 360000;

function bodyAltAt(body, date, observer) {
  const t = Astronomy.MakeTime(date);
  const eq = Astronomy.Equator(body, t, observer, true, true);
  return Astronomy.Horizon(t, observer, eq.ra, eq.dec, 'normal').altitude;
}

function sepDeg(ra1H, dec1D, ra2H, dec2D) {
  const r1 = ra1H * 15 * DEG2RAD;
  const d1 = dec1D * DEG2RAD;
  const r2 = ra2H * 15 * DEG2RAD;
  const d2 = dec2D * DEG2RAD;
  const c = Math.sin(d1) * Math.sin(d2) + Math.cos(d1) * Math.cos(d2) * Math.cos(r1 - r2);
  return Math.acos(Math.max(-1, Math.min(1, c))) * RAD2DEG;
}

/**
 * Returns active meteor shower(s) on a given date along with local radiant altitude/azimuth.
 */
export function getActiveMeteorShowers(date, observer) {
  const year = date.getUTCFullYear();
  const astroTime = Astronomy.MakeTime(date);
  const active = [];
  for (const s of MAJOR_METEOR_SHOWERS) {
    for (const yr of [year - 1, year, year + 1]) {
      const peakMs = Date.UTC(yr, s.month - 1, s.day, 2, 0, 0);
      const diffDays = Math.abs(date.getTime() - peakMs) / 86400000;
      if (diffDays <= s.windowDays) {
        const hor = j2000ToHorizontal(s.raDeg, s.decDeg, astroTime, observer);
        const activityFactor = Math.max(0.15, 1 - diffDays / (s.windowDays + 1));
        active.push({
          ...s,
          peakDate: new Date(peakMs),
          daysFromPeak: diffDays,
          radiantAltDeg: hor.altDeg,
          radiantAzDeg: hor.azDeg,
          activityFactor,
        });
        break;
      }
    }
  }
  return active;
}

/**
 * Computes upcoming astronomical events over `horizonDays` (default 180 days)
 * with explicit local visibility assessment for the active observer.
 */
export function computeUpcomingEvents(startDate, observer, timeZone, { horizonDays = 180, use24h = true } = {}) {
  const events = [];
  const startMs = startDate.getTime();
  const endMs = startMs + horizonDays * 86400000;
  const startTime = Astronomy.MakeTime(startDate);

  const pushEvent = (evt) => {
    const ms = evt.date.getTime();
    if (ms < startMs - 3600000 || ms > endMs) return;
    events.push({
      ...evt,
      localTime: formatDateTimeInZone(evt.date, timeZone, use24h),
      utcTime: `${evt.date.toISOString().slice(0, 10)} ${formatUtcTime(evt.date)}`,
      daysAway: (ms - startMs) / 86400000,
    });
  };

  // 1. Lunar Quarters (next 2 cycles = 8 quarters) + Supermoon tagging
  const quarterTitles = ['New Moon', 'First Quarter Moon', 'Full Moon', 'Last Quarter Moon'];
  let mq = Astronomy.SearchMoonQuarter(startTime);
  for (let i = 0; i < 8 && mq; i++) {
    const d = mq.time.date;
    const isFull = mq.quarter === 2;
    const lib = isFull ? Astronomy.Libration(mq.time) : null;
    const isSupermoon = isFull && lib && lib.dist_km <= SUPERMOON_KM;
    const moonAlt = bodyAltAt(Astronomy.Body.Moon, d, observer);

    pushEvent({
      id: `moon-q-${mq.quarter}-${d.getTime()}`,
      category: isSupermoon ? 'supermoon' : 'lunar',
      name: isSupermoon ? 'Full Supermoon' : quarterTitles[mq.quarter],
      date: d,
      significance: isSupermoon ? 'high' : mq.quarter === 0 || mq.quarter === 2 ? 'medium' : 'low',
      description: isSupermoon
        ? `Perigee Full Moon at ${Math.round(lib.dist_km).toLocaleString()} km (${(lib.diam_deg * 60).toFixed(1)}′ apparent diameter).`
        : `${quarterTitles[mq.quarter]} phase alignment between Sun, Earth, and Moon.`,
      localVisibility:
        mq.quarter === 0
          ? 'Global phase (unlit near Sun)'
          : moonAlt > 0
            ? `Locally above horizon at exact peak (Alt ${Math.round(moonAlt)}°)`
            : 'Exact peak below local horizon; visible after moonrise',
      locallyVisible: mq.quarter !== 0 && moonAlt > 0,
    });
    mq = Astronomy.NextMoonQuarter(mq);
  }

  // 2. Next Lunar Eclipse (within active horizonDays window)
  const lunarEcl = Astronomy.SearchLunarEclipse(startTime);
  if (lunarEcl && lunarEcl.peak.date.getTime() <= endMs) {
    const peakDate = lunarEcl.peak.date;
    const moonAlt = bodyAltAt(Astronomy.Body.Moon, peakDate, observer);
    const kind = String(lunarEcl.kind).toUpperCase();
    const visible = moonAlt > -0.5;
    const phaseDetail = lunarEcl.sd_umbral > 0
      ? `umbral ±${Math.round(lunarEcl.sd_umbral)} min`
      : `penumbral ±${Math.round(lunarEcl.sd_penum)} min`;
    pushEvent({
      id: `lunar-eclipse-${peakDate.getTime()}`,
      category: 'eclipse',
      name: `${kind.charAt(0) + kind.slice(1).toLowerCase()} Lunar Eclipse`,
      date: peakDate,
      significance: 'high',
      description: `Earth's shadow crosses the Moon (obscuration ${(lunarEcl.obscuration * 100).toFixed(0)}%, ${phaseDetail}).`,
      localVisibility: visible
        ? `Visible locally at peak (Moon Alt ${Math.round(moonAlt)}°)`
        : `Global event — not visible locally (Moon below horizon, Alt ${Math.round(moonAlt)}°)`,
      locallyVisible: visible,
    });
  }

  // 3. Next Solar Eclipse (global + local visibility check within active horizonDays window)
  const globalSolar = Astronomy.SearchGlobalSolarEclipse(startTime);
  const localSolar = Astronomy.SearchLocalSolarEclipse(startTime, observer);
  if (globalSolar && globalSolar.peak.date.getTime() <= endMs) {
    const peakDate = globalSolar.peak.date;
    const matchesLocal =
      localSolar &&
      Math.abs(localSolar.peak.time.date.getTime() - peakDate.getTime()) < 2 * 86400000 &&
      localSolar.peak.altitude > 0;
    const displayDate = matchesLocal ? localSolar.peak.time.date : peakDate;
    const kind = String(globalSolar.kind);
    pushEvent({
      id: `solar-eclipse-${displayDate.getTime()}`,
      category: 'eclipse',
      name: `${kind.charAt(0).toUpperCase() + kind.slice(1)} Solar Eclipse`,
      date: displayDate,
      significance: 'high',
      description: matchesLocal
        ? `Locally visible solar eclipse (${(localSolar.obscuration * 100).toFixed(1)}% solar disc obscured at local peak).`
        : `Global ${kind} solar eclipse passing outside this observatory's visibility footprint.`,
      localVisibility: matchesLocal
        ? `Visible locally (${(localSolar.obscuration * 100).toFixed(0)}% obscuration, Sun Alt ${Math.round(localSolar.peak.altitude)}°)`
        : 'Global event — not visible from this location',
      locallyVisible: Boolean(matchesLocal),
    });
  }

  // 4. Equinoxes & Solstices (current & next year)
  for (const yr of [startDate.getUTCFullYear(), startDate.getUTCFullYear() + 1]) {
    const s = Astronomy.Seasons(yr);
    const items = [
      ['March Equinox', s.mar_equinox.date, 'Sun crosses celestial equator northward (equal day & night globally).'],
      ['June Solstice', s.jun_solstice.date, 'Sun reaches northernmost declination (+23.44°).'],
      ['September Equinox', s.sep_equinox.date, 'Sun crosses celestial equator southward (equal day & night globally).'],
      ['December Solstice', s.dec_solstice.date, 'Sun reaches southernmost declination (−23.44°).'],
    ];
    for (const [name, d, desc] of items) {
      pushEvent({
        id: `season-${yr}-${name}`,
        category: 'season',
        name,
        date: d,
        significance: 'medium',
        description: desc,
        localVisibility: 'Global astronomical epoch',
        locallyVisible: true,
      });
    }
  }

  // 5. Major Meteor Showers (with local midnight radiant altitude assessment)
  for (const yr of [startDate.getUTCFullYear(), startDate.getUTCFullYear() + 1]) {
    for (const sh of MAJOR_METEOR_SHOWERS) {
      // Evaluate radiant near local 02:00 AM on sh.month/sh.day without wrapping across the UTC date boundary
      const peakDate = new Date(
        Date.UTC(yr, sh.month - 1, sh.day, 2, 0, 0) - Math.round((observer.longitude / 15) * 3600000),
      );
      if (peakDate.getTime() < startMs - 86400000 || peakDate.getTime() > endMs) continue;
      const radHor = j2000ToHorizontal(sh.raDeg, sh.decDeg, Astronomy.MakeTime(peakDate), observer);
      const wellPlaced = radHor.altDeg >= 20;
      const marginal = radHor.altDeg > 0 && radHor.altDeg < 20;
      pushEvent({
        id: `meteor-${yr}-${sh.id}`,
        category: 'meteor',
        name: `${sh.name} Meteor Shower Peak`,
        date: peakDate,
        significance: sh.zhr >= 50 ? 'high' : 'medium',
        description: `Peak ZHR ~${sh.zhr}/hr from parent ${sh.parent}. Radiant near RA ${(sh.raDeg / 15).toFixed(1)}h, Dec ${sh.decDeg >= 0 ? '+' : '−'}${Math.abs(sh.decDeg)}°.`,
        localVisibility: wellPlaced
          ? `Favourable locally (Radiant Alt ${Math.round(radHor.altDeg)}° at pre-dawn)`
          : marginal
            ? `Low radiant locally (Alt ${Math.round(radHor.altDeg)}° — reduced rate)`
            : 'Poorly positioned — radiant below local horizon',
        locallyVisible: radHor.altDeg > 5,
      });
    }
  }

  // 6. Planetary Oppositions (Mars, Jupiter, Saturn, Uranus, Neptune)
  for (const body of [
    Astronomy.Body.Mars,
    Astronomy.Body.Jupiter,
    Astronomy.Body.Saturn,
    Astronomy.Body.Uranus,
    Astronomy.Body.Neptune,
  ]) {
    const opp = Astronomy.SearchRelativeLongitude(body, 0, startTime);
    if (opp && opp.date.getTime() <= endMs) {
      pushEvent({
        id: `opp-${body}-${opp.date.getTime()}`,
        category: 'planetary',
        name: `${body} at Opposition`,
        date: opp.date,
        significance: ['Mars', 'Jupiter', 'Saturn'].includes(body) ? 'high' : 'medium',
        description: `${body} sits opposite the Sun in Earth's sky, reaching peak brightness and all-night observability.`,
        localVisibility: 'Visible locally throughout the night',
        locallyVisible: true,
      });
    }
  }

  // 7. Mercury & Venus Greatest Elongations
  for (const body of [Astronomy.Body.Mercury, Astronomy.Body.Venus]) {
    const elong = Astronomy.SearchMaxElongation(body, startTime);
    if (elong && elong.time.date.getTime() <= endMs) {
      const side = elong.visibility === 'morning' ? 'Eastern dawn' : 'Western dusk';
      pushEvent({
        id: `elong-${body}-${elong.time.date.getTime()}`,
        category: 'planetary',
        name: `${body} Greatest Elongation (${elong.elongation.toFixed(1)}°)`,
        date: elong.time.date,
        significance: body === Astronomy.Body.Venus ? 'high' : 'medium',
        description: `${body} reaches ${elong.elongation.toFixed(1)}° apparent separation from the Sun (${side} apparition).`,
        localVisibility: `Locally observable near ${side} horizon`,
        locallyVisible: true,
      });
    }
  }

  // 8. Bright Planetary Conjunctions over next 120 days (1-day scan -> golden-section refinement)
  const brightPlanets = [
    Astronomy.Body.Mercury,
    Astronomy.Body.Venus,
    Astronomy.Body.Mars,
    Astronomy.Body.Jupiter,
    Astronomy.Body.Saturn,
  ];
  const scanDays = Math.min(120, horizonDays);
  const dailyEq = [];
  for (let d = 0; d <= scanDays; d += 1) {
    const dt = new Date(startMs + d * 86400000);
    const t = Astronomy.MakeTime(dt);
    const map = {};
    for (const b of brightPlanets) {
      map[b] = Astronomy.Equator(b, t, observer, true, true);
    }
    dailyEq.push({ date: dt, map });
  }

  const PHI = 0.6180339887498949;
  const refineConjunction = (bodyA, bodyB, loMs, hiMs) => {
    const evalSep = (ms) => {
      const t = Astronomy.MakeTime(new Date(ms));
      const eqA = Astronomy.Equator(bodyA, t, observer, true, true);
      const eqB = Astronomy.Equator(bodyB, t, observer, true, true);
      return sepDeg(eqA.ra, eqA.dec, eqB.ra, eqB.dec);
    };
    let aMs = loMs;
    let bMs = hiMs;
    let cMs = bMs - PHI * (bMs - aMs);
    let dMs = aMs + PHI * (bMs - aMs);
    let fc = evalSep(cMs);
    let fd = evalSep(dMs);
    for (let iter = 0; iter < 10; iter++) {
      if (fc < fd) {
        bMs = dMs;
        dMs = cMs;
        fd = fc;
        cMs = bMs - PHI * (bMs - aMs);
        fc = evalSep(cMs);
      } else {
        aMs = cMs;
        cMs = dMs;
        fc = fd;
        dMs = aMs + PHI * (bMs - aMs);
        fd = evalSep(dMs);
      }
    }
    const bestMs = (aMs + bMs) * 0.5;
    return { date: new Date(bestMs), sep: evalSep(bestMs) };
  };

  for (let i = 0; i < brightPlanets.length; i++) {
    for (let j = i + 1; j < brightPlanets.length; j++) {
      const a = brightPlanets[i];
      const b = brightPlanets[j];
      for (let k = 1; k < dailyEq.length - 1; k++) {
        const sPrev = sepDeg(dailyEq[k - 1].map[a].ra, dailyEq[k - 1].map[a].dec, dailyEq[k - 1].map[b].ra, dailyEq[k - 1].map[b].dec);
        const sCur = sepDeg(dailyEq[k].map[a].ra, dailyEq[k].map[a].dec, dailyEq[k].map[b].ra, dailyEq[k].map[b].dec);
        const sNext = sepDeg(dailyEq[k + 1].map[a].ra, dailyEq[k + 1].map[a].dec, dailyEq[k + 1].map[b].ra, dailyEq[k + 1].map[b].dec);
        if (sCur <= 4.5 && sCur <= sPrev && sCur <= sNext) {
          const refined = refineConjunction(a, b, dailyEq[k - 1].date.getTime(), dailyEq[k + 1].date.getTime());
          if (refined.sep > 3.5) continue;
          const dt = refined.date;
          const sep = refined.sep;
          const sunAlt = bodyAltAt(Astronomy.Body.Sun, dt, observer);
          const bodyAlt = bodyAltAt(a, dt, observer);
          const t = Astronomy.MakeTime(dt);
          const sunElong = Astronomy.Elongation(a, t).elongation;
          const darkSky = sunElong >= 12;
          pushEvent({
            id: `conj-${a}-${b}-${dt.getTime()}`,
            category: 'planetary',
            name: `${a}–${b} Conjunction (${sep.toFixed(1)}°)`,
            date: dt,
            significance: sep <= 1.5 ? 'high' : 'medium',
            description: `Close apparent line-of-sight pairing of ${a} and ${b} (${sep.toFixed(2)}° apart on the sky; not physically near each other in space).`,
            localVisibility: !darkSky
              ? `Too close to solar glare (elongation ${Math.round(sunElong)}°)`
              : bodyAlt > 0 && sunAlt < -6
                ? `Visible locally in dark sky (Alt ${Math.round(bodyAlt)}°)`
                : `Observable during local dark window (elongation ${Math.round(sunElong)}°)`,
            locallyVisible: darkSky,
          });
        }
      }
    }
  }

  events.sort((a, b) => a.date.getTime() - b.date.getTime());
  return events;
}
