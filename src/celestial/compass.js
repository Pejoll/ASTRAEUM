import { svgEl, polar, fmt, eightPointStarPath, fourPointStarPath } from './svg-utils.js';

/**
 * Right-flank Celestial Compass & Azimuth Rose medallion.
 */
export function createCompassInstrument(parentSvg, { cx = 2225, cy = 675, radius = 64 } = {}) {
  const root = svgEl('g', {
    id: 'instrument-compass',
    class: 'secondary-instrument compass-instrument',
    transform: `translate(${cx}, ${cy})`,
  });

  // Inner 3D-tiltable compass disc centered at (0, 0)
  const discGroup = svgEl('g', { class: 'medallion-disc-3d' });
  discGroup.style.transformOrigin = '0px 0px';

  // Outer dashed azimuth halo
  discGroup.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: radius + 28,
      class: 'ring-hairline-faint',
      'stroke-dasharray': '2 6',
    }),
  );

  // Main compass bezel rings
  discGroup.appendChild(svgEl('circle', { cx: 0, cy: 0, r: radius + 12, class: 'ring-hairline' }));
  discGroup.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: radius,
      fill: 'url(#moon-cavity-grad)',
      stroke: 'rgba(201, 184, 239, 0.36)',
      'stroke-width': '1',
    }),
  );
  discGroup.appendChild(svgEl('circle', { cx: 0, cy: 0, r: radius * 0.56, class: 'ring-hairline-faint' }));

  // Vertical calibration hairlines (anchored outside 3D disc)
  root.appendChild(svgEl('line', { x1: 0, y1: -(radius + 64), x2: 0, y2: -(radius + 14), class: 'ring-hairline-faint' }));
  root.appendChild(svgEl('line', { x1: 0, y1: radius + 14, x2: 0, y2: radius + 46, class: 'ring-hairline-faint' }));

  // 36 azimuth ticks
  for (let i = 0; i < 36; i++) {
    const a = i * 10;
    const isCardinal = i % 9 === 0;
    const isInter = i % 3 === 0;
    const p1 = polar(0, 0, radius + 12, a);
    const p2 = polar(0, 0, radius + (isCardinal ? 22 : isInter ? 18 : 15), a);
    discGroup.appendChild(
      svgEl('line', {
        x1: fmt(p1.x),
        y1: fmt(p1.y),
        x2: fmt(p2.x),
        y2: fmt(p2.y),
        class: isCardinal ? 'tick-major' : 'tick-minor',
      }),
    );
  }

  // Cardinal letters (N / E / S / W)
  const cardinals = [
    ['N', 0],
    ['E', 90],
    ['S', 180],
    ['W', 270],
  ];
  for (const [label, deg] of cardinals) {
    const p = polar(0, 0, radius + 35, deg);
    discGroup.appendChild(
      svgEl(
        'text',
        {
          x: fmt(p.x),
          y: fmt(p.y + 3.5),
          class: 'compass-cardinal',
          'text-anchor': 'middle',
        },
        label,
      ),
    );
  }

  // Rotating compass star-rose inner assembly
  const roseGroup = svgEl('g', {
    id: 'compass-rose-rotor',
    class: 'compass-rose-rotor',
  });
  roseGroup.style.transformOrigin = '0px 0px';

  roseGroup.appendChild(
    svgEl('path', {
      d: eightPointStarPath(0, 0, radius * 0.88, radius * 0.52, radius * 0.14),
      fill: 'rgba(201, 184, 239, 0.16)',
      stroke: 'rgba(231, 226, 242, 0.72)',
      'stroke-width': '0.9',
    }),
  );

  // Fine inner compass needle
  roseGroup.appendChild(
    svgEl('path', {
      d: `M 0 ${fmt(-radius * 0.94)} L 4.5 0 L 0 ${fmt(radius * 0.42)} L -4.5 0 Z`,
      fill: 'rgba(231, 226, 242, 0.88)',
    }),
  );

  roseGroup.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: 10,
      fill: 'var(--color-bg-indigo)',
      stroke: 'rgba(231, 226, 242, 0.75)',
      'stroke-width': '1.1',
    }),
  );
  roseGroup.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: 3.2,
      fill: 'var(--color-ink-sky)',
    }),
  );

  discGroup.appendChild(roseGroup);
  root.appendChild(discGroup);

  // Small star flare on top calibration tick
  root.appendChild(
    svgEl('path', {
      d: fourPointStarPath(0, -(radius + 54), 5.5, 1.3),
      class: 'star-node',
    }),
  );

  // Caption below compass (location-free Greenwich Mean Sidereal Angle)
  const titleLabel = svgEl(
    'text',
    {
      x: 0,
      y: radius + 72,
      class: 'instrument-caption-serif',
      'text-anchor': 'middle',
    },
    'SIDEREAL',
  );
  const valueLabel = svgEl(
    'text',
    {
      x: 0,
      y: radius + 94,
      class: 'instrument-caption-mono',
      'text-anchor': 'middle',
    },
    'GMST 00h 00m · 000.0°',
  );

  root.appendChild(titleLabel);
  root.appendChild(valueLabel);
  parentSvg.appendChild(root);

  let lastText = '';

  function setSidereal(gmstDeg, gmstString) {
    const normalized = ((gmstDeg % 360) + 360) % 360;
    roseGroup.style.transform = `rotate(${normalized.toFixed(2)}deg)`;
    const nextText = `GMST ${gmstString} · ${normalized.toFixed(1).padStart(5, '0')}°`;
    if (nextText !== lastText) {
      valueLabel.textContent = nextText;
      lastText = nextText;
    }
  }

  return {
    element: root,
    discElement: discGroup,
    roseGroup,
    setSidereal,
  };
}
