# ASTRAEUM — Reference Material Analysis

**Source**: Original reference video (`reference.mp4`, removed from repository after analysis; `2560 × 1440`, `60 FPS`, `18.03s`, `1082` frames)

---

## 1. Visual Breakdown of the Reference

1. **Main Astronomical Instrument**
   - A large circular clock/astrolabe positioned slightly above vertical center (~60–65% of viewport height) with sweeping outer trajectory arcs extending toward the viewport margins.
   - Composed of concentric mechanical rings: fine outer hairline arcs, curved annotation text tracks, a dense graduated vernier tick ring, a 24-hour faceted/crystalline segmented dial (`00`, `02`, `04`, …, `16`), an inner symbol/timestamp ring, a delicate geometric spirograph/astrolabe rete, and slender mechanical clock pointers pivoting around a glowing central core.

2. **Concentric Ring Arrangements & Relative Placement**
   - The main circular instrument anchors the center-right/center composition.
   - Two sweeping luminous diagonal orbital bands pass behind and across the instrument from lower-left to upper-right, creating depth separation and visual momentum.
   - Secondary medallions sit on opposite flanks: a crescent-moon emblem with an 8-point star highlight at upper-left, and a smaller radiant compass/star rose on the right.

3. **Background Atmosphere & Value Structure**
   - A striking vertical tonal transition: deep cosmic violet-indigo (`#171322` → `#29233F`) across the upper half seamlessly dissolves into a luminous, pale silver-lavender horizon mist (`#C9B8EF` → `#F0EDF7`) across the bottom third.
   - Fine architectural framing lines with tiny `+` corner crosshairs give the viewport the poise of an engraved star chart.
   - Subtle distant starfields, soft drifting mist/nebula layers, and sparse floating luminous dust motes.

4. **Lighting & Glow**
   - Restrained lavender ambient bloom around ring intersections and active pointers rather than saturated neon glow.
   - Crisp four-point star flares (`✦`) appear subtly along key orbital nodes, lending crystalline sparkle without obscuring fine tick marks.

5. **Typography & Information Hierarchy**
   - Completely card-free editorial layout floating directly over the atmosphere:
     - **Top-left**: Serif title + italic subtitle; vertical micro-annotations along the left frame edge.
     - **Bottom-left**: High-contrast thin serif primary time readout anchored over a hairline horizontal rule, paired with subtle micro-status annotations below.
     - **Top-right & bottom-right**: Quiet secondary telemetry and unobtrusive hairline indicators.

6. **Observed Motion (Frames `01s` vs `12s`)**
   - Mechanical clock hands rotate smoothly across the inner dial.
   - Concentric rings turn slowly at independent angular speeds.
   - Secondary medallions exhibit gentle subtle angular/perspective motion.
   - Star flares, drifting dust, and atmospheric glow shift organically over time.

---

## 2. Design Decisions for ASTRAEUM

### Retained (Inspiration & Mood)
- **Vertical cosmic-to-mist tonal gradient**: Deep cosmic violet sky transitioning into a soft luminous lavender-silver mist along the lower horizon.
- **Layered concentric ring grammar**: Dense vernier ticks, faceted 24-hour/12-sector cells, delicate epicyclic inner rete, and slender counterweighted hands.
- **Card-free editorial typography**: High-contrast thin serif clock numerals, delicate serif title, thin uppercase annotations, and hairline architectural framing with corner `+` ticks.
- **Sweeping diagonal celestial trajectory arcs** and restrained localized lavender glow with sparse `✦` star highlights.
- **Balanced flank placement** for secondary instruments (moon phase medallion on upper-left, celestial compass/azimuth rose on the right).

### Redesigned (Original ASTRAEUM Identity)
- **Intact precision mechanical astrolabe**: Rather than reproducing the shattered/fragmented upper-left ring shards from the reference, ASTRAEUM uses an intact, articulated celestial mechanism with distinct rotating rings, vernier indices, and orbital markers.
- **Original English/Latin astronomical terminology**: All French/Chinese strings from the reference are replaced with coherent observatory language (e.g., `ASTRAEUM`, `CELESTIAL OBSERVATORY`, `SIDEREAL MERIDIAN`, `ECLIPTIC ARC`, `ZENITH`, `LUNAR CYCLE`, `SOLAR AZIMUTH`).
- **Functional secondary instruments**:
  - Upper-left medallion becomes a live, mathematically computed **Moon Phase Indicator** (dynamic SVG crescent terminator, phase name, illumination %, and lunar age).
  - Right-hand medallion becomes a **Celestial Compass / Azimuth Rose** with live angular rotation and subtle orbital calibration marks.
- **Interactive constellation overlay**: Subtle clickable constellation lines integrated into the upper cosmic sky.
- **Adaptive contrast**: Dark cosmic violet ink (`#211B35`) in the luminous misty lower horizon zone, and pale silver-lavender ink (`#E7E2F2`) in the deep upper sky.

### Discarded
- All narrative/diary UI elements from the reference (note excerpts, pagination `< >`, journal counts, chat/audit/settings bottom navigation links).
- Any literal French or Chinese phrases.
- Duplicate in-wallpaper settings menus (all user configuration lives in Wallpaper Engine's native `project.json` properties).
