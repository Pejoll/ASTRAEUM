# ASTRAEUM — Prioritized Engineering Improvement Roadmap

**Status (2026-12-19):** **20 of 23 items implemented and verified** (commits `c08f731`, `4880df8`, and follow-up UI polish; `15/15` tests passing). All Priority 1, Priority 2, and Priority 5 items are complete; only manual Intel UHD iGPU shadow/overdraw profiling (`AST-015`) and optional extra unit tests for `settings.js`/`animation.js`/`searchObject` remain open.

---

## Priority 1 — Critical Fixes (Crashes, Scientific Errors, State Bugs)

| Task | Finding | Expected Benefit | Risk | Dependencies | Complexity | Verification Method |
| :--- | :---: | :--- | :---: | :---: | :---: | :--- |
| Fix `searchObject()` constellation fields (`ux/uy/uz`, `ra/dec`) & DSO distance (`ly`) | **AST-001** | Eliminates uncaught `TypeError` crash on all 88 constellations and `undefined` DSO distance in Planetarium search | Very Low | None | Low | Add unit test for `searchObject()`; manual search for `Orion`, `Crux`, `M31` |
| Fix Earth heliocentric ecliptic longitude using `Astronomy.EclipticLongitude()` | **AST-005** | Eliminates confirmed `-2.83°` frame error on Earth reference object | Very Low | None | Trivial | Add Node assertion in `tests/astronomy.test.js` vs `Astronomy.EclipticLongitude` |
| Allocate `starfield.js` GPU buffers at full catalog capacity (`4200`) regardless of startup quality | **AST-002** | Fixes permanent 50–70% star loss when starting in `low`/`minimal` and switching to `high` | Very Low (+~100 KB RAM) | None | Low | Start with `?visualquality=low`, switch to `high`, verify `drawRange` reaches 4,105 |
| Fix `observerpreset: "custom"` & manual coordinate routing in `main.js` | **AST-010** | Makes WE `"Custom Coordinates Below"` preset work immediately without overriding named presets | Low | None | Low | Test WE sidebar transitions: city → custom, custom → city, edit lat/lon in both |
| Fix `applyGeneralProperties` FPS cap recovery by tracking `requestedUserFps` | **AST-011** | Restores user's 60 FPS limit when WE global cap is raised back from 30 → 60 | Very Low | None | Low | Unit test `wallpaper-engine.js` with `applyGeneralProperties({ fps: 30 })` then `{ fps: 60 }` |

---

## Priority 2 — Reliability, Scientific Accuracy & Lifecycle

| Task | Finding | Expected Benefit | Risk | Dependencies | Complexity | Verification Method |
| :--- | :---: | :--- | :---: | :---: | :---: | :--- |
| Wrap GLSL `uTime` / `simTime` to prevent `float32` precision stutter over multi-day uptime | **AST-003** | Eliminates shard/glint/twinkle jitter on always-on desktops after 3+ days | Low (ensure seamless wrap) | None | Low | Dev test with `simTime = 500000` before/after; visual check at wrap boundary |
| Fix lunar `daysToNextEvent` post-syzygy rollover & fast-forward `ageDays` cap | **AST-006** | Accurate countdown immediately after Full/New Moon and bounded `0..29.53d` age in Time Travel | Very Low | None | Low | Unit test 1h before & 2h after `2026-12-24T01:28Z` Full Moon + 40-day fast-forward |
| Fix meteor shower local 2 AM UTC date calculation for eastern longitudes | **AST-007** | Eliminates +24h date shift for Malaysia, Singapore, Tokyo, Sydney | Very Low | None | Low | Unit test Perseids date at `+100.49°E` and `-74.0°W` |
| Refine planetary conjunction scan (1-day step + golden-section minimum) | **AST-008** | Sub-hour conjunction timing and accurate minimum separation for fast Mercury pairings | Very Low | None | Low | Unit test known conjunction date/separation vs `astronomy-engine` |
| Fix solar eclipse `utcTime`/`daysAway` mismatch, 180d horizon consistency, and `sd_umbral` label | **AST-009** | Consistent local/UTC eclipse timestamps and readable description text | Very Low | None | Low | Unit test `computeUpcomingEvents()` on a known solar/lunar eclipse window |
| Expose true `Astronomy.Illumination(Moon).mag` from `lunar-system.js` | **AST-017** | Replaces two conflicting ad-hoc Moon magnitude formulas (up to 5.58 mag error) | Very Low | None | Trivial | Unit test Moon `mag` at New, Quarter, and Full Moon |
| Add `disposed` guard to `clock-3d.js` GLTF load, clear `liveAudioCallback` on dispose, rAF-coalesce `resize`, clear rejected `cachedCatalogPromise` | **AST-016**, **AST-020** | Prevents async disposal races, callback leaks, resize storms, and permanent catalog fetch failures | Very Low | None | Low | Code inspection + simulated rapid resize & failed-fetch retry test |
| Fix Planetarium reference-line tooltip leak, empty lat/lon input coercion to `0`, and live refresh of open Object Inspector | **AST-013**, **AST-014** | Restores clean Planetarium hover behavior, prevents accidental Null Island jump, keeps Inspector live during Time Travel | Very Low | None | Low | Manual browser QA in Planetarium & Observer drawer |

---

## Priority 3 — Performance & Memory Optimization

| Task | Finding | Expected Benefit | Risk | Dependencies | Complexity | Verification Method |
| :--- | :---: | :--- | :---: | :---: | :---: | :--- |
| Split lightweight 60 Hz hand-angle math from 1 Hz `getClockSnapshot()` and cache `Intl.DateTimeFormat` | **AST-004** | Eliminates 60–120 `Intl.DateTimeFormat` & string allocations per second | Very Low | None | Low | Chrome DevTools Allocation/Performance profile (10s capture) |
| Skip silent-desktop 60 Hz Canvas2D clears and disabled-state audio packet math in `audio-visualizer.js` | **AST-012** | Eliminates wasted full-viewport 2D canvas clears when desktop audio is silent or visualizer is off | Very Low | None | Low | DevTools trace during silence & `audioIntensity = 0`; verify clean fade-out to silence |
| Right-size `outerTextTex` (`2048→1024`) and `reteTex` (`1536→768/1024`) in `clock-3d.js` | **AST-015** | Saves ~24 MB GPU VRAM and speeds up theme switching by ~75% | Low (verify text sharpness at 4K) | None | Trivial | Visual A/B screenshot comparison at `2560×1440` and `3840×2160` |
| Profile 13 shadow clones & additive nebula/Milky Way overdraw on Intel UHD iGPU | **AST-015** | Data-driven decision on whether `balanced` profile should disable shadows or scale nebula | None (profiling only) | None | Low | Windows Task Manager GPU 3D % + Chrome DevTools frame time |

---

## Priority 4 — Architecture, Testing & Documentation

| Task | Finding | Expected Benefit | Risk | Dependencies | Complexity | Verification Method |
| :--- | :---: | :--- | :---: | :---: | :---: | :--- |
| Remove/archive unreachable 2D SVG clock code (`astrolabe.js` unused branch, `crystal-fracture.js`, 4 unreferenced legacy modules, dead helpers) | **AST-019** | Cuts ~1,400+ LOC of dead code and shrinks production `index` JS bundle | Low (verify `svg-utils` & `astrolabe` exports) | None | Low | `npm run build` + `npm test` + full visual check |
| Add unit tests for `wallpaper-engine.js`, `settings.js`, `animation.js`, `celestial-sky.js:searchObject`, and theme-key parity | Phase 10 | Prevents regressions in WE property mapping, pause arbitration, and Sky Search | None | AST-001, AST-011 | Medium | `npm test` |
| Update `README.md`, `docs/ARCHITECTURE.md`, `docs/WALLPAPER_ENGINE.md`, `docs/PROJECT_STATUS.md` | **AST-021** | Aligns docs with 33 WE properties, 9 themes, 23 observatories, and current architecture | None | None | Low | Manual doc cross-check against `public/project.json` and `src/` |

---

## Priority 5 — Future Improvements (Non-Urgent)

| Task | Finding | Expected Benefit | Risk | Dependencies | Complexity | Verification Method |
| :--- | :---: | :--- | :---: | :---: | :---: | :--- |
| Centralize 9 theme palettes into a single `src/core/themes.js` module | Arch Review | Single source of truth across 7 visual files; prevents partial-theme bugs | Low | None | Medium | Visual check across all 9 themes |
| Reposition `gear_sub_silver` in `cad/build_clock.py` to clear `2.48 mm` overlap with `gear_barrel_silver` | **AST-018** | Exact physical CAD clearance on next `.glb` rebuild | Low (requires Build123d rebuild) | None | Low | Verify pitch-circle clearance in `cad/build_clock.py` + visual check in Three.js |
| Add local-day rise/set cache keying (observer timezone day instead of UTC day) | Astro Review | Prevents caching yesterday's sunset near UTC midnight for UTC+8/+9/+10 observers | Low | None | Low | Unit test Sungai Petani at `16:30 UTC` (00:30 local) |
