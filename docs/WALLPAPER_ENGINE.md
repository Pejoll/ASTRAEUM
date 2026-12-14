# ASTRAEUM — Wallpaper Engine Integration Guide

## 1. Verified Official APIs Used

ASTRAEUM implements the documented Wallpaper Engine Web Wallpaper specification (`docs.wallpaperengine.io`):

- **`dist/project.json`**:
  - `"type": "web"`, `"file": "index.html"`, and `"general": { "supportsaudioprocessing": true, "properties": { ... } }`.
  - Exposes 15 native properties under `general.properties` (no duplicate in-wallpaper settings menu).
- **`window.wallpaperPropertyListener`** (`src/wallpaper/wallpaper-engine.js`):
  - Registered synchronously at module load before `DOMContentLoaded`.
  - `applyUserProperties(properties)`: guards every property key (`if (properties.key)`) before reading `.value`.
  - `applyGeneralProperties(properties)`: honors global Wallpaper Engine `properties.fps`.
  - `setPaused(isPaused)`: pauses/resumes the centralized animation loop cleanly.
- **`window.wallpaperRegisterAudioListener`** (`src/effects/audio-visualizer.js`):
  - Consumes the 128-element stereo frequency array (`0..63` left, `64..127` right) to drive the 72 curved lower-ecliptic visualizer bars and subtle clock halo bass breath.
- **Offline Relative Paths**:
  - Built with Vite `base: './'`; fonts (`./assets/fonts/*`) and 3D CAD model (`./assets/models/astraeum_clock.glb`) load 100% locally with zero internet access.

---

## 2. Importing Into Wallpaper Engine

1. Build the standalone production package:
   ```bash
   npm install
   npm run build
   ```
2. Open **Wallpaper Engine** on Windows 11.
3. Click **Open Wallpaper** (bottom-left) → **Open from File** (or **Wallpaper Editor → Create Wallpaper → Use a Template / Open Web Wallpaper**).
4. Select `ASTRAEUM/dist/index.html` (or import the `ASTRAEUM/dist/` folder containing both `index.html` and `project.json`).
5. Confirm all 15 customization properties appear in the right-hand Wallpaper Engine properties panel and enable audio recording if prompted so the curved lower-ecliptic visualizer reacts to system audio.

---

## 3. Native Customization Properties (`project.json`)

| Property Key | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `colortheme` | `combo` | `violet` | Colour theme: `violet`, `sapphire`, `obsidian`, or `gilded`. |
| `visualquality` | `combo` | `high` | Rendering quality profile: `high`, `medium`, or `low`. |
| `fpslimit` | `combo` | `60` | Frame rate cap: `60` FPS or `30` FPS (low-power). |
| `animationspeed` | `slider` | `1.0` | Global animation speed multiplier (`0.0` – `2.5`). |
| `ambientglow` | `slider` | `1.0` | Ambient glow & bloom intensity (`0.0` – `1.5`). |
| `nebulaintensity` | `slider` | `1.0` | Drifting 3D nebula intensity (`0.0` = Off – `2.0`). |
| `dustintensity` | `slider` | `1.0` | Cosmic dust & ecliptic stardust stream (`0.0` = Off – `2.0`). |
| `meteorintensity` | `slider` | `1.0` | Shooting star / meteor shower intensity (`0.0` = Off – `5.0`, up to 8 meteors). |
| `audiointensity` | `slider` | `1.0` | Curved lower-ecliptic audio visualizer & halo breath (`0.0` = Off – `2.0`). |
| `parallaxstrength` | `slider` | `1.0` | 3D clock mouse tilt & specular tracking strength (`0.0` = Off – `2.0`). |
| `dashboardvisible` | `bool` | `true` | Show or hide the editorial observatory readout. |
| `clockformat24h` | `bool` | `true` | Toggle between 24-hour and 12-hour AM/PM readout. |
| `crystallinefracture` | `bool` | `true` | Toggle the 181 3D shattered crystal shards vs. intact `IX`–`XI` dial. |
| `observerlat` | `textinput` | `3.139` | Sky chart observer latitude in degrees (default: Kuala Lumpur, Malaysia). |
| `observerlon` | `textinput` | `101.6869` | Sky chart observer longitude in degrees (default: Kuala Lumpur, Malaysia). |

---

## 4. Interactive Desktop Controls

All interactions use left-click and pointer hover only (zero keyboard, right-click, or mouse-wheel dependencies):
- **Hover over wallpaper**: Gently tilts the 3D cylindrical clock and sweeps moonlight specular reflections across the flutes, carved Roman numerals, gears, and shards (background cosmos remains calm).
- **Click central clock core**: Cycles display modes (`OBSERVATORY` → `QUIET` → `CELESTIAL`).
- **Click Moon medallion**: Toggles extended lunar cycle details (age, illumination %, next Full/New Moon countdown).
- **Click Sidereal Compass**: Toggles `CELESTIAL` ephemeris telemetry mode.
- **Click any constellation**: Pins and highlights its star chart lines and live `ALT / AZ` coordinates for your observer location.
