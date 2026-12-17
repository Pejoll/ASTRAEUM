# ASTRAEUM — Executive Engineering Audit Summary

**Audit Date:** 2026-12-17  
**Repository:** `Pejoll/ASTRAEUM` (Commit `a567259`, branch `main`)  
**Runtime Target:** Wallpaper Engine (Windows 11 / Chromium CEF)  
**Audit Scope:** Full read-only source code, scientific validation, graphics/performance, mechanical watch, audio visualizer, Wallpaper Engine integration, security, and maintainability review. No existing source files were modified.

---

## 1. Overall Engineering Assessment

ASTRAEUM is a remarkably ambitious, visually cohesive, and largely well-engineered offline desktop observatory. Its core decision to delegate ephemeris and coordinate-frame transformations to `astronomy-engine` (`v2.1.19`) rather than hand-rolled approximations gives it a genuinely strong scientific foundation—its sidereal time (GMST/GAST/LMST/LAST), J2000-to-horizontal star projection, solar position, lunar bright-limb parallactic orientation ($\chi - q$), and stereographic sky projections are mathematically sound. Its 100% offline packaging (`base: './'`, bundled WOFF2 fonts, local JSON catalogs, local `.glb` model, zero runtime CDN dependencies, and `0` `npm audit` vulnerabilities) is exemplary for Wallpaper Engine.

However, rapid iterative feature expansion (migrating from a 2D SVG astrolabe to a 3D Build123d GLB tourbillon, expanding from 15 to 33 Wallpaper Engine properties, and adding Planetarium mode, Sky Search, Time Travel, and Deep-Sky Objects) has left **confirmed runtime bugs, localized scientific defects, subtle Wallpaper Engine state-sync edge cases, long-duration floating-point degradation risks, and ~1,400+ lines of unreachable legacy dead code**. None of these require an architectural rewrite; all can be resolved through small, isolated, reversible maintenance fixes.

---

## 2. Dimension-by-Dimension Maturity Matrix

| Engineering Dimension | Assessment | Summary |
| :--- | :---: | :--- |
| **Architectural Maturity** | **B** | Clean functional-factory ES module structure with zero circular dependencies, but `src/main.js` (647 LOC) acts as a growing god-orchestrator and ~1,400+ LOC of legacy 2D SVG clock code remains bundled. |
| **Code Quality** | **B-** | Good XSS hygiene (`escapeHtml` used consistently) and clear naming, but several unguarded property mismatches (e.g., `searchObject` crash on constellations), missing async disposal guards, and uncleaned window listeners. |
| **Scientific Reliability** | **B+** | Core IAU/VSOP87/ELP/MPP02 ephemeris and parallactic Moon orientation are accurate. Confirmed defects exist in Earth heliocentric ecliptic longitude (`-2.83°` error), lunar syzygy countdown rollover, meteor shower 24h eastern-longitude shift, conjunction step precision, and Moon search magnitude. |
| **Performance Outlook** | **B** | Smart 60 Hz vs. 1 Hz vs. daily caching separation and zero-allocation audio typed arrays. Bottlenecks remain in 60 Hz `Intl.DateTimeFormat` allocations (`clock.js`), silent-desktop Canvas2D clears (`audio-visualizer.js`), 13 cloned-geometry drop-shadow draw calls, and ~35 MB VRAM for 3 static clock CanvasTextures. |
| **Runtime Stability** | **B-** | Good pause arbitration (`wallpaper` + `hidden`) and error boundaries for catalog/GLB loading, but unbounded `simTime` passed to GLSL `float32` `uTime` uniforms will degrade/stutter after multi-day continuous uptime, and `starfield` capacity locks low if started in Low/Minimal quality. |
| **Wallpaper Engine Health** | **B+** | Synchronous top-level `wallpaperPropertyListener` and `wallpaperRegisterAudioListener` registration with early-arrival queueing is textbook-correct. Edge-case bugs exist in `observerpreset: "custom"` switching, `applyGeneralProperties` FPS cap recovery, and runtime `antialias` immutability. |
| **Maintainability & Docs** | **C+** | Unit tests cover 10 astronomy groups (`10/10` pass), but UI, Wallpaper Engine bridge, audio, and 3D clock have zero automated tests. Multiple docs (`README.md`, `ARCHITECTURE.md`, `WALLPAPER_ENGINE.md`, `PROJECT_STATUS.md`) are out of sync with the actual code. |

---

## 3. Biggest Technical Risks

1. **Confirmed Crash in Planetarium Sky Search (`AST-001` — Critical):** Searching for any of the 88 IAU constellations in Planetarium mode throws `TypeError: Cannot read properties of undefined (reading '0')` in `src/celestial/celestial-sky.js:913` because `searchObject()` reads `conMatch.centerUnit[0]` / `conMatch.raDeg` / `conMatch.decDeg` instead of `ux`/`uy`/`uz` and `ra`/`dec`.
2. **Permanent Starfield Truncation on Low-Quality Startup (`AST-002` — High):** `src/celestial/starfield.js:125` allocates GPU attribute buffers once at `initial.visualQuality.maxCatalogStars`. If Wallpaper Engine starts ASTRAEUM in `low` (2,000) or `minimal` (1,200) quality, switching to `high` later permanently caps the sky at 2,000/1,200 stars until reload.
3. **Multi-Day GLSL `uTime` Precision Degradation (`AST-003` — High):** `clock-3d.js`, `starfield.js`, and `particles.js` pass unbounded `simTime` to GLSL `float32` `uTime` uniforms. Over days of continuous wallpaper runtime, `sin(uTime * speed)` quantizes and visibly stutters crystal shards, star glints, and starfield twinkle.
4. **60 Hz `Intl.DateTimeFormat` Allocation Overhead (`AST-004` — High):** `src/main.js:438` invokes `getClockSnapshot()` every animation frame (60 Hz) solely for analog hand angles, allocating formatted strings and `new Intl.DateTimeFormat(...)` objects 60 times/second.
5. **Scientific & Ephemeris Edge-Case Defects (`AST-005` through `AST-008` — Medium/High):** Earth's heliocentric ecliptic longitude has a confirmed `-2.83°` equatorial-vs-ecliptic frame error (`planetary-system.js:201`); lunar `daysToNextEvent` sticks at `0.0D` after syzygy until UTC midnight (and `ageDays` grows past 29.53d during fast-forward); meteor shower peak dates shift +24h for eastern longitudes; and 2-day unrefined conjunction scans miss close planetary pairings.

---

## 4. Verification Status

- **Automated Tests Run:** `node --test tests/astronomy.test.js` — **10/10 PASS** (764 ms).
- **Security / Dependency Audit Run:** `npm audit --json` — **0 vulnerabilities** (66 total packages).
- **Direct Quantitative Verification Run:** Independent Node verification against `astronomy-engine` confirmed the `-2.8315°` Earth ecliptic longitude error, `e_tilt().ee` units (seconds of time), and Moon magnitude discrepancies.
- **Unverified / Requires Real Runtime:** Live GPU frame timing, VRAM residency, CEF audio callback cadence, multi-monitor DPI scaling transitions, and 24h+ soak behavior inside Windows 11 Wallpaper Engine could not be measured statically and require live profiling (protocols provided in `PERFORMANCE_REPORT.md` and `WALLPAPER_ENGINE_REVIEW.md`).
