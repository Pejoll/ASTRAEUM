# ASTRAEUM — Project Status

**Last Updated**: 2026-12-13  
**Current Phase**: Milestone 3 Complete — Ready for Milestone 4 (Astronomical Systems)

---

## Completed Milestones

### Milestone 1 — Research & Foundation ✅
- Analyzed `Reference/reference.mp4`, authored `docs/REFERENCE_ANALYSIS.md` and `docs/DESIGN_SYSTEM.md`.
- Verified Wallpaper Engine web docs, initialized Vite + Three.js (`base: './'`), bundled 9 offline OFL-licensed WOFF2 fonts, and built core modules (`settings`, `clock`, `performance`, `animation`).
- Committed as `678027a`.

### Milestone 2 — Static Visual Composition ✅
- Built procedural 5-ring SVG mechanical astrolabe (`astrolabe.js`, `orbital-rings.js`, `svg-utils.js`, `astrolabe.css`) with sweeping diagonal ecliptic ribbons, 12-hour Roman numeral faceted dial (`XII`–`XI`), 240-tick 12h/60m vernier bezel, sharp-pointed Gothic/astrolabe lancet inner rete, articulated diamond-finial clock hands, and central observatory aperture core.
- Built functional secondary Moon Phase indicator (`moon-phase.js`), Celestial Compass rose (`compass.js`), upper-sky constellations (`constellations.js`), and organic multi-cloud horizon mist backdrop.
- Committed as `4c1eabc`, refined in `e163113` (12-hour Roman dial) and `cc1eed8` (sharp pointed lancet rete).

### Milestone 3 — Centralized Animation & Atmosphere ✅
- Upgraded `src/celestial/starfield.js` to GPU per-star independent twinkling via custom GLSL `ShaderMaterial` across 3 depth layers (`z = -13` to `-1.2`) with theme-reactive palettes.
- Built `src/effects/nebula.js` — lightweight procedural 3D drifting nebula clouds with deterministic offscreen canvas textures and quality-scaled layer counts.
- Built `src/effects/particles.js` — restrained 3D floating luminous dust motes plus 2 pooled occasional shooting stars with tapered glowing trails.
- Built `src/effects/glow.js` — subtle central aura breathing, asynchronous `✦` star-flare shimmer, and isolated 3D perspective tilt on the Moon and Compass discs (`medallion-disc-3d`).
- Activated independent counter-rotating orbital rings (`outer-halo`, `vernier`, `celestial-glyphs`, `inner-rete`) while keeping the Roman `hour-dial` anchored at `0°` for accurate timekeeping, plus subtle organic 3D WebGL camera drift.
- Authored `docs/ANIMATION_GUIDE.md`.

---

## Testing Results (Milestone 3)

- **Production build (`npm run build`)**: Passed in `1.36s` (`dist/index.html` 3.97 kB, CSS 12.74 kB, JS 509.00 kB).
- **Browser QA (`http://localhost:5173/` at `2560×1440`)**:
  - **Console / WebGL / Network errors**: `0` (`29/29` HTTP `200`, zero GLSL shader warnings/errors).
  - **Ring rotation verification (3s sample)**:
    - `#ring-outer-halo`: `+1.09°` CW
    - `#ring-vernier`: `-1.88°` CCW
    - `#ring-hour-dial`: `0.00°` (anchored)
    - `#ring-celestial-glyphs`: `-2.79°` CCW
    - `#ring-inner-rete`: `+4.19°` CW
  - **Medallion 3D tilt verification**: Moon and Compass discs tilt smoothly in 3D with zero coordinate drift; captions remain crisp and stationary.
  - **Atmosphere visual inspection**: Verified procedural nebula depth, twinkling stars, floating dust motes, and a live shooting star streaking under Lyra.

---

## Remaining Milestones

- [ ] **Milestone 4** — Astronomical Systems (complete ephemeris/coordinate telemetry, sidereal time / solar angle clarity, enriched constellation info, display mode state machine: Observatory / Quiet / Celestial)
- [ ] **Milestone 5** — Interactivity (damped multi-layer 3D mouse parallax, ring hover illumination, clickable center mode switcher, clickable moon detail reveal, clickable constellations)
- [ ] **Milestone 6** — Wallpaper Engine Integration (`public/project.json`, `window.wallpaperPropertyListener`, all 10 required properties + optional Crystalline Fracture toggle, pause/resume)
- [ ] **Milestone 7** — Optimization, Multi-Resolution QA (`1080p`, `1440p`, `3440×1440`, `4K`), chunk splitting & Complete Documentation

---

## Known Issues

- Minor Vite build notice: combined JS bundle is `509 kB` (`>500 kB` advisory threshold) because Three.js is in the main chunk; will split `three` cleanly via `manualChunks` in Milestone 7.
