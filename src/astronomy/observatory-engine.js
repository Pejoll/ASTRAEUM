/**
 * ASTRAEUM — Unified Cached Observatory Engine
 *
 * Central coordinator that caches expensive daily searches (rise/set, twilight,
 * lunar apsides/quarters, 180-day event calendar) and produces a coherent,
 * location-accurate astronomical snapshot for all visual and mechanical instruments.
 */

import {
  Astronomy,
  buildSkyMatrices,
  computeSolarState,
  computeTimeScales,
  makeObserver,
} from './astronomy-core.js';
import { computeLunarDailyCache, computeLunarState } from './lunar-system.js';
import { computePlanetaryRiseSetCache, computeSolarSystemSnapshot } from './planetary-system.js';
import { computeUpcomingEvents, getActiveMeteorShowers } from './astronomical-events.js';

export function createObservatoryEngine(locationManager) {
  let timeOffsetMs = 0;
  let lastDailyKey = '';
  let cachedSolarDaily = null;
  let cachedLunarDaily = null;
  let cachedPlanetRS = null;
  let cachedEvents = [];
  let cachedNextSolarEclipse = null;
  let cachedNextLunarEclipse = null;
  let lastSnapshot = null;
  let lastComputeMs = -Infinity;

  const localDayFormatters = new Map();
  function formatLocalDay(date, timeZone) {
    if (!timeZone) return date.toISOString().slice(0, 10);
    let fmt = localDayFormatters.get(timeZone);
    if (!fmt) {
      try {
        fmt = new Intl.DateTimeFormat('en-CA', {
          timeZone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        });
        localDayFormatters.set(timeZone, fmt);
      } catch {
        return date.toISOString().slice(0, 10);
      }
    }
    return fmt.format(date);
  }

  function makeDailyKey(date, loc, use24h) {
    const dayStr = formatLocalDay(date, loc.timeZone);
    return `${dayStr}|${loc.lat.toFixed(3)}|${loc.lon.toFixed(3)}|${loc.elevationM}|${loc.timeZone}|${use24h ? 1 : 0}`;
  }

  function invalidateCache() {
    lastDailyKey = '';
    lastComputeMs = -Infinity;
  }

  function getNowDate() {
    return new Date(Date.now() + timeOffsetMs);
  }

  /**
   * Computes (or returns cached 1 Hz) full astronomical snapshot for the active observer.
   */
  function getSnapshot({ force = false, use24h = true, nowDate = null, fastForward = false } = {}) {
    const date = nowDate || getNowDate();
    const nowWall = date.getTime();
    if (!force && lastSnapshot && Math.abs(nowWall - lastComputeMs) < 950) {
      return lastSnapshot;
    }

    const loc = locationManager.getActive();
    const observer = makeObserver(loc);
    const dailyKey = makeDailyKey(date, loc, use24h);
    const hasDailyCache = Boolean(cachedSolarDaily && cachedLunarDaily && cachedPlanetRS);

    if (dailyKey !== lastDailyKey && (!fastForward || !hasDailyCache)) {
      lastDailyKey = dailyKey;
      const fullSolar = computeSolarState(date, observer, null);
      cachedSolarDaily = {
        riseTime: fullSolar.riseTime,
        setTime: fullSolar.setTime,
        civilDawn: fullSolar.civilDawn,
        civilDusk: fullSolar.civilDusk,
        astroDawn: fullSolar.astroDawn,
        astroDusk: fullSolar.astroDusk,
      };
      cachedLunarDaily = computeLunarDailyCache(date, observer);
      cachedPlanetRS = computePlanetaryRiseSetCache(date, observer);
      cachedEvents = computeUpcomingEvents(date, observer, loc.timeZone, {
        horizonDays: 180,
        use24h,
      });
      const eclSearch = Astronomy.MakeTime(new Date(date.getTime() - 6 * 3600000));
      cachedNextSolarEclipse = Astronomy.SearchGlobalSolarEclipse(eclSearch);
      cachedNextLunarEclipse = Astronomy.SearchLunarEclipse(eclSearch);
    } else if (!fastForward && cachedLunarDaily) {
      // Refresh lunar milestones immediately after passing a cached Full or New Moon within the same UTC day
      const nowMs = date.getTime();
      const passedFull = cachedLunarDaily.nextFullMoon && nowMs > cachedLunarDaily.nextFullMoon.getTime();
      const passedNew = cachedLunarDaily.nextNewMoon && nowMs > cachedLunarDaily.nextNewMoon.getTime();
      if (passedFull || passedNew) {
        cachedLunarDaily = computeLunarDailyCache(date, observer);
      }
    } else if (fastForward) {
      // Advance eclipse peaks only after passing them so 3D eclipse visuals stay accurate without daily calendar stalls
      const nowMs = date.getTime();
      if (!cachedNextSolarEclipse || nowMs > cachedNextSolarEclipse.peak.date.getTime() + 3 * 3600000) {
        cachedNextSolarEclipse = Astronomy.SearchGlobalSolarEclipse(Astronomy.MakeTime(new Date(nowMs - 6 * 3600000)));
      }
      if (!cachedNextLunarEclipse || nowMs > cachedNextLunarEclipse.peak.date.getTime() + 3 * 3600000) {
        cachedNextLunarEclipse = Astronomy.SearchLunarEclipse(Astronomy.MakeTime(new Date(nowMs - 6 * 3600000)));
      }
    }

    // Live eclipse state (active within ±2.5 hours of exact global/lunar eclipse peak)
    const solarDiffHrs = cachedNextSolarEclipse
      ? Math.abs(date.getTime() - cachedNextSolarEclipse.peak.date.getTime()) / 3600000
      : Infinity;
    const lunarDiffHrs = cachedNextLunarEclipse
      ? Math.abs(date.getTime() - cachedNextLunarEclipse.peak.date.getTime()) / 3600000
      : Infinity;
    const eclipseState = {
      solarEclipseActive: solarDiffHrs <= 2.5,
      solarEclipseIntensity: solarDiffHrs <= 2.5 ? Math.max(0, 1 - solarDiffHrs / 2.5) : 0,
      lunarEclipseActive: lunarDiffHrs <= 2.5,
      lunarEclipseIntensity: lunarDiffHrs <= 2.5 ? Math.max(0, 1 - lunarDiffHrs / 2.5) : 0,
    };

    const time = computeTimeScales(date, loc.lon);
    const solar = computeSolarState(date, observer, cachedSolarDaily);
    const lunar = computeLunarState(date, observer, cachedLunarDaily);
    const solarSystem = computeSolarSystemSnapshot(date, observer, cachedPlanetRS);
    const matrices = buildSkyMatrices(time.astroTime, observer);
    const activeShowers = getActiveMeteorShowers(date, observer);

    lastComputeMs = nowWall;
    lastSnapshot = {
      date,
      location: loc,
      observer,
      time,
      solar,
      lunar,
      solarSystem,
      matrices,
      events: cachedEvents,
      activeShowers,
      eclipseState,
      // Backwards-compatible ephemeris summary fields for existing dashboard/compass consumers
      ephemeris: {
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
        equationOfTimeMin: solar.equationOfTimeMin,
        equationOfTimeFormatted: solar.equationOfTimeFormatted,
        nextLunarEvent: lunar.nextLunarEvent,
        daysToNextEvent: lunar.daysToNextEvent,
        isApproximation: false,
      },
    };

    return lastSnapshot;
  }

  locationManager.subscribe(() => {
    invalidateCache();
  });

  return {
    getSnapshot,
    invalidateCache,
    getNowDate,
    setTimeOffsetMs(ms) {
      timeOffsetMs = Number.isFinite(ms) ? ms : 0;
      lastComputeMs = -Infinity;
    },
    getTimeOffsetMs: () => timeOffsetMs,
  };
}
