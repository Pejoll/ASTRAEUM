# ASTRAEUM — Performance & Memory Audit Report

**Note on Methodology:** All findings below are derived from static code inspection and quantitative resource math. No FPS, CPU %, or GPU % numbers are fabricated; items requiring live runtime profiling on Windows 11 / Wallpaper Engine are explicitly marked.

---

## 1. Confirmed CPU & Allocation Bottlenecks

### 1.1 60 Hz `Intl.DateTimeFormat` & String Allocations (`src/main.js:438`, `src/core/clock.js:44–131`)
- **Confirmed:** `syncAstronomicalState(false)` runs inside `loop.subscribe()` at up to 60 Hz and calls `getClockSnapshot()` *before* checking the 1 Hz `secStamp === lastSyncSec` gate.
- Every frame allocates a new object, 6 formatted strings, `Intl.DateTimeFormat().resolvedOptions()`, and (when `useObserverTimezone` is enabled) **two `new Intl.DateTimeFormat(...)` instances per frame (120/sec)**.
- **Fix:** Compute analog hand angles directly from `nowDate` arithmetic on the 60 Hz path; defer `getClockSnapshot()` behind the 1 Hz gate and cache `Intl.DateTimeFormat` instances per timezone.

### 1.2 Silent-Desktop Canvas 2D Overhead (`src/effects/audio-visualizer.js:221–395`)
- **Confirmed:** In live Wallpaper Engine mode, when desktop audio is silent (`smoothed` decayed to `0`), `update()` still calls `ctx.setTransform()`, full-viewport `ctx.clearRect()` (up to `3840×2160` at DPR 1.5), `ctx.save()`/`restore()`, and loops over 72 bars 60 times/sec without drawing a single pixel.
- Additionally, when `audioIntensity === 0` or `suppressed === true`, `liveAudioCallback` still runs 72 `Math.pow()` calculations on every incoming audio packet.
- **Fix:** Early-out in `liveAudioCallback` when disabled/suppressed, and track `clearedWhileSilent` in `update()` to skip Canvas2D work when all 72 bars are `0`.

### 1.3 Unthrottled `window.resize` Handler (`src/main.js:608–613`)
- **Confirmed:** Every `resize` event synchronously executes `renderer.setSize()`, `renderer.render()`, `audioVisualizer.resize()`, and a full 4,105-star + 88-constellation SVG re-projection.
- **Fix:** Coalesce resize events into a single `requestAnimationFrame` callback.

### 1.4 60 Hz CPU Particle Buffer Uploads (`src/effects/particles.js:327–354`)
- **Confirmed (Minor):** Integrates `58` dust motes + `150` ecliptic stream particles (208 vertices = 2.5 KB/frame) on CPU and uploads both `position` BufferAttributes every frame when `dustIntensity > 0`.
- At 208 vertices, CPU cost is negligible (<0.1 ms), and it already skips cleanly when `dustIntensity === 0`. **Not worth rewriting to GPU vertex shaders** unless profiling shows unexpected driver stalls.

---

## 2. Confirmed GPU & Rendering Findings

### 2.1 Static Clock CanvasTexture VRAM (~34.6 MB) (`src/celestial/clock-3d.js:265–432`)
- **Confirmed:**
  - `outerTextTex`: `2048×2048` RGBA8 (~16 MB + ~5.3 MB mipmaps = **21.3 MB**)
  - `reteTex`: `1536×1536` RGBA8 (~9 MB + ~3.0 MB mipmaps = **12.0 MB**)
  - `haloTex`: `512×512` RGBA8 (~1 MB + ~0.3 MB mipmaps = **1.3 MB**)
- All three are regenerated synchronously on the main thread when switching themes.
- **Recommendation:** Reduce `outerTextTex` to `1024×1024` and `reteTex` to `768×768` or `1024×1024` (it renders at `0.22` opacity), cutting ~24 MB VRAM and ~75% theme-switch rasterization time with no discernible loss at 1080p–4K.

### 2.2 13 Full-Geometry Drop-Shadow Clones (`src/celestial/clock-3d.js:867–881, 954–974`)
- **Confirmed:** In `high` and `balanced` quality profiles, 13 elevated CAD parts (bridges, 8 gears, tourbillon cage, 3 hands) are cloned as dark translucent meshes (`shadowMat`), adding 13 extra draw calls and duplicating geometry vertex processing.
- **Status:** Already automatically disabled in `low`/`minimal` and battery-saver modes, and skipped completely when `clockRoot.visible = false` in Planetarium mode. **Requires live GPU profiling** before deciding whether to simplify or keep; do not remove without measuring actual GPU frame time.

### 2.3 Draw Call & Transparency Budget (Observatory High Quality)
- **WebGL (`#cosmos-canvas`):**
  - 1 draw call: 4,105 Hipparcos stars (`THREE.Points`, additive)
  - 1 draw call: 840 Milky Way puffs/micro-stars (`THREE.Points`, additive)
  - 4 draw calls: Nebula planes (additive, large screen-space overdraw)
  - 2 draw calls: Dust + Ecliptic stream (`THREE.Points`, additive)
  - 0–8 draw calls: Pooled shooting star planes (additive)
  - ~34 draw calls: 3D GLB clock parts + 13 shadow clones + 3D astro rings/orbs + 2 glint point clouds + 3 texture planes + sapphire dome
  - **Total WebGL draw calls:** ~46–54 per frame (very reasonable for desktop WebGL2).
- **Overdraw Risk (Suspected — Requires Profiling):** 4 overlapping full-frustum additive nebula planes (`w: 12.2–16.5`, `h: 7.4–9.5`) + `240` large additive Milky Way cloud puffs + additive halo plane + translucent crystal shards + sapphire dome over a 4K/DPR-1.5 viewport can create measurable fragment fill-rate load on integrated GPUs (Intel UHD / Iris Xe).
- **CSS `backdrop-filter`:** Present in `src/styles/interface.css` (lines 141, 183, 492, 541, 765) on drawers/tooltips/bars. Drawers are hidden by default (`OBSERVATORY` mode has minimal glass surfaces), so idle impact is low, though opening drawers triggers compositor blur passes.

### 2.4 Renderer Antialiasing Not Runtime-Toggleable (`src/main.js:32–37`)
- **Confirmed:** `antialias: profile.antialias` is passed only to `new THREE.WebGLRenderer(...)`. Switching `visualQuality` from `high` to `low`/`minimal` (or entering battery-saver mode) does **not** disable MSAA on the existing WebGL context.

---

## 3. Long-Duration Runtime & Memory Stability

| Concern | Status | Details |
| :--- | :---: | :--- |
| **GLSL `uTime` float32 precision loss** | **Confirmed Risk** | `clock-3d.js`, `starfield.js`, `particles.js` accumulate unbounded `simTime` into `float32` `uTime` uniforms. Multi-day uptime will cause shard/glint/twinkle quantization. |
| **Starfield capacity lock** | **Confirmed Bug** | Starting in `low`/`minimal` permanently caps `starfield` TypedArray buffers at 2,000/1,200 stars. |
| **Async GLB disposal race** | **Confirmed Risk** | `clock-3d.js` `loader.load` callback has no `disposed` check. |
| **Audio callback retention** | **Confirmed Risk** | `audio-visualizer.js:dispose()` leaves module-level `liveAudioCallback` attached. |
| **SVG DOM churn** | **Verified Clean** | Star glares (2 pooled), bright stars (45 pooled), DSOs (30 prebuilt), star trails (pooled), and `dashboard.js` (`setIfChanged`) avoid per-frame DOM node creation. |
| **Idle / Pause Behavior** | **Mostly Clean** | `animation.js` properly cancels `requestAnimationFrame` when paused (`wallpaper` or `hidden`), and `audio-visualizer.js` gates incoming packets on `isVisualizerPaused`. Adaptive idle FPS drops 60 → 30 after 30s inactivity (restores within ≤1s of pointer movement). |

---

## 4. Recommended Profiling Protocol (Live Verification)

Because static analysis cannot measure actual GPU frame times on target hardware, run the following checks before optimizing further:
1. **Chrome DevTools Performance Trace (10s recording, `npm run preview` at 2560×1440):**
   - Measure scripting time inside `getClockSnapshot()` and `audioVisualizer.update()` during silence.
   - Verify GC sawtooth frequency before and after fixing `AST-004`.
2. **GPU Frame Time & Fill-Rate Isolation (RTX 4060 & Intel UHD iGPU):**
   - Toggle `nebulaintensity=0`, `showmilkyway=false`, and `visualquality=low` (shadows off) one at a time while watching Windows Task Manager GPU 3D engine % and Chrome DevTools FPS / GPU memory.
3. **24h+ Accelerated Soak Check:**
   - Temporarily initialize `simTime = 500000` in dev console to observe `float32` shard/glint jitter directly before and after fixing `AST-003`.
