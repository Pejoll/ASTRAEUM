# ASTRAEUM — Project Status

**Last Updated**: 2026-12-19  
**Current Phase**: Milestone 9 Complete — Full Scientific Observatory, Audit Fixes & Polish Ready for Wallpaper Engine ✅

---

## Completed Milestones

### Milestone 1 — Research & Foundation ✅
- Analyzed the original reference video (since removed), authored `docs/REFERENCE_ANALYSIS.md` and `docs/DESIGN_SYSTEM.md`.
- Verified Wallpaper Engine web docs, initialized Vite + Three.js (`base: './'`), bundled 9 offline OFL-licensed WOFF2 fonts, and built core modules (`settings`, `clock`, `performance`, `animation`).
- Committed as `678027a`.

### Milestone 2 — Static Visual Composition ✅
- Built procedural 5-ring SVG mechanical astrolabe (`astrolabe.js`, `orbital-rings.js`, `svg-utils.js`, `astrolabe.css`) with sweeping diagonal ecliptic ribbons, 12-hour Roman numeral faceted dial (`XII`–`XI`), 240-tick 12h/60m vernier bezel, sharp-pointed Gothic/astrolabe lancet inner rete, articulated diamond-finial clock hands, and central observatory aperture core.
- Built secondary Moon Phase indicator (`moon-phase.js`), Celestial Compass rose (`compass.js`), upper-sky constellations (`constellations.js`), and organic multi-cloud horizon mist backdrop.
- Committed as `4c1eabc`, refined in `e163113` and `cc1eed8`.

### Milestone 3 — Centralized Animation & Atmosphere ✅
- Upgraded `src/celestial/starfield.js` to GPU per-star independent twinkling via custom GLSL `ShaderMaterial`.
- Built `src/effects/nebula.js`, `src/effects/particles.js` (3D floating luminous dust + unified upper-right → lower-left shooting stars), and `src/effects/glow.js` (aura breathing, star-flare shimmer, isolated 3D medallion tilt).
- Activated independent counter-rotating orbital rings while keeping the Roman `hour-dial` anchored at `0°`; authored `docs/ANIMATION_GUIDE.md`.
- Committed as `4405e17` and refined in `e547827`.

### Milestone 4 — Astronomical Systems ✅
- Built `src/celestial/ephemeris.js` (offline GMST, USNO solar ecliptic longitude/declination/sector, lunar milestone countdowns).
- Enriched `src/celestial/constellations.js` (`Cassiopeia`, `Ursa Minor`, `Lyra`, `Cygnus` with J2000 coordinates) and aligned `src/celestial/compass.js` to live GMST sidereal angle.
- Built `src/interface/dashboard.js` and `src/styles/interface.css` with smooth `OBSERVATORY` / `QUIET` / `CELESTIAL` transitions.
- Committed as `f750f43`, responsive overlap fix `63cb7d3`, revert `997b871`.

### Milestone 5 — Interactivity & 3D Parallax ✅
- Built `src/effects/parallax.js` — frame-rate-independent exponentially damped 3D mouse parallax simultaneously driving:
  - Three.js 3D camera shift (`camera.position` + `lookAt`) across starfield, nebula, and dust Z-layers.
  - SVG celestial stage 3D perspective tilt (`perspective(1800px) rotateY/rotateX translate3d`).
  - Secondary Moon & Compass medallion responsive 3D tilt (`src/effects/glow.js`).
  - Counter-shifting background atmospheric mist depth.
- Built `src/interface/interactions.js` — Wallpaper Engine-compatible interactions (left-click & hover only; zero keyboard/wheel/right-click dependencies):
  - Flicker-free radial ring hover illumination (`outer-halo`, `vernier`, `hour-dial`, `celestial-glyphs`, `inner-rete`) using zero-filter CSS stroke/fill transitions.
  - Clickable central observatory core (`#layer-central-core`) cycling `observatory` → `minimal` → `telemetry` with subtle click ripple.
  - Clickable Moon medallion (`#instrument-moon`) toggling extended lunar cycle details (`#moon-detail-strip`).
  - Clickable Sidereal compass (`#instrument-compass`) toggling `CELESTIAL` ephemeris mode.
  - Clickable constellations highlighting star lines and revealing J2000 coordinates.
- Prepared `src/core/settings.js` with continuous intensity settings (`nebulaIntensity`, `dustIntensity`, `meteorIntensity`, `parallaxStrength`, `crystallineFracture`) for Milestone 6's Wallpaper Engine sliders.

### 3D CAD Cylindrical Astrolabe, Skeleton Tourbillon & Visual Polish (v3) ✅
- Upgraded parametric Build123d model (`cad/build_clock.py` → `public/assets/models/astraeum_clock.glb`, `2.90 MB`, `148,480` tris):
  - Multi-layer 3D skeletonized Swiss tourbillon movement (`ASTRAEUM Cal. 01`): openworked gunmetal mainplate, 9 individually pivoted mathematically meshing gears, 6 o'clock oscillating champagne-gold balance wheel + 5-beat/sec escape wheel + 1-minute flying tourbillon cage, smoked-twilight bridges, faceted jewel bearings, and 18 slotted micro-screws.
  - Physically 3D-engraved Palatino Roman numerals (`1.35 mm` Boolean-carved pockets + recessed brushed metallic inlays), 181 independently GPU-floating/tumbling crystal shards with 4-point diamond star glints, 24% sleeker central hub with genuine 3D faceted counter-clockwise Polaris compass star & octagonal jewel pin, cursor-tracked moonlight specular reflections, and frame-synced dynamic layer drop shadows + chamber cavity AO.
- Built real-time 42-constellation Malaysia night sky star atlas (`src/celestial/constellations.js`, defaulting to Kuala Lumpur `3.139°N, 101.6869°E`) with rhythmic `0.5s / 1.0s` random star glares (`max 2 active`).
- Upgraded `src/celestial/moon-phase.js` with offline procedural lunar highlands, volcanic maria, shadowed micro-craters, earthshine, atmospheric limb glow, and full 4-theme surface tinting.
- Built curved lower-ecliptic audio visualizer (`src/effects/audio-visualizer.js`, 72 downward-shooting bars behind both the 3D clock and white horizon mist) + diagonal ecliptic stardust stream (`src/effects/particles.js`).

### Milestone 6 — Wallpaper Engine Integration ✅
- Authored `public/project.json` (copied automatically into `dist/project.json`) with `"type": "web"`, `"file": "index.html"`, `"supportsaudioprocessing": true`, and 15 ordered native properties: Colour Theme (`violet`/`sapphire`/`obsidian`/`gilded`), Visual Quality (`high`/`medium`/`low`), FPS Limit (`60`/`30`), Animation Speed, Ambient Glow, Nebula Intensity, Cosmic Dust Intensity, Meteor Shower Intensity (expanded to 8 pooled meteors), Audio Visualizer Intensity (with subtle audio-reactive clock halo breath), 3D Mouse Tilt Strength, Dashboard Visibility, 24-Hour Clock Format, Crystalline Fracture toggle, and configurable Sky Observer Latitude/Longitude.
- Authored `src/wallpaper/wallpaper-engine.js` registering `window.wallpaperPropertyListener` synchronously on startup (`applyUserProperties`, `applyGeneralProperties`, `setPaused`) with early-arrival queueing and a dev-only (`import.meta.env.DEV`) query-param test harness.
- Verified standalone `dist/` build (`dist/index.html`, `dist/project.json`, local WOFF2 fonts, `dist/assets/models/astraeum_clock.glb`) in `1.63s` and visually verified `sapphire` (12h AM/PM + intact `IX`–`XI`), `gilded` (dashboard hidden), `obsidian` (visualizer/dust/nebula `0`), and `violet` restore at `2560×1440` with `0` console/WebGL/network errors.

### Milestone 7 — Optimization, Multi-Resolution QA & Complete Documentation ✅
- Configured Vite chunk splitting (`vite.config.js` `manualChunks: { 'three-vendor': ['three'] }`) eliminating the `>500 kB` build warning (`index` `171.55 kB` / `three-vendor` `520.41 kB`, built in `1.31s`).
- Removed dead 2D canvas helpers (`createRomanDialTexture`, `createCoreEmblemTexture`) from `src/celestial/clock-3d.js` and added `__pycache__/` + `*.pyc` to `.gitignore`.
- Verified all 4 target resolutions (`1920×1080`, `2560×1440`, `3440×1440` ultrawide, `3840×2160` 4K) plus Low-Power `30 FPS` mode (`?visualquality=low&fpslimit=30`) with `0` console, page, WebGL, or network errors.
- Authored complete project documentation: `docs/ARCHITECTURE.md`, `docs/PERFORMANCE.md`, `docs/WALLPAPER_ENGINE.md`, and `README.md`.

### Milestone 8 — Scientific Offline Observatory & Planetarium Mode ✅
- Upgraded the sky engine to full offline scientific astronomy powered by `astronomy-engine` (`v2.1.19`), `4,105` HYG v3.8 Hipparcos stars (`public/assets/data/stars.json`), all `88` official IAU constellations (`public/assets/data/constellations.json`), `30` Messier/NGC deep-sky objects, and `10` annual IMO meteor showers.
- Added **Planetarium** interactive all-sky dome mode (`OBSERVATORY` / `QUIET` / `CELESTIAL` / `PLANETARIUM`) with left-click drag panning, zoom, Full View (360° including below-horizon), Sky Search, Star Trails, WebGL Milky Way + Great Rift, Bortle light-pollution scaling, and Equation of Time telemetry.
- Expanded Wallpaper Engine integration to **33 native properties**, **10 color themes** (`violet`, `sapphire`, `obsidian`, `gilded`, `emerald`, `crimson`, `amber`, `arctic`, `rosette`, `nightvision`), **23 built-in global observatories** + offline Saved Observatories, and **15–144 FPS** options.

### Milestone 9 — Engineering Audit Completion & Observatory Polish ✅
- Resolved all critical, reliability, performance, and CAD findings from `docs/audit/` (`AST-001` through `AST-021`):
  - Fixed Sky Search constellation/DSO fields (`AST-001`), full starfield buffer allocation (`AST-002`), GLSL `uTime` float32 wrap (`AST-003`), 60 Hz hand-angle split & cached `Intl` (`AST-004`), Earth ecliptic longitude (`AST-005`), lunar syzygy rollover & fast-forward age (`AST-006`), eastern-longitude meteor shower date (`AST-007`), 1-day + golden-section planetary conjunction scan (`AST-008`), eclipse horizon/UTC/`sd_umbral` consistency (`AST-009`), WE `observerpreset: "custom"` routing (`AST-010`), WE FPS cap recovery (`AST-011`), silent-desktop Canvas2D clear skipping (`AST-012`), Planetarium reference-line hover leak & empty lat/lon guard (`AST-013`), 1 Hz live-refreshing Object Inspector (`AST-014`), 3D clock texture VRAM right-sizing (`AST-015`), async GLTF disposal guard & rAF-coalesced resize (`AST-016`), true `Astronomy.Illumination(Moon).mag` (`AST-017`), `gear_sub_silver` CAD clearance + watertight `.glb` rebuild (`AST-018`), pruning ~1,500 LOC of dead 2D SVG clock code & 5 legacy modules (`AST-019`), catalog-loader retry recovery (`AST-020`), and local-day rise/set cache keying.
- Centralized all 10 color themes into a single pure-data module (`src/core/themes.js`).
- Added true radiant-origin meteor showers + Planetarium radiant reticles, astronomical quick-jump presets (`SUNSET`, `DARK`, `MIDNIGHT`, `SUNRISE`), **"Tonight's Best" Deep-Sky filter** (`BEST DSO`), and full-screen clean `HIDE UI` mode in Planetarium.
- Verified with **15/15 passing unit tests** (`tests/astronomy.test.js`) and standalone offline production build (`dist/`).

---

## Remaining Items

- [ ] Optional manual GPU profiling of the 13 shadow clones & additive nebula overdraw on Intel UHD iGPU (`AST-015`).
- [ ] Optional additional unit tests for `settings.js`, `animation.js`, and `celestial-sky.js:searchObject`.

---

## Known Issues

- None blocking release. At `3840×2160`, two extreme upper drifting crystal shards lightly touch the top viewport edge (`y = 0`) while the 3D clock itself stays fully uncropped.
