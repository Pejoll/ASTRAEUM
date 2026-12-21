/**
 * Passive zero-interaction desktop summaries for ASTRAEUM:
 * - #4 Passive Event Banner (within 48h of eclipses, meteor peaks, conjunctions, or Supermoons)
 * - #5 "Tonight" Summary Card (twilight, moonless dark window, visible planets, Tonight's Best DSOs)
 * - #6 Slow Ambient Caption Cycle (60-second rotating highlight of visible sky objects)
 */

import { formatTimeInZone, rotateUnitToHorizontal } from './astronomy-core.js';
import { DEEP_SKY_OBJECTS, isDsoTonightBest } from './dso-catalog.js';
import {
  localizeBodyName,
  localizeConstellationName,
  localizeLunarPhase,
} from '../core/i18n.js';

/**
 * Returns a concise passive banner object when an eclipse, meteor shower peak,
 * conjunction/opposition, or Supermoon occurs within 48 hours (or a shower is active now).
 */
export function getImminentEventBanner(snapshot, lang = 'en') {
  if (!snapshot) return null;
  const isMs = lang === 'ms';

  // 1. Active meteor shower radiant high right now
  const activeShower = (snapshot.activeShowers || []).find(
    (s) => s.daysFromPeak <= 1.2 && s.radiantAltDeg >= 10,
  );
  if (activeShower) {
    return {
      text: isMs
        ? `${activeShower.name} memuncak malam ini · ZHR ~${activeShower.zhr} · Alt ${Math.round(activeShower.radiantAltDeg)}°`
        : `${activeShower.name} peaking tonight · ZHR ~${activeShower.zhr} · Radiant Alt ${Math.round(activeShower.radiantAltDeg)}°`,
      jumpMs: activeShower.peakDate ? activeShower.peakDate.getTime() : null,
      category: 'meteor',
    };
  }

  // 2. Upcoming high/notable event within 48 hours
  const upcoming = (snapshot.events || []).find(
    (ev) => ev.daysAway >= -0.1 && ev.daysAway <= 2.0 && (ev.significance === 'high' || ev.category !== 'lunar'),
  );
  if (upcoming) {
    const hrs = Math.max(0, Math.round(upcoming.daysAway * 24));
    const when = hrs <= 1
      ? (isMs ? 'sekarang' : 'now')
      : hrs < 24
        ? (isMs ? `dalam ${hrs}j` : `in ${hrs}h`)
        : (isMs ? 'esok' : 'tomorrow');
    return {
      text: `${upcoming.name} · ${when}`,
      jumpMs: upcoming.date ? upcoming.date.getTime() : null,
      category: upcoming.category,
    };
  }

  return null;
}

/**
 * Summarizes tonight's observing window from existing snapshot ephemeris data.
 */
export function computeTonightSummary(snapshot, { magLimit = 5.5, use24h = true, lang = 'en' } = {}) {
  if (!snapshot) return null;
  const tz = snapshot.location?.timeZone;
  const isMs = lang === 'ms';

  const sunset = formatTimeInZone(snapshot.solar?.setTime, tz, use24h);
  const darkStart = formatTimeInZone(snapshot.solar?.astroDusk, tz, use24h);

  // Estimate moonless dark window cleanly from lunar illumination & moonrise/moonset
  let moonlessNote;
  const illum = snapshot.lunar?.illuminationPercent ?? 0;
  if (illum <= 15) {
    moonlessNote = isMs ? 'Gelap sepanjang malam (Bulan gelap)' : 'Dark all night (New/thin crescent)';
  } else if (snapshot.lunar?.visible) {
    const mSet = formatTimeInZone(snapshot.lunar?.moonset, tz, use24h);
    moonlessNote = isMs ? `Gelap selepas Bulan terbenam ${mSet}` : `Dark after Moonset ${mSet}`;
  } else {
    const mRise = formatTimeInZone(snapshot.lunar?.moonrise, tz, use24h);
    moonlessNote = isMs ? `Tiada Bulan hingga ${mRise}` : `Moonless until ${mRise}`;
  }

  const visiblePlanets = (snapshot.solarSystem?.planets || [])
    .filter((p) => p.visible)
    .map((p) => localizeBodyName(p.name, lang));

  const bestDsos = [];
  if (snapshot.matrices?.eqjToHor) {
    for (const d of DEEP_SKY_OBJECTS) {
      const h = rotateUnitToHorizontal(snapshot.matrices.eqjToHor, d.ux, d.uy, d.uz, true);
      if (isDsoTonightBest(d, h.altDeg, magLimit)) {
        bestDsos.push({ id: d.id, name: d.name, altDeg: h.altDeg, mag: d.mag, con: d.con });
      }
    }
    bestDsos.sort((a, b) => a.mag - b.mag);
  }

  return {
    sunset,
    darkStart,
    moonlessNote,
    visiblePlanets,
    bestDsos: bestDsos.slice(0, 4),
  };
}

/**
 * Builds a slow-cycling list of passive desktop captions for currently visible sky objects.
 */
export function buildAmbientCaptions(snapshot, { magLimit = 5.5, lang = 'en' } = {}) {
  if (!snapshot) return [];
  const captions = [];
  const isMs = lang === 'ms';

  // 1. Visible bright planets
  for (const p of (snapshot.solarSystem?.planets || [])) {
    if (!p.visible || p.altDeg < 5) continue;
    const name = localizeBodyName(p.name, lang);
    const con = localizeConstellationName(p.constellation, lang);
    const magStr = Number.isFinite(p.mag) ? `mag ${p.mag >= 0 ? '+' : '−'}${Math.abs(p.mag).toFixed(1)}` : '';
    const retro = p.isRetrograde ? ' ℞' : '';
    captions.push(`${name}${retro} · ${magStr} · Alt ${Math.round(p.altDeg)}° · ${con}`);
  }

  // 2. Moon if above horizon
  if (snapshot.lunar?.visible && snapshot.lunar.altDeg > 3) {
    const m = snapshot.lunar;
    const moonName = localizeBodyName('Moon', lang);
    const phase = localizeLunarPhase(m.phaseName, lang);
    const con = localizeConstellationName(m.constellation, lang);
    captions.push(
      isMs
        ? `${moonName} · ${phase} (${m.illuminationPercent.toFixed(0)}%) · Alt ${Math.round(m.altDeg)}° · ${con}`
        : `${moonName} · ${phase} (${m.illuminationPercent.toFixed(0)}%) · Alt ${Math.round(m.altDeg)}° · ${con}`,
    );
  }

  // 3. Top 3 Tonight's Best DSOs
  if (snapshot.matrices?.eqjToHor) {
    const best = [];
    for (const d of DEEP_SKY_OBJECTS) {
      const h = rotateUnitToHorizontal(snapshot.matrices.eqjToHor, d.ux, d.uy, d.uz, true);
      if (isDsoTonightBest(d, h.altDeg, magLimit)) {
        best.push({ d, altDeg: h.altDeg });
      }
    }
    best.sort((a, b) => a.d.mag - b.d.mag);
    for (const item of best.slice(0, 3)) {
      captions.push(`${item.d.id} ${item.d.name} · mag ${item.d.mag.toFixed(1)} · Alt ${Math.round(item.altDeg)}°`);
    }
  }

  return captions;
}
