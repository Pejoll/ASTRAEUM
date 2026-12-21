import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  Astronomy,
  buildSkyMatrices,
  computeAstronomicalJumpTime,
  computeSolarState,
  computeTimeScales,
  j2000StarUnitVector,
  j2000ToHorizontal,
  makeObserver,
  rotateUnitToHorizontal,
} from '../src/astronomy/astronomy-core.js';
import {
  BUILTIN_OBSERVATORIES,
  createObserverLocationManager,
  formatUtcOffsetForZone,
} from '../src/astronomy/observer-location.js';
import { computeLunarState } from '../src/astronomy/lunar-system.js';
import { computeSolarSystemSnapshot } from '../src/astronomy/planetary-system.js';
import { computeUpcomingEvents } from '../src/astronomy/astronomical-events.js';
import { projectHorizontalToStage } from '../src/astronomy/sky-projection.js';
import { getClockHandAngles, getClockSnapshot } from '../src/core/clock.js';
import { createObservatoryEngine } from '../src/astronomy/observatory-engine.js';
import { bortleToMagLimit, computeEnvironmentState } from '../src/effects/environment.js';
import { DEEP_SKY_OBJECTS, isDsoTonightBest } from '../src/astronomy/dso-catalog.js';
import {
  VALID_LANGUAGES,
  getLocale,
  localizeBodyName,
  localizeConstellationName,
  localizeLunarPhase,
  localizeSectorName,
} from '../src/core/i18n.js';
import { detectRecommendedQuality, getLookPresetPatch } from '../src/core/performance.js';
import {
  buildAmbientCaptions,
  computeTonightSummary,
  getImminentEventBanner,
} from '../src/astronomy/passive-summary.js';
import { parseTle, predictNextPass, propagateTleToHorizontal } from '../src/astronomy/satellite-passes.js';
import { createSettingsStore } from '../src/core/settings.js';
import { createAnimationLoop } from '../src/core/animation.js';
import { createCelestialSkyLayer } from '../src/celestial/celestial-sky.js';
import { getActiveLyricLine, parseLrc } from '../src/effects/lyrics.js';
import {
  THEME_KEYS,
  THEME_3D_PALETTES,
  THEME_MOON_PALETTES,
  THEME_STAR_TINT_HEX,
  THEME_VISUALIZER_PALETTES,
  THEME_NEBULA_COLORS,
  THEME_PARTICLE_COLORS,
} from '../src/core/themes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../public/assets/data');

// 1. UTC & Timezone Conversions
test('1. UTC, Julian Date, and observer timezone conversions are consistent', () => {
  const j2000 = new Date('2000-01-01T12:00:00.000Z');
  const snap = getClockSnapshot(j2000, true, 'Asia/Kuala_Lumpur');
  assert.ok(Math.abs(snap.julianDate - 2451545.0) < 1e-6, `Expected J2000 JD 2451545.0, got ${snap.julianDate}`);
  assert.equal(snap.timeString, '20:00');
  assert.equal(snap.utcTimeString, '12:00:00 UTC');
  assert.equal(formatUtcOffsetForZone(j2000, 'Asia/Kuala_Lumpur'), 'UTC+08:00');
  assert.equal(formatUtcOffsetForZone(j2000, 'UTC'), 'UTC+00:00');
});

// 2. Sidereal Time Calculations (GMST / GAST / LMST / LAST)
test('2. Sidereal time matches J2000.0 IAU reference and distinguishes GMST/GAST/LMST/LAST', () => {
  const j2000 = new Date('2000-01-01T12:00:00.000Z');
  const klLon = 101.6869;
  const ts = computeTimeScales(j2000, klLon);
  // IAU J2000.0 GMST = 280.46061837 deg (18.697374558 hours)
  assert.ok(Math.abs(ts.gmstDeg - 280.4606) < 0.02, `Expected GMST ~280.46°, got ${ts.gmstDeg}`);
  // LMST = (GMST + lon) mod 360
  const expectedLmst = (ts.gmstDeg + klLon) % 360;
  assert.ok(Math.abs(ts.lmstDeg - expectedLmst) < 1e-6);
  // TT - UT (ΔT) at J2000 is ~63.8 seconds
  assert.ok(ts.deltaTSec > 60 && ts.deltaTSec < 68, `Unexpected ΔT at J2000: ${ts.deltaTSec}s`);
  // GAST and GMST differ by the Equation of the Equinoxes (< 1.2s)
  assert.ok(Math.abs(ts.eqEquinoxesSec) < 1.5);
});

// 3. RA/DEC -> Altitude/Azimuth Transformations across Latitudes
test('3. Polaris altitude tracks observer latitude across London, Kuala Lumpur, and Sydney', () => {
  const date = new Date('2026-12-16T16:00:00Z');
  const time = computeTimeScales(date, 0);
  // Polaris J2000: RA 37.9463 deg, Dec +89.2641 deg
  const london = makeObserver({ lat: 51.4769, lon: 0, elevationM: 46 });
  const kl = makeObserver({ lat: 3.139, lon: 101.6869, elevationM: 56 });
  const sydney = makeObserver({ lat: -33.8688, lon: 151.2093, elevationM: 58 });

  const polLon = j2000ToHorizontal(37.9463, 89.2641, time.astroTime, london);
  const polKl = j2000ToHorizontal(37.9463, 89.2641, time.astroTime, kl);
  const polSyd = j2000ToHorizontal(37.9463, 89.2641, time.astroTime, sydney);

  assert.ok(Math.abs(polLon.altDeg - 51.48) < 1.2, `Polaris Alt from London: ${polLon.altDeg}`);
  assert.ok(Math.abs(polKl.altDeg - 3.14) < 1.2, `Polaris Alt from KL: ${polKl.altDeg}`);
  assert.ok(polSyd.altDeg < -32, `Polaris should be far below Sydney horizon, got ${polSyd.altDeg}`);
});

// 4. Horizon Visibility across Hemispheres (Crux / Acrux)
test('4. Acrux (Crux) is circumpolar in Sydney and permanently below horizon in London', () => {
  const date = new Date('2026-05-15T12:00:00Z'); // Evening in Sydney, noon in London
  const time = computeTimeScales(date, 0);
  // Acrux J2000: RA 186.6495 deg, Dec -63.0991 deg
  const london = makeObserver({ lat: 51.4769, lon: 0, elevationM: 46 });
  const sydney = makeObserver({ lat: -33.8688, lon: 151.2093, elevationM: 58 });

  const acruxLondon = j2000ToHorizontal(186.6495, -63.0991, time.astroTime, london);
  const acruxSydney = j2000ToHorizontal(186.6495, -63.0991, time.astroTime, sydney);

  assert.ok(acruxLondon.altDeg < -10, `Acrux must be below horizon from London, got ${acruxLondon.altDeg}`);
  assert.ok(acruxSydney.altDeg > 50, `Acrux should be high in Sydney sky in May evening, got ${acruxSydney.altDeg}`);
});

// 5 & 6. Lunar Phase, Illumination, Distance & Hemisphere Orientation
test('5 & 6. Lunar phase, illumination, distance, and hemisphere bright-limb orientation', () => {
  const obsKL = makeObserver({ lat: 3.139, lon: 101.6869, elevationM: 56 });
  const obsLon = makeObserver({ lat: 51.4769, lon: 0, elevationM: 46 });
  const obsSyd = makeObserver({ lat: -33.8688, lon: 151.2093, elevationM: 58 });

  // Known Full Moon: 2026-12-24 ~01:28 UTC
  const fullMoonDate = new Date('2026-12-24T01:28:00Z');
  const full = computeLunarState(fullMoonDate, obsKL);
  assert.equal(full.phaseName, 'FULL MOON');
  assert.ok(full.illuminationPercent >= 99.0, `Expected >=99% illumination at Full Moon, got ${full.illuminationPercent}%`);
  assert.ok(full.distanceKm > 350000 && full.distanceKm < 410000);
  assert.ok(full.angularDiameterArcmin > 28 && full.angularDiameterArcmin < 35);

  // Known New Moon: 2026-12-09 ~00:52 UTC
  const newMoonDate = new Date('2026-12-09T00:52:00Z');
  const newM = computeLunarState(newMoonDate, obsKL);
  assert.equal(newM.phaseName, 'NEW MOON');
  assert.ok(newM.illuminationPercent <= 1.5, `Expected <=1.5% illumination at New Moon, got ${newM.illuminationPercent}%`);

  // Waxing Crescent orientation must differ substantially between London (+51°) and Sydney (-34°)
  const cresDate = new Date('2026-12-14T12:00:00Z');
  const mLon = computeLunarState(cresDate, obsLon);
  const mSyd = computeLunarState(cresDate, obsSyd);
  assert.notEqual(Math.round(mLon.svgRotationDeg), Math.round(mSyd.svgRotationDeg));
});

// 7. Planetary Positions (Full Solar System + Jupiter Moons + Saturn Rings)
test('7. Real-time solar system computes all 9 bodies with Jupiter moons and Saturn rings', () => {
  const date = new Date('2026-12-16T16:00:00Z');
  const obs = makeObserver({ lat: 3.139, lon: 101.6869, elevationM: 56 });
  const ss = computeSolarSystemSnapshot(date, obs);

  assert.equal(ss.bodies.length, 8); // Sun + 7 planets
  assert.ok(ss.earth && ss.earth.helioDistAu > 0.98 && ss.earth.helioDistAu < 1.02);
  const jup = ss.byId.jupiter;
  const sat = ss.byId.saturn;
  assert.ok(jup && Array.isArray(jup.galileanMoons) && jup.galileanMoons.length === 4);
  assert.ok(sat && Number.isFinite(sat.ringTiltDeg));
  for (const b of ss.bodies) {
    assert.ok(Number.isFinite(b.raHours) && Number.isFinite(b.decDeg));
    assert.ok(Number.isFinite(b.altDeg) && Number.isFinite(b.azDeg));
    assert.ok(b.distanceAu > 0);
    assert.ok(typeof b.constellation === 'string' && b.constellation.length > 0);
  }
});

// 8 & 9. Solar Altitude, Solstice Noon & Sunrise/Sunset Validation
test('8 & 9. Solar altitude at Greenwich June Solstice noon and valid sunrise/sunset times', () => {
  const greenwich = makeObserver({ lat: 51.4769, lon: 0, elevationM: 46 });
  // Solar noon on June Solstice 2026 at Greenwich (~12:01 UTC): Alt ≈ 90 - 51.48 + 23.44 = 61.96°
  const solsticeNoon = new Date('2026-06-21T12:01:00Z');
  const sol = computeSolarState(solsticeNoon, greenwich);
  assert.ok(Math.abs(sol.altDeg - 61.96) < 0.6, `Expected Greenwich June solstice noon Alt ~61.96°, got ${sol.altDeg}`);
  assert.ok(sol.equationOfTimeMin > -18 && sol.equationOfTimeMin < 18, `Unexpected EoT: ${sol.equationOfTimeMin}`);
  assert.match(sol.equationOfTimeFormatted, /^[+−]\d+m \d{2}s$/);
  assert.equal(sol.twilightPhase, 'day');
  assert.ok(sol.riseTime instanceof Date && sol.setTime instanceof Date);
  assert.ok(sol.riseTime.getTime() < sol.setTime.getTime(), 'Sunrise should precede sunset');

  // Verify dynamic day/night lighting responds to solar altitude
  const dayEnv = computeEnvironmentState(sol.altDeg, { enabled: true });
  const nightEnv = computeEnvironmentState(-25, { enabled: true });
  assert.equal(dayEnv.phase, 'day');
  assert.equal(nightEnv.phase, 'night');
  assert.ok(nightEnv.starVisibility > dayEnv.starVisibility);
});

// 10. Observer Location System (including 0° Equator / Prime Meridian bug regression check!)
test('10. Observer location manager handles 0° lat/lon, presets, and saved sites cleanly', () => {
  const mgr = createObserverLocationManager();
  assert.ok(BUILTIN_OBSERVATORIES.length >= 20);

  // Critical regression test: lat=0, lon=0 must NOT silently reset to Kuala Lumpur!
  const nullIsland = mgr.setManual({ name: 'Equator Prime', lat: 0, lon: 0, elevationM: 0, timeZone: 'UTC' });
  assert.equal(nullIsland.lat, 0);
  assert.equal(nullIsland.lon, 0);

  const tokyo = mgr.selectPreset('tokyo');
  assert.ok(Math.abs(tokyo.lat - 35.6762) < 0.01);

  const saved = mgr.saveCurrent('My Rooftop Dome');
  assert.equal(saved.name, 'My Rooftop Dome');
  assert.equal(mgr.renameSaved(saved.id, 'Backyard Observatory'), true);
  assert.equal(mgr.getActive().name, 'Backyard Observatory');
  assert.equal(mgr.deleteSaved(saved.id), true);
});

// 11. Astronomical Event Calendar & Local Visibility Assessment
test('11. Event calendar predicts upcoming lunar phases, seasons, eclipses, showers & planetary events', () => {
  const date = new Date('2026-12-17T00:00:00Z');
  const obs = makeObserver({ lat: 3.139, lon: 101.6869, elevationM: 56 });
  const events = computeUpcomingEvents(date, obs, 'Asia/Kuala_Lumpur', { horizonDays: 180 });

  assert.ok(events.length >= 15, `Expected >=15 upcoming events in 180 days, got ${events.length}`);
  const categories = new Set(events.map((e) => e.category));
  assert.ok(categories.has('lunar') || categories.has('supermoon'));
  assert.ok(categories.has('season'));
  assert.ok(categories.has('meteor'));
  assert.ok(categories.has('planetary'));
  for (const ev of events) {
    assert.equal(typeof ev.locallyVisible, 'boolean');
    assert.ok(ev.localVisibility.length > 0);
    assert.ok(ev.utcTime.includes('UTC'));
  }
});

// 12. Real Catalog Integrity (4,105 Hipparcos stars & 88 IAU Constellations) & Projection Performance
test('12. Real Hipparcos catalog & all 88 IAU constellations load and project in < 25 ms', () => {
  const starsJson = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'stars.json'), 'utf8'));
  const constJson = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'constellations.json'), 'utf8'));

  assert.ok(starsJson.stars.length >= 4000, `Expected >=4000 real stars, got ${starsJson.stars.length}`);
  assert.equal(constJson.constellations.length, 88, 'Must contain all 88 official IAU constellations');

  // Precompute unit vectors once (matching catalog-loader.js)
  const vecs = starsJson.stars.map((r) => j2000StarUnitVector(r[1], r[2], r[5], r[6], 26.9));
  const date = new Date('2026-12-16T16:00:00Z');
  const obs = makeObserver({ lat: 3.139, lon: 101.6869, elevationM: 56 });
  const time = computeTimeScales(date, obs.longitude);
  const { eqjToHor } = buildSkyMatrices(time.astroTime, obs);
  const view = { mode: 'dome', centerAzDeg: 180, centerAltDeg: 90, zoom: 1.0 };

  const t0 = performance.now();
  let visible = 0;
  for (let i = 0; i < vecs.length; i++) {
    const h = rotateUnitToHorizontal(eqjToHor, vecs[i][0], vecs[i][1], vecs[i][2], true);
    if (h.altDeg >= 0) {
      const pt = projectHorizontalToStage(h.altDeg, h.azDeg, view);
      if (pt.inFront) visible++;
    }
  }
  const elapsedMs = performance.now() - t0;

  assert.ok(visible > 1500 && visible < 2600, `Expected ~half the sky (~2050 stars) above horizon, got ${visible}`);
  assert.ok(elapsedMs < 25, `Full 4,105-star horizontal projection took ${elapsedMs.toFixed(2)} ms (budget < 25 ms)`);

  // Verify 30 DSO catalog + Bortle scale monotonic limiting magnitude
  assert.equal(DEEP_SKY_OBJECTS.length, 30);
  assert.ok(bortleToMagLimit(1) > bortleToMagLimit(5) && bortleToMagLimit(5) > bortleToMagLimit(9));
  const darkEnv = computeEnvironmentState(-25, { enabled: true, bortleClass: 1 });
  const cityEnv = computeEnvironmentState(-25, { enabled: true, bortleClass: 9 });
  assert.ok(darkEnv.milkyWayOpacity > cityEnv.milkyWayOpacity);
  assert.ok(cityEnv.bortleGlowAlpha > darkEnv.bortleGlowAlpha);
});

// 13. Audit Regression Checks (AST-004, AST-005, AST-006)
test('13. Earth ecliptic longitude, 60 Hz hand angles, and lunar syzygy rollover / fast-forward age', () => {
  // AST-005: Earth heliocentric ecliptic longitude matches Astronomy.EclipticLongitude (not EQJ atan2)
  const midQuad = new Date('2026-05-05T12:00:00Z');
  const obs = makeObserver({ lat: 5.647, lon: 100.4877, elevationM: 25 });
  const ss = computeSolarSystemSnapshot(midQuad, obs);
  const refEclLon = Astronomy.EclipticLongitude(Astronomy.Body.Earth, Astronomy.MakeTime(midQuad));
  assert.ok(
    Math.abs(ss.earth.helioLonDeg - refEclLon) < 0.05,
    `Expected Earth helioLonDeg ~${refEclLon.toFixed(2)}°, got ${ss.earth.helioLonDeg.toFixed(2)}°`,
  );

  // AST-004: getClockHandAngles matches getClockSnapshot angles identically
  const sample = new Date('2026-12-17T08:15:30.500Z');
  const fullSnap = getClockSnapshot(sample, true, 'Asia/Kuala_Lumpur');
  const fastAngles = getClockHandAngles(sample, 'Asia/Kuala_Lumpur');
  assert.ok(Math.abs(fastAngles.secondAngleDeg - fullSnap.secondAngleDeg) < 1e-6);
  assert.ok(Math.abs(fastAngles.minuteAngleDeg - fullSnap.minuteAngleDeg) < 1e-6);
  assert.ok(Math.abs(fastAngles.hour12AngleDeg - fullSnap.hour12AngleDeg) < 1e-6);

  // AST-006: Lunar countdown rolls over cleanly after Full Moon on same UTC day, and fast-forward age stays bounded
  const locMgr = createObserverLocationManager();
  const engine = createObservatoryEngine(locMgr);
  const beforeFull = engine.getSnapshot({ force: true, nowDate: new Date('2026-12-24T00:30:00Z') });
  assert.equal(beforeFull.lunar.nextLunarEvent, 'FULL MOON');
  assert.ok(beforeFull.lunar.daysToNextEvent > 0 && beforeFull.lunar.daysToNextEvent < 0.2);

  const afterFull = engine.getSnapshot({ force: true, nowDate: new Date('2026-12-24T03:30:00Z') });
  assert.equal(afterFull.lunar.nextLunarEvent, 'NEW MOON');
  assert.ok(afterFull.lunar.daysToNextEvent > 13, `Expected >13d to next New Moon, got ${afterFull.lunar.daysToNextEvent}`);

  const ffSnap = engine.getSnapshot({ force: true, fastForward: true, nowDate: new Date('2027-02-10T00:00:00Z') });
  assert.ok(ffSnap.lunar.ageDays >= 0 && ffSnap.lunar.ageDays <= 29.6, `Fast-forward lunar age out of bounds: ${ffSnap.lunar.ageDays}`);
  assert.ok(ffSnap.lunar.daysToNextEvent > 0 && ffSnap.lunar.daysToNextEvent < 16);
});

// 14. Ephemeris Edge Cases (AST-007, AST-008, AST-017)
test('14. Meteor shower eastern-longitude date, refined conjunctions, and true lunar magnitude', () => {
  // AST-007: Perseids peak in Sungai Petani (+100.49°E, UTC+8) must land on Aug 12 local (Aug 11 ~19:18 UTC), NOT Aug 13
  const myObs = makeObserver({ lat: 5.647, lon: 100.4877, elevationM: 25 });
  const myEvents = computeUpcomingEvents(new Date('2026-08-01T00:00:00Z'), myObs, 'Asia/Kuala_Lumpur', 30);
  const myPerseids = myEvents.find((e) => e.id === 'meteor-2026-perseids');
  assert.ok(myPerseids, 'Perseids event should be found in August window');
  assert.equal(myPerseids.date.getUTCDate(), 11, `Expected Aug 11 UTC (~03:18 MYT Aug 12), got ${myPerseids.date.toISOString()}`);

  const nyObs = makeObserver({ lat: 40.7128, lon: -74.006, elevationM: 10 });
  const nyEvents = computeUpcomingEvents(new Date('2026-08-01T00:00:00Z'), nyObs, 'America/New_York', 30);
  const nyPerseids = nyEvents.find((e) => e.id === 'meteor-2026-perseids');
  assert.ok(nyPerseids);
  assert.equal(nyPerseids.date.getUTCDate(), 12, `Expected Aug 12 UTC (~02:56 EDT Aug 12), got ${nyPerseids.date.toISOString()}`);

  // AST-008: Conjunction refinement finds true sub-hour minimum (Venus-Jupiter June 2026 conjunction)
  const conjEvents = computeUpcomingEvents(new Date('2026-05-20T00:00:00Z'), myObs, 'Asia/Kuala_Lumpur', 45);
  const vj = conjEvents.find((e) => e.id.startsWith('conj-Venus-Jupiter-'));
  assert.ok(vj, 'Expected Venus-Jupiter conjunction in June 2026');
  const obs = myObs;
  const sepAt = (ms) => {
    const t = Astronomy.MakeTime(new Date(ms));
    const a = Astronomy.Equator(Astronomy.Body.Venus, t, obs, true, true);
    const b = Astronomy.Equator(Astronomy.Body.Jupiter, t, obs, true, true);
    const d2r = Math.PI / 180;
    const ra1 = a.ra * 15 * d2r;
    const dec1 = a.dec * d2r;
    const ra2 = b.ra * 15 * d2r;
    const dec2 = b.dec * d2r;
    return Math.acos(Math.max(-1, Math.min(1, Math.sin(dec1) * Math.sin(dec2) + Math.cos(dec1) * Math.cos(dec2) * Math.cos(ra1 - ra2)))) / d2r;
  };
  const peakMs = vj.date.getTime();
  const sepPeak = sepAt(peakMs);
  assert.ok(sepPeak <= sepAt(peakMs - 3600000) + 0.01 && sepPeak <= sepAt(peakMs + 3600000) + 0.01, 'Refined conjunction should sit at true local minimum');

  // AST-017: Lunar visual magnitude matches Astronomy.Illumination(Moon).mag directly
  const crescentDate = new Date('2026-12-14T12:00:00Z');
  const lunar = computeLunarState(crescentDate, obs);
  const refMag = Astronomy.Illumination(Astronomy.Body.Moon, Astronomy.MakeTime(crescentDate)).mag;
  assert.ok(Math.abs(lunar.mag - refMag) < 1e-6, `Expected Moon mag ${refMag}, got ${lunar.mag}`);
});

// 15. Theme Palette Parity & Wallpaper Engine FPS Cap Recovery (AST-011)
test('15. Centralized theme palettes match project.json and WE FPS cap recovers cleanly', async () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const projectJson = JSON.parse(fs.readFileSync(path.join(__dirname, '../public/project.json'), 'utf8'));
  const weThemes = projectJson.general.properties.colortheme.options.map((o) => o.value);
  assert.deepEqual([...THEME_KEYS].sort(), [...weThemes].sort());

  for (const key of THEME_KEYS) {
    assert.ok(THEME_3D_PALETTES[key], `Missing THEME_3D_PALETTES.${key}`);
    assert.ok(THEME_MOON_PALETTES[key], `Missing THEME_MOON_PALETTES.${key}`);
    assert.ok(THEME_STAR_TINT_HEX[key], `Missing THEME_STAR_TINT_HEX.${key}`);
    assert.ok(THEME_VISUALIZER_PALETTES[key], `Missing THEME_VISUALIZER_PALETTES.${key}`);
    assert.ok(THEME_NEBULA_COLORS[key], `Missing THEME_NEBULA_COLORS.${key}`);
    assert.ok(THEME_PARTICLE_COLORS[key], `Missing THEME_PARTICLE_COLORS.${key}`);
  }

  // AST-011: Verify Wallpaper Engine applyGeneralProperties lowers and then restores user fpsLimit
  const prevWindow = globalThis.window;
  globalThis.window = { location: { search: '' } };
  try {
    const { bindWallpaperEngine } = await import(`../src/wallpaper/wallpaper-engine.js?test=${Date.now()}`);
    let state = { fpsLimit: 60 };
    const mockSettings = {
      get: () => state,
      update: (patch) => { state = { ...state, ...patch }; },
    };
    const mockLoop = { pause() {}, resume() {} };
    bindWallpaperEngine({ settings: mockSettings, loop: mockLoop });

    globalThis.window.wallpaperPropertyListener.applyUserProperties({ fpslimit: { value: '60' } });
    assert.equal(state.fpsLimit, 60);

    globalThis.window.wallpaperPropertyListener.applyGeneralProperties({ fps: 30 });
    assert.equal(state.fpsLimit, 30);

    globalThis.window.wallpaperPropertyListener.applyGeneralProperties({ fps: 60 });
    assert.equal(state.fpsLimit, 60, 'User requested 60 FPS should be restored when WE global cap is raised back to 60');
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});

// 16. Astronomical Quick-Jump Presets (B3) & Tonight's Best DSO Filter (B4)
test('16. Astronomical quick-jump presets and Tonight\'s Best DSO observability filter', () => {
  const obs = makeObserver({ lat: 5.647, lon: 100.4877, elevationM: 25 });
  const noonUtc = new Date('2026-12-19T05:00:00Z'); // ~13:00 MYT

  const sunset = computeAstronomicalJumpTime('sunset', noonUtc, obs);
  const dark = computeAstronomicalJumpTime('dark', noonUtc, obs);
  const midnight = computeAstronomicalJumpTime('midnight', noonUtc, obs);
  const sunrise = computeAstronomicalJumpTime('sunrise', noonUtc, obs);

  assert.ok(sunset && dark && midnight && sunrise, 'All 4 solar jump presets should resolve');
  assert.ok(sunset.getTime() > noonUtc.getTime(), 'Sunset should be in the future');
  assert.ok(dark.getTime() > sunset.getTime(), 'Astronomical dark (-18°) should occur after sunset');
  assert.ok(midnight.getTime() > dark.getTime(), 'Solar midnight should occur after astronomical dusk');
  assert.ok(sunrise.getTime() > midnight.getTime(), 'Next sunrise should occur after solar midnight');

  // Verify Sun altitude at Astronomical Dark is ~-18° (allowing ~0.6° normal atmospheric refraction offset)
  const darkSolar = computeSolarState(dark, obs);
  assert.ok(Math.abs(darkSolar.altDeg - (-18)) < 0.7, `Expected Sun alt ~-18° at dark, got ${darkSolar.altDeg.toFixed(2)}°`);

  // B4: Tonight's Best DSO requires alt >= 30° and Bortle-reachable magnitude
  const m42 = DEEP_SKY_OBJECTS.find((d) => d.id === 'M42'); // Orion Nebula, mag 4.0
  const m51 = DEEP_SKY_OBJECTS.find((d) => d.id === 'M51'); // Whirlpool Galaxy, mag 8.4
  assert.equal(isDsoTonightBest(m42, 45, 5.1), true);
  assert.equal(isDsoTonightBest(m42, 18, 5.1), false, 'Low-altitude DSO (< 30°) should not be Tonight\'s Best');
  assert.equal(isDsoTonightBest(m51, 50, 2.85), false, 'Faint galaxy in Bortle 9 city sky should not be Tonight\'s Best');
  assert.equal(isDsoTonightBest(m51, 50, 6.0), true, 'Faint galaxy high in dark Bortle 1 sky should be Tonight\'s Best');
});

// 17. Eclipse Calendar Consistency (AST-009)
test('17. Eclipses respect horizonDays, unify local/UTC solar peak, and format sd_umbral duration cleanly', () => {
  // Aug 12, 2026 Total Solar Eclipse (visible in Reykjavik) + Aug 28, 2026 Partial Lunar Eclipse
  const reyObs = makeObserver({ lat: 64.1466, lon: -21.9426, elevationM: 15 });
  const events = computeUpcomingEvents(new Date('2026-08-01T00:00:00Z'), reyObs, 'Atlantic/Reykjavik', { horizonDays: 40 });
  const solarEcl = events.find((e) => e.id.startsWith('solar-eclipse-'));
  const lunarEcl = events.find((e) => e.id.startsWith('lunar-eclipse-'));

  assert.ok(solarEcl && solarEcl.locallyVisible, 'Aug 12, 2026 solar eclipse should be locally visible in Reykjavik');
  assert.ok(
    solarEcl.utcTime.startsWith(solarEcl.date.toISOString().slice(0, 10))
      && solarEcl.utcTime.includes(solarEcl.date.toISOString().slice(11, 16)),
    `Solar eclipse utcTime (${solarEcl.utcTime}) must match display date (${solarEcl.date.toISOString()})`,
  );
  assert.ok(lunarEcl, 'Aug 28, 2026 lunar eclipse should appear within 40-day window');
  assert.ok(!lunarEcl.description.includes('umbral mag'), `Lunar eclipse description should not contain garbled 'umbral mag': ${lunarEcl.description}`);
  assert.match(lunarEcl.description, /(umbral|penumbral) ±\d+ min/);

  // Short horizon (10 days) must NOT include eclipses beyond the horizon
  const shortEvents = computeUpcomingEvents(new Date('2026-08-01T00:00:00Z'), reyObs, 'Atlantic/Reykjavik', { horizonDays: 10 });
  assert.equal(shortEvents.filter((e) => e.category === 'eclipse').length, 0, 'Eclipses beyond horizonDays should be excluded');

  // Local-day rise/set cache rollover at local midnight in Asia/Kuala_Lumpur (UTC+8, same UTC day)
  const locMgr = createObserverLocationManager();
  locMgr.selectPreset('sungai-petani');
  const engine = createObservatoryEngine(locMgr);
  const beforeLocalMid = engine.getSnapshot({ force: true, nowDate: new Date('2026-12-18T02:00:00Z') }); // 10:00 MYT Dec 18
  const afterLocalMid = engine.getSnapshot({ force: true, nowDate: new Date('2026-12-18T16:30:00Z') });  // 00:30 MYT Dec 19 (still Dec 18 UTC)
  assert.notEqual(
    beforeLocalMid.solar.riseTime?.getTime(),
    afterLocalMid.solar.riseTime?.getTime(),
    'Daily sunrise cache should refresh at observer local midnight (UTC+8), not UTC midnight',
  );
});

// 18. Bahasa Melayu Localization & Wallpaper Engine Language Parity
test('18. English and Bahasa Melayu localization matches project.json and localizes clock/sky labels', () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const projectJson = JSON.parse(fs.readFileSync(path.join(__dirname, '../public/project.json'), 'utf8'));
  const weLangs = projectJson.general.properties.language.options.map((o) => o.value);
  assert.deepEqual([...VALID_LANGUAGES].sort(), [...weLangs].sort());

  assert.equal(localizeBodyName('Jupiter', 'ms'), 'Musytari');
  assert.equal(localizeBodyName('Saturn', 'ms'), 'Zuhal');
  assert.equal(localizeBodyName('Sun', 'ms'), 'Matahari');
  assert.equal(localizeBodyName('Moon', 'ms'), 'Bulan');
  assert.equal(localizeConstellationName('Orion', 'ms'), 'Belantik');
  assert.equal(localizeConstellationName('Crux', 'ms'), 'Pari');
  assert.equal(localizeSectorName('SAGITTARIUS', 'ms'), 'KAUS');
  assert.equal(localizeLunarPhase('FULL MOON', 'ms'), 'BULAN PURNAMA');
  assert.equal(getLocale('ms').cardinals.N, 'U');

  const sample = new Date('2026-12-19T05:00:00Z'); // Saturday 13:00 MYT
  const msClock = getClockSnapshot(sample, true, 'Asia/Kuala_Lumpur', 'ms');
  assert.equal(msClock.dayName, 'SABTU');
  assert.equal(msClock.dateString, '19 DISEMBER 2026');
});

// 19. Priority 6: Presets, GPU Heuristic, Passive Summaries & Opt-In ISS Propagator
test('19. Look presets, GPU heuristic, passive summaries, and ISS TLE propagation work accurately', () => {
  // #2 Presets & GPU auto-detect
  assert.equal(getLookPresetPatch('calm').visualQuality, 'balanced');
  assert.equal(getLookPresetPatch('laptop').fpsLimit, 30);
  assert.equal(getLookPresetPatch('custom'), null);
  assert.equal(detectRecommendedQuality('ANGLE (Intel, Intel(R) UHD Graphics Direct3D11)'), 'balanced');
  assert.equal(detectRecommendedQuality('ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU)'), 'high');
  assert.equal(detectRecommendedQuality('Google SwiftShader'), 'low');

  // #4, #5, #6 Passive summaries on Geminids peak night
  const locMgr = createObserverLocationManager();
  locMgr.selectPreset('sungai-petani');
  const engine = createObservatoryEngine(locMgr);
  const gemNight = engine.getSnapshot({ force: true, nowDate: new Date('2026-12-14T18:30:00Z') });
  const banner = getImminentEventBanner(gemNight, 'en');
  assert.ok(banner && banner.text.includes('Geminids'), `Expected Geminids passive banner, got ${banner?.text}`);
  const tonight = computeTonightSummary(gemNight, { magLimit: 5.5, use24h: true, lang: 'ms' });
  assert.ok(tonight && tonight.sunset && tonight.darkStart && tonight.moonlessNote.length > 0);
  const captions = buildAmbientCaptions(gemNight, { magLimit: 5.5, lang: 'en' });
  assert.ok(captions.length > 0, 'Expected at least 1 visible object in ambient captions');

  // #7 ISS TLE parsing & J2 propagation
  const tle = parseTle(
    'ISS (ZARYA)',
    '1 25544U 98067A   26353.50000000  .00016717  00000-0  10270-3 0  9005',
    '2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.49815350425357',
  );
  assert.ok(tle && Math.abs(tle.meanMotionRevDay - 15.4981535) < 1e-5);
  const obs = makeObserver({ lat: 5.647, lon: 100.4877, elevationM: 25 });
  const issNow = propagateTleToHorizontal(tle, new Date('2026-12-19T12:00:00Z'), obs);
  assert.ok(issNow.altitudeKm > 380 && issNow.altitudeKm < 460, `Expected LEO ~420 km, got ${issNow.altitudeKm}`);
  const nextPass = predictNextPass(tle, new Date('2026-12-19T12:00:00Z'), obs, { hoursAhead: 24, minAltDeg: 10 });
  assert.ok(nextPass && nextPass.maxAltDeg >= 10, 'Expected at least one ISS pass > 10° within 24h');
});

// 20. Phase 10: Core Settings Validation & Animation Loop Multi-Reason Pause Arbitration
test('20. Settings store validates/clamps inputs and animation loop arbitrates pause reasons', () => {
  const store = createSettingsStore();
  let lastChanged = [];
  const unsub = store.subscribe((_st, changed) => { lastChanged = changed; });

  store.update({ colorTheme: 'rosette', language: 'ms', textScale: 9.9, bortleClass: -3, fpsLimit: 999 });
  const st = store.get();
  assert.equal(st.colorTheme, 'rosette');
  assert.equal(st.language, 'ms');
  assert.equal(st.textScale, 1.4, 'textScale should clamp to max 1.4');
  assert.equal(st.bortleClass, 1, 'bortleClass should clamp to min 1');
  assert.equal(st.fpsLimit, 240, 'fpsLimit should clamp to max 240');
  assert.ok(lastChanged.includes('colorTheme') && lastChanged.includes('language'));

  // Invalid theme/language should be ignored cleanly
  store.update({ colorTheme: 'invalid-theme', language: 'xx' });
  assert.equal(store.get().colorTheme, 'rosette');
  assert.equal(store.get().language, 'ms');
  unsub();

  // Animation loop multi-reason pause arbitration
  const prevWin = globalThis.window;
  let rafSeq = 1;
  globalThis.window = {
    requestAnimationFrame: () => rafSeq++,
    cancelAnimationFrame: () => {},
  };
  try {
    const pauseEvents = [];
    const loop = createAnimationLoop({ fpsLimit: 60, onPauseChange: (p) => pauseEvents.push(p) });
    loop.start();
    assert.equal(loop.isPaused(), false);

    loop.pause('wallpaper');
    assert.equal(loop.isPaused(), true);
    loop.pause('hidden');
    assert.equal(loop.isPaused(), true);
    // Resuming only one reason must keep loop paused until all reasons clear
    loop.resume('hidden');
    assert.equal(loop.isPaused(), true);
    loop.resume('wallpaper');
    assert.equal(loop.isPaused(), false);
    assert.deepEqual(pauseEvents, [true, false]);

    loop.setFpsLimit(30);
    assert.equal(loop.getFpsLimit(), 30);
    loop.destroy();
  } finally {
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
  }
});

// 21. Phase 10: Celestial Sky searchObject() for Constellations, DSOs, Planets & Moon
test('21. celestial-sky.js searchObject() resolves constellations, DSOs, planets, and Moon cleanly', () => {
  const prevDoc = globalThis.document;
  const makeFakeEl = () => ({
    style: {},
    classList: { add() {}, remove() {}, toggle() {} },
    setAttribute() {},
    appendChild() {},
    addEventListener() {},
    replaceChildren() {},
    textContent: '',
  });
  globalThis.document = { createElementNS: () => makeFakeEl() };
  try {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const constJson = JSON.parse(fs.readFileSync(path.join(__dirname, '../public/assets/data/constellations.json'), 'utf8'));
    const constellations = constJson.constellations.map((c) => {
      const [ux, uy, uz] = j2000StarUnitVector(c.ra, c.dec, 0, 0, 0);
      return { ...c, ux, uy, uz, lineVecs: [] };
    });

    const sky = createCelestialSkyLayer(makeFakeEl());
    sky.setConstellationsCatalog(constellations);

    const locMgr = createObserverLocationManager();
    const engine = createObservatoryEngine(locMgr);
    const snap = engine.getSnapshot({ force: true, nowDate: new Date('2026-12-19T16:00:00Z') });

    const orion = sky.searchObject('Orion', snap, []);
    assert.equal(orion.found, true);
    assert.ok(Number.isFinite(orion.altDeg) && Number.isFinite(orion.azDeg));

    const crux = sky.searchObject('Crux', snap, []);
    assert.equal(crux.found, true);

    const m31 = sky.searchObject('M31', snap, []);
    assert.equal(m31.found, true);
    assert.ok(m31.name.includes('M31'));

    const jup = sky.searchObject('Jupiter', snap, []);
    assert.equal(jup.found, true);

    const moon = sky.searchObject('Moon', snap, []);
    assert.equal(moon.found, true);

    const miss = sky.searchObject('NotARealStarXYZ', snap, []);
    assert.equal(miss.found, false);
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
});

// 22. Synced One-Line Music Lyrics (LRC Parsing & Timeline Lookup)
test('22. LRC parser and active-line lookup return one synced line or empty when no lyric', () => {
  const sampleLrc = [
    '[ar:Yorushika]',
    '[ti:Miyakoochi]',
    '[00:12.50] First line under the stars',
    '[00:18.00][01:02.25] Repeated chorus line',
    '[00:25.00]',
  ].join('\n');

  const parsed = parseLrc(sampleLrc);
  assert.equal(parsed.length, 4);
  assert.equal(getActiveLyricLine(parsed, 5.0), '', 'Before first timestamp should show nothing');
  assert.equal(getActiveLyricLine(parsed, 13.0), 'First line under the stars');
  assert.equal(getActiveLyricLine(parsed, 19.0), 'Repeated chorus line');
  assert.equal(getActiveLyricLine(parsed, 26.0), '', 'Instrumental/blank timestamp should clear display');
  assert.equal(getActiveLyricLine(parsed, 63.0), 'Repeated chorus line');
  assert.equal(getActiveLyricLine([], 10.0), '', 'No lyrics should show nothing');
});
