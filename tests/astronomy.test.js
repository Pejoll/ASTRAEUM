import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  Astronomy,
  buildSkyMatrices,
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
import { DEEP_SKY_OBJECTS } from '../src/astronomy/dso-catalog.js';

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
