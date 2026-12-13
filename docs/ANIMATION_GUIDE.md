# ASTRAEUM — Animation Guide

All mechanical and atmospheric motion in ASTRAEUM runs through a single centralized loop in `src/core/animation.js`. No subsystem creates its own `requestAnimationFrame` loop, `setInterval`, or independent infinite CSS keyframe animation.

---

## 1. Centralized Loop & Timing

- **Delta-time clamping**: `dt` is clamped to `<= 0.1s` so resuming from sleep, tab hiding, or Wallpaper Engine pause never causes visual jumps.
- **FPS Throttling**: Supports `60 FPS` (default) and `30 FPS` (low-power) via frame-interval gating inside `createAnimationLoop`.
- **Global Speed Scaling**: Every mechanical and atmospheric motion scales linearly by `settings.animationSpeed` (`0.0` pauses decorative motion cleanly while real-time OS clock hands stay accurate).
- **Pause & Resume**: Automatically pauses on `document.hidden` and via Wallpaper Engine's `setPaused(isPaused)` callback (Milestone 6).

---

## 2. Mechanical Ring Velocities (`src/celestial/orbital-rings.js`)

| Ring ID | Radius (viewBox) | Angular Velocity | Direction | Mode |
| :--- | :--- | :--- | :--- | :--- |
| `outer-halo` | `516` | `0.35°/s` | Clockwise (`+1`) | `continuous` |
| `vernier` | `468` | `0.60°/s` | Counter-clockwise (`-1`) | `continuous` |
| `hour-dial` (Roman `XII`–`XI`) | `414` | `0.00°/s` | Anchored | `static` (clock accuracy) |
| `celestial-glyphs` | `308` | `0.90°/s` | Counter-clockwise (`-1`) | `continuous` |
| `inner-rete` (pointed lancets) | `254` | `1.35°/s` | Clockwise (`+1`) | `continuous` |
| `hand-hour` / `hand-minute` / `hand-second` | `208` / `304` / `322` | Real-time OS `Date` | Clockwise | `clock` |

---

## 3. Atmospheric & 3D Motion Subsystems

1. **Per-Star Twinkling Starfield (`src/celestial/starfield.js`)**
   - 3 depth layers (`distant`, `mid`, `bright`) spanning `z = -13` to `z = -1.2`.
   - Custom GLSL `ShaderMaterial` gives every star its own twinkle phase & speed in 1 draw call per layer, with gentle depth-separated celestial drift.
2. **Procedural 3D Nebula Clouds (`src/effects/nebula.js`)**
   - 2–4 layered transparent planes (scaled by quality profile) using deterministic offscreen canvas cloud wisps (`256×256`, additive blending) drifting slowly in X/Y/rotation.
3. **Floating 3D Dust Motes & Shooting Stars (`src/effects/particles.js`)**
   - Sparse luminous dust motes (`18–58` depending on quality) gently rising through foreground/midground 3D depth (`z = -5.5` to `+2.2`).
   - 2 pooled tapered meteor meshes firing gracefully every `7.5–17s` across upper cosmic trajectories (zero runtime mesh allocation).
4. **Ambient Glow & 3D Medallion Breathing (`src/effects/glow.js`)**
   - Subtle sinusoidal breathing on the central observatory core aura and outer instrument halo.
   - Asynchronous shimmer across all `✦` four-point star nodes.
   - Gentle 3D perspective sway (`rotateY` / `rotateX`) isolated to the circular Moon and Compass inner discs (`medallion-disc-3d`), keeping captions below stationary and razor-sharp.
