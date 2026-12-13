# ASTRAEUM — Project Status

**Last Updated**: 2026-12-13  
**Current Phase**: Milestone 4 Complete — Ready for Milestone 5 (Interactivity & 3D Parallax)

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
- Built `src/effects/nebula.js` (procedural 3D drifting nebula clouds), `src/effects/particles.js` (3D floating luminous dust motes + unified upper-right → lower-left shooting stars), and `src/effects/glow.js` (aura breathing, star-flare shimmer, isolated 3D medallion tilt).
- Activated independent counter-rotating orbital rings while keeping the Roman `hour-dial` anchored at `0°`; authored `docs/ANIMATION_GUIDE.md`.
- Committed as `4405e17` and refined in `e547827`.

### Milestone 4 — Astronomical Systems ✅
- Built `src/celestial/ephemeris.js` — offline analytical astronomical calculations derived purely from OS Julian Date (zero network/GPS assumptions):
  - Greenwich Mean Sidereal Time (IAU 1982 GMST formula).
  - Solar ecliptic longitude (`λ☉`), right ascension, declination (`δ☉`), and active ecliptic sector (USNO low-precision solar ephemeris).
  - Lunar cycle next-milestone countdown (`FULL MOON` / `NEW MOON`).
- Enriched `src/celestial/constellations.js` with `Ursa Minor` (Polaris) plus authentic J2000 RA/Dec coordinate sublabels and hit areas for all 4 northern constellations (`Cassiopeia`, `Ursa Minor`, `Lyra`, `Cygnus`).
- Updated right-hand `src/celestial/compass.js` to display live location-free **SIDEREAL** angle (`GMST`).
- Built `src/interface/dashboard.js` and `src/styles/interface.css` — diffed DOM telemetry updates, smooth crossfade transitions across all 3 display modes (`OBSERVATORY`, `QUIET`, `CELESTIAL`), and an instrument-integrated `ANALYTICAL APPROXIMATION · OFFLINE` ephemeris panel.

---

## Testing Results (Milestone 4)

- **Browser QA (`http://localhost:5173/` at `2560×1440`)**:
  - **Console / Page / Network errors**: `0` (`50/50` HTTP `200`).
  - **Live offline astronomical values verified (2026-12-13 18:52 UTC+8)**:
    - Solar Sector: `SAGITTARIUS SECTOR · λ 261.4°`
    - Solar Declination / RA: `RA 17h 22m · DEC −23.2°`
    - Sidereal Time / Compass: `GMST 16h 21m · 245.3°`
    - Julian Date: `JD 2461387.95`
    - Lunar Phase & Countdown: `WAXING CRESCENT · 17% LIT`, `FULL MOON IN 10.8D`
  - **Display modes verified**: Smooth transitions tested across `OBSERVATORY` (`observatory`), `QUIET` (`minimal`), and `CELESTIAL` (`telemetry`).
  - **Layout refinement**: Repositioned `Lyra` and `Cygnus` after initial `CELESTIAL` capture to guarantee clean spacing (`69.2px` horizontal / `24.5px` vertical gap between Lyra and the ephemeris panel, `51.5px` above Cygnus).

---

## Remaining Milestones

- [ ] **Milestone 5** — Interactivity (damped multi-layer 3D mouse parallax, ring hover illumination, clickable center mode switcher, clickable moon detail reveal, clickable constellations)
- [ ] **Milestone 6** — Wallpaper Engine Integration (`public/project.json`, `window.wallpaperPropertyListener`, smooth intensity sliders for animation speed / glow / nebula / dust / meteor shower / parallax, quality, FPS, theme, dashboard, 12/24h clock, optional Crystalline Fracture toggle, pause/resume)
- [ ] **Milestone 7** — Optimization, Multi-Resolution QA (`1080p`, `1440p`, `3440×1440`, `4K`), chunk splitting & Complete Documentation

---

## Known Issues

- Minor Vite build notice: combined JS bundle is `>500 kB` because Three.js is bundled in the main chunk; will split `three` cleanly via `manualChunks` in Milestone 7.
