# ASTRAEUM — Project Status

**Last Updated**: 2026-12-13  
**Current Phase**: Milestone 1 Complete — Ready for Milestone 2 (Static Visual Composition)

---

## Completed Milestones

### Milestone 1 — Research & Foundation ✅
- Inspected `Reference/reference.mp4` (`2560×1440`, `60 FPS`, `18.03s`) and extracted representative frames to analyze composition, value hierarchy, lighting, typography, and motion.
- Authored `docs/REFERENCE_ANALYSIS.md` and `docs/DESIGN_SYSTEM.md`.
- Verified Wallpaper Engine official documentation (`project.json`, `window.wallpaperPropertyListener`, `applyUserProperties`, `applyGeneralProperties`, `setPaused`, and local Chromium/CEF `file://` relative path rules).
- Initialized Vite (`v6.4.6`) + Three.js (`v0.174.0`) in `ASTRAEUM/` with `base: './'` for standalone offline builds.
- Bundled 9 offline OFL-licensed Latin `.woff2` font files (`Cormorant Garamond`, `Inter`, `JetBrains Mono`) and licenses under `public/assets/fonts/` with a relative `fonts.css`.
- Implemented core architecture modules:
  - `src/core/settings.js` (reactive store, 4 themes, input sanitization)
  - `src/core/clock.js` (real-time system `Date`, 12h/24h formatting, UTC offset, smooth continuous angles, Julian Date)
  - `src/core/performance.js` (quality profiles & DPR clamping)
  - `src/core/animation.js` (centralized delta-time loop, FPS limiter, pause/resume)
  - `src/styles/main.css` & `src/main.js` (responsive layered viewport, Three.js WebGL foundation, SVG calibration reticle, live editorial clock readout)

---

## Testing Results (Milestone 1)

- **Production build (`npm run build`)**: Passed in `582ms`. Verified `dist/index.html` uses strictly relative `./assets/...` paths and bundles all fonts locally with zero external URLs.
- **Browser QA (`http://localhost:5173/` at `2560×1440`)**:
  - **Console / Page errors**: `0`
  - **Network requests**: `34` total, `0` failed (`200 OK` for all scripts, CSS, and `.woff2` fonts).
  - **WebGL (`#cosmos-canvas`)**: Active (`three.js r174`), backing buffer `3200×1800` (1.25x DPR on `2560×1440`).
  - **SVG (`#astrolabe-svg`)**: Active (`2560×1440`), calibration reticle rendered cleanly.
  - **Live Clock**: Verified ticking real OS time (`18:16` → `18:17`, `SUNDAY · 13 DECEMBER 2026`, `UTC+08:00`).
  - **Visual Inspection Note for Milestone 2**: The vertical CSS gradient transition around `62%` height currently forms a slightly straight horizontal shelf; Milestone 2 will replace this with softer, organic radial/diagonal atmospheric mist layers so the horizon bloom feels billowing and weightless.

---

## Key Technical Decisions

1. **Offline font pathing under `base: './'`**: Placed `fonts.css` alongside `.woff2` files in `public/assets/fonts/` and linked via `./assets/fonts/fonts.css` in `index.html` so relative font URLs resolve identically in Vite dev, Vite preview, and Wallpaper Engine's `file://` root.
2. **Minimal dependencies**: Kept `package.json` to `three` and `vite` only; extracted just the needed Latin WOFF2 subsets + OFL licenses rather than bloating `dist/` with unused scripts.
3. **DOM write hygiene**: Clock updates diff against previous strings before writing `textContent` to avoid redundant DOM mutations on every frame.

---

## Remaining Milestones

- [ ] **Milestone 2** — Static Visual Composition (organic cosmic-to-mist backdrop, full multi-ring SVG mechanical astrolabe, curved markings, vernier ticks, faceted 24h dial, inner epicyclic rete, clock pointers, secondary moon & compass medallions, sweeping diagonal trajectory arcs)
- [ ] **Milestone 3** — Centralized Animation & Atmosphere (independent ring rotation, real-time hands, Three.js multi-layer twinkling starfield, procedural drifting nebula, particles, star flares, shooting stars)
- [ ] **Milestone 4** — Astronomical Systems (offline moon phase calculation & dynamic SVG crescent, interactive constellations, display modes)
- [ ] **Milestone 5** — Interactivity (damped parallax, ring hover highlights, clickable center mode switcher, clickable moon detail, clickable constellations)
- [ ] **Milestone 6** — Wallpaper Engine Integration (`public/project.json`, `window.wallpaperPropertyListener`, all 10 properties, pause/resume)
- [ ] **Milestone 7** — Optimization, Multi-Resolution QA & Complete Documentation

---

## Known Issues

- None blocking. `npm install` on npm v12 printed a benign `esbuild` postinstall script notice; `@esbuild/win32-x64` binary works cleanly as verified by `vite build` (`582ms`) and `vite dev` (`245ms`).
