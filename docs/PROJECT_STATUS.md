# ASTRAEUM — Project Status

**Last Updated**: 2026-12-13  
**Current Phase**: Milestone 5 Complete — Ready for Milestone 6 (Wallpaper Engine Integration)

---

## Completed Milestones

### Milestone 1 — Research & Foundation ✅
- Analyzed `Reference/reference.mp4`, authored `docs/REFERENCE_ANALYSIS.md` and `docs/DESIGN_SYSTEM.md`.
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

### 3D CAD Cylindrical Astrolabe Upgrade (v2 + Custom GLSL Shaders) ✅
- Authored remade v2 parametric Build123d / OpenCASCADE horological model (`cad/build_clock.py` → `public/assets/models/astraeum_clock.glb`, `565.1 KB`, `28,426` tris): 96 fine coin-edge watch-case flutes, multi-tier chamfered bezel shoulders, 3-tier recessed astronomical chamber, slender machined outer gimbal ring, 60 tapered raised vernier indices, beveled smoked-amethyst Roman cartouches, 70 sleek razor-thin 3D shattered crystal plates & splinters, pitched-facet 3D dauphine hands, and a tiered central tourbillon hub.
- Authored custom GLSL horological shaders (`src/celestial/clock-shaders.js`) and wired them into `src/celestial/clock-3d.js` (zero CAD wireframe outlines, zero external HDRI/CDN dependencies):
  - **Brushed Anisotropic Titanium & Fresnel Rim-Light Shader** (procedural circular watchmaker satin grain + cool moonlight grazing rims).
  - **Refractive Smoked-Amethyst & Shattered Crystal Glass Shader** (screen-space flat facet normals, Schlick Fresnel luminous crystal edges, subtle internal caustic sheen, and violet-ice dispersion).
  - **Curved Anti-Reflective Sapphire Watch-Crystal Dome Shader** gliding softly over the recessed chamber on tilt.
- Verified at `2560×1440` (`0` console/page/GLSL/network errors, `astraeum_clock.glb` HTTP `200`, `npm run build` in `1.63s`).

---

## Testing Results (Milestone 5)

- **Production build (`npm run build`)**: Passed in `1.58s`.
- **Browser QA (`http://localhost:5173/` at `2560×1440`)**:
  - **Console / Page / Network errors**: `0` (`34/34` HTTP `200`).
  - **3D Parallax verified at `(2200, 260)`**: `#celestial-stage` active `perspective(1800px) translate3d(7.71px, -4.3px, 0px) rotateY(2.944deg) rotateX(1.72deg)` paired with `.layer-atmosphere` counter-shift `translate3d(-8.25px, 4.76px, 0px) scale(1.03)`.
  - **Ring hover verified**: Moving `(1710, 645)` → `(1520, 645)` cleanly transferred `.is-hovered` from `#ring-hour-dial` to `#ring-inner-rete`.
  - **Core mode cycle verified**: 3 left-clicks cycled `observatory` → `minimal` → `telemetry` → `observatory`.
  - **Moon detail reveal verified**: `#moon-detail-strip` opened cleanly below Moon caption (`4.5px` below caption, `32.2px` clear of `Ursa Minor`).
  - **Constellation click verified**: Cassiopeia toggled `.is-selected` and illuminated `SCHEDAR · RA 01h 00m · DEC +60°`.

---

## Remaining Milestones

- [ ] **Milestone 6** — Wallpaper Engine Integration (`public/project.json`, `src/wallpaper/wallpaper-engine.js`, `window.wallpaperPropertyListener`, smooth intensity sliders for animation speed / glow / nebula / dust / meteor shower / 3D parallax, quality, FPS limit, colour theme, dashboard visibility, 12/24h clock, optional Crystalline Fracture toggle, pause/resume)
- [ ] **Milestone 7** — Optimization, Multi-Resolution QA (`1080p`, `1440p`, `3440×1440`, `4K`), `30 FPS` / `60 FPS` verification, chunk splitting & Complete Documentation (`ARCHITECTURE.md`, `PERFORMANCE.md`, `WALLPAPER_ENGINE.md`, `README.md`)

---

## Known Issues

- Minor Vite build notice: combined JS bundle is `517 kB` because Three.js is in the main chunk; will split `three` cleanly via `manualChunks` in Milestone 7.
