import {
  svgEl,
  polar,
  fmt,
  describeArc,
  describeRingSector,
  fourPointStarPath,
  eightPointStarPath,
  diamondPath,
} from './svg-utils.js';
import { createCrystalFractureLayer, FRACTURED_SECTOR_INDICES } from './crystal-fracture.js';

export const ASTROLABE_CENTER = Object.freeze({ cx: 1340, cy: 645 });

function appendDefs(svg, cx, cy) {
  const defs = svgEl('defs');

  // Outer instrument halo glow
  const haloGrad = svgEl('radialGradient', {
    id: 'astrolabe-halo-grad',
    cx: '50%',
    cy: '50%',
    r: '50%',
  });
  haloGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': 'var(--color-accent-pale)', 'stop-opacity': '0.26' }));
  haloGrad.appendChild(svgEl('stop', { offset: '58%', 'stop-color': 'var(--color-accent-primary)', 'stop-opacity': '0.16' }));
  haloGrad.appendChild(svgEl('stop', { offset: '82%', 'stop-color': 'var(--color-accent-primary)', 'stop-opacity': '0.06' }));
  haloGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': 'var(--color-accent-primary)', 'stop-opacity': '0' }));
  defs.appendChild(haloGrad);

  // Dark instrument cavity fill so fine lines retain crisp contrast even near horizon mist
  const cavityGrad = svgEl('radialGradient', {
    id: 'astrolabe-cavity-grad',
    cx: '50%',
    cy: '46%',
    r: '52%',
  });
  cavityGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': 'var(--color-bg-indigo)', 'stop-opacity': '0.94' }));
  cavityGrad.appendChild(svgEl('stop', { offset: '62%', 'stop-color': 'var(--color-bg-mid)', 'stop-opacity': '0.92' }));
  cavityGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': 'var(--color-bg-deep)', 'stop-opacity': '0.82' }));
  defs.appendChild(cavityGrad);

  // Faceted 24-hour / 12-hour crystal cell fill
  const cellGrad = svgEl('linearGradient', {
    id: 'sector-cell-grad',
    x1: '0%',
    y1: '0%',
    x2: '100%',
    y2: '100%',
  });
  cellGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': 'var(--color-accent-pale)', 'stop-opacity': '0.26' }));
  cellGrad.appendChild(svgEl('stop', { offset: '45%', 'stop-color': 'var(--color-bg-indigo)', 'stop-opacity': '0.68' }));
  cellGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': 'var(--color-bg-deep)', 'stop-opacity': '0.8' }));
  defs.appendChild(cellGrad);

  // Translucent fractured amethyst crystal shard gradients
  const shardGrad = svgEl('linearGradient', {
    id: 'crystal-shard-grad',
    x1: '0%',
    y1: '0%',
    x2: '100%',
    y2: '100%',
  });
  shardGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': 'var(--color-mist-light)', 'stop-opacity': '0.38' }));
  shardGrad.appendChild(svgEl('stop', { offset: '42%', 'stop-color': 'var(--color-accent-primary)', 'stop-opacity': '0.32' }));
  shardGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': 'var(--color-bg-deep)', 'stop-opacity': '0.72' }));
  defs.appendChild(shardGrad);

  const shardBright = svgEl('linearGradient', {
    id: 'crystal-shard-bright',
    x1: '0%',
    y1: '0%',
    x2: '100%',
    y2: '100%',
  });
  shardBright.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '0.52' }));
  shardBright.appendChild(svgEl('stop', { offset: '48%', 'stop-color': 'var(--color-accent-pale)', 'stop-opacity': '0.36' }));
  shardBright.appendChild(svgEl('stop', { offset: '100%', 'stop-color': 'var(--color-bg-indigo)', 'stop-opacity': '0.58' }));
  defs.appendChild(shardBright);

  // Machined 3D cylindrical barrel casing shading (dark metallic indigo + lavender specular catch)
  const barrelGrad = svgEl('linearGradient', {
    id: 'cylinder-barrel-grad',
    x1: '0%',
    y1: '0%',
    x2: '100%',
    y2: '100%',
  });
  barrelGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': 'var(--color-accent-primary)', 'stop-opacity': '0.42' }));
  barrelGrad.appendChild(svgEl('stop', { offset: '38%', 'stop-color': 'var(--color-bg-indigo)', 'stop-opacity': '0.96' }));
  barrelGrad.appendChild(svgEl('stop', { offset: '78%', 'stop-color': 'var(--color-bg-deep)', 'stop-opacity': '0.98' }));
  barrelGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#0C0915', 'stop-opacity': '0.98' }));
  defs.appendChild(barrelGrad);

  // Central luminous observatory core
  const coreGrad = svgEl('radialGradient', {
    id: 'core-glow-grad',
    cx: '50%',
    cy: '50%',
    r: '50%',
  });
  coreGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': 'var(--color-mist-light)', 'stop-opacity': '0.88' }));
  coreGrad.appendChild(svgEl('stop', { offset: '28%', 'stop-color': 'var(--color-accent-pale)', 'stop-opacity': '0.45' }));
  coreGrad.appendChild(svgEl('stop', { offset: '65%', 'stop-color': 'var(--color-accent-primary)', 'stop-opacity': '0.14' }));
  coreGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': 'var(--color-accent-primary)', 'stop-opacity': '0' }));
  defs.appendChild(coreGrad);

  // Sweeping diagonal light band gradient
  const bandGrad = svgEl('linearGradient', {
    id: 'band-glow-grad',
    x1: '0%',
    y1: '100%',
    x2: '100%',
    y2: '0%',
  });
  bandGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': 'var(--color-accent-pale)', 'stop-opacity': '0' }));
  bandGrad.appendChild(svgEl('stop', { offset: '22%', 'stop-color': 'var(--color-accent-pale)', 'stop-opacity': '0.16' }));
  bandGrad.appendChild(svgEl('stop', { offset: '52%', 'stop-color': 'var(--color-mist-light)', 'stop-opacity': '0.26' }));
  bandGrad.appendChild(svgEl('stop', { offset: '78%', 'stop-color': 'var(--color-accent-primary)', 'stop-opacity': '0.12' }));
  bandGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': 'var(--color-accent-primary)', 'stop-opacity': '0' }));
  defs.appendChild(bandGrad);

  // Secondary medallion gradients (shared with moon-phase.js & compass.js)
  const moonCavity = svgEl('radialGradient', { id: 'moon-cavity-grad', cx: '45%', cy: '40%', r: '58%' });
  moonCavity.appendChild(svgEl('stop', { offset: '0%', 'stop-color': 'var(--color-bg-indigo)', 'stop-opacity': '0.92' }));
  moonCavity.appendChild(svgEl('stop', { offset: '100%', 'stop-color': 'var(--color-bg-deep)', 'stop-opacity': '0.96' }));
  defs.appendChild(moonCavity);

  const moonLit = svgEl('linearGradient', { id: 'moon-lit-grad', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
  moonLit.appendChild(svgEl('stop', { offset: '0%', 'stop-color': 'var(--color-mist-light)', 'stop-opacity': '0.96' }));
  moonLit.appendChild(svgEl('stop', { offset: '60%', 'stop-color': 'var(--color-accent-pale)', 'stop-opacity': '0.88' }));
  moonLit.appendChild(svgEl('stop', { offset: '100%', 'stop-color': 'var(--color-accent-primary)', 'stop-opacity': '0.72' }));
  defs.appendChild(moonLit);

  const starFlare = svgEl('radialGradient', { id: 'star-flare-grad', cx: '50%', cy: '50%', r: '50%' });
  starFlare.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '0.98' }));
  starFlare.appendChild(svgEl('stop', { offset: '45%', 'stop-color': 'var(--color-accent-pale)', 'stop-opacity': '0.86' }));
  starFlare.appendChild(svgEl('stop', { offset: '100%', 'stop-color': 'var(--color-accent-primary)', 'stop-opacity': '0.25' }));
  defs.appendChild(starFlare);

  // Curved text paths on outer inscription ring (lower arcs reversed so all text reads right-side up)
  const textArcs = [
    ['arc-text-ne', 494, 8, 82, 1],
    ['arc-text-se', 504, 172, 98, 0],
    ['arc-text-sw', 504, 262, 188, 0],
    ['arc-text-nw', 494, 278, 352, 1],
  ];
  for (const [id, r, startDeg, endDeg, sweep] of textArcs) {
    defs.appendChild(svgEl('path', { id, d: describeArc(cx, cy, r, startDeg, endDeg, sweep) }));
  }

  // Sweeping diagonal text arc path
  defs.appendChild(
    svgEl('path', {
      id: 'arc-ecliptic-band',
      d: 'M 40 760 Q 1240 420 2520 130',
    }),
  );

  svg.appendChild(defs);
}

/**
 * Background sweeping orbital arcs & subtle astronomical coordinate lines.
 */
function buildSweepingArcs(cx, cy) {
  const g = svgEl('g', { id: 'layer-sweeping-arcs', class: 'sweeping-arcs-layer' });

  // Upper sweeping diagonal orbital ribbon (from left mid-sky toward upper-right)
  g.appendChild(
    svgEl('path', {
      d: 'M -40 768 Q 1240 416 2600 118 L 2600 144 Q 1240 446 -40 806 Z',
      fill: 'url(#band-glow-grad)',
      opacity: '0.68',
    }),
  );
  g.appendChild(
    svgEl('path', {
      d: 'M -40 768 Q 1240 416 2600 118',
      class: 'trajectory-line-bright',
    }),
  );
  g.appendChild(
    svgEl('path', {
      d: 'M -40 806 Q 1240 446 2600 144',
      class: 'trajectory-line-faint',
    }),
  );

  // Lower sweeping diagonal ribbon crossing the lower mist toward right
  g.appendChild(
    svgEl('path', {
      d: 'M 420 1465 Q 1580 1235 2600 725 L 2600 755 Q 1580 1272 480 1475 Z',
      fill: 'url(#band-glow-grad)',
      opacity: '0.52',
    }),
  );
  g.appendChild(
    svgEl('path', {
      d: 'M 420 1465 Q 1580 1235 2600 725',
      class: 'trajectory-line-bright',
    }),
  );

  // Subtle curved label along the upper ecliptic ribbon
  const bandText = svgEl('text', { class: 'band-annotation' });
  const tp = svgEl(
    'textPath',
    { href: '#arc-ecliptic-band', startOffset: '10%' },
    'ECLIPTIC TRAJECTORY  ·  23° 26′ 21″  ·  ASTRAEUM SIDEREAL MERIDIAN',
  );
  bandText.appendChild(tp);
  g.appendChild(bandText);

  // Subtle calibration ticks along upper-left & upper-right segments of the sweeping ecliptic band
  const sampleQuad = (t, x0, y0, x1, y1, x2, y2) => {
    const mt = 1 - t;
    const x = mt * mt * x0 + 2 * mt * t * x1 + t * t * x2;
    const y = mt * mt * y0 + 2 * mt * t * y1 + t * t * y2;
    const dx = 2 * mt * (x1 - x0) + 2 * t * (x2 - x1);
    const dy = 2 * mt * (y1 - y0) + 2 * t * (y2 - y1);
    const len = Math.hypot(dx, dy) || 1;
    return { x, y, nx: -dy / len, ny: dx / len };
  };
  for (let i = 0; i <= 28; i++) {
    const t = 0.04 + (i / 28) * 0.28;
    const pt = sampleQuad(t, -40, 768, 1240, 416, 2600, 118);
    const tickLen = i % 4 === 0 ? 11 : 5.5;
    g.appendChild(
      svgEl('line', {
        x1: fmt(pt.x),
        y1: fmt(pt.y),
        x2: fmt(pt.x + pt.nx * tickLen),
        y2: fmt(pt.y + pt.ny * tickLen),
        class: i % 4 === 0 ? 'tick-medium' : 'tick-minor',
      }),
    );
  }

  // Large faint orbital construction circles spanning off-screen like an engraved star atlas
  g.appendChild(svgEl('circle', { cx, cy, r: 645, class: 'ring-hairline-faint', 'stroke-dasharray': '3 11' }));
  g.appendChild(svgEl('circle', { cx, cy, r: 790, class: 'ring-hairline-ultra' }));
  g.appendChild(svgEl('circle', { cx: cx - 320, cy: cy + 280, r: 920, class: 'ring-hairline-ultra' }));

  // Subtle meridian & prime vertical axes through instrument center
  g.appendChild(svgEl('line', { x1: cx, y1: 60, x2: cx, y2: 1380, class: 'ring-hairline-ultra' }));
  g.appendChild(svgEl('line', { x1: 110, y1: cy, x2: 2450, y2: cy, class: 'ring-hairline-ultra' }));

  return g;
}

/**
 * Ring 1 (Outer Halo & Curved Astronomical Inscriptions): r = 472 .. 536
 */
function buildOuterHaloRing(cx, cy) {
  const g = svgEl('g', { id: 'ring-outer-halo', class: 'astrolabe-ring ring-outer-halo' });

  g.appendChild(svgEl('circle', { cx, cy, r: 536, class: 'ring-hairline-faint', 'stroke-dasharray': '120 26 16 26' }));
  g.appendChild(svgEl('circle', { cx, cy, r: 516, class: 'ring-hairline' }));
  g.appendChild(svgEl('circle', { cx, cy, r: 476, class: 'ring-hairline-faint' }));

  // Curved astronomical quadrant inscriptions
  const inscriptions = [
    ['arc-text-ne', 'ZENITH MERIDIAN  ·  SECTOR I'],
    ['arc-text-se', 'ECLIPTIC LONGITUDE  ·  EPOCH J2000'],
    ['arc-text-sw', 'CELESTIAL EQUATOR  ·  SECTOR III'],
    ['arc-text-nw', 'ASTRAEUM OBSERVATORY  ·  SIDEREAL'],
  ];
  for (const [href, label] of inscriptions) {
    const t = svgEl('text', { class: 'ring-inscription' });
    t.appendChild(svgEl('textPath', { href: `#${href}`, startOffset: '50%', 'text-anchor': 'middle' }, label));
    g.appendChild(t);
  }

  // Cardinal brackets & diamond nodes at 0 / 90 / 180 / 270
  for (let i = 0; i < 4; i++) {
    const deg = i * 90;
    const p = polar(cx, cy, 516, deg);
    g.appendChild(svgEl('path', { d: diamondPath(p.x, p.y, 5.5, 5.5), class: 'ring-diamond' }));
    const pOut = polar(cx, cy, 552, deg);
    const pIn = polar(cx, cy, 524, deg);
    g.appendChild(svgEl('line', { x1: fmt(pIn.x), y1: fmt(pIn.y), x2: fmt(pOut.x), y2: fmt(pOut.y), class: 'tick-major' }));
  }

  // Subtle intercardinal orbital dots
  for (let i = 0; i < 8; i++) {
    const deg = i * 45 + 22.5;
    const p = polar(cx, cy, 536, deg);
    g.appendChild(svgEl('circle', { cx: fmt(p.x), cy: fmt(p.y), r: '2.2', class: 'ring-dot' }));
  }

  return g;
}

/**
 * Ring 2 (Graduated Vernier Degree Ring): r = 422 .. 468
 */
function buildVernierRing(cx, cy) {
  const g = svgEl('g', { id: 'ring-vernier', class: 'astrolabe-ring ring-vernier' });

  g.appendChild(svgEl('circle', { cx, cy, r: 468, class: 'ring-stroke-luminous' }));
  g.appendChild(svgEl('circle', { cx, cy, r: 461, class: 'ring-hairline-faint' }));
  g.appendChild(svgEl('circle', { cx, cy, r: 424, class: 'ring-stroke-luminous' }));

  // 240 precision vernier ticks (1.5 deg spacing; aligned to 12 hours and 60 minutes)
  for (let i = 0; i < 240; i++) {
    const deg = i * 1.5;
    const isMajor = i % 20 === 0; // every 30 deg (12 hours / 5-minute marks)
    const isMedium = !isMajor && i % 4 === 0; // every 6 deg (60 minute marks)
    const rOuter = 460;
    const rInner = isMajor ? 428 : isMedium ? 439 : 449;
    const p1 = polar(cx, cy, rOuter, deg);
    const p2 = polar(cx, cy, rInner, deg);

    g.appendChild(
      svgEl('line', {
        x1: fmt(p1.x),
        y1: fmt(p1.y),
        x2: fmt(p2.x),
        y2: fmt(p2.y),
        class: isMajor ? 'tick-major' : isMedium ? 'tick-medium' : 'tick-minor',
      }),
    );
  }

  // Small luminous star beads with soft halos at the 4 cardinal points on the vernier bezel
  for (let i = 0; i < 4; i++) {
    const p = polar(cx, cy, 468, i * 90);
    g.appendChild(
      svgEl('circle', {
        cx: fmt(p.x),
        cy: fmt(p.y),
        r: 18,
        fill: 'url(#star-flare-grad)',
        opacity: '0.32',
      }),
    );
    g.appendChild(svgEl('path', { d: fourPointStarPath(p.x, p.y, 11, 2.2), class: 'star-node' }));
  }

  return g;
}

/**
 * Ring 3 (Faceted 12-Hour Roman Crystal Dial + Toggleable Crystalline Fracture Arc): r = 324 .. 414
 */
function buildFacetedHourDial(cx, cy, fractureEnabled = true) {
  const g = svgEl('g', { id: 'ring-hour-dial', class: 'astrolabe-ring ring-hour-dial' });

  // Framing bevel rims: outer r=416 rim breaks open over 255°..346° when crystalline fracture is active
  const outerRimIntact = svgEl('circle', { cx, cy, r: 416, class: 'ring-hairline' });
  const outerRimFractured = svgEl('path', {
    d: describeArc(cx, cy, 416, 346, 615, 1),
    class: 'ring-hairline',
  });
  g.appendChild(outerRimIntact);
  g.appendChild(outerRimFractured);
  g.appendChild(svgEl('circle', { cx, cy, r: 322, class: 'ring-stroke-luminous' }));
  g.appendChild(svgEl('circle', { cx, cy, r: 316, class: 'ring-hairline-faint' }));

  const intactUpperLeft = svgEl('g', { id: 'dial-intact-upper-left' });
  const romanHours = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  const sectorSpan = 30;
  const gap = 2.6;

  for (let i = 0; i < 12; i++) {
    const isFracturedSector = FRACTURED_SECTOR_INDICES.has(i);
    const targetParent = isFracturedSector ? intactUpperLeft : g;

    const centerDeg = i * sectorSpan;
    const startDeg = centerDeg - sectorSpan / 2 + gap / 2;
    const endDeg = centerDeg + sectorSpan / 2 - gap / 2;

    // Outer chamfered crystal cell
    targetParent.appendChild(
      svgEl('path', {
        d: describeRingSector(cx, cy, 329, 409, startDeg, endDeg),
        class: 'dial-sector-cell',
      }),
    );

    // Inner inset bevel frame + corner crystal facet lines for etched amethyst-glass depth
    targetParent.appendChild(
      svgEl('path', {
        d: describeRingSector(cx, cy, 336, 402, startDeg + 1.4, endDeg - 1.4),
        class: 'dial-sector-inset',
      }),
    );
    const c1Out = polar(cx, cy, 409, startDeg);
    const c1In = polar(cx, cy, 402, startDeg + 1.4);
    const c2Out = polar(cx, cy, 409, endDeg);
    const c2In = polar(cx, cy, 402, endDeg - 1.4);
    targetParent.appendChild(
      svgEl('line', { x1: fmt(c1Out.x), y1: fmt(c1Out.y), x2: fmt(c1In.x), y2: fmt(c1In.y), class: 'dial-sector-inset' }),
    );
    targetParent.appendChild(
      svgEl('line', { x1: fmt(c2Out.x), y1: fmt(c2Out.y), x2: fmt(c2In.x), y2: fmt(c2In.y), class: 'dial-sector-inset' }),
    );

    // Subtle flanking diamonds inside each cell
    for (const offset of [-9.2, 9.2]) {
      const dp = polar(cx, cy, 369, centerDeg + offset);
      targetParent.appendChild(svgEl('path', { d: diamondPath(dp.x, dp.y, 2.6, 2.6), class: 'ring-diamond-soft' }));
    }

    // Radial 12-hour Roman numeral (XII, I .. XI)
    const label = romanHours[i];
    const np = polar(cx, cy, 369, centerDeg);
    const textRot = centerDeg > 90 && centerDeg < 270 ? centerDeg + 180 : centerDeg;
    targetParent.appendChild(
      svgEl(
        'text',
        {
          x: fmt(np.x),
          y: fmt(np.y),
          class: 'dial-hour-numeral',
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          transform: `rotate(${fmt(textRot)} ${fmt(np.x)} ${fmt(np.y)})`,
        },
        label,
      ),
    );

    // Mechanical rivet pin in the gap between intact cells
    if (!isFracturedSector && !FRACTURED_SECTOR_INDICES.has((i + 1) % 12)) {
      const pinDeg = centerDeg + sectorSpan / 2;
      const pinP = polar(cx, cy, 369, pinDeg);
      g.appendChild(svgEl('circle', { cx: fmt(pinP.x), cy: fmt(pinP.y), r: '2.4', class: 'ring-pin' }));
    }
  }

  g.appendChild(intactUpperLeft);

  // Suspended broken-glass crystalline shards replacing IX, X, XI when enabled
  const fracture = createCrystalFractureLayer(cx, cy);
  g.appendChild(fracture.element);

  function setFractureEnabled(enabled) {
    const on = Boolean(enabled);
    intactUpperLeft.style.display = on ? 'none' : '';
    outerRimIntact.style.display = on ? 'none' : '';
    outerRimFractured.style.display = on ? '' : 'none';
    fracture.setEnabled(on);
  }

  setFractureEnabled(fractureEnabled);

  return { group: g, fracture, setFractureEnabled };
}

/**
 * Draws minimalist original geometric astronomical sigils centered at (0, 0) within r ~ 10px.
 */
function buildAstronomicalGlyph(index) {
  const g = svgEl('g', { class: 'celestial-glyph' });
  const type = index % 6;

  if (type === 0) {
    // Solar disc
    g.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 7 }));
    g.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 1.6, fill: 'currentColor' }));
  } else if (type === 1) {
    // Lunar crescent
    g.appendChild(svgEl('path', { d: 'M 2 -7 A 7.2 7.2 0 1 0 2 7 A 5.2 5.2 0 1 1 2 -7 Z' }));
  } else if (type === 2) {
    // Ascending orbital node
    g.appendChild(svgEl('path', { d: 'M -5 5 A 5.5 5.5 0 1 1 5 5' }));
    g.appendChild(svgEl('circle', { cx: -5.5, cy: 5.5, r: 1.8 }));
    g.appendChild(svgEl('circle', { cx: 5.5, cy: 5.5, r: 1.8 }));
  } else if (type === 3) {
    // Equinox cross-orb
    g.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 5.5 }));
    g.appendChild(svgEl('line', { x1: -9, y1: 0, x2: 9, y2: 0 }));
    g.appendChild(svgEl('line', { x1: 0, y1: -9, x2: 0, y2: 9 }));
  } else if (type === 4) {
    // Four-point star reticle
    g.appendChild(svgEl('path', { d: fourPointStarPath(0, 0, 8.5, 2.2) }));
  } else {
    // Ringed planetoid
    g.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 4.2 }));
    g.appendChild(svgEl('ellipse', { cx: 0, cy: 0, rx: 9.5, ry: 3.1, transform: 'rotate(-24)' }));
  }

  return g;
}

/**
 * Ring 4 (Celestial Glyph & Orbital Node Ring): r = 264 .. 314
 */
function buildCelestialGlyphRing(cx, cy) {
  const g = svgEl('g', { id: 'ring-celestial-glyphs', class: 'astrolabe-ring ring-celestial-glyphs' });

  g.appendChild(svgEl('circle', { cx, cy, r: 308, class: 'ring-hairline-faint', 'stroke-dasharray': '4 8' }));
  g.appendChild(svgEl('circle', { cx, cy, r: 266, class: 'ring-hairline' }));

  for (let i = 0; i < 12; i++) {
    const deg = i * 30 + 15;
    const p = polar(cx, cy, 287, deg);
    const holder = svgEl('g', { transform: `translate(${fmt(p.x)}, ${fmt(p.y)}) rotate(${fmt(deg)})` });
    holder.appendChild(buildAstronomicalGlyph(i));
    g.appendChild(holder);

    // Small calibration tick + micro x-marker at 30 deg boundaries
    const xp = polar(cx, cy, 287, i * 30);
    g.appendChild(
      svgEl('line', {
        x1: fmt(xp.x - 3),
        y1: fmt(xp.y - 3),
        x2: fmt(xp.x + 3),
        y2: fmt(xp.y + 3),
        class: 'tick-minor',
      }),
    );
    g.appendChild(
      svgEl('line', {
        x1: fmt(xp.x + 3),
        y1: fmt(xp.y - 3),
        x2: fmt(xp.x - 3),
        y2: fmt(xp.y + 3),
        class: 'tick-minor',
      }),
    );
  }

  return g;
}

/**
 * Ring 5 (Inner Astrolabe Rete, Epicyclic Spirograph & Star Highlights): r = 92 .. 258
 */
function buildInnerReteRing(cx, cy) {
  const g = svgEl('g', { id: 'ring-inner-rete', class: 'astrolabe-ring ring-inner-rete' });

  // Concentric fine altitude rings
  for (const [r, cls] of [
    [254, 'ring-hairline-faint'],
    [214, 'ring-hairline-faint'],
    [172, 'ring-hairline-ultra'],
    [122, 'ring-hairline'],
  ]) {
    g.appendChild(svgEl('circle', { cx, cy, r, class: cls }));
  }

  // Procedural sharp-pointed Gothic/astrolabe lancet petals (crisp cusp vertices instead of rounded sine lobes)
  const buildPointedRete = (petals, rValley, rTip, rControl, angleOffsetDeg = 0) => {
    const step = 360 / petals;
    const half = step / 2;
    const segments = [];
    for (let i = 0; i < petals; i++) {
      const center = i * step + angleOffsetDeg;
      const vLeft = polar(cx, cy, rValley, center - half);
      const tip = polar(cx, cy, rTip, center);
      const vRight = polar(cx, cy, rValley, center + half);
      // Control points pinched slightly inward near the tip to create a razor-sharp ogee/lancet point
      const cpLeft = polar(cx, cy, rControl, center - half * 0.42);
      const cpRight = polar(cx, cy, rControl, center + half * 0.42);
      if (i === 0) {
        segments.push(`M ${fmt(vLeft.x)} ${fmt(vLeft.y)}`);
      }
      segments.push(`Q ${fmt(cpLeft.x)} ${fmt(cpLeft.y)} ${fmt(tip.x)} ${fmt(tip.y)}`);
      segments.push(`Q ${fmt(cpRight.x)} ${fmt(cpRight.y)} ${fmt(vRight.x)} ${fmt(vRight.y)}`);
    }
    return `${segments.join(' ')} Z`;
  };

  // Primary 12-point sharp lancet crown
  g.appendChild(svgEl('path', { d: buildPointedRete(12, 118, 238, 174, 0), class: 'rete-filigree' }));
  // Secondary interleaved 12-point sharp inner crown (offset by 15 deg)
  g.appendChild(svgEl('path', { d: buildPointedRete(12, 102, 198, 146, 15), class: 'rete-filigree-soft' }));
  // Crisp inner 8-point star filigree
  g.appendChild(svgEl('path', { d: buildPointedRete(8, 86, 166, 122, 22.5), class: 'rete-filigree-soft' }));

  // Tiny diamond finials seated at each of the 12 primary pointed tips
  for (let i = 0; i < 12; i++) {
    const tp = polar(cx, cy, 241, i * 30);
    g.appendChild(svgEl('path', { d: diamondPath(tp.x, tp.y, 2.2, 2.2), class: 'ring-diamond-soft' }));
  }

  // 12 radial spokes from inner collar to rete perimeter
  for (let i = 0; i < 12; i++) {
    const deg = i * 30;
    const p1 = polar(cx, cy, 62, deg);
    const p2 = polar(cx, cy, 254, deg);
    g.appendChild(
      svgEl('line', {
        x1: fmt(p1.x),
        y1: fmt(p1.y),
        x2: fmt(p2.x),
        y2: fmt(p2.y),
        class: i % 3 === 0 ? 'ring-hairline-faint' : 'ring-hairline-ultra',
      }),
    );
  }

  // Sidereal hour-angle micro annotations around r = 232
  const angles = ['00h', '03h', '06h', '09h', '12h', '15h', '18h', '21h'];
  angles.forEach((txt, idx) => {
    const deg = idx * 45;
    const p = polar(cx, cy, 232, deg);
    g.appendChild(
      svgEl(
        'text',
        {
          x: fmt(p.x),
          y: fmt(p.y),
          class: 'rete-micro-label',
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          transform: `rotate(${fmt(deg)} ${fmt(p.x)} ${fmt(p.y)})`,
        },
        txt,
      ),
    );
  });

  // 8 subtle four-point star flares seated at rete intersections
  const flareNodes = [
    [254, 0, 11],
    [254, 90, 9],
    [254, 180, 11],
    [254, 270, 9],
    [178, 45, 7.5],
    [178, 135, 7.5],
    [178, 225, 7.5],
    [178, 315, 7.5],
  ];
  for (const [r, deg, size] of flareNodes) {
    const p = polar(cx, cy, r, deg);
    g.appendChild(
      svgEl('path', {
        d: fourPointStarPath(p.x, p.y, size, size * 0.2),
        class: 'star-node',
      }),
    );
  }

  return g;
}

/**
 * Articulated mechanical clock hands (each rotated around (cx, cy)).
 */
function buildClockHands(cx, cy) {
  const container = svgEl('g', { id: 'layer-clock-hands', class: 'clock-hands-layer' });

  // Hour Hand: Sculpted pierced-lozenge astrolabe needle with crescent counterweight
  const hourHand = svgEl('g', { id: 'hand-hour', class: 'clock-hand clock-hand-hour' });
  hourHand.style.transformOrigin = `${cx}px ${cy}px`;
  hourHand.appendChild(
    svgEl('path', {
      d: [
        `M ${cx} ${cy - 208}`,
        `L ${cx + 7.5} ${cy - 132}`,
        `L ${cx + 3.2} ${cy - 44}`,
        `L ${cx + 4.5} ${cy + 58}`,
        `L ${cx} ${cy + 74}`,
        `L ${cx - 4.5} ${cy + 58}`,
        `L ${cx - 3.2} ${cy - 44}`,
        `L ${cx - 7.5} ${cy - 132}`,
        'Z',
      ].join(' '),
      class: 'hand-primary-fill',
    }),
  );
  // Pierced inner cutout diamond in hour hand
  hourHand.appendChild(
    svgEl('path', {
      d: diamondPath(cx, cy - 132, 3.2, 22),
      fill: 'var(--color-bg-deep)',
      stroke: 'var(--color-accent-pale)',
      'stroke-width': '0.9',
    }),
  );

  // Minute Hand: Slender elongated horological needle with diamond collar
  const minuteHand = svgEl('g', { id: 'hand-minute', class: 'clock-hand clock-hand-minute' });
  minuteHand.style.transformOrigin = `${cx}px ${cy}px`;
  minuteHand.appendChild(
    svgEl('path', {
      d: [
        `M ${cx} ${cy - 304}`,
        `L ${cx + 3.4} ${cy - 196}`,
        `L ${cx + 2.2} ${cy + 72}`,
        `L ${cx} ${cy + 88}`,
        `L ${cx - 2.2} ${cy + 72}`,
        `L ${cx - 3.4} ${cy - 196}`,
        'Z',
      ].join(' '),
      class: 'hand-primary-fill',
    }),
  );
  minuteHand.appendChild(
    svgEl('path', {
      d: diamondPath(cx, cy - 230, 5.2, 11),
      class: 'hand-accent-collar',
    }),
  );
  minuteHand.appendChild(
    svgEl('path', {
      d: diamondPath(cx, cy + 74, 5.2, 10.5),
      fill: 'var(--color-bg-deep)',
      stroke: 'var(--color-ink-sky)',
      'stroke-width': '1.2',
    }),
  );

  // Second Hand: Ultra-fine sweep pointer with sharp diamond finial tail
  const secondHand = svgEl('g', { id: 'hand-second', class: 'clock-hand clock-hand-second' });
  secondHand.style.transformOrigin = `${cx}px ${cy}px`;
  secondHand.appendChild(
    svgEl('line', {
      x1: cx,
      y1: cy + 88,
      x2: cx,
      y2: cy - 322,
      class: 'hand-second-shaft',
    }),
  );
  secondHand.appendChild(
    svgEl('path', {
      d: diamondPath(cx, cy - 280, 3.5, 6.5),
      class: 'hand-second-tip',
    }),
  );
  secondHand.appendChild(
    svgEl('path', {
      d: diamondPath(cx, cy + 84, 3.2, 6.8),
      class: 'hand-second-tip',
    }),
  );

  container.appendChild(hourHand);
  container.appendChild(minuteHand);
  container.appendChild(secondHand);

  return { container, hourHand, minuteHand, secondHand };
}

/**
 * Central luminous observatory emblem at (cx, cy).
 */
function buildCentralCore(cx, cy) {
  const g = svgEl('g', { id: 'layer-central-core', class: 'central-core' });

  // Soft layered glow halo
  g.appendChild(svgEl('circle', { cx, cy, r: 96, fill: 'url(#core-glow-grad)', class: 'core-aura' }));

  // Concentric brass/lavender aperture rings
  g.appendChild(
    svgEl('circle', {
      cx,
      cy,
      r: 52,
      fill: 'var(--color-bg-deep)',
      stroke: 'rgba(201, 184, 239, 0.56)',
      'stroke-width': '1.2',
    }),
  );
  g.appendChild(svgEl('circle', { cx, cy, r: 44, class: 'ring-hairline-faint', 'stroke-dasharray': '2 5' }));
  g.appendChild(svgEl('circle', { cx, cy, r: 34, class: 'ring-stroke-luminous' }));

  // Delicate 8-point compass burst inside core
  g.appendChild(
    svgEl('path', {
      d: eightPointStarPath(cx, cy, 31, 18, 8),
      fill: 'rgba(201, 184, 239, 0.14)',
      stroke: 'rgba(231, 226, 242, 0.52)',
      'stroke-width': '0.8',
    }),
  );

  // Stylized observatory aperture lens (two intersecting arcs + luminous central pupil)
  g.appendChild(
    svgEl('path', {
      d: `M ${cx - 21} ${cy} Q ${cx} ${cy - 16} ${cx + 21} ${cy} Q ${cx} ${cy + 16} ${cx - 21} ${cy} Z`,
      fill: 'rgba(23, 19, 34, 0.9)',
      stroke: 'var(--color-ink-sky)',
      'stroke-width': '1.3',
    }),
  );
  g.appendChild(
    svgEl('circle', {
      cx,
      cy,
      r: 8.5,
      fill: 'rgba(169, 149, 216, 0.28)',
      stroke: 'var(--color-ink-sky)',
      'stroke-width': '1.1',
    }),
  );
  g.appendChild(
    svgEl('path', {
      d: fourPointStarPath(cx, cy, 7.5, 2.2),
      fill: 'var(--color-mist-light)',
    }),
  );

  return g;
}

/**
 * Builds the complete static & independently controllable ASTRAEUM mechanical astrolabe.
 */
export function buildAstrolabe(
  svg,
  ringRegistry,
  { cx = ASTROLABE_CENTER.cx, cy = ASTROLABE_CENTER.cy, crystallineFracture = true, use3DClock = true } = {},
) {
  appendDefs(svg, cx, cy);

  const stage = svgEl('g', { id: 'astrolabe-assembly', class: 'astrolabe-assembly' });

  // 1. Background sweeping arcs (anchored cleanly behind the central 3D clock)
  stage.appendChild(buildSweepingArcs(cx, cy));

  // When the real Build123d 3D GLB clock renders in Three.js, mount a clean interactive core click hotspot
  // inside SVG (pointer-events pass right through WebGL canvas) without duplicating the 2D clock face.
  if (use3DClock) {
    const coreHotspot = svgEl('g', { id: 'layer-central-core', class: 'central-core' });
    coreHotspot.appendChild(
      svgEl('circle', {
        cx,
        cy,
        r: 72,
        fill: 'transparent',
      }),
    );
    stage.appendChild(coreHotspot);
    svg.appendChild(stage);

    return {
      stage,
      clockBody: null,
      cylinderLayers: [],
      cylinderRibs: [],
      core: coreHotspot,
      hands: null,
      fracture: { update() {}, setEnabled() {} },
      setFractureEnabled() {},
      rings: {},
    };
  }

  // Clock body wrapper: isolates 3D cylindrical hover motion strictly to the circular clock
  const clockBody = svgEl('g', { id: 'astrolabe-clock-body', class: 'astrolabe-clock-body' });
  clockBody.style.transformOrigin = `${cx}px ${cy}px`;

  // Helper: wraps an element in a translation depth plane so ring rotations never conflict with Z-extrusion
  const cylinderLayers = [];
  const cylinderRibs = [];
  function mountDepthPlane(id, depth, child) {
    const plane = svgEl('g', { id, class: 'cylinder-depth-plane' });
    plane.appendChild(child);
    clockBody.appendChild(plane);
    cylinderLayers.push({ el: plane, depth });
    return plane;
  }

  const BARREL_BACK_DEPTH = -18;

  // 2A. Outer ambient halo + recessed outer inscription ring (anchored at rear of cylinder drum)
  const outerHalo = buildOuterHaloRing(cx, cy);
  const haloBackdrop = svgEl('g', { id: 'layer-halo-backdrop' });
  haloBackdrop.appendChild(svgEl('circle', { cx, cy, r: 600, fill: 'url(#astrolabe-halo-grad)', class: 'instrument-aura' }));
  haloBackdrop.appendChild(outerHalo);
  mountDepthPlane('depth-outer-halo', BARREL_BACK_DEPTH - 2, haloBackdrop);

  // 2B. Smooth Sleek 3D Cylindrical Barrel Casing (12 seamless fill slices; ONLY 1 clean rear rim line)
  const barrelSliceCount = 12;
  for (let i = 0; i < barrelSliceCount; i++) {
    const t = i / (barrelSliceCount - 1); // 0 = rear cylinder rim (only visible line), 1 = just beneath front bezel
    const depth = BARREL_BACK_DEPTH * (1 - t) - 1.0;
    const isBackCap = i === 0;
    const slice = svgEl('g', { class: 'cylinder-barrel-slice' });
    slice.appendChild(
      svgEl('circle', {
        cx,
        cy,
        r: isBackCap ? 469.5 : 469,
        fill: 'url(#cylinder-barrel-grad)',
        stroke: isBackCap ? 'rgba(225, 214, 248, 0.56)' : 'none',
        'stroke-width': isBackCap ? '1.5' : '0',
      }),
    );
    mountDepthPlane(`depth-barrel-${i}`, depth, slice);
  }

  // 2C. 60 Longitudinal Fluted Cylinder Wall Ribs connecting front bezel (z=0) straight back to the single rear rim
  const ribsGroup = svgEl('g', { id: 'layer-cylinder-ribs', class: 'cylinder-ribs-layer' });
  const ribCount = 60;
  for (let i = 0; i < ribCount; i++) {
    const deg = i * (360 / ribCount);
    const p = polar(cx, cy, 469, deg);
    const rad = ((deg - 90) * Math.PI) / 180;
    const isMajorRib = i % 5 === 0;
    const line = svgEl('line', {
      x1: fmt(p.x),
      y1: fmt(p.y),
      x2: fmt(p.x),
      y2: fmt(p.y),
      class: isMajorRib ? 'cylinder-rib-major' : 'cylinder-rib-minor',
    });
    ribsGroup.appendChild(line);
    cylinderRibs.push({
      el: line,
      bx: p.x,
      by: p.y,
      nx: Math.cos(rad),
      ny: Math.sin(rad),
      frontDepth: 0,
      backDepth: BARREL_BACK_DEPTH,
      baseOpacity: isMajorRib ? 0.58 : 0.28,
    });
  }
  clockBody.appendChild(ribsGroup);

  // 2D. Front cylinder bezel face, dark recessed dial cavity & rim blooms (z = 0 anchor plane)
  const baseBackdrop = svgEl('g', { id: 'layer-astrolabe-backdrop' });
  baseBackdrop.appendChild(svgEl('circle', { cx, cy, r: 468, fill: 'url(#astrolabe-cavity-grad)' }));
  baseBackdrop.appendChild(svgEl('circle', { cx, cy, r: 468, class: 'rim-bloom-wide' }));
  baseBackdrop.appendChild(svgEl('circle', { cx, cy, r: 468, class: 'rim-bloom-tight' }));
  baseBackdrop.appendChild(svgEl('circle', { cx, cy, r: 322, class: 'rim-bloom-inner' }));

  const vernier = buildVernierRing(cx, cy);
  const bezelGroup = svgEl('g', { id: 'layer-bezel-face' });
  bezelGroup.appendChild(baseBackdrop);
  bezelGroup.appendChild(vernier);
  mountDepthPlane('depth-bezel', 0, bezelGroup);

  // 2E. Single crisp recessed inner chamber rim (z = -7 inside r = 322)
  mountDepthPlane(
    'depth-inner-wall-0',
    -7,
    svgEl('circle', {
      cx,
      cy,
      r: 322,
      fill: 'none',
      stroke: 'rgba(10, 7, 18, 0.82)',
      'stroke-width': '3.5',
    }),
  );

  // 3-7. Concentric mechanical rings mounted at compact, realistic watch-case heights
  const glyphRing = buildCelestialGlyphRing(cx, cy);
  mountDepthPlane('depth-celestial-glyphs', -6, glyphRing);

  const innerRete = buildInnerReteRing(cx, cy);
  mountDepthPlane('depth-inner-rete', -2, innerRete);

  const hourDialBuilt = buildFacetedHourDial(cx, cy, crystallineFracture);
  const hourDial = hourDialBuilt.group;
  mountDepthPlane('depth-hour-dial', 2.5, hourDial);

  // Register every broken-glass crystal shard's back-to-front depth & 3D thickness layers
  for (const binding of hourDialBuilt.fracture.depthBindings) {
    cylinderLayers.push(binding);
  }

  // Register every ring with distinct slow mechanical velocities
  ringRegistry.register({
    id: 'outer-halo',
    element: outerHalo,
    radius: 516,
    speedDegPerSec: 0.35,
    direction: 1,
    offsetDeg: -8,
  });
  ringRegistry.register({
    id: 'vernier',
    element: vernier,
    radius: 468,
    speedDegPerSec: 0.6,
    direction: -1,
    offsetDeg: 0,
  });
  ringRegistry.register({
    id: 'hour-dial',
    element: hourDial,
    radius: 414,
    speedDegPerSec: 0,
    direction: 1,
    offsetDeg: 0,
    mode: 'static',
  });
  ringRegistry.register({
    id: 'celestial-glyphs',
    element: glyphRing,
    radius: 308,
    speedDegPerSec: 0.9,
    direction: -1,
    offsetDeg: 15,
  });
  ringRegistry.register({
    id: 'inner-rete',
    element: innerRete,
    radius: 254,
    speedDegPerSec: 1.35,
    direction: 1,
    offsetDeg: 0,
  });

  // 8. Real-time clock hands elevated inside the crystal chamber
  const hands = buildClockHands(cx, cy);
  mountDepthPlane('depth-clock-hands', 7.5, hands.container);

  ringRegistry.register({ id: 'hand-hour', element: hands.hourHand, radius: 208, mode: 'clock' });
  ringRegistry.register({ id: 'hand-minute', element: hands.minuteHand, radius: 304, mode: 'clock' });
  ringRegistry.register({ id: 'hand-second', element: hands.secondHand, radius: 322, mode: 'clock' });

  // 9. Sleek extruded 3D central observatory core mini-cylinder (smooth fill slices, 1 clean rear rim)
  for (let i = 0; i < 5; i++) {
    const coreSliceDepth = 5.5 + i * 1.4;
    const coreBarrelSlice = svgEl('circle', {
      cx,
      cy,
      r: 52,
      fill: 'url(#cylinder-barrel-grad)',
      stroke: i === 0 ? 'rgba(201, 184, 239, 0.42)' : 'none',
      'stroke-width': i === 0 ? '1.1' : '0',
    });
    mountDepthPlane(`depth-core-barrel-${i}`, coreSliceDepth, coreBarrelSlice);
  }

  const core = buildCentralCore(cx, cy);
  mountDepthPlane('depth-central-core', 12.5, core);

  stage.appendChild(clockBody);
  svg.appendChild(stage);

  return {
    stage,
    clockBody,
    cylinderLayers,
    cylinderRibs,
    core,
    hands,
    fracture: hourDialBuilt.fracture,
    setFractureEnabled: hourDialBuilt.setFractureEnabled,
    rings: { outerHalo, vernier, hourDial, glyphRing, innerRete },
  };
}
