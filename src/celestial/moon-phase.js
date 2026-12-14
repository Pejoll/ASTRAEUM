import { svgEl, polar, fmt, eightPointStarPath, fourPointStarPath } from './svg-utils.js';

// Mean synodic month length in days & reference New Moon epoch (2000-01-06 18:14 UTC)
const SYNODIC_MONTH = 29.530588853;
const KNOWN_NEW_MOON_JD = 2451550.259722;

const PHASE_NAMES = [
  'NEW MOON',
  'WAXING CRESCENT',
  'FIRST QUARTER',
  'WAXING GIBBOUS',
  'FULL MOON',
  'WANING GIBBOUS',
  'LAST QUARTER',
  'WANING CRESCENT',
];

/**
 * Analytical synodic approximation of the lunar phase (offline, no external API).
 * Accurate to within ~1-2% illumination; clearly distinct from full JPL ephemeris data.
 */
export function calculateMoonPhase(julianDate) {
  const daysSinceRef = julianDate - KNOWN_NEW_MOON_JD;
  const cycles = daysSinceRef / SYNODIC_MONTH;
  const fraction = ((cycles % 1) + 1) % 1; // 0 = new, 0.5 = full
  const ageDays = fraction * SYNODIC_MONTH;
  const illumination = (1 - Math.cos(fraction * Math.PI * 2)) * 0.5;
  const phaseIndex = Math.floor(((fraction + 1 / 16) % 1) * 8);

  return {
    fraction,
    ageDays,
    illumination,
    illuminationPercent: Math.round(illumination * 1000) / 10,
    phaseName: PHASE_NAMES[phaseIndex],
    isWaxing: fraction < 0.5,
    isApproximation: true,
  };
}

/**
 * Generates an SVG path for the illuminated portion of a lunar disc of radius r at (0, 0).
 */
function buildIlluminatedDiscPath(r, fraction) {
  // Handle near-new and near-full cleanly
  if (fraction < 0.015 || fraction > 0.985) {
    return '';
  }
  if (Math.abs(fraction - 0.5) < 0.015) {
    return `M 0 ${fmt(-r)} A ${fmt(r)} ${fmt(r)} 0 1 1 0 ${fmt(r)} A ${fmt(r)} ${fmt(r)} 0 1 1 0 ${fmt(-r)} Z`;
  }

  const waxing = fraction < 0.5;
  // Terminator ellipse x-radius: r at new/full, 0 at quarters
  const phaseAngle = fraction * Math.PI * 2;
  const termRx = Math.max(0.4, Math.abs(Math.cos(phaseAngle)) * r);

  // Outer limb sweep: right side for waxing (sweep=1), left side for waning (sweep=0)
  const outerSweep = waxing ? 1 : 0;
  // Inner terminator sweep depends on crescent vs gibbous
  const isGibbous = fraction > 0.25 && fraction < 0.75;
  const innerSweep = waxing ? (isGibbous ? 1 : 0) : isGibbous ? 0 : 1;

  return [
    `M 0 ${fmt(-r)}`,
    `A ${fmt(r)} ${fmt(r)} 0 0 ${outerSweep} 0 ${fmt(r)}`,
    `A ${fmt(termRx)} ${fmt(r)} 0 0 ${innerSweep} 0 ${fmt(-r)}`,
    'Z',
  ].join(' ');
}

const THEME_MOON_PALETTES = {
  violet: {
    base: ['#f5f2fc', '#dcd3f0', '#b4a5d6', '#7e6fa6'],
    mariaRgb: '68, 56, 108',
    craterRgb: '54, 42, 92',
    limbInner: '#c9b8ef',
    limbOuter: '#a995d8',
  },
  sapphire: {
    base: ['#f2f6fd', '#cfe0f7', '#9ab8e6', '#5e81ba'],
    mariaRgb: '36, 62, 112',
    craterRgb: '26, 48, 92',
    limbInner: '#bcd0f5',
    limbOuter: '#8baae3',
  },
  obsidian: {
    base: ['#f6f7fa', '#dcdfe8', '#b4b9c9', '#7d8396'],
    mariaRgb: '56, 60, 78',
    craterRgb: '42, 46, 62',
    limbInner: '#d3d7e4',
    limbOuter: '#aeb3c7',
  },
  gilded: {
    base: ['#fcf8f0', '#ede2cc', '#cbb791', '#917d5b'],
    mariaRgb: '92, 74, 52',
    craterRgb: '72, 56, 40',
    limbInner: '#e3d3b1',
    limbOuter: '#cbb384',
  },
};

/**
 * Generates an offline procedural lunar surface texture (highlands, volcanic maria,
 * micro-craters with sunlit rims, and soft spherical limb shading) as a PNG data URL.
 */
function createLunarSurfaceDataUrl(theme = 'violet') {
  const pal = THEME_MOON_PALETTES[theme] || THEME_MOON_PALETTES.violet;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2;

  // Spherical illuminated lunar highland base
  const baseGrad = ctx.createRadialGradient(cx + 28, cy - 22, 10, cx, cy, r);
  baseGrad.addColorStop(0, pal.base[0]);
  baseGrad.addColorStop(0.55, pal.base[1]);
  baseGrad.addColorStop(0.86, pal.base[2]);
  baseGrad.addColorStop(1, pal.base[3]);
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Organic lunar maria (darker basaltic plains: Imbrium, Serenitatis, Tranquillitatis, Crisium)
  const maria = [
    [cx - 32, cy - 36, 46, 36, -0.3, 0.24],
    [cx + 18, cy - 24, 34, 28, 0.2, 0.22],
    [cx + 38, cy + 8, 38, 30, 0.4, 0.26],
    [cx + 68, cy - 18, 20, 16, -0.1, 0.28],
    [cx - 48, cy + 16, 42, 34, 0.5, 0.2],
    [cx + 12, cy + 44, 30, 22, -0.4, 0.18],
    [cx + 56, cy + 36, 22, 18, 0.2, 0.22],
  ];
  for (const [mx, my, rx, ry, rot, alpha] of maria) {
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(rot);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.max(rx, ry));
    g.addColorStop(0, `rgba(${pal.mariaRgb}, ${alpha})`);
    g.addColorStop(0.65, `rgba(${pal.mariaRgb}, ${alpha * 0.55})`);
    g.addColorStop(1, `rgba(${pal.mariaRgb}, 0)`);
    ctx.fillStyle = g;
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Deterministic seeded micro-craters with sunlit rims & recessed shadow bowls
  let seed = 773192;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < 64; i++) {
    const a = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * (r - 10);
    const x = cx + Math.cos(a) * dist;
    const y = cy + Math.sin(a) * dist;
    const cr = 1.6 + Math.pow(rand(), 2.2) * 11.5;

    // Shadowed bowl
    ctx.fillStyle = `rgba(${pal.craterRgb}, ${0.14 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.arc(x - cr * 0.14, y + cr * 0.12, cr, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit crater rim highlight
    ctx.strokeStyle = `rgba(255, 252, 255, ${0.22 + rand() * 0.22})`;
    ctx.lineWidth = Math.max(0.7, cr * 0.14);
    ctx.beginPath();
    ctx.arc(x, y, cr * 0.96, -Math.PI * 0.65, Math.PI * 0.25);
    ctx.stroke();
  }

  // Soft Tycho-style bright ejecta rays near lower highland
  const rayGrad = ctx.createRadialGradient(cx + 14, cy + 62, 1, cx + 14, cy + 62, 42);
  rayGrad.addColorStop(0, 'rgba(255, 252, 255, 0.32)');
  rayGrad.addColorStop(1, 'rgba(255, 252, 255, 0)');
  ctx.fillStyle = rayGrad;
  ctx.beginPath();
  ctx.arc(cx + 14, cy + 62, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return canvas.toDataURL('image/png');
}

export function createMoonInstrument(parentSvg, { cx = 415, cy = 345, radius = 78, theme = 'violet' } = {}) {
  const root = svgEl('g', {
    id: 'instrument-moon',
    class: 'secondary-instrument moon-instrument',
    transform: `translate(${cx}, ${cy})`,
  });

  // Inner 3D-tiltable medallion assembly centered at (0, 0) so captions stay crisp and anchored
  const discGroup = svgEl('g', { class: 'medallion-disc-3d' });
  discGroup.style.transformOrigin = '0px 0px';

  // Outer calibration rings
  discGroup.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: radius + 24,
      class: 'ring-hairline-faint',
      'stroke-dasharray': '2 7',
    }),
  );
  discGroup.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: radius + 12,
      class: 'ring-hairline',
    }),
  );
  discGroup.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: radius + 4,
      class: 'ring-hairline-faint',
    }),
  );

  // Vertical & horizontal hairline cross-anchors (fixed outside 3D disc)
  root.appendChild(svgEl('line', { x1: 0, y1: -(radius + 54), x2: 0, y2: -(radius + 14), class: 'ring-hairline-faint' }));
  root.appendChild(svgEl('line', { x1: 0, y1: radius + 14, x2: 0, y2: radius + 44, class: 'ring-hairline-faint' }));

  // 24 subtle degree ticks on bezel
  for (let i = 0; i < 24; i++) {
    const a = i * 15;
    const isMajor = i % 6 === 0;
    const p1 = polar(0, 0, radius + 12, a);
    const p2 = polar(0, 0, radius + (isMajor ? 20 : 16), a);
    discGroup.appendChild(
      svgEl('line', {
        x1: fmt(p1.x),
        y1: fmt(p1.y),
        x2: fmt(p2.x),
        y2: fmt(p2.y),
        class: isMajor ? 'tick-major' : 'tick-minor',
      }),
    );
  }

  // Soft atmospheric outer lunar limb glow behind the medallion
  const defs = svgEl('defs');
  const limbGlowGrad = svgEl('radialGradient', { id: 'moon-limb-glow', cx: '54%', cy: '48%', r: '56%' });
  const initPal = THEME_MOON_PALETTES[theme] || THEME_MOON_PALETTES.violet;
  const limbStop0 = svgEl('stop', { offset: '55%', 'stop-color': initPal.limbInner, 'stop-opacity': '0.24' });
  const limbStop1 = svgEl('stop', { offset: '82%', 'stop-color': initPal.limbOuter, 'stop-opacity': '0.09' });
  const limbStop2 = svgEl('stop', { offset: '100%', 'stop-color': initPal.limbOuter, 'stop-opacity': '0' });
  limbGlowGrad.appendChild(limbStop0);
  limbGlowGrad.appendChild(limbStop1);
  limbGlowGrad.appendChild(limbStop2);
  defs.appendChild(limbGlowGrad);

  const litClip = svgEl('clipPath', { id: 'moon-lit-clip' });
  const litClipPath = svgEl('path', { id: 'moon-illuminated-path', d: '' });
  litClip.appendChild(litClipPath);
  defs.appendChild(litClip);
  root.appendChild(defs);

  let currentTheme = theme;
  const lunarSurfaceHref = createLunarSurfaceDataUrl(currentTheme);

  discGroup.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: radius + 28,
      fill: 'url(#moon-limb-glow)',
    }),
  );

  // Dark lunar shadow cavity
  discGroup.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: radius,
      fill: 'url(#moon-cavity-grad)',
      stroke: 'rgba(201, 184, 239, 0.38)',
      'stroke-width': '1.1',
    }),
  );

  // Subtle earthshine lunar surface silhouette on the unlit night side
  const earthshineImg = svgEl('image', {
    href: lunarSurfaceHref,
    x: fmt(-(radius - 1)),
    y: fmt(-(radius - 1)),
    width: fmt((radius - 1) * 2),
    height: fmt((radius - 1) * 2),
    opacity: '0.13',
    transform: 'rotate(-16)',
  });
  discGroup.appendChild(earthshineImg);

  // Dynamic illuminated textured lunar crescent/gibbous shape clipped to live phase terminator
  const litGroup = svgEl('g', {
    class: 'moon-lit-group',
    transform: 'rotate(-16)',
  });
  const litSurfaceImg = svgEl('image', {
    href: lunarSurfaceHref,
    x: fmt(-(radius - 1)),
    y: fmt(-(radius - 1)),
    width: fmt((radius - 1) * 2),
    height: fmt((radius - 1) * 2),
    'clip-path': 'url(#moon-lit-clip)',
  });
  // Soft inner sunlit rim highlight along the active lunar phase
  const litRimPath = svgEl('path', {
    fill: 'none',
    stroke: 'rgba(244, 240, 255, 0.42)',
    'stroke-width': '1.2',
    d: '',
  });
  litGroup.appendChild(litSurfaceImg);
  litGroup.appendChild(litRimPath);
  discGroup.appendChild(litGroup);

  // Signature 8-point celestial star accent near the lunar terminator
  const starAccent = svgEl('path', {
    class: 'moon-star-accent',
    d: eightPointStarPath(10, -4, 34, 15, 4.5),
    fill: 'url(#star-flare-grad)',
    opacity: '0.88',
  });
  discGroup.appendChild(starAccent);
  root.appendChild(discGroup);

  // Tiny upper orbital diamond flare
  root.appendChild(
    svgEl('path', {
      d: fourPointStarPath(0, -(radius + 36), 6, 1.4),
      class: 'star-node',
    }),
  );

  // Labels below the medallion
  const phaseLabel = svgEl(
    'text',
    {
      x: 0,
      y: radius + 68,
      class: 'instrument-caption-serif',
      'text-anchor': 'middle',
    },
    'WAXING CRESCENT',
  );
  const illumLabel = svgEl(
    'text',
    {
      x: 0,
      y: radius + 90,
      class: 'instrument-caption-mono',
      'text-anchor': 'middle',
    },
    'ILLUM 0.0% · DAY 0.0',
  );

  root.appendChild(phaseLabel);
  root.appendChild(illumLabel);
  parentSvg.appendChild(root);

  let lastKey = '';

  function update(julianDate) {
    const data = calculateMoonPhase(julianDate);
    const key = `${data.phaseName}-${data.illuminationPercent.toFixed(1)}`;
    if (key !== lastKey) {
      lastKey = key;
      const d = buildIlluminatedDiscPath(radius - 1.5, data.fraction);
      litClipPath.setAttribute('d', d);
      litRimPath.setAttribute('d', d);
      phaseLabel.textContent = data.phaseName;
      illumLabel.textContent = `ILLUM ${data.illuminationPercent.toFixed(1)}% · ${data.ageDays.toFixed(1)}D`;
    }
    return data;
  }

  function setTheme(nextTheme) {
    if (nextTheme === currentTheme) return;
    currentTheme = nextTheme;
    const pal = THEME_MOON_PALETTES[currentTheme] || THEME_MOON_PALETTES.violet;
    const nextHref = createLunarSurfaceDataUrl(currentTheme);
    earthshineImg.setAttribute('href', nextHref);
    litSurfaceImg.setAttribute('href', nextHref);
    limbStop0.setAttribute('stop-color', pal.limbInner);
    limbStop1.setAttribute('stop-color', pal.limbOuter);
    limbStop2.setAttribute('stop-color', pal.limbOuter);
  }

  return {
    element: root,
    discElement: discGroup,
    starAccent,
    update,
    setTheme,
  };
}
