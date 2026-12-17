# ASTRAEUM — Architecture Review

## 1. Current System Architecture

ASTRAEUM uses a **5-layer visual composition stack** coordinated by a single imperative bootstrap orchestrator (`src/main.js`) and built on vanilla ES modules with factory functions (no classes, no UI framework, zero circular dependencies):

1. **Layer 0 (`#audio-visualizer-canvas`, Canvas 2D):** `src/effects/audio-visualizer.js` — 72-bar lower-ecliptic / Planetarium radial corona visualizer.
2. **Layer 1 (`#atmosphere-layer`, CSS):** `src/effects/environment.js` — solar-altitude and Bortle-class skyglow/twilight CSS custom properties.
3. **Layer 2 (`#astrolabe-svg`, Inline SVG 2560×1440):** `src/celestial/celestial-sky.js` (88 constellations, reference circles, 30 DSOs, Sun/Moon/7 planets, bright-star hit nodes, star trails, 2 pooled glares), `astrolabe.js` (sweeping ecliptic arcs + central click hotspot), `moon-phase.js` (selenographic medallion), `compass.js` (LMST rose).
4. **Layer 3 (`#cosmos-canvas`, Three.js WebGL2):** `src/celestial/starfield.js` (4,105 Hipparcos stars + 840 Milky Way dust/micro-stars), `src/effects/nebula.js`, `src/effects/particles.js` (dust + ecliptic stream + 8 pooled meteors), `src/celestial/clock-3d.js` + `clock-shaders.js` (Build123d GLB horological watch + 181 GPU shards + 3D astronomical orbs).
5. **Layer 4 (`#interface-layer`, HTML/CSS):** `src/interface/dashboard.js` + `interactions.js` — editorial HUD, 4 display modes, hover tooltips, Object Inspector, Celestial Events drawer, Observer Location drawer, Planetarium bar, Time-Travel strip.

---

## 2. Module Dependency Map

```mermaid
flowchart TD
    WE["wallpaper/wallpaper-engine.js"] -->|updates| SET["core/settings.js"]
    WE -->|pause/resume| LOOP["core/animation.js"]

    MAIN["src/main.js (Orchestrator)"] --> SET
    MAIN --> LOOP
    MAIN --> CLK["core/clock.js"]
    MAIN --> PERF["core/performance.js"]
    MAIN --> LOC["astronomy/observer-location.js"]
    MAIN --> ENG["astronomy/observatory-engine.js"]
    MAIN --> CAT["astronomy/catalog-loader.js"]
    MAIN --> SKY["celestial/celestial-sky.js"]
    MAIN --> AST["celestial/astrolabe.js"]
    MAIN --> MOON["celestial/moon-phase.js"]
    MAIN --> COMP["celestial/compass.js"]
    MAIN --> C3D["celestial/clock-3d.js"]
    MAIN --> STAR["celestial/starfield.js"]
    MAIN --> NEB["effects/nebula.js"]
    MAIN --> PART["effects/particles.js"]
    MAIN --> GLOW["effects/glow.js"]
    MAIN --> AUD["effects/audio-visualizer.js"]
    MAIN --> ENV["effects/environment.js"]
    MAIN --> DASH["interface/dashboard.js"]
    MAIN --> INT["interface/interactions.js"]
    MAIN --> WE

    ENG --> ACORE["astronomy/astronomy-core.js"]
    ENG --> LUNAR["astronomy/lunar-system.js"]
    ENG --> PLANET["astronomy/planetary-system.js"]
    ENG --> EVTS["astronomy/astronomical-events.js"]
    LUNAR --> ACORE
    PLANET --> ACORE
    EVTS --> ACORE
    CAT --> ACORE
    ACORE --> AENG["astronomy-engine (npm)"]

    SKY --> ACORE
    SKY --> PROJ["astronomy/sky-projection.js"]
    SKY --> DSO["astronomy/dso-catalog.js"]
    STAR --> ACORE
    STAR --> PROJ
    C3D --> SHAD["celestial/clock-shaders.js"]
    C3D --> THREE["three (npm)"]
    STAR --> THREE
    NEB --> THREE
    PART --> THREE
    CLK --> LOC
    DASH --> ACORE
    DASH --> LOC
    AST -.->|unreachable branch| FRAC["celestial/crystal-fracture.js"]
```

### Unreferenced / Legacy Modules (0 Importers)
- `src/celestial/constellations.js`
- `src/celestial/ephemeris.js`
- `src/celestial/orbital-rings.js`
- `src/effects/parallax.js`

---

## 3. System Communication & Data Flow

```mermaid
sequenceDiagram
    participant RAF as animation.js (rAF)
    participant Main as main.js
    participant Engine as observatory-engine.js
    participant WebGL as starfield + clock-3d + fx
    participant SVG as celestial-sky + moon + compass
    participant HUD as dashboard.js

    RAF->>Main: tick(dt) [up to 60 Hz]
    Main->>WebGL: clock3d.setClockAngles(clock) [60 Hz]
    alt 1 Hz (or ~15 Hz fast-forward)
        Main->>Engine: getSnapshot()
        Engine-->>Main: snapshot (time, solar, lunar, planets, matrices, events)
        Main->>SVG: moon.update(), compass.setSidereal(), celestialSky.update()
        Main->>WebGL: clock3d.setAstronomicalState(), starfield.projectSky()
        Main->>HUD: dashboard.update()
    end
    Main->>SVG: celestialSky.animate(dt) [2 pooled glares]
    Main->>WebGL: audioVisualizer.update(dt) -> clock3d.setAudioBass()
    Main->>WebGL: cosmos.update(dt) -> renderer.render(scene, camera)
```

---

## 4. Architectural Strengths

1. **Zero Circular Dependencies:** Strict acyclic layering (`astronomy-core` → domain astronomy → `observatory-engine` → visual consumers → `main.js`).
2. **Clean Separation of Scientific Math from Rendering:** All `src/astronomy/*` modules are pure JS (no DOM/WebGL imports), enabling fast headless Node unit testing (`tests/astronomy.test.js`).
3. **Synchronous Wallpaper Engine Registration:** Both `wallpaper-engine.js` and `audio-visualizer.js` register their Wallpaper Engine globals synchronously at module load time with pre-bootstrap queueing, eliminating startup race conditions.
4. **Pixel-Locked Hybrid SVG + WebGL Alignment:** `starfield.js` and `clock-3d.js` both map the `2560×1440` `xMidYMid meet` SVG stage coordinates into Three.js camera frustum space using the exact same formula (`stageH = Math.min(frustumH, frustumW * 9 / 16)`), keeping WebGL stars aligned with SVG constellation lines and planets across 16:9, 21:9, and 32:9 monitors.

---

## 5. Architectural Weaknesses & Coupling Risks

1. **Duplicated Data Contracts Between Subsystems:**  
   - `celestial-sky.js:searchObject()` assumed different field names (`centerUnit`, `raDeg`, `decDeg`, `dist`) than `catalog-loader.js` and `dso-catalog.js` produce (`ux/uy/uz`, `ra/dec`, `ly`), causing a confirmed crash (`AST-001`).
   - `celestial-sky.js` constructs ad-hoc Moon payload objects in two different places (lines 688 and 893) with conflicting `mag` calculations.
2. **Duplicated Theme Palettes Across 4 Files:**  
   All 9 color themes (`violet` .. `nightvision`) are independently duplicated across `clock-3d.js`, `moon-phase.js`, `starfield.js`, `nebula.js`, `particles.js`, `audio-visualizer.js`, and CSS (`main.css`). Adding or tweaking a theme requires editing 7 separate files with no single source of truth or automated consistency test.
3. **Orchestrator Bloat in `src/main.js` (647 LOC):**  
   `bootstrap()` owns WebGL stage creation, power/battery arbitration, time-travel simulation, sky-view camera state, settings subscription routing, and DOM resize/visibility handlers. Changes to observer presets vs. manual coordinates already produced a subtle state-sync bug (`AST-010`) because `settings.js` and `locationManager` both hold copies of observer coordinates.
4. **Dual Source of Truth for Observer Location:**  
   Observer coordinates live in both `settingsStore` (`observerPreset`, `observerLat`, `observerLon`, `observerElevation`) and `observerLocationManager` (`localStorage` + active state). In-desktop edits via the Observer Drawer update `locationManager` without updating `settingsStore`, creating subtle divergence when Wallpaper Engine later re-pushes properties.
5. **Module-Level Mutable Singletons:**  
   `audio-visualizer.js` (`liveAudioCallback`, `isVisualizerPaused`, `hasLiveAudioEngine`) and `wallpaper-engine.js` (`boundContext`, `globalFpsCap`) rely on module-level singletons. This is acceptable for a single-instance wallpaper, provided `dispose()` cleans up references (`AST-016`).

---

## 6. Recommended Incremental Improvements (No Rewrite)

- **Keep the existing Vanilla ES Modules + Three.js + Inline SVG + Canvas 2D architecture.** It is well-suited for Wallpaper Engine and has zero framework overhead.
- **Unify object payload builders:** Extract small helper constructors for Moon/Sun/Constellation/DSO inspector payloads inside `celestial-sky.js` so hover, click, and `searchObject()` share one contract.
- **Remove dead legacy 2D SVG clock code:** Split `astrolabe.js` to keep only `appendDefs`, `buildSweepingArcs`, and the central click hotspot (removing ~750 unreachable lines + 450 lines in `crystal-fracture.js` + 4 unreferenced legacy modules).
- **Consolidate `skyView` + Time-Travel state:** Keep `main.js` focused on wiring by extracting `createSkyViewController` only if `main.js` continues to grow; otherwise targeted fixes in `main.js` are sufficient.
