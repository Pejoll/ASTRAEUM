import { svgEl, polar, fmt, eightPointStarPath, fourPointStarPath } from './svg-utils.js';
import { computeLunarState } from '../astronomy/lunar-system.js';
import { makeObserver } from '../astronomy/astronomy-core.js';

/**
 * Computes accurate offline lunar phase (ELP/MPP02 via astronomy-engine) from Julian Date.
 */
export function calculateMoonPhase(julianDate, observerLoc = { lat: 5.647, lon: 100.4877, elevationM: 25 }) {
  const date = new Date((julianDate - 2440587.5) * 86400000);
  const observer = makeObserver(observerLoc);
  return computeLunarState(date, observer, null);
}

/**
 * Generates an SVG path for the illuminated portion of a lunar disc of radius r at (0, 0).
 * Uses exact phase illumination fraction (0 = new, 0.5 = full, 1 = new).
 */
function buildIlluminatedDiscPath(r, fraction, illumination = null) {
  if (fraction < 0.01 || fraction > 0.99 || (illumination !== null && illumination < 0.005)) {
    return '';
  }
  if (Math.abs(fraction - 0.5) < 0.012 || (illumination !== null && illumination > 0.995)) {
    return `M 0 ${fmt(-r)} A ${fmt(r)} ${fmt(r)} 0 1 1 0 ${fmt(r)} A ${fmt(r)} ${fmt(r)} 0 1 1 0 ${fmt(-r)} Z`;
  }

  const waxing = fraction < 0.5;
  // Exact terminator ellipse x-radius from true illuminated fraction k = (1 + cos(i)) / 2 => |cos(i)| = |2k - 1|
  const cosPhase = illumination !== null ? Math.abs(2 * illumination - 1) : Math.abs(Math.cos(fraction * Math.PI * 2));
  const termRx = Math.max(0.4, cosPhase * r);

  // Outer limb sweep: right side for waxing (sweep=1), left side for waning (sweep=0)
  const outerSweep = waxing ? 1 : 0;
  const isGibbous = illumination !== null ? illumination > 0.5 : fraction > 0.25 && fraction < 0.75;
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
    base: ['#f7f4fd', '#dfd6f2', '#b5a6d9', '#7b6ba4'],
    mariaRgb: '60, 48, 98',
    craterRgb: '48, 38, 84',
    limbInner: '#c9b8ef',
    limbOuter: '#a995d8',
  },
  sapphire: {
    base: ['#f4f8fe', '#d2e2f8', '#9bb9e6', '#5b7eb8'],
    mariaRgb: '32, 56, 106',
    craterRgb: '24, 44, 88',
    limbInner: '#bcd0f5',
    limbOuter: '#8baae3',
  },
  obsidian: {
    base: ['#f8f9fb', '#dfe2eb', '#b6bbc9', '#7b8194'],
    mariaRgb: '50, 54, 72',
    craterRgb: '38, 42, 58',
    limbInner: '#d3d7e4',
    limbOuter: '#aeb3c7',
  },
  gilded: {
    base: ['#fdfaf2', '#efe4cf', '#ccb892', '#8f7b58'],
    mariaRgb: '86, 68, 48',
    craterRgb: '68, 52, 36',
    limbInner: '#e3d3b1',
    limbOuter: '#cbb384',
  },
  emerald: {
    base: ['#f2fbf8', '#d2ede4', '#9bc9b9', '#5a8a7a'],
    mariaRgb: '34, 78, 66',
    craterRgb: '24, 62, 52',
    limbInner: '#aee3d1',
    limbOuter: '#74bfa8',
  },
  crimson: {
    base: ['#fcf3f5', '#f0d4da', '#cc99a5', '#8c5664'],
    mariaRgb: '92, 42, 56',
    craterRgb: '72, 30, 42',
    limbInner: '#efb4bf',
    limbOuter: '#d47b8c',
  },
  amber: {
    base: ['#fcf7f0', '#f0dfc9', '#cca982', '#8c6946'],
    mariaRgb: '92, 64, 38',
    craterRgb: '72, 48, 28',
    limbInner: '#f0caa0',
    limbOuter: '#d9a066',
  },
  arctic: {
    base: ['#f2fafd', '#d2ebf5', '#9bc8db', '#58879c'],
    mariaRgb: '34, 72, 92',
    craterRgb: '24, 56, 74',
    limbInner: '#b6e3f2',
    limbOuter: '#7bc4dc',
  },
  rosette: {
    base: ['#fff6fa', '#fae0ec', '#e3b3c9', '#a66f89'],
    mariaRgb: '112, 62, 88',
    craterRgb: '88, 46, 68',
    limbInner: '#ffd0e2',
    limbOuter: '#f2a7c3',
  },
  nightvision: {
    base: ['#d94545', '#ad2828', '#781616', '#420909'],
    mariaRgb: '54, 8, 8',
    craterRgb: '38, 5, 5',
    limbInner: '#d94a4a',
    limbOuter: '#9e1c1c',
  },
};

/**
 * Generates an enhanced offline procedural lunar selenography texture:
 * authentic placement of major basaltic maria (Imbrium, Serenitatis, Tranquillitatis,
 * Crisium, Procellarum, Fecunditatis, Nectaris, Nubium, Humorum), Tycho & Copernicus
 * bright ejecta ray systems, sunlit crater rims, and spherical limb darkening.
 */
function createLunarSurfaceDataUrl(theme = 'violet') {
  const pal = THEME_MOON_PALETTES[theme] || THEME_MOON_PALETTES.violet;
  const size = 320;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2;

  // Spherical illuminated lunar highland base with subtle limb darkening
  const baseGrad = ctx.createRadialGradient(cx + 22, cy - 18, 12, cx, cy, r);
  baseGrad.addColorStop(0, pal.base[0]);
  baseGrad.addColorStop(0.58, pal.base[1]);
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

  // Selenographically placed lunar maria (North up, East right on near-side disc)
  const S = r / 128;
  const maria = [
    // Oceanus Procellarum (broad western expanse)
    [cx - 56 * S, cy - 8 * S, 44 * S, 64 * S, -0.22, 0.25],
    // Mare Imbrium (upper-left circular basin)
    [cx - 32 * S, cy - 42 * S, 44 * S, 38 * S, -0.15, 0.29],
    // Mare Frigoris (far north band)
    [cx - 10 * S, cy - 86 * S, 54 * S, 13 * S, 0.08, 0.22],
    // Mare Serenitatis (upper-right basin)
    [cx + 24 * S, cy - 38 * S, 30 * S, 28 * S, 0.12, 0.28],
    // Mare Tranquillitatis (mid-right)
    [cx + 46 * S, cy - 8 * S, 34 * S, 28 * S, 0.35, 0.30],
    // Mare Crisium (isolated oval near NE limb)
    [cx + 88 * S, cy - 26 * S, 19 * S, 15 * S, -0.12, 0.34],
    // Mare Fecunditatis (east-southeast)
    [cx + 76 * S, cy + 16 * S, 26 * S, 24 * S, 0.25, 0.26],
    // Mare Nectaris
    [cx + 46 * S, cy + 32 * S, 18 * S, 16 * S, 0.1, 0.24],
    // Mare Nubium (south-southwest)
    [cx - 26 * S, cy + 40 * S, 36 * S, 24 * S, -0.25, 0.23],
    // Mare Humorum
    [cx - 64 * S, cy + 44 * S, 20 * S, 18 * S, 0.18, 0.25],
    // Mare Vaporum
    [cx + 4 * S, cy - 12 * S, 18 * S, 14 * S, 0.0, 0.21],
  ];

  for (const [mx, my, rx, ry, rot, alpha] of maria) {
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(rot);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.max(rx, ry));
    g.addColorStop(0, `rgba(${pal.mariaRgb}, ${alpha})`);
    g.addColorStop(0.62, `rgba(${pal.mariaRgb}, ${alpha * 0.6})`);
    g.addColorStop(1, `rgba(${pal.mariaRgb}, 0)`);
    ctx.fillStyle = g;
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Deterministic micro-craters & highlands relief
  let seed = 773192;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < 86; i++) {
    const a = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * (r - 10);
    const x = cx + Math.cos(a) * dist;
    const y = cy + Math.sin(a) * dist;
    const cr = (1.5 + Math.pow(rand(), 2.3) * 11.5) * S;

    // Recessed crater floor shadow
    ctx.fillStyle = `rgba(${pal.craterRgb}, ${0.14 + rand() * 0.18})`;
    ctx.beginPath();
    ctx.arc(x - cr * 0.16, y + cr * 0.12, cr, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit terraced crater rim
    ctx.strokeStyle = `rgba(255, 253, 255, ${0.22 + rand() * 0.26})`;
    ctx.lineWidth = Math.max(0.7, cr * 0.15);
    ctx.beginPath();
    ctx.arc(x, y, cr * 0.96, -Math.PI * 0.68, Math.PI * 0.26);
    ctx.stroke();
  }

  // Iconic Tycho (southern highlands) & Copernicus (western Imbrium) ejecta ray systems
  const drawRayCrater = (rx, ry, radius, rayCount, rayLen, intensity) => {
    ctx.save();
    ctx.translate(rx, ry);
    for (let k = 0; k < rayCount; k++) {
      const ang = (k / rayCount) * Math.PI * 2 + (k % 3) * 0.12;
      const len = rayLen * (0.55 + (k % 5) * 0.12);
      const grad = ctx.createLinearGradient(0, 0, Math.cos(ang) * len, Math.sin(ang) * len);
      grad.addColorStop(0, `rgba(255, 254, 255, ${intensity})`);
      grad.addColorStop(1, 'rgba(255, 254, 255, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6 * S;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
      ctx.stroke();
    }
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 2.2);
    core.addColorStop(0, `rgba(255, 254, 255, ${intensity * 1.4})`);
    core.addColorStop(1, 'rgba(255, 254, 255, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawRayCrater(cx - 12 * S, cy + 74 * S, 6 * S, 9, 68 * S, 0.24); // Tycho
  drawRayCrater(cx - 34 * S, cy - 10 * S, 5 * S, 7, 36 * S, 0.2); // Copernicus

  // Subtle spherical limb darkening edge
  const limb = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r);
  limb.addColorStop(0, 'rgba(0, 0, 0, 0)');
  limb.addColorStop(1, 'rgba(10, 6, 22, 0.28)');
  ctx.fillStyle = limb;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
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

  // Vertical hairline cross-anchors
  root.appendChild(svgEl('line', { x1: 0, y1: -(radius + 54), x2: 0, y2: -(radius + 14), class: 'ring-hairline-faint' }));
  root.appendChild(svgEl('line', { x1: 0, y1: radius + 14, x2: 0, y2: radius + 44, class: 'ring-hairline-faint' }));

  // 24 bezel ticks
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

  // Soft terminator shadow transition gradient along the lit-to-dark boundary
  const termFeather = svgEl('filter', { id: 'moon-term-soft', x: '-10%', y: '-10%', width: '120%', height: '120%' });
  termFeather.appendChild(svgEl('feGaussianBlur', { stdDeviation: '1.1' }));
  defs.appendChild(termFeather);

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

  // Subtle earthshine silhouette on the unlit night side (rotates with real parallactic/bright-limb orientation)
  const earthshineImg = svgEl('image', {
    href: lunarSurfaceHref,
    x: fmt(-(radius - 1)),
    y: fmt(-(radius - 1)),
    width: fmt((radius - 1) * 2),
    height: fmt((radius - 1) * 2),
    opacity: '0.16',
    transform: 'rotate(0)',
  });
  discGroup.appendChild(earthshineImg);

  // Dynamic illuminated textured lunar shape clipped to live phase terminator & true sky orientation
  const litGroup = svgEl('g', {
    class: 'moon-lit-group',
    transform: 'rotate(0)',
  });
  const litSurfaceImg = svgEl('image', {
    href: lunarSurfaceHref,
    x: fmt(-(radius - 1)),
    y: fmt(-(radius - 1)),
    width: fmt((radius - 1) * 2),
    height: fmt((radius - 1) * 2),
    'clip-path': 'url(#moon-lit-clip)',
  });
  const litRimPath = svgEl('path', {
    fill: 'none',
    stroke: 'rgba(244, 240, 255, 0.44)',
    'stroke-width': '1.25',
    d: '',
  });
  litGroup.appendChild(litSurfaceImg);
  litGroup.appendChild(litRimPath);
  discGroup.appendChild(litGroup);

  // Signature 8-point celestial star accent
  const starAccent = svgEl('path', {
    class: 'moon-star-accent',
    d: eightPointStarPath(10, -4, 34, 15, 4.5),
    fill: 'url(#star-flare-grad)',
    opacity: '0.88',
  });
  discGroup.appendChild(starAccent);
  root.appendChild(discGroup);

  // Upper orbital diamond flare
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
    'ILLUM 0.0% · 0.0D',
  );

  root.appendChild(phaseLabel);
  root.appendChild(illumLabel);
  parentSvg.appendChild(root);

  let lastKey = '';

  /**
   * Accepts either a precomputed LunarState from observatoryEngine OR a Julian Date.
   */
  function update(lunarOrJd) {
    const data = typeof lunarOrJd === 'number' ? calculateMoonPhase(lunarOrJd) : lunarOrJd;
    const rotDeg = Number.isFinite(data.svgRotationDeg) ? data.svgRotationDeg : -16;
    const key = `${data.phaseName}-${data.illuminationPercent.toFixed(1)}-${Math.round(rotDeg * 2)}`;

    if (key !== lastKey) {
      lastKey = key;
      const d = buildIlluminatedDiscPath(radius - 1.5, data.fraction, data.illumination);
      litClipPath.setAttribute('d', d);
      litRimPath.setAttribute('d', d);
      const rotStr = `rotate(${rotDeg.toFixed(1)})`;
      litGroup.setAttribute('transform', rotStr);
      earthshineImg.setAttribute('transform', rotStr);
      // Earthshine is strongest during thin crescents and imperceptible near Full Moon
      const earthshineOpacity = Math.max(0.05, 0.22 * (1 - data.illumination));
      earthshineImg.setAttribute('opacity', earthshineOpacity.toFixed(2));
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
