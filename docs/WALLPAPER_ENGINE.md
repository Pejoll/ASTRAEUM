# ASTRAEUM — Wallpaper Engine Integration Guide

## 1. Official Wallpaper Engine APIs Used

ASTRAEUM implements the documented Wallpaper Engine Web Wallpaper specification:

- **`dist/project.json`**: `"type": "web"`, `"file": "index.html"`, `"general": { "supportsaudioprocessing": true, "properties": { ... } }` exposing **33 native properties** while preserving 100% key compatibility with all 15 original properties.
- **`window.wallpaperPropertyListener`** (`src/wallpaper/wallpaper-engine.js`): Registered synchronously at top-level module evaluation (`applyUserProperties`, `applyGeneralProperties`, `setPaused`) with early-arrival queueing and multi-source pause arbitration (`'wallpaper'` vs. `'hidden'`).
- **`window.wallpaperRegisterAudioListener`** (`src/effects/audio-visualizer.js`): Registered synchronously at top-level evaluation for 128-bin stereo audio capture with AGC, treble compensation, and pause gating.
- **100% Offline Relative Assets**: Built with Vite `base: './'`; fonts, `astraeum_clock.glb`, `stars.json`, `constellations.json`, and `astronomy-engine` all load locally without network access.

---

## 2. Native Customization Properties (`public/project.json`)

| Property Key | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `colortheme` | `combo` | `violet` | Colour theme: `violet`, `sapphire`, `obsidian`, `gilded`, `emerald`, `crimson`, `amber`, `arctic`, `rosette`, or `nightvision`. |
| `visualquality` | `combo` | `high` | Quality profile: `high`, `balanced`, `low`, or `minimal`. |
| `fpslimit` | `combo` | `60` | Active desktop FPS limit: `144`, `60`, `30`, or `15`. |
| `adaptivefps` | `bool` | `true` | Drop to 30 FPS when pointer is idle for 30 seconds. |
| `batterysaver` | `bool` | `true` | Automatically step down quality/FPS on laptop battery. |
| `animationspeed` | `slider` | `1.0` | Global animation speed multiplier (`0.0` – `2.5`). |
| `ambientglow` | `slider` | `1.0` | Ambient glow & bloom intensity (`0.0` – `1.5`). |
| `dynamicdaynight` | `bool` | `true` | Dynamic solar-altitude day / twilight / night atmosphere. |
| `nebulaintensity` | `slider` | `1.0` | Drifting 3D nebula intensity (`0.0` – `2.0`). |
| `dustintensity` | `slider` | `1.0` | Cosmic dust & ecliptic stardust stream (`0.0` – `2.0`). |
| `meteorintensity` | `slider` | `1.0` | Shooting star / meteor shower intensity (`0.0` – `5.0`). |
| `audiointensity` | `slider` | `1.0` | Curved lower-ecliptic audio visualizer intensity (`0.0` – `2.0`). |
| `audiobassresponse` | `slider` | `1.0` | Independent bass sensitivity (`0.0` – `2.0`). |
| `audiohaloresponse` | `slider` | `1.0` | Independent 3D clock halo bass breath (`0.0` – `2.0`). |
| `parallaxstrength` | `slider` | `1.0` | 3D clock mouse tilt & specular tracking (`0.0` – `2.0`). |
| `dashboardvisible` | `bool` | `true` | Show or hide the editorial observatory HUD. |
| `clockformat24h` | `bool` | `true` | Toggle 24-hour vs. 12-hour AM/PM readout. |
| `crystallinefracture` | `bool` | `true` | Toggle the 181 3D shattered crystal shards vs. intact `IX`–`XI`. |
| `astroclocksync` | `bool` | `true` | Lock concentric rings & 60s tourbillon to live astronomy/seconds. |
| `showastroclockrings` | `bool` | `true` | Show concentric LMST / Solar Ecliptic / Lunar phase ring indicators. |
| `showconstellations` | `bool` | `true` | Show all 88 IAU constellations above local horizon. |
| `showplanets` | `bool` | `true` | Show real-time Sun, Moon, and Mercury–Neptune markers. |
| `showecliptic` | `bool` | `true` | Show true Ecliptic plane reference line. |
| `showhorizon` | `bool` | `true` | Show true local horizon line & cardinal markers. |
| `showcelestialequator` | `bool` | `false` | Show Celestial Equator (`Dec = 0°`). |
| `showgalacticplane` | `bool` | `false` | Show Galactic Plane (`b = 0°`). |
| `showdeepsky` | `bool` | `true` | Show 30 Messier / NGC Deep-Sky Objects in Celestial & Planetarium modes. |
| `showmilkyway` | `bool` | `true` | Show subtle Milky Way galactic band (modulated by Bortle class). |
| `bortleclass` | `slider` | `4` | Light pollution scale (`1` Dark Sky `mag 5.8` – `9` Inner City `mag 2.85`). |
| `observerpreset` | `combo` | `sungai-petani` | Quick global observatory preset or `custom`. |
| `observerlat` | `textinput` | `5.647` | Custom observer latitude in degrees (`-89.99` to `+89.99`). |
| `observerlon` | `textinput` | `100.4877` | Custom observer longitude in degrees (`-180` to `+180`). |
| `observerelevation` | `textinput` | `25` | Custom observer elevation in meters above sea level. |

---

## 3. Interactive Desktop Controls

All controls use left-click, drag, and hover only (zero keyboard or right-click dependencies):

- **Hover over wallpaper**: Gently tilts the 3D cylindrical clock with dynamic moonlight reflections; hovering any star, constellation, planet, Sun, Moon, or reference line displays a precision tooltip.
- **Click any star, constellation, planet, Sun, or Moon medallion**: Opens the unified Celestial Object / Lunar Inspector drawer with real-time scientific telemetry.
- **Click observer chip (top-left)**: Opens the Observer Location drawer (23 presets, saved observatories, manual lat/lon/elev/tz, and opt-in auto-detect).
- **Click `CELESTIAL EVENTS` (top-right)**: Opens the 180-day Astronomical Event Calendar with `LOCAL` vs. `GLOBAL` visibility badges.
- **Click central clock core**: Cycles `OBSERVATORY` → `QUIET` → `CELESTIAL`.
- **Click `PLANETARIUM` (bottom-right)**: Fades the 3D clock and opens the interactive full-sky dome with cardinal presets, zoom, layer toggles, and left-click drag panning.
