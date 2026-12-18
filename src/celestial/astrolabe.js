import { svgEl, fmt } from './svg-utils.js';

export const ASTROLABE_CENTER = Object.freeze({ cx: 1340, cy: 645 });

function appendDefs(svg) {
  const defs = svgEl('defs');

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

  // Subtle calibration ticks along upper-left segment of the sweeping ecliptic band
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
 * Builds the SVG sweeping ecliptic backdrop, shared medallion gradients, and the
 * central interactive click hotspot aligned with the 3D WebGL tourbillon clock.
 */
export function buildAstrolabe(
  svg,
  { cx = ASTROLABE_CENTER.cx, cy = ASTROLABE_CENTER.cy } = {},
) {
  appendDefs(svg);

  const stage = svgEl('g', { id: 'astrolabe-assembly', class: 'astrolabe-assembly' });
  stage.appendChild(buildSweepingArcs(cx, cy));

  // Interactive core click hotspot aligned with the 3D clock hub (pointer-events pass through WebGL canvas)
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
    core: coreHotspot,
  };
}
