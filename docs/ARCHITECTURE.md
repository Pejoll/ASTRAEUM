# ASTRAEUM — System Architecture

## 1. Overview

ASTRAEUM is an offline-first interactive astronomical observatory and desktop wallpaper built with **Vite**, **Vanilla ES Modules**, **`astronomy-engine`** (VSOP87 / ELP/MPP02 / IAU precession & nutation), **Three.js (WebGL2)**, **Inline SVG**, **Canvas 2D**, and a parametric **Build123d / OpenCASCADE** 3D CAD horological model (`public/assets/models/astraeum_clock.glb`).

Zero UI frameworks and zero runtime external network/CDN requests are used.

---

## 2. Five-Layer Visual Stack

| Z-Index | Element | Renderer | Responsibility |
| :--- | :--- | :--- | :--- |
| `0` | `#audio-visualizer-canvas` | Canvas 2D | 72 curved frequency bars anchored to the lower Ecliptic Trajectory (`M 420 1465 Q 1580 1235 2600 725`) using 1 shared gradient and batched needle path. |
| `1` | `#atmosphere-layer` | CSS Gradients | Layered organic cosmic horizon mist + solar-altitude dynamic twilight/day/night tint (`--env-warm-alpha`, `--env-day-alpha`). |
| `2` | `#astrolabe-svg` | Inline SVG (`2560×1440`) | Unified interactive sky layer (`celestial-sky.js`: all 88 IAU constellations, celestial reference circles, interactive bright stars, real-time Sun/Moon/7 planets, 2 pooled star glares), sweeping ecliptic arcs, procedural selenographic Moon medallion, LMST Sidereal Compass, and central core click hotspot. |
| `3` | `#cosmos-canvas` | Three.js WebGL | Single shared WebGL context: `4,105`-star real Hipparcos GPU starfield aligned pixel-for-pixel to `#astrolabe-svg`, procedural drifting nebula, 3D dust motes, diagonal ecliptic stardust stream, 8 pooled shower-boosted shooting stars, and the Build123d 3D cylindrical skeleton tourbillon clock (`z = 0`, smoothly faded out in Planetarium mode). |
| `4` | `#interface-layer` | HTML5 / CSS3 | Restrained editorial typography, observer chip, local/UTC/sidereal readout, `OBSERVATORY` / `QUIET` / `CELESTIAL` / `PLANETARIUM` mode switcher, hover tooltips, unified Object Inspector, Celestial Events drawer, Observer Location drawer, and Planetarium controls bar. |

---

## 3. Core Module Map

### `src/astronomy/` — Scientific Offline Astronomy Layer
- **`astronomy-core.js`**: Wraps `astronomy-engine` with explicit separation of UTC, TT (`ΔT` Espenak-Meeus), GMST, GAST, LMST, LAST, J2000 proper-motion propagation, column-major `Rotation_EQJ_HOR` / `EQD` / `ECL` / `GAL` matrices, atmospheric refraction, and solar/twilight state.
- **`catalog-loader.js`**: Loads local `public/assets/data/stars.json` (`4,105` HYG v3.8 Hipparcos stars) and `constellations.json` (`88` IAU constellations), precomputing J2000 unit vectors and B–V blackbody colors once at startup.
- **`sky-projection.js`**: Conformal stereographic horizontal sky projection supporting both Observatory `panorama` mode and Planetarium interactive all-sky `dome` mode, plus great-circle & meridian/horizon samplers.
- **`observer-location.js`**: 23 built-in global observatories, manual coordinate/elevation/timezone entry (handling `0°` cleanly), persistent offline Saved Observatories (`localStorage`), and explicit opt-in browser geolocation.
- **`lunar-system.js`**: ELP/MPP02 lunar phase, true illumination, lunar age since exact previous New Moon, Earth–Moon distance, angular diameter, moonrise/moonset, Supermoon/apsis dates, and exact zenith bright-limb orientation (`χ − q`).
- **`planetary-system.js`**: VSOP87 positions for Sun, Mercury–Neptune + Earth reference, magnitudes, angular diameters, rise/set, IAU constellations, retrograde detection, Jupiter's 4 Galilean moons, Saturn's ring tilt, and active planetary event detection.
- **`astronomical-events.js`**: Daily-cached 180-day predictor for lunar quarters, Supermoons, lunar/solar eclipses, equinoxes/solstices, 10 IMO meteor showers, and planetary oppositions/elongations/conjunctions with local horizon/daylight visibility checks.
- **`observatory-engine.js`**: Unified 1 Hz cached facade coordinating all astronomy modules and invalidating caches immediately on observer location or date change.

### `src/core/`
- **`animation.js`**: Single shared `requestAnimationFrame` loop with FPS capping and multi-reason pause arbitration (`wallpaper` + `hidden`).
- **`clock.js`**: Civil time formatting (OS or observer IANA timezone), UTC display, Julian Date, and continuous clock-hand angles.
- **`settings.js`**: Validated reactive settings store synchronized to DOM `data-theme` and CSS custom properties.
- **`themes.js`**: Centralized single source of truth for all 10 color theme palettes across 3D clock, Moon, starfield, nebula, particles, and audio visualizer.
- **`performance.js`**: Four quality profiles (`high`, `balanced`, `low`, `minimal`) + laptop battery monitor (`createBatteryMonitor`).

### `src/celestial/`
- **`clock-3d.js` & `clock-shaders.js`**: Loads `astraeum_clock.glb`, drives 9 meshing gears + 2.5 Hz balance wheel + 5-beat/s escape wheel + real-second 60s tourbillon + concentric LMST/GMST/Solar/Lunar rings + 181 GPU-animated crystal shards + toggleable dynamic shadows + Planetarium visibility fade.
- **`starfield.js`**: Real 4,105-star Hipparcos WebGL `THREE.Points` dome projected through `eqjToHor` and aligned to `#astrolabe-svg`.
- **`celestial-sky.js`**: Unified SVG renderer for reference circles, 88 IAU constellations, bright named stars, solar system bodies, deep-sky objects, and 2 pooled star glares.
- **`moon-phase.js`**: Selenographic procedural Moon medallion driven by true illumination & bright-limb zenith rotation.
- **`compass.js`**: Local Mean Sidereal Time (`LMST`) rose medallion with diff-checked SVG transform updates.
- **`astrolabe.js`, `svg-utils.js`**.

### `src/effects/`, `src/interface/`, `src/wallpaper/`
- **`effects/environment.js`**: Solar-altitude dynamic day/twilight/night atmospheric lighting.
- **`effects/audio-visualizer.js`**: Optimized 72-bar curved ecliptic visualizer with independent bass & halo breath controls.
- **`effects/nebula.js`, `particles.js`, `glow.js`**.
- **`interface/dashboard.js` & `interactions.js`**: Editorial HUD, 4 display modes, hover tooltips, Object Inspector, Celestial Events drawer, Observer Location drawer, and Planetarium drag/pan controls.
- **`wallpaper/wallpaper-engine.js` & `public/project.json`**: Synchronous `window.wallpaperPropertyListener` bridge and 33 native Wallpaper Engine properties (10 color themes, 15–144 FPS).
