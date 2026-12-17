# ASTRAEUM — Wallpaper Engine Integration & Compatibility Review

## 1. Integration Architecture

ASTRAEUM implements the official Wallpaper Engine Web Wallpaper specification cleanly:
- **Manifest (`public/project.json` → `dist/project.json`):** `"type": "web"`, `"file": "index.html"`, `"general": { "supportsaudioprocessing": true, "properties": { ... } }` with **33 ordered native properties** (not 30 as stated in docs).
- **Synchronous Property Listener (`src/wallpaper/wallpaper-engine.js:106–136`):** Registers `window.wallpaperPropertyListener` (`applyUserProperties`, `applyGeneralProperties`, `setPaused`) synchronously at top-level module evaluation, queuing early calls in `pendingUserProps` / `pendingGeneralProps` / `pendingPaused` until `bindWallpaperEngine()` flushes them.
- **Synchronous Audio Listener (`src/effects/audio-visualizer.js:81–90`):** Registers `window.wallpaperRegisterAudioListener` synchronously at top-level evaluation.
- **100% Offline Packaging (`vite.config.js`):** `base: './'`, zero external CDNs, local WOFF2 fonts, local JSON catalogs, local `.glb` model, and bundled `astronomy-engine` + `three`.
- **Multi-Source Pause Arbitration (`src/core/animation.js:8, 48–71`):** Tracks `'wallpaper'` (from `setPaused`) and `'hidden'` (from `visibilitychange`) independently so fullscreen apps never prematurely unpause the loop.
- **Desktop Input Model (`src/interface/interactions.js`):** Left-click, drag, and hover only—no right-click or global keyboard shortcut dependencies (except typing inside Planetarium Sky Search input, which calls `e.stopPropagation()`).

---

## 2. Property Handling Audit (All 33 `project.json` Properties)

All 33 property keys in `public/project.json` are mapped in `src/wallpaper/wallpaper-engine.js:20–82` and validated in `src/core/settings.js`. **Zero unmapped properties** were found. However, **4 runtime property-handling defects** were confirmed:

| Property / Callback | Confirmed Issue | Impact |
| :--- | :--- | :--- |
| `observerpreset` + `observerlat`/`lon`/`elevation` | **`AST-010`** (`main.js:580–588`): Switching `observerpreset` to `"custom"` without changing text boxes does nothing; editing lat/lon while a named preset is active silently overrides the preset. | Confusing observer sync between WE sidebar and desktop HUD. |
| `applyGeneralProperties` (`props.fps`) + `fpslimit` | **`AST-011`** (`wallpaper-engine.js:84–94`): Lowering WE's global FPS cap overwrites `settings.fpsLimit`; raising WE's global cap later never restores the user's selected `fpslimit`. | Wallpaper stays stuck at lower FPS until `fpslimit` is re-toggled. |
| `visualquality` (`low`/`minimal` → `high`) | **`AST-002`** (`starfield.js:125`): Starfield GPU buffer capacity is frozen at startup quality; upgrading quality at runtime cannot restore hidden stars. Also `antialias` is fixed at WebGLRenderer creation (`main.js:35`). | Missing 50–70% of catalog stars after switching Low → High. |
| `colortheme` | Synchronous regeneration of 3 large CanvasTextures (`2048²`, `1536²`, `512²`) + Moon `320²` PNG data URL on every theme switch (`clock-3d.js:1206–1208`, `moon-phase.js:470`). | Brief main-thread hitch when cycling themes rapidly in WE sidebar (low severity). |

---

## 3. Lifecycle, Multi-Monitor & Display Scaling Compatibility

### 3.1 Aspect Ratios & Multi-Monitor (`16:9`, `21:9`, `32:9`, `4K`)
- **SVG + WebGL Alignment:** Both `clock-3d.js:1002–1016` and `starfield.js:271–280` compute `stageH = Math.min(frustumH, (frustumW * 9) / 16)` to match `#astrolabe-svg`'s `preserveAspectRatio="xMidYMid meet"`. This preserves pixel-locked alignment between WebGL stars, the 3D clock, and SVG constellations across ultrawide and multi-monitor stretched setups.
- **Particle Bounds:** `main.js:91–94` adapts `particles.setBounds()` to the live camera frustum width/height, preventing particles from bunching in the center on `21:9` / `32:9` displays.
- **Resize Storm Risk (`AST-016`):** During Windows display-scaling changes, monitor hot-plug, or Wallpaper Engine preview resizing, `main.js:608` fires synchronous `renderer.render()` and full 4,105-star re-projection on every `resize` event without rAF coalescing.

### 3.2 Refresh Rates & Adaptive Idle FPS
- `animation.js:23` uses `now - lastFrameTime < minInterval - 0.5` for FPS capping. On 120 Hz / 144 Hz / 165 Hz / 240 Hz monitors, this cleanly caps at 60 / 30 / 15 FPS.
- `adaptivefps` drops to 30 FPS after 30s of pointer inactivity (`main.js:288`). Because `recomputeEffectivePowerState()` is only called inside the 1 Hz `syncAstronomicalState` tick, resuming from 30 → 60 FPS after moving the mouse has up to a **1-second latency** (minor, acceptable).
- Note: `window.addEventListener('pointermove', ...)` in Wallpaper Engine only receives cursor coordinates when the user is hovering the desktop (not over foreground windows), which is standard WE behavior.

### 3.3 `localStorage` Persistence in Multi-Monitor Wallpaper Engine
- `observer-location.js:10–11` persists saved/active observatories in `localStorage` (`astraeum_observatories_v2`, `astraeum_active_observatory_v2`).
- In Wallpaper Engine's multi-monitor "Wallpaper per display" mode, separate CEF instances share the same origin/storage partition if loaded from the same local path; changing the observer on Monitor 1 will persist for Monitor 2 on reload, though live cross-window `storage` events are not listened to (informational).

### 3.4 `navigator.geolocation` & `navigator.getBattery()` in CEF
- Both APIs are wrapped in capability checks and `.catch()` / error callbacks (`observer-location.js:205–239`, `performance.js:100–114`). In Wallpaper Engine's offline CEF runtime, `navigator.geolocation` typically fails or times out—this degrades gracefully with a clear UI status message (`obsStatusMsg`) and never throws.

---

## 4. Regression Risks for Existing Users

When implementing future fixes, **do not**:
1. Rename or remove any of the 33 property keys in `public/project.json` (breaks saved user presets in Wallpaper Engine).
2. Change `vite.config.js` `base: './'` (breaks offline CEF asset loading).
3. Move `window.wallpaperPropertyListener` or `window.wallpaperRegisterAudioListener` registration behind `DOMContentLoaded` or async `fetch()` (causes missed initial properties/audio bindings in WE).
4. Add `localStorage` schema breaking changes without migrating `astraeum_observatories_v2` / `astraeum_active_observatory_v2`.

---

## 5. Manual Wallpaper Engine Verification Checklist (Unverified Statically)

The following cannot be tested in Node/Vite and must be verified inside Windows 11 Wallpaper Engine after fixes:
- [ ] Fullscreen game / maximized window pause (`setPaused(true)` → 0% CPU/GPU) and clean resume (`setPaused(false)`).
- [ ] Live Windows loopback audio (`wallpaperRegisterAudioListener`) under active music, silence (verify 0 Canvas2D clears), and audio device switch.
- [ ] Switching `observerpreset` between named city ↔ `"custom"` and editing lat/lon/elevation in the WE sidebar.
- [ ] Changing WE global FPS limit (60 → 30 → 60) while `fpslimit` is set to 60.
- [ ] Starting WE in `low` quality, then switching to `high` and confirming all 4,105 stars appear.
- [ ] Multi-monitor / DPI scale change (100% ↔ 150%) alignment check.
