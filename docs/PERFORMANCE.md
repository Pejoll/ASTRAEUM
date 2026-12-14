# ASTRAEUM — Performance & Optimization Guide

## 1. Target Hardware & Budgets

- **Primary target**: Windows 11, `2560 × 1440 @ 60 FPS` (RTX 4060 Laptop GPU, 16 GB RAM).
- **Low-power option**: `30 FPS` (`fpslimit = "30"`) + `visualquality = "low"`.
- **Supported resolutions**: `1920 × 1080`, `2560 × 1440`, `3440 × 1440` (21:9), `3840 × 2160` (4K).

---

## 2. Key Engineering Optimizations

1. **Single WebGL Context**: Starfield, nebula, dust, ecliptic stardust stream, shooting stars, and the 3D CAD horological clock share one `THREE.WebGLRenderer` (`alpha: true`, `NoToneMapping`)—zero multi-context overhead.
2. **GPU Vertex-Shader Instancing / Merging**:
   - All **181** independently floating, tumbling 3D crystal shards render in **1 single draw call** via union-find centroid tagging (`aShardCenter`, `aShardSeed`) once at GLB load and vertex-shader zero-gravity motion.
   - All **21** crystalline 4-point star-flare glints render in 2 tiny `THREE.Points` draw calls.
   - Starfield twinkling runs 100% on the GPU in a custom GLSL `ShaderMaterial`.
3. **Zero Runtime Allocations in Animation Loop**:
   - Shooting stars use **8 reusable pooled meshes**; constellation star glares use **2 reusable pooled SVG `<g>` nodes**; audio visualizer uses fixed `Float32Array(72)` buffers.
   - DOM telemetry writes in `dashboard.js` are diff-checked (`setIfChanged`) and constellation sky projections are throttled to `>= 0.04°` GMST delta (~12 seconds).
4. **Lightweight Horological Shadows**:
   - Uses projected translucent mesh clones + analytical GLSL cavity AO (`depthShade` + `wallShadow`) instead of a 2048px WebGL shadow-map pass, eliminating shadow acne and keeping frame times low at 4K.
5. **Lifecycle Pause & Quality Scaling**:
   - `window.wallpaperPropertyListener.setPaused(isPaused)` and `document.visibilitychange` halt the animation loop cleanly when covered by games or fullscreen apps.
   - Quality presets (`high` / `medium` / `low`) scale effective DPR, starfield count, particle count, and nebula layer count.
6. **Production Bundle Splitting (`vite.config.js`)**:
   - `three` is split into a dedicated `three-vendor` chunk (`520.41 kB` / `131.03 kB` gzip) while application code stays `171.55 kB` (`55.07 kB` gzip).

---

## 3. Verified QA Results (Milestone 7)

| Check | Resolution / Mode | Console / WebGL Errors | Failed Requests | Status |
| :--- | :--- | :---: | :---: | :---: |
| Full HD | `1920 × 1080 @ 60 FPS` | `0` | `0` | PASS |
| Primary QHD | `2560 × 1440 @ 60 FPS` | `0` | `0` | PASS |
| Ultrawide 21:9 | `3440 × 1440 @ 60 FPS` | `0` | `0` | PASS |
| 4K UHD | `3840 × 2160 @ 60 FPS` | `0` | `0` | PASS |
| Low Power | `2560 × 1440 @ 30 FPS (low)` | `0` | `0` | PASS |
| Production Build | `npm run build` (`1.31s`) | `0` warnings | — | PASS |
