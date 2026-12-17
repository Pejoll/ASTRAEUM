# ASTRAEUM — Detailed Technical Audit

Every finding below is verified directly against the current source tree (`commit a567259`). Confirmed bugs are explicitly distinguished from suspected risks and optimization opportunities.

---

## Summary Index

| ID | Severity | Type | Area | Summary |
| :--- | :---: | :---: | :--- | :--- |
| **AST-001** | Critical | Confirmed Bug | Sky Search | `searchObject()` crashes with `TypeError` on every constellation query; DSO distance prints `undefined` |
| **AST-002** | High | Confirmed Bug | Starfield / WE | Starting in `low`/`minimal` quality permanently caps starfield GPU buffer capacity |
| **AST-003** | High | Confirmed Risk | Shaders / Runtime | Unbounded `simTime` passed to GLSL `float32` `uTime` causes multi-day precision stutter |
| **AST-004** | High | Confirmed Perf | Core Clock | `getClockSnapshot()` runs at 60 Hz, allocating `Intl.DateTimeFormat` and strings every frame |
| **AST-005** | High | Confirmed Bug | Astronomy | Earth heliocentric ecliptic longitude computed with `atan2(y, x)` in EQJ frame (`-2.83°` error) |
| **AST-006** | Medium | Confirmed Bug | Astronomy | Lunar `daysToNextEvent` sticks at `0.0D` post-syzygy; `ageDays` drifts past 29.53d in fast-forward |
| **AST-007** | Medium | Confirmed Bug | Astronomy | Meteor shower local 2 AM date shifts +24h for eastern longitudes (`lon > +30°`) |
| **AST-008** | Medium | Confirmed Bug | Astronomy | Planetary conjunction scan uses 2-day steps with no local-minimum refinement |
| **AST-009** | Medium | Confirmed Bug | Astronomy / UI | Solar eclipse `utcTime`/`daysAway` mismatches local peak; eclipses ignore 180d horizon; `sd_umbral` mislabeled |
| **AST-010** | Medium | Confirmed Bug | Wallpaper Engine | Switching `observerpreset` to `"custom"` does nothing until coordinates are edited; manual edits override presets |
| **AST-011** | Medium | Confirmed Bug | Wallpaper Engine | `applyGeneralProperties` FPS cap permanently overwrites user's `fpsLimit` and never restores it |
| **AST-012** | Medium | Confirmed Perf | Audio Visualizer | Silent desktop still clears full-resolution 2D canvas at 60 Hz; disabled visualizer still processes audio packets |
| **AST-013** | Medium | Confirmed Bug | UI / Interactions | Reference lines still trigger hover tooltip in Planetarium mode; empty lat/lon inputs coerce to `0` |
| **AST-014** | Medium | Confirmed Bug | UI / Telemetry | Open Object Inspector drawer freezes stale Alt/Az/RA/Dec and never updates on tick or Time Travel |
| **AST-015** | Medium | Confirmed Perf | 3D Clock / VRAM | 3 static CanvasTextures consume ~35 MB VRAM; 13 shadow clones add 13 full-geometry draw calls |
| **AST-016** | Medium | Confirmed Risk | Lifecycle / Memory | Missing `disposed` guard on async `GLTFLoader`, leaked `liveAudioCallback`, uncleaned `window` listeners |
| **AST-017** | Low | Confirmed Bug | Astronomy / UI | Moon visual magnitude uses two inconsistent ad-hoc formulas (`-3.09` vs `-8.67` actual at crescent) |
| **AST-018** | Low | Confirmed Bug | CAD / Watch | `gear_sub_silver` and `gear_barrel_silver` overlap by `2.48 mm` in pitch circle and Z-span |
| **AST-019** | Low | Confirmed Debt | Dead Code | ~1,400+ LOC of unreachable legacy 2D SVG clock and unused modules remain in `src/` and production bundle |
| **AST-020** | Low | Confirmed Bug | Catalog Loader | Rejected `cachedCatalogPromise` stays permanently cached on transient failure |
| **AST-021** | Informational | Discrepancy | Documentation | `README.md`, `ARCHITECTURE.md`, `WALLPAPER_ENGINE.md`, and `PROJECT_STATUS.md` disagree with code |

---

## Detailed Findings

### AST-001 — Crash in Planetarium Sky Search for Constellations & Broken DSO Subtitle
- **Severity:** Critical  
- **Type:** Confirmed Bug  
- **Affected File & Function:** `src/celestial/celestial-sky.js` — `searchObject()` (lines 909–937)  
- **Evidence:**  
  - Line 913: `const h = rotateUnitToHorizontal(eqjToHor, conMatch.centerUnit[0], conMatch.centerUnit[1], conMatch.centerUnit[2], true);`  
  - Line 919: `subtitle: \`RA ${formatRightAscension(conMatch.raDeg / 15)} · Dec ${formatSignedDeg(conMatch.decDeg, 1)}\``  
  - Line 934: `subtitle: \`Mag ${dsoMatch.mag.toFixed(1)} · ${dsoMatch.dist}\``  
  - In `src/astronomy/catalog-loader.js:93–105`, constellation objects expose `ux, uy, uz, ra, dec` (never `centerUnit`, `raDeg`, or `decDeg`).  
  - In `src/astronomy/dso-catalog.js:53–67`, DSO objects expose `ly` (never `dist`).
- **Explanation:** Typing any constellation name (e.g., `Orion`, `Crux`, `Ursa Major`) into Planetarium Sky Search and pressing Enter immediately throws `TypeError: Cannot read properties of undefined (reading '0')`. Searching any Messier/NGC object displays `undefined` for distance.
- **Potential Consequences:** Uncaught exception breaks Sky Search for all 88 constellations; broken metadata in DSO search.
- **Recommended Solution:** Replace `conMatch.centerUnit[0..2]` with `conMatch.ux, conMatch.uy, conMatch.uz`, `conMatch.raDeg`/`conMatch.decDeg` with `conMatch.ra`/`conMatch.dec`, and `dsoMatch.dist` with formatted `dsoMatch.ly`. Add unit tests for `searchObject()`.
- **Estimated Complexity:** Low (5 lines)  
- **Confidence Level:** Confirmed (100%)

---

### AST-002 — Starfield GPU Buffer Capacity Permanently Locked to Startup Quality
- **Severity:** High  
- **Type:** Confirmed Bug  
- **Affected File & Function:** `src/celestial/starfield.js` — `createStarfield()` (line 125) and `setMaxStars()` (line 462); `src/main.js` (lines 46–47)  
- **Evidence:**  
  - `main.js:46`: `createStarfield(scene, { maxStars: profile.maxCatalogStars, ... })`  
  - `starfield.js:125`: `const capacity = Math.max(256, maxStars);`  
  - `starfield.js:463`: `currentMaxStars = Math.max(256, Math.min(capacity, Math.round(nextMax)));`
- **Explanation:** TypedArrays (`positions`, `colors`, `sizes`, `phases`, `speeds`, `alphas`) are allocated once using the startup `visualQuality` profile. If Wallpaper Engine starts with `visualQuality: 'low'` (2,000) or `'minimal'` (1,200), upgrading to `'high'` (4,200) later is clamped to `capacity`.
- **Potential Consequences:** Users who start on battery/low quality and later switch to High permanently lose 50–70% of the Hipparcos star catalog until wallpaper reload.
- **Recommended Solution:** Allocate `capacity` to the full catalog ceiling (`4200`, ~168 KB total across all TypedArrays—negligible) regardless of startup quality, and use `currentMaxStars` + `geometry.setDrawRange(0, count)` to throttle active stars.
- **Estimated Complexity:** Low  
- **Confidence Level:** Confirmed (100%)

---

### AST-003 — Multi-Day GLSL `uTime` Floating-Point Precision Stutter
- **Severity:** High  
- **Type:** Confirmed Risk (Long-Duration Runtime)  
- **Affected Files & Functions:** `src/celestial/clock-3d.js:1267–1272`, `src/celestial/starfield.js:489–490`, `src/effects/particles.js:323–324`, `src/celestial/clock-shaders.js:206,271,380`  
- **Evidence:** `simTime += dt * animationSpeed;` is incremented indefinitely and assigned directly to `uniform float uTime`.
- **Explanation:** WebGL2 `mediump`/`highp` fragment and vertex floats are IEEE-754 `float32` (23-bit mantissa, ~7 decimal digits). After ~3–7 days of continuous desktop wallpaper uptime (`uTime > 2.6e5`–`6e5`), `sin(uTime * speed + phase)` loses angular resolution, causing visible stepping/jitter in the 181 tumbling crystal shards, diamond glints, starfield twinkle, and dust pulses.
- **Potential Consequences:** Gradual visual stutter on always-on desktops after multi-day sessions.
- **Recommended Solution:** Wrap `uTime` smoothly (or wrap `simTime` modulo a large common period, e.g., `86400` or `Math.PI * 2 * 1000` where phase continuity is preserved, or advance trigonometric phases incrementally on CPU/modulo $2\pi$).
- **Estimated Complexity:** Low  
- **Confidence Level:** High (confirmed by code inspection and IEEE-754 analysis; visual onset requires soak test)

---

### AST-004 — 60 Hz `getClockSnapshot()` and `Intl.DateTimeFormat` Allocation Overhead
- **Severity:** High  
- **Type:** Confirmed Performance Inefficiency  
- **Affected Files & Functions:** `src/main.js:434–453`, `src/core/clock.js:44–131`  
- **Evidence:** `syncAstronomicalState(false)` runs on every `requestAnimationFrame` tick (60 Hz) and calls `getClockSnapshot(nowDate, st.clockFormat24h, tz)` *before* the 1 Hz early-return guard at line 450. Inside `getClockSnapshot()`:
  - Calls `new Intl.DateTimeFormat('en-US', ...).formatToParts(now)` when `timeZone` is set.
  - Calls `formatUtcOffset(now, timeZone)` (which constructs another `new Intl.DateTimeFormat('en-GB', ...)`).
  - Calls `Intl.DateTimeFormat().resolvedOptions().timeZone` on every frame.
  - Formats 6 strings and allocates a fresh snapshot object 60 times/sec purely to compute 3 analog hand angles.
- **Potential Consequences:** Unnecessary main-thread CPU overhead and short-lived GC churn 60 times/sec—especially costly when `useObserverTimezone` is enabled.
- **Recommended Solution:** Split a lightweight `getHandAngles(nowDate, tzOffsetMin)` (pure arithmetic, zero `Intl` or string allocations) for the 60 Hz path, and call full `getClockSnapshot()` only past the 1 Hz gate (caching `Intl.DateTimeFormat` instances by `timeZone` key).
- **Estimated Complexity:** Low  
- **Confidence Level:** Confirmed (100%)

---

### AST-005 — Earth Heliocentric Ecliptic Longitude Computed in Equatorial Frame (`-2.83°` Error)
- **Severity:** High  
- **Type:** Confirmed Scientific Bug  
- **Affected File & Function:** `src/astronomy/planetary-system.js` — `computeSolarSystemSnapshot()` (lines 199–201)  
- **Evidence:**  
  ```js
  const earthHelio = Astronomy.HelioVector(Astronomy.Body.Earth, astroTime);
  const earthEclLon = normalizeDeg(Math.atan2(earthHelio.y, earthHelio.x) * RAD2DEG);
  ```
  Verified empirically in Node against `astronomy-engine` for `2026-05-05T12:00:00Z`: `atan2(y, x) = 222.1814°` vs `Astronomy.EclipticLongitude(Earth, t) = 225.0129°` (error **`-2.8315°`**).
- **Explanation:** `Astronomy.HelioVector()` returns a J2000 **Equatorial (EQJ)** vector, not an Ecliptic vector. Applying `atan2(y, x)` yields equatorial Right Ascension rather than ecliptic longitude.
- **Potential Consequences:** Incorrect heliocentric longitude (`helioLonDeg`) on the Earth reference object.
- **Recommended Solution:** Use `Astronomy.EclipticLongitude(Astronomy.Body.Earth, astroTime)` (or `Astronomy.Ecliptic(earthHelio).elon`).
- **Estimated Complexity:** Trivial (1 line)  
- **Confidence Level:** Confirmed (100%, verified quantitatively)

---

### AST-006 — Stale Lunar Syzygy Countdown & Unbounded `ageDays` in Fast-Forward
- **Severity:** Medium  
- **Type:** Confirmed Bug  
- **Affected Files & Functions:** `src/astronomy/lunar-system.js:163–165, 187–191`, `src/astronomy/observatory-engine.js:58–61`  
- **Evidence:**  
  - `observatory-engine.js:61`: Daily cache refreshes only when UTC date string (`date.toISOString().slice(0, 10)`) changes AND `!fastForward`.
  - `lunar-system.js:188–191`: If `nextFullMoon` occurred earlier in the same UTC day, `daysToFull` becomes negative, so `daysToFull <= daysToNew` remains true and `daysToNextEvent = Math.max(0, daysToFull)` sticks at `0.0D` for up to 24 hours.
  - During fast-forward (`fastForward = true`), `cachedLunarDaily` never refreshes, so `ageDays = (date - prevNewMoon) / 86400000` grows beyond 29.53 days (e.g., 45d, 100d).
- **Recommended Solution:** Invalidate `cachedLunarDaily` whenever `date.getTime() > cache.nextFullMoon` or `nextNewMoon` (or `ageDays >= 29.6`), and during `fastForward` compute `ageDays` from `fraction * 29.530588853` when `date` leaves the cached lunation window.
- **Estimated Complexity:** Low  
- **Confidence Level:** Confirmed (100%)

---

### AST-007 — Meteor Shower Peak Date Shifted +24 Hours for Eastern Longitudes
- **Severity:** Medium  
- **Type:** Confirmed Bug  
- **Affected File & Function:** `src/astronomy/astronomical-events.js` — `computeUpcomingEvents()` (lines 212–215)  
- **Evidence:**  
  ```js
  const local2amUtcHours = ((2 - observer.longitude / 15) % 24 + 24) % 24;
  const peakDate = new Date(Date.UTC(yr, sh.month - 1, sh.day, Math.floor(local2amUtcHours), 0, 0));
  ```
- **Explanation:** For Sungai Petani (`lon = +100.49°`), `2 - 6.70 = -4.70`, which wraps modulo 24 to `19.30` UTC. Placing `19:00 UTC` on `sh.day` evaluates **03:00 AM local time on `sh.day + 1`** instead of `sh.day`.
- **Recommended Solution:** Compute `Date.UTC(yr, sh.month - 1, sh.day, 2, 0, 0) - Math.round((observer.longitude / 15) * 3600000)` without wrapping the hour independently of the calendar day.
- **Estimated Complexity:** Low (2 lines)  
- **Confidence Level:** Confirmed (100%)

---

### AST-008 — Unrefined 2-Day Step Planetary Conjunction Scan
- **Severity:** Medium  
- **Type:** Confirmed Scientific Limitation / Bug  
- **Affected File & Function:** `src/astronomy/astronomical-events.js:277–306`  
- **Evidence:** Comment on line 277 claims `(daily scan -> local minimum refinement)`, but line 287 loops `for (let d = 0; d <= scanDays; d += 2)` and records `dailyEq[k].date` directly without ternary/golden-section refinement.
- **Potential Consequences:** Conjunction timestamps can be off by up to ±24 hours, reported angular separation can be 1–2° wider than actual closest approach, and fast Mercury conjunctions can be missed.
- **Recommended Solution:** Step by 1 day (`d += 1`) and refine detected local minima over `[t - 1d, t + 1d]` with 6–8 iterations of golden-section search (sub-millisecond cost once per day).
- **Estimated Complexity:** Low  
- **Confidence Level:** Confirmed (100%)

---

### AST-009 — Solar/Lunar Eclipse Calendar Inconsistencies
- **Severity:** Medium  
- **Type:** Confirmed Bug  
- **Affected File & Function:** `src/astronomy/astronomical-events.js:134–184`  
- **Evidence:**  
  1. Line 171–174: When `matchesLocal` is true, `date` and `localTime` use `localSolar.peak.time.date`, while `utcTime` and `daysAway` still use `globalSolar.peak.date` (`peakDate`), creating up to a ~3-hour discrepancy between local and UTC columns.
  2. Lines 135 & 160: Hardcode `365 * 86400000` and bypass `pushEvent()`, showing eclipses beyond the UI's `"NEXT 180 DAYS"` horizon.
  3. Line 149: `umbral mag ${lunarEcl.sd_umbral > 0 ? 'umbral' : 'penumbral'}` — `sd_umbral` is umbral **semi-duration** in minutes, producing garbled text `"umbral mag umbral"`.
- **Recommended Solution:** Use a unified `displayDate = matchesLocal ? localSolar.peak.time.date : peakDate` for all fields, respect `horizonDays` (or label eclipse horizon explicitly), and format `sd_umbral` as duration (`±${Math.round(lunarEcl.sd_umbral)} min umbral`) or use `lunarEcl.kind`.
- **Estimated Complexity:** Low  
- **Confidence Level:** Confirmed (100%)

---

### AST-010 — Wallpaper Engine `observerpreset: "custom"` & Manual Coordinate Sync Bug
- **Severity:** Medium  
- **Type:** Confirmed Bug  
- **Affected File & Function:** `src/main.js:580–588`  
- **Evidence:**  
  ```js
  if (changed.includes('observerPreset') && state.observerPreset !== 'custom') {
    locationManager.selectPreset(state.observerPreset);
  } else if (changed.includes('observerLat') || changed.includes('observerLon') || changed.includes('observerElevation')) {
    locationManager.setManual({ lat: state.observerLat, lon: state.observerLon, elevationM: state.observerElevation });
  }
  ```
- **Explanation:** (1) Switching `observerpreset` from a named city to `"custom"` emits `changed = ['observerPreset']`, matching neither branch—so custom coordinates already typed in Wallpaper Engine are not applied. (2) Conversely, editing `observerlat` while `observerpreset` is still set to a named city silently overrides the preset.
- **Recommended Solution:** Apply `setManual(...)` when `(changed.includes('observerPreset') && state.observerPreset === 'custom') || (state.observerPreset === 'custom' && (changed.includes('observerLat') || ...))`.
- **Estimated Complexity:** Low  
- **Confidence Level:** Confirmed (100%)

---

### AST-011 — `applyGeneralProperties` FPS Cap Permanently Overwrites User Limit
- **Severity:** Medium  
- **Type:** Confirmed Bug  
- **Affected File & Function:** `src/wallpaper/wallpaper-engine.js:25–28, 84–94`  
- **Evidence:** When Wallpaper Engine's global `props.fps` drops below `settings.get().fpsLimit`, `applyGeneral()` overwrites `settings.fpsLimit` with `props.fps`. If the user later raises Wallpaper Engine's global FPS cap back to 60, the original requested `fpslimit` is lost and never restored.
- **Recommended Solution:** Store `requestedUserFps` separately in `wallpaper-engine.js` and always compute `effectiveFps = globalFpsCap ? Math.min(requestedUserFps, globalFpsCap) : requestedUserFps`.
- **Estimated Complexity:** Low  
- **Confidence Level:** Confirmed (100%)

---

### AST-012 — Audio Visualizer Unnecessary Work on Silent Desktop & When Disabled
- **Severity:** Medium  
- **Type:** Confirmed Performance Inefficiency  
- **Affected File & Function:** `src/effects/audio-visualizer.js:83–90, 165–192, 221–395`  
- **Evidence:**  
  1. In live Wallpaper Engine mode, when desktop audio is silent (`smoothed` all `0`), `update()` still executes `ctx.setTransform()`, full-canvas `ctx.clearRect(0, 0, viewW, viewH)`, `ctx.save()`/`restore()`, and two 72-bar loops at 60 Hz even though 0 bars are drawn.
  2. When `audioIntensity === 0` or `suppressed === true`, `liveAudioCallback` still computes 72 `Math.pow()` operations on every incoming Wallpaper Engine audio packet.
- **Recommended Solution:** Early-return at the top of `liveAudioCallback` when `suppressed || currentIntensity <= 0.001`, and track `isSilentCleared` in `update()` to skip Canvas2D clears/loops once all bars decay to 0.
- **Estimated Complexity:** Low  
- **Confidence Level:** Confirmed (100%)

---

### AST-013 — Planetarium Reference-Line Hover Tooltip Leak & Empty Input Coercion to `0`
- **Severity:** Medium  
- **Type:** Confirmed Bugs  
- **Affected Files & Functions:** `src/celestial/celestial-sky.js:194–203`, `src/interface/dashboard.js:671–696`  
- **Evidence:**  
  1. `celestial-sky.js:198`: Reference-line `pointerenter` listeners do not check `if (isDomeMode) return;`, violating commit `c709aad` ("Disable hover tooltip in Planetarium mode").
  2. `dashboard.js:675–677`: `Number(dom.obsLatInput?.value)` converts an empty string `""` to `0`, silently relocating the observer to `0°` latitude/longitude instead of keeping the active value or rejecting invalid input.
- **Recommended Solution:** Add `if (isDomeMode) return;` to reference-line `pointerenter`, and parse numeric inputs with `raw.trim() === '' ? NaN : Number(raw)`.
- **Estimated Complexity:** Trivial  
- **Confidence Level:** Confirmed (100%)

---

### AST-014 — Open Object Inspector Drawer Never Refreshes Live Telemetry
- **Severity:** Medium  
- **Type:** Confirmed Bug  
- **Affected File & Function:** `src/interface/dashboard.js:191–314, 565–566`  
- **Evidence:** `dashboard.update()` refreshes `observerOpen` and `eventsOpen` at 1 Hz, but never re-renders `activeInspector`. Alt/Az, lunar age, and planet elongation freeze at the click timestamp—even during Time Travel fast-forward.
- **Recommended Solution:** Re-render `activeInspector` at 1 Hz (or throttled every 2s) when `activeInspector` is non-null and `inspectorPanel.classList.contains('is-open')`.
- **Estimated Complexity:** Low  
- **Confidence Level:** Confirmed (100%)

---

### AST-015 — High Static Texture VRAM (~35 MB) & 13 Full-Geometry Drop-Shadow Clones
- **Severity:** Medium  
- **Type:** Confirmed Performance / Memory Opportunity  
- **Affected File & Function:** `src/celestial/clock-3d.js:265–432, 867–881, 954–974`  
- **Evidence:**  
  - `createOuterInscriptionTexture` (`2048×2048` RGBA ≈ 21.3 MB with mipmaps) + `createInnerReteFiligreeTexture` (`1536×1536` RGBA ≈ 12 MB with mipmaps) + `createHaloGlowTexture` (`512×512` ≈ 1.3 MB) ≈ **34.6 MB VRAM** for 3 static 2D overlays, all regenerated synchronously on theme switch.
  - `SHADOW_DROP_CONFIG` clones 13 detailed CAD meshes (`mech_bridges_upper`, 8 gears, `mech_tourbillon_cage`, 3 hands) with `shadowMat`, adding 13 draw calls and tens of thousands of shadowed triangles every frame in `high`/`balanced` profiles.
- **Recommended Solution:** Profile GPU draw time first. Downsizing `outerTextTex` to `1024×1024` and `reteTex` to `1024×1024` (or `512×512` since `reteMat.opacity` is only `0.22`) cuts texture VRAM by ~70% (~24 MB saved) with negligible visual difference. Keep shadow clones as-is unless GPU profiling confirms a bottleneck.
- **Estimated Complexity:** Low  
- **Confidence Level:** Confirmed for VRAM math; GPU frame-time impact requires live profiling

---

### AST-016 — Incomplete Resource Cleanup & Async Disposal Race
- **Severity:** Medium  
- **Type:** Confirmed Risk  
- **Affected Files & Functions:** `src/celestial/clock-3d.js:884–982, 1346–1377`, `src/effects/audio-visualizer.js:78, 449–451`, `src/main.js:608–621`  
- **Evidence:**  
  - `clock-3d.js`: No `disposed` flag checked inside `loader.load` success callback; `lunarOrbMat.dispose()` is called twice (lines 1364 and 1369).
  - `audio-visualizer.js:449`: `dispose()` does not clear module-level `liveAudioCallback = null`.
  - `main.js:608–621`: Anonymous `resize` and `visibilitychange` listeners cannot be removed, and `resize` is not debounced/rAF-coalesced (causing synchronous `renderer.render()` + full 4,105-star re-projection on every resize event).
- **Recommended Solution:** Add a `disposed` guard in `clock-3d.js`, clear `liveAudioCallback` in `audio-visualizer.js`, and rAF-coalesce `window.resize` in `main.js`.
- **Estimated Complexity:** Low  
- **Confidence Level:** Confirmed (100%)

---

### AST-017 — Inconsistent Ad-Hoc Lunar Visual Magnitude Formulas
- **Severity:** Low  
- **Type:** Confirmed Scientific Bug  
- **Affected File & Function:** `src/celestial/celestial-sky.js:700, 893`  
- **Evidence:** Line 700 computes `mag = -12.7 + (1 - illum) * 4.5`; line 893 computes `mag = -12.6 * illum`. For a 24.5% crescent (`2026-12-14T12:00Z`), `Astronomy.Illumination(Moon).mag` is `-8.67`, whereas line 893 yields `-3.09` (5.58 mag error).
- **Recommended Solution:** Expose `illum.mag` directly from `computeLunarState()` in `src/astronomy/lunar-system.js` (where `Astronomy.Illumination(Body.Moon, astroTime)` is already computed on line 151!).
- **Estimated Complexity:** Trivial (3 lines)  
- **Confidence Level:** Confirmed (100%)

---

### AST-018 — CAD Geometric Interference Between `gear_sub_silver` and `gear_barrel_silver`
- **Severity:** Low  
- **Type:** Confirmed Geometric Defect  
- **Affected File & Function:** `cad/build_clock.py:1028, 1032, 1068, 1072`  
- **Evidence:** `gear_barrel_silver` (37T, $r_p = 18.5\text{ mm}$, pos `(-23.5, 28.0, -14.2)`, thickness `3.4 mm`) and `gear_sub_silver` (22T, $r_p = 11.0\text{ mm}$, pos `(-39.6, 6.3, -12.8)`, thickness `2.0 mm`) have center-to-center distance $\sqrt{16.1^2 + 21.7^2} = 27.02\text{ mm}$, which is `2.48 mm` less than their summed pitch radii ($29.5\text{ mm}$), and their Z-extents overlap (`[-15.9, -12.5]` vs `[-13.8, -11.8]`).
- **Potential Consequences:** Minor tooth interpenetration inside the recessed chamber; no runtime or performance impact.
- **Recommended Solution:** Reposition `gear_sub_silver` slightly outward along its meshing arc with `gear_aux_gold` on the next CAD revision (do not rebuild `.glb` unless other CAD changes are planned).
- **Estimated Complexity:** Low (CAD-only)  
- **Confidence Level:** Confirmed (100%)

---

### AST-019 — Unreachable Legacy 2D SVG Clock & Unused Modules (~1,400+ LOC)
- **Severity:** Low  
- **Type:** Confirmed Technical Debt / Bundle Bloat  
- **Affected Files:**  
  - Unreferenced modules (0 importers): `src/celestial/constellations.js`, `src/celestial/ephemeris.js`, `src/celestial/orbital-rings.js`, `src/effects/parallax.js`
  - Unreachable runtime branch (hardcoded `use3DClock: true` in `src/main.js:251`): `src/celestial/astrolabe.js` (~750 LOC) + `src/celestial/crystal-fracture.js` (450 LOC) — still bundled into `dist/assets/index-*.js` because Vite/Rollup cannot statically eliminate runtime-branched functions.
  - Unused helpers/state: `createBrushedMetalMap()` (`clock-shaders.js:7`), `setEnvironmentLight()`/`envKeyTint`/`envKeyStrength` (`clock-3d.js:704–705, 1132`), `skyCenterAzDeg` (`settings.js:55`), `moon-term-soft` SVG filter (`moon-phase.js:326`).
- **Recommended Solution:** Archive or remove dead modules and unused 2D clock builders in a dedicated cleanup pass after verifying no external scripts depend on them.
- **Estimated Complexity:** Low  
- **Confidence Level:** Confirmed (100% via graph & regex search)

---

### AST-020 — Permanently Cached Rejection in `loadAstronomicalCatalogs()`
- **Severity:** Low  
- **Type:** Confirmed Reliability Defect  
- **Affected File & Function:** `src/astronomy/catalog-loader.js:51–55`  
- **Evidence:** `cachedCatalogPromise` is assigned before the fetch settles and never cleared on `.catch()`, so a transient failure permanently prevents retry.
- **Recommended Solution:** Reset `cachedCatalogPromise = null` inside a `.catch()` handler before rethrowing.
- **Estimated Complexity:** Trivial  
- **Confidence Level:** Confirmed (100%)

---

### AST-021 — Documentation vs. Implementation Discrepancies
- **Severity:** Informational  
- **Type:** Confirmed Discrepancy  
- **Evidence:**  
  1. `README.md:66`, `docs/ARCHITECTURE.md:54`, `docs/WALLPAPER_ENGINE.md:7` claim **30 native properties**; `public/project.json` actually defines **33** (`showdeepsky`, `showmilkyway`, `bortleclass` were added without updating the counts).
  2. `docs/WALLPAPER_ENGINE.md:18` lists **8 color themes** (omitting `nightvision`, which is present in `project.json` and `settings.js`).
  3. `README.md:18`, `docs/ARCHITECTURE.md:29`, `docs/WALLPAPER_ENGINE.md:60` claim **22 built-in observatories**; `src/astronomy/observer-location.js:13–37` actually contains **23**.
  4. `docs/PROJECT_STATUS.md` (dated 2026-12-15) still describes the pre-upgrade 15-property, 42-constellation Malaysia-only build and 4 color themes.
  5. `docs/PERFORMANCE.md:7` lists `high` catalog stars as `4,105` (matching `stars.json`), whereas `src/core/performance.js:57` sets `maxCatalogStars: 4200` (harmless ceiling).
  6. `src/astronomy/planetary-system.js:301` comment says `within 95° of ecliptic arc`, while line 313 checks `span <= 115`.
