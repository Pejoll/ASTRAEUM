# ASTRAEUM — System Architecture

## 1. Overview

ASTRAEUM is an offline-first interactive desktop wallpaper built with **Vite**, **Vanilla ES Modules**, **Three.js (WebGL2)**, **SVG**, **Canvas 2D**, and a parametric **Build123d / OpenCASCADE** 3D CAD horological model (`public/assets/models/astraeum_clock.glb`).

No frontend UI framework (React/Vue) and zero runtime external network/CDN requests are used.

---

## 2. Five-Layer Visual Stack

| Z-Index | Element | Renderer | Responsibility |
| :--- | :--- | :--- | :--- |
| `0` | `#audio-visualizer-canvas` | Canvas 2D | 72 curved frequency bars anchored to the lower Ecliptic Trajectory (`M 420 1465 Q 1580 1235 2600 725`), shooting downward behind both the horizon mist and 3D clock. |
| `1` | `.layer-atmosphere` | CSS Gradients | Layered organic cosmic-violet / lavender horizon mist clouds. |
| `2` | `#astrolabe-svg` | Inline SVG (`2560×1440`) | Real-time 42-constellation Malaysia sky atlas + star glares, sweeping diagonal ecliptic arcs, procedural cratered Moon medallion, Sidereal Compass rose, and clickable core hotspot. |
| `3` | `#cosmos-canvas` | Three.js WebGL | Single shared WebGL context: 3-layer GPU twinkling starfield, procedural drifting nebula, 3D dust motes, diagonal ecliptic stardust stream, 8 pooled shooting stars, and the Build123d 3D cylindrical skeleton tourbillon clock (`z = 0`). |
| `4` | `#interface-layer` | HTML5 / CSS3 | Restrained editorial typography, local time/date readout, `OBSERVATORY` / `QUIET` / `CELESTIAL` mode switcher, and expandable ephemeris telemetry. |

---

## 3. Core Module Map

- **`src/main.js`**: Application bootstrap, WebGL stage (`createCosmosStage`), centralized animation subscription, settings wiring, and resize/visibility lifecycle.
- **`src/core/`**:
  - `animation.js`: Single shared `requestAnimationFrame` clock with `deltaTime` clamping, `30`/`60 FPS` frame pacing, and pause/resume.
  - `clock.js`: Real OS `Date` snapshot, 12h/24h formatting, Julian Date, and continuous clock-hand angles.
  - `settings.js`: Validated reactive settings store synchronized to DOM `data-theme` and CSS custom properties.
  - `performance.js`: Quality profiles (`low`, `medium`, `high`) controlling effective DPR, star/particle density, and nebula layer count.
- **`src/celestial/`**:
  - `clock-3d.js` + `clock-shaders.js`: Loads `astraeum_clock.glb`, applies custom GLSL shaders (brushed titanium, flat-facet refractive crystal with GPU per-shard zero-gravity motion, sapphire dome, 4-point diamond star glints), animates 9 mathematically meshing gears + 2.5 Hz oscillating golden balance wheel + 60s tourbillon cage + counter-clockwise 3D Polaris star, tracks interactive cursor moonlight reflections, and casts frame-synced layer drop shadows.
  - `constellations.js`: 42 J2000 constellations converted live from GMST + observer lat/lon (default Kuala Lumpur `3.139°N, 101.6869°E`) to `(Alt, Az, Hour Angle)` with automatic HUD/widget label clearance and pooled `0.5s / 1.0s` random star glares (`max 2`).
  - `moon-phase.js`: Offline analytical synodic moon phase calculation, dynamic terminator clip-path, and theme-matched procedural lunar crater surface texture.
  - `ephemeris.js`: Offline IAU GMST, USNO low-precision solar ecliptic coordinates/sector, and lunar milestone countdowns.
  - `compass.js`, `starfield.js`, `astrolabe.js`, `orbital-rings.js`, `svg-utils.js`.
- **`src/effects/`**:
  - `audio-visualizer.js`: Wallpaper Engine `wallpaperRegisterAudioListener` integration (with ambient dev preview fallback) and bass-energy readout for clock halo breath.
  - `nebula.js`, `particles.js`, `glow.js`.
- **`src/interface/`**:
  - `dashboard.js`: Diff-checked DOM telemetry updates and smooth display-mode transitions.
  - `interactions.js`: Left-click & hover interactions (core mode cycle, Moon detail toggle, Sidereal compass mode toggle, constellation selection).
- **`src/wallpaper/wallpaper-engine.js` & `public/project.json`**: Synchronous `window.wallpaperPropertyListener` registration and native Wallpaper Engine manifest.
- **`cad/build_clock.py`**: Parametric Build123d B-Rep generator producing `public/assets/models/astraeum_clock.glb`.
