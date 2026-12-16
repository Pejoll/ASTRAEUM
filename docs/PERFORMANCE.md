# ASTRAEUM — Performance & Optimization Guide

## 1. Rendering Profiles & Power Management

| Profile | Max DPR | Catalog Stars | Particle Scale | Nebula Layers | 3D Drop Shadows | Default FPS |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `high` | `1.5` | `4,105` | `1.0` | `4` | On | `60` |
| `balanced` | `1.25` | `3,000` | `0.75` | `3` | On | `60` |
| `low` | `1.0` | `2,000` | `0.45` | `2` | Off | `30` |
| `minimal` | `1.0` | `1,200` | `0.20` | `1` | Off | `15` |

- **Adaptive Idle FPS (`adaptivefps`)**: Automatically steps frame rate down to `30 FPS` after 30 seconds of pointer inactivity and resumes `60 FPS` immediately upon mouse motion or click.
- **Laptop Battery-Aware Mode (`batterysaver`)**: Monitors `navigator.getBattery()`; when running on battery, automatically steps `high`/`balanced` down to `low` quality (disabling 13 gear shadow clones, lowering DPR to `1.0`, capping catalog stars to `2,000`, capping FPS to `30`) and restores previous settings when AC power reconnects.

---

## 2. Key Engineering Optimizations

1. **Decoupled 60 Hz Rendering vs. 1 Hz Astronomy vs. Daily Event Caching**:
   - Only smooth visual transforms (analog hands, gears, balance wheel, GPU twinkle, audio bars) execute at 60 Hz.
   - `observatory-engine.js` caches ephemeris at 1 Hz and caches expensive searches (sunrise/sunset, moonrise/moonset, twilight, lunar apsides/quarters, 180-day event calendar) once per calendar day or observer location change.
   - Full `4,105`-star J2000 → Horizontal projection uses a single precomputed `3×3` `Rotation_EQJ_HOR` matrix (measured `< 7 ms` in Node unit tests) and re-uploads buffers only when GMST shifts by `>= 0.04°` (~10 seconds), observer changes, or Planetarium camera pans.
2. **Audio Visualizer Zero-Allocation Rendering**:
   - Eliminated 72 per-frame `ctx.createLinearGradient()` calls in favor of 1 shared theme gradient and 1 batched inner-needle stroke pass.
   - Reuses fixed `Float32Array(72)` buffers across audio callbacks, syncs DPR with quality profile changes, skips audio packets when paused, and clears the canvas once when `audioIntensity === 0`.
3. **Zero Wasted CPU Work When Effects Are Disabled**:
   - `particles.js` skips both the 208-particle CPU integration loop and GPU buffer uploads when `dustIntensity === 0`.
   - `clock-3d.js` skips all 148k clock triangles and shadow clones (`clockRoot.visible = false`) when faded out in Planetarium mode, and skips shader light-direction uniform updates when the pointer is stationary.
   - Eliminated legacy per-mousemove `svg.getScreenCTM()` calls against empty 2D ring registries.
4. **Multi-Source Fullscreen Pause Arbitration**:
   - `animation.js` tracks independent pause reasons (`wallpaper` from `setPaused`, `hidden` from `visibilitychange`) so fullscreen games/apps never get unpaused prematurely.
5. **Production Bundle Chunk Splitting (`vite.config.js`)**:
   - `three-vendor`: `522.13 kB` (`131.51 kB` gzip)
   - `astronomy-vendor`: `86.54 kB` (`36.72 kB` gzip)
   - `index` application bundle: `227.45 kB` (`74.15 kB` gzip)
   - Static offline JSON catalogs: `stars.json` (`309.9 kB`), `constellations.json` (`55.9 kB`).

---

## 3. Verified Test & Build Results

- **Unit Test Suite (`npm test`):** `10/10` test groups (covering all 12 astronomical validation areas) **PASS** in `~134–232 ms`.
- **Production Build (`npm run build`):** Built cleanly in `1.58s` with `0` warnings and `0` errors.
- **Live Browser Verification (`1920×1080` production preview):** `0` console errors, `0` uncaught page errors, `0` failed network requests across Observatory, Lunar Inspector, Celestial Ephemeris, Celestial Events, Sydney Observer switch, and Planetarium modes.
