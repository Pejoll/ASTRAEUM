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

export function createMoonInstrument(parentSvg, { cx = 415, cy = 345, radius = 78 } = {}) {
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

  // Dark lunar shadow cavity
  discGroup.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: radius,
      fill: 'url(#moon-cavity-grad)',
      stroke: 'rgba(201, 184, 239, 0.34)',
      'stroke-width': '1',
    }),
  );

  // Subtle internal crater-like concentric atmospheric arcs inside the dark side
  discGroup.appendChild(
    svgEl('circle', {
      cx: -6,
      cy: 8,
      r: radius * 0.68,
      fill: 'none',
      stroke: 'rgba(201, 184, 239, 0.08)',
      'stroke-width': '0.9',
    }),
  );

  // Dynamic illuminated lunar crescent/gibbous shape
  const litGroup = svgEl('g', {
    class: 'moon-lit-group',
    transform: 'rotate(-16)',
  });
  const litPath = svgEl('path', {
    id: 'moon-illuminated-path',
    fill: 'url(#moon-lit-grad)',
    d: '',
  });
  litGroup.appendChild(litPath);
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
      litPath.setAttribute('d', buildIlluminatedDiscPath(radius - 1.5, data.fraction));
      phaseLabel.textContent = data.phaseName;
      illumLabel.textContent = `ILLUM ${data.illuminationPercent.toFixed(1)}% · ${data.ageDays.toFixed(1)}D`;
    }
    return data;
  }

  return {
    element: root,
    discElement: discGroup,
    starAccent,
    update,
  };
}
