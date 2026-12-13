# ASTRAEUM — Design System

## 1. Visual Identity Principles

- **Sophisticated, not flashy**: Restrained lavender luminosity rather than neon saturation.
- **Detailed, not cluttered**: High mechanical density inside the astrolabe balanced by generous atmospheric negative space.
- **Card-free editorial interface**: Typography and secondary telemetry sit directly on the sky/mist field using hairline dividers (`1px` at low opacity), never opaque widget boxes.
- **Static-first beauty**: Every ring, graduation, serif numeral, and atmospheric gradient must read as a finished engraving even when paused.

---

## 2. Colour System

### Default Signature Theme — *Astraeum Violet*

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--color-bg-deep` | `#171322` | Zenith deep cosmic violet |
| `--color-bg-mid` | `#211B35` | Midnight purple sky body |
| `--color-bg-indigo` | `#29233F` | Dark indigo instrument cavity |
| `--color-accent-primary` | `#A995D8` | Primary lavender glow & active rings |
| `--color-accent-pale` | `#C9B8EF` | Pale lavender orbital arcs & highlights |
| `--color-ink-sky` | `#E7E2F2` | Primary light ink on dark upper sky |
| `--color-ink-muted` | `#777B9F` | Secondary technical markings & grid ticks |
| `--color-mist-light` | `#F0EDF7` | Soft atmospheric horizon mist |
| `--color-ink-horizon` | `#211B35` | High-contrast dark ink on luminous lower mist |
| `--color-ink-horizon-muted` | `#554F73` | Secondary annotations in lower mist zone |

### Additional Curated Themes (Wallpaper Engine `combo`)
1. `violet` — **Astraeum Violet** (default above)
2. `sapphire` — **Midnight Sapphire** (deep navy `#0E1628`, slate indigo `#1B2845`, cool starlight `#9CB4E8`, pale ice mist `#E6ECF7`)
3. `obsidian` — **Lunar Obsidian** (charcoal `#121318`, graphite `#1F212B`, silver `#C2C6D6`, mist `#ECEEF4`)
4. `gilded` — **Gilded Astrolabe** (deep night indigo `#151424`, muted antique gold/champagne `#D5BE92`, pale parchment mist `#F2EEE6`)

---

## 3. Typography (100% Locally Bundled, OFL Licensed)

| Role | Font Family | Weights | Usage |
| :--- | :--- | :--- | :--- |
| Display / Clock | `Cormorant Garamond` | `300`, `400`, `400i`, `500` | `ASTRAEUM` title, italic subtitle, large bottom-left clock numerals, 24h dial numerals |
| Technical UI | `Inter` | `300`, `400`, `500` | Uppercase tracked labels, curved SVG annotations, date & mode indicators |
| Telemetry / Coordinates | `JetBrains Mono` | `300`, `400` | UTC offset, lunar illumination %, coordinates, degree/sidereal readouts |

---

## 4. Spatial Composition & Responsive Scaling

- **Primary target**: `2560 × 1440` (16:9).
- **Secondary targets**: `1920 × 1080`, `3440 × 1440` (21:9), `3840 × 2160` (4K).
- **Main instrument sizing**: Scales fluidly via `clamp()` and viewport-height units (`min(64vh, 56vw)`), keeping the astrolabe centered slightly above the midpoint so it never crops vertically or horizontally on ultrawide or 16:9 screens.
- **Safe margin frame**: Hairline perimeter frame inset by `clamp(20px, 2.2vh, 38px)` with crisp corner `+` registration ticks.

---

## 5. Lighting & Motion Rules

- **Ambient glow**: Controlled globally via `--glow-intensity` (`0.0` to `1.5`, default `1.0`).
- **Ring speeds**: Slow, deliberate mechanical angular velocities (degrees per second in single digits or fractions), never spinning like a loading spinner.
- **Transitions**: Smooth exponential damping (`1 - exp(-k * dt)`) for parallax, hover illumination, and display mode crossfades.
