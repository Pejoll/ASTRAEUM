# ASTRAEUM — Astronomical Accuracy & Scientific Validation

## 1. Scientific Foundation Overview

ASTRAEUM delegates its core ephemerides and coordinate-frame transformations to **`astronomy-engine` `v2.1.19`** (VSOP87 planetary theory, ELP/MPP02 lunar theory, IAU precession/nutation/aberration, Espenak-Meeus $\Delta T$, and atmospheric refraction) paired with offline **HYG v3.8** (`4,105` stars, Epoch J2000.0, `mag <= 5.8`) and **d3-celestial** (`88` IAU constellations).

Overall scientific integrity is **strong for a desktop observatory**, with **5 confirmed localized scientific defects** and **4 documented accuracy limitations** detailed below.

---

## 2. Subsystem-by-Subsystem Validation

### 2.1 Time Scales (UTC, Julian Date, TT, $\Delta T$, Sidereal Time)
- **Files:** `src/astronomy/astronomy-core.js:140–190`, `src/core/clock.js:44–131`
- **Verified Correct:**
  - `jdUT = astroTime.ut + 2451545.0` and `jdTT = astroTime.tt + 2451545.0` cleanly distinguish UT from Terrestrial Time (TT), with $\Delta T = (\text{tt} - \text{ut}) \times 86400\text{ s}$ (~69s in 2026).
  - `Astronomy.SiderealTime(astroTime)` returns Greenwich Apparent Sidereal Time (**GAST**).
  - `gmstHours = normalizeHours(gastHours - tilt.ee / 3600)` — verified empirically against `astronomy-engine` (`tilt.ee = 0.35247 s` of time on 2026-05-05), accurately recovering **GMST**.
  - **Longitude sign convention:** East-positive (`lonDeg / 15`) added to GMST/GAST gives **LMST** and **LAST**. Verified correct (`+100.49°E` → `+6.70h` ahead of Greenwich).
  - **Civil Timezone & DST:** Uses `Intl.DateTimeFormat` with IANA timezones (`Asia/Kuala_Lumpur`, `Australia/Sydney`, etc.), handling DST transitions automatically. Custom coordinates without an IANA string fall back to `Etc/GMT±N` with the inverted POSIX sign properly handled (`observer-location.js:61`).

### 2.2 Star Catalog, Proper Motion & Horizontal Coordinate Transforms
- **Files:** `src/astronomy/astronomy-core.js:196–263`, `src/astronomy/catalog-loader.js:66–108`
- **Verified Correct:**
  - Proper motion propagation (`astronomy-core.js:196–205`): Correctly divides HYG `pmra` ($\mu_\alpha \cos\delta$ in mas/yr) by $\max(0.02, \cos\delta)$ and converts mas → degrees (`/ 3600000`).
  - `buildSkyMatrices()` uses `Rotation_EQJ_HOR`, `Rotation_EQD_HOR`, `Rotation_ECL_HOR`, and `CombineRotation(Rotation_GAL_EQJ(), eqjToHor)`.
  - `rotateUnitToHorizontal()` (`astronomy-core.js:239–252`) properly transposes `astronomy-engine`'s column-major `rot` matrix (`rot[0][0]*ux + rot[1][0]*uy + rot[2][0]*uz`), maps HOR `+x = North, +y = West, +z = Zenith` via `azDeg = normalizeDeg(atan2(-hy, hx) * RAD2DEG)` (yielding `0° = N, 90° = E, 180° = S, 270° = W`), and applies `'normal'` atmospheric refraction for `geometricAltDeg > -2.5°`.
- **Documented Limitations:**
  - **Fixed Proper-Motion Epoch:** `catalog-loader.js:53` bakes `dtYearsSinceJ2000` once at startup. Time-traveling ±100 years does not recompute proper motion (sub-arcminute effect for naked-eye stars; acceptable).
  - **Unrefracted Reference Circles:** `sampleGreatCircle()` (`sky-projection.js:147–188`) uses geometric altitude without atmospheric refraction, whereas stars and planets use refracted altitude (~0.57° higher right at the horizon).

### 2.3 Sky Projections (`panorama` & `dome`)
- **File:** `src/astronomy/sky-projection.js:26–140`
- **Verified Correct:**
  - **Zenith-Centered Stereographic Dome (`centerAlt >= 89.5°`):** `relAzRad = (azDeg - (centerAz - 180)) * DEG2RAD`, `x = cx - r * sin(relAzRad)`, `y = cy - r * cos(relAzRad)`. Verified for Northern Hemisphere (`centerAz = 180°`: N up, E left, S down, W right) and Southern Hemisphere (`centerAz = 0°`: S up, W left, N down, E right)—both match looking *up* at the celestial sphere.
  - **Steerable Stereographic & Observatory Panorama:** Conformal stereographic projection preserving constellation shapes across all latitudes, with smaller azimuth to the left and larger azimuth to the right.

### 2.4 Solar Position & Equation of Time
- **File:** `src/astronomy/astronomy-core.js:277–357`
- **Verified Correct:**
  - Solar RA/Dec, Alt/Az, ecliptic longitude, twilight phase (`-0.833°`, `-6°`, `-12°`, `-18°`), and IAU constellation use `astronomy-engine`.
  - **Equation of Time (`astronomy-core.js:291–294`):** `meanSunLonDeg = normalizeDeg(280.46061837 + 0.98564736629 * d)`, `eotDeg = ((meanSunLonDeg - eqApparent.ra * 15 + 540) % 360) - 180`, `equationOfTimeMin = eotDeg * 4`. Because `meanSunLonDeg` and `eqApparent.ra * 15` are both in `[0, 360)`, adding `540` guarantees a positive dividend for JS `%`. Accurate to within ~1–2 seconds of time (minor difference due to omitting the $0.000388 T^2$ precession term and using topocentric apparent RA instead of geocentric).
- **Documented Limitation:**
  - `SearchRiseSet` starts at `date - 12h` and is cached per **UTC day** (`observatory-engine.js:33`). For observers far from UTC (e.g., UTC+8), starting the app shortly after 16:00 UTC (00:00 local) caches yesterday's sunset for up to 8 hours until UTC midnight rolls over.

### 2.5 Lunar System & Bright-Limb Parallactic Orientation
- **Files:** `src/astronomy/lunar-system.js`, `src/celestial/moon-phase.js`
- **Verified Correct:**
  - **Parallactic Bright-Limb Orientation (`lunar-system.js:109–138`):** Position angle of Sun from Moon $\chi$ (East of North, CCW) and parallactic angle $q$ (from Zenith to NCP, CW) combine as `brightLimbCwFromZenithDeg = normalizeDeg((q - chi) * RAD2DEG)`. Verified for Northern meridian (+90° CW = right), Southern meridian (270° CW = left), and Eastern rising (-45° CW at +45°N). SVG `rotate()` rotates clockwise in screen space, matching `svgRotationDeg = brightLimbCwFromZenithDeg - (isWaxing ? 90 : 270)`.
  - Terminator ellipse semi-minor axis (`moon-phase.js:28–29`): `termRx = |2k - 1| * r` matches the exact orthogonal projection of a spherical terminator for illuminated fraction $k = (1 + \cos i)/2$.
- **Confirmed Bugs:**
  1. **Stale Syzygy Countdown & Fast-Forward `ageDays` (`AST-006`):** After a Full/New Moon occurs earlier on the same UTC day, `daysToNextEvent` clamps to `0.0D` until UTC midnight. During fast-forward, `cachedLunarDaily` never refreshes, so `ageDays` grows unboundedly past 29.53 days.
  2. **Inconsistent Moon Visual Magnitude (`AST-017`):** `celestial-sky.js:700` uses `-12.7 + (1 - illum) * 4.5` while `celestial-sky.js:893` uses `-12.6 * illum` (off by **5.58 magnitudes** at a 24.5% crescent vs `Astronomy.Illumination(Body.Moon).mag = -8.67`).

### 2.6 Solar System & Astronomical Event Calendar
- **Files:** `src/astronomy/planetary-system.js`, `src/astronomy/astronomical-events.js`
- **Verified Correct:**
  - Planetary RA/Dec, Alt/Az, magnitude, phase, elongation, Saturn ring tilt, Jupiter Galilean moon positions, and 24h retrograde detection (`dRa < 0`) are scientifically sound.
- **Confirmed Bugs:**
  1. **Earth Heliocentric Ecliptic Longitude (`AST-005` — High):** `planetary-system.js:201` computes `atan2(earthHelio.y, earthHelio.x)` directly on `Astronomy.HelioVector()`, which is in the **J2000 Equatorial (EQJ)** frame, not Ecliptic. Empirically verified error on `2026-05-05T12:00Z`: **`222.1814°` vs `225.0129°` (`-2.8315°` error)**.
  2. **Meteor Shower +24h Date Shift (`AST-007` — Medium):** `astronomical-events.js:213–214` wraps `local2amUtcHours` into `[0, 24)` independently of the date, shifting peaks +24h forward for longitudes east of `+30°` (including Malaysia, Singapore, Tokyo, Sydney).
  3. **Unrefined 2-Day Conjunction Scan (`AST-008` — Medium):** `astronomical-events.js:287` steps by `d += 2` days with no local-minimum refinement despite the comment claiming daily scan + refinement.
  4. **Eclipse Calendar Mismatches (`AST-009` — Medium):** Local solar eclipse `utcTime`/`daysAway` still use the global peak timestamp; both eclipses hardcode a 365-day window ignoring `horizonDays = 180`; and `sd_umbral` (umbral semi-duration in minutes) is printed as `"umbral mag umbral"`.

---

## 3. Recommended Independent Validation Tests

Add the following deterministic test cases to `tests/astronomy.test.js` (after fixes are approved):
1. **Earth Heliocentric Ecliptic Longitude:** Assert `Math.abs(ss.earth.helioLonDeg - Astronomy.EclipticLongitude(Body.Earth, t)) < 0.05` on `2026-05-05T12:00Z` (mid-quadrant peak obliquity error).
2. **Lunar Syzygy Rollover:** Call `observatoryEngine.getSnapshot()` 1 hour before and 2 hours after the `2026-12-24T01:28Z` Full Moon on the same UTC date; assert `nextLunarEvent` flips to `'NEW MOON'` and `daysToNextEvent > 13`.
3. **Fast-Forward Lunar Age:** Simulate +40 days with `fastForward: true`; assert `0 <= lunar.ageDays <= 29.6`.
4. **Eastern-Longitude Meteor Shower Date:** For Sungai Petani (`+100.49°E`), assert the Perseids (`Aug 12`) peak `localTime` falls on `12 AUG` near `02:00`, not `13 AUG`.
5. **Moon Magnitude Consistency:** Assert `lunar.mag` matches `Astronomy.Illumination(Body.Moon, t).mag` within `0.01` mag across New, Quarter, and Full phases.
6. **Constellation & DSO `searchObject()`:** Assert searching `'Orion'`, `'Crux'`, and `'M31'` returns `found: true` with finite `altDeg`/`azDeg` and no `undefined` strings.
