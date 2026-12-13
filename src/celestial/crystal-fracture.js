import { svgEl, polar, fmt, fourPointStarPath } from './svg-utils.js';

export const FRACTURED_SECTOR_INDICES = new Set([9, 10, 11]); // IX, X, XI (upper-left arc: 255°..345°)

/**
 * Converts polar offsets [(angleDeg, radius), ...] around (cx, cy) into an SVG polygon path.
 */
function polarPolygonPath(cx, cy, polarPts) {
  return (
    polarPts
      .map(([deg, r], idx) => {
        const p = polar(cx, cy, r, deg);
        return `${idx === 0 ? 'M' : 'L'} ${fmt(p.x)} ${fmt(p.y)}`;
      })
      .join(' ') + ' Z'
  );
}

/**
 * Art-directed suspended crystalline shards shattering cleanly out of sectors IX, X, XI.
 * Each shard specifies its outer crystal silhouette in polar (deg, r), an internal specular
 * catch-facet, fracture crease lines, optional etched numeral, and zero-gravity drift parameters.
 */
const HERO_SHARDS = [
  // --- Sector IX (around 270°, lower-left edge of fracture, breaking away cleanly from VIII) ---
  {
    pts: [[256.5, 332], [264.5, 330], [269, 366], [262.5, 408], [255.5, 405], [258, 368]],
    facet: [[258, 334], [264.5, 332], [267, 364], [260, 366]],
    creases: [[[258, 368], [268, 365]], [[260, 350], [262.5, 406]]],
    bright: true,
    floatAmp: 2.2,
    rotAmp: 0.9,
    phase: 0.3,
  },
  {
    pts: [[266, 331], [279, 335], [283, 376], [276, 412], [265, 409], [270.5, 368]],
    facet: [[267.5, 334], [278, 337], [280.5, 372], [271, 368]],
    creases: [[[271, 368], [276, 410]], [[267, 385], [282, 376]]],
    numeral: { text: 'IX', deg: 273.5, r: 370, tilt: -86 },
    bright: false,
    floatAmp: 3.1,
    rotAmp: 1.4,
    phase: 1.2,
  },
  {
    pts: [[279, 416], [287, 406], [291, 424], [282, 434]],
    facet: [[280, 417], [286.5, 408], [288.5, 421]],
    creases: [],
    bright: true,
    floatAmp: 4.5,
    rotAmp: 2.4,
    phase: 2.1,
  },
  // --- Gap & suspended crystalline bridge between IX and X ---
  {
    pts: [[283.5, 336], [293.5, 326], [296, 358], [287.5, 374]],
    facet: [[285, 337], [293, 328], [294, 354]],
    creases: [[[285, 355], [295, 356]]],
    bright: true,
    floatAmp: 4.2,
    rotAmp: 2.1,
    phase: 0.9,
  },
  {
    pts: [[286, 382], [295.5, 364], [302, 396], [294, 418], [283, 408]],
    facet: [[287.5, 383], [295, 367], [299.5, 394], [292, 402]],
    creases: [[[287, 384], [294, 416]], [[284, 407], [301, 396]]],
    bright: false,
    floatAmp: 3.8,
    rotAmp: 1.9,
    phase: 2.7,
  },
  // --- Sector X (around 300°, most dramatic levitating crystalline dispersion) ---
  {
    pts: [[296.5, 322], [309.5, 330], [312, 366], [303, 378], [298, 352]],
    facet: [[298, 325], [308.5, 332], [310, 362], [302, 354]],
    creases: [[[302, 354], [303, 376]], [[299, 342], [311, 364]]],
    numeral: { text: 'X', deg: 304, r: 350, tilt: -54 },
    bright: false,
    floatAmp: 4.8,
    rotAmp: 2.3,
    phase: 1.8,
  },
  {
    pts: [[303, 386], [314, 374], [322, 404], [312, 424], [300, 412]],
    facet: [[304.5, 387], [313.5, 376], [319, 401], [310, 406]],
    creases: [[[310, 406], [312, 422]], [[301, 411], [314, 375]]],
    bright: true,
    floatAmp: 5.2,
    rotAmp: 2.6,
    phase: 3.4,
  },
  {
    pts: [[295, 428], [305, 420], [310, 442], [299, 449]],
    facet: [[296.5, 429], [304.5, 422], [307.5, 439]],
    creases: [],
    bright: true,
    floatAmp: 6.0,
    rotAmp: 3.1,
    phase: 4.2,
  },
  {
    pts: [[312, 336], [321.5, 324], [325, 354], [317, 368]],
    facet: [[313.5, 336], [321, 326], [323, 351]],
    creases: [[[314, 352], [324, 353]]],
    bright: false,
    floatAmp: 4.4,
    rotAmp: 2.0,
    phase: 5.1,
  },
  // --- Sector XI (around 330°, tapering gracefully back toward intact XII) ---
  {
    pts: [[322, 366], [334, 352], [340, 388], [330, 412], [319, 396]],
    facet: [[323.5, 367], [333.5, 355], [338, 385], [328, 392]],
    creases: [[[328, 392], [330, 410]], [[320, 395], [339, 387]]],
    numeral: { text: 'XI', deg: 329.5, r: 382, tilt: -26 },
    bright: false,
    floatAmp: 3.6,
    rotAmp: 1.7,
    phase: 0.6,
  },
  {
    pts: [[326, 328], [339, 330], [342.5, 358], [334, 349]],
    facet: [[327.5, 330], [338.5, 331.5], [340.5, 354]],
    creases: [],
    bright: true,
    floatAmp: 3.0,
    rotAmp: 1.5,
    phase: 2.4,
  },
  {
    pts: [[334, 414], [344, 392], [346.5, 414], [339, 424]],
    facet: [[335.5, 413], [343.5, 395], [345, 412]],
    creases: [],
    bright: true,
    floatAmp: 2.6,
    rotAmp: 1.2,
    phase: 3.9,
  },
  {
    pts: [[315, 430], [325, 418], [331, 438], [320, 448]],
    facet: [[316.5, 430], [324.5, 420], [328.5, 436]],
    creases: [],
    bright: false,
    floatAmp: 5.5,
    rotAmp: 2.8,
    phase: 1.5,
  },
];

// Delicate micro-splinters drifting weightlessly outward from the shattered crystal arc
const MICRO_SPLINTERS = [
  [252, 426, 7, 15, 0.8],
  [261, 442, 6, 38, 1.4],
  [272, 456, 8, -22, 2.2],
  [280, 314, 6, 18, 0.5],
  [288, 448, 9, 44, 3.1],
  [292, 472, 6.5, -14, 1.9],
  [301, 466, 10, 28, 4.0],
  [306, 308, 7, -36, 2.6],
  [311, 482, 6, 12, 0.7],
  [318, 462, 8.5, 52, 3.5],
  [324, 312, 6, -18, 4.8],
  [331, 452, 7.5, 22, 1.1],
  [341, 438, 5.5, -28, 2.9],
  [348, 326, 5, 16, 3.8],
  [267, 316, 5.5, -42, 5.0],
  [297, 300, 6.5, 34, 1.6],
  // Subtle stray dark-rimmed crystal slivers drifting near the lower-left mist rim
  [214, 492, 11, 24, 2.3],
  [226, 514, 7.5, -19, 3.7],
  [238, 482, 8.5, 41, 0.9],
  [202, 526, 6.5, -35, 4.4],
];

function computeCentroid(cx, cy, polarPts) {
  let sx = 0;
  let sy = 0;
  for (const [deg, r] of polarPts) {
    const p = polar(cx, cy, r, deg);
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / polarPts.length, y: sy / polarPts.length };
}

/**
 * Builds the suspended crystalline fracture shards and floating micro-splinters.
 */
export function createCrystalFractureLayer(cx, cy) {
  const root = svgEl('g', {
    id: 'dial-fracture-shards',
    class: 'crystal-fracture-layer',
  });

  const animatedShards = [];

  for (const spec of HERO_SHARDS) {
    const center = computeCentroid(cx, cy, spec.pts);
    const shardGroup = svgEl('g', { class: 'crystal-shard' });
    shardGroup.style.transformOrigin = `${fmt(center.x)}px ${fmt(center.y)}px`;

    // Main faceted crystal body
    shardGroup.appendChild(
      svgEl('path', {
        d: polarPolygonPath(cx, cy, spec.pts),
        class: spec.bright ? 'crystal-shard-body-bright' : 'crystal-shard-body',
      }),
    );

    // Internal specular catch-plane facet
    if (spec.facet && spec.facet.length >= 3) {
      shardGroup.appendChild(
        svgEl('path', {
          d: polarPolygonPath(cx, cy, spec.facet),
          class: 'crystal-shard-facet',
        }),
      );
    }

    // Crisp internal fracture creases
    for (const [a, b] of spec.creases) {
      const p1 = polar(cx, cy, a[1], a[0]);
      const p2 = polar(cx, cy, b[1], b[0]);
      shardGroup.appendChild(
        svgEl('line', {
          x1: fmt(p1.x),
          y1: fmt(p1.y),
          x2: fmt(p2.x),
          y2: fmt(p2.y),
          class: 'crystal-shard-crease',
        }),
      );
    }

    // Subtly etched Roman numeral fragment on hero shards so clock stays readable
    if (spec.numeral) {
      const np = polar(cx, cy, spec.numeral.r, spec.numeral.deg);
      shardGroup.appendChild(
        svgEl(
          'text',
          {
            x: fmt(np.x),
            y: fmt(np.y),
            class: 'crystal-shard-numeral',
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            transform: `rotate(${fmt(spec.numeral.tilt)} ${fmt(np.x)} ${fmt(np.y)})`,
          },
          spec.numeral.text,
        ),
      );
    }

    root.appendChild(shardGroup);
    animatedShards.push({
      el: shardGroup,
      floatAmp: spec.floatAmp,
      rotAmp: spec.rotAmp,
      phase: spec.phase,
      dirRad: ((spec.pts[0][0] - 90) * Math.PI) / 180,
    });
  }

  // Floating micro-splinters & small specular crystal glints
  for (const [deg, r, size, rot, phase] of MICRO_SPLINTERS) {
    const p = polar(cx, cy, r, deg);
    const g = svgEl('g', { class: 'crystal-splinter' });
    g.style.transformOrigin = `${fmt(p.x)}px ${fmt(p.y)}px`;

    // Sharp asymmetric crystal sliver polygon
    const d = [
      `M ${fmt(p.x)} ${fmt(p.y - size)}`,
      `L ${fmt(p.x + size * 0.55)} ${fmt(p.y + size * 0.15)}`,
      `L ${fmt(p.x - size * 0.15)} ${fmt(p.y + size * 0.78)}`,
      `L ${fmt(p.x - size * 0.48)} ${fmt(p.y - size * 0.12)}`,
      'Z',
    ].join(' ');

    g.appendChild(
      svgEl('path', {
        d,
        class: deg < 245 ? 'crystal-splinter-mist' : 'crystal-splinter-body',
        transform: `rotate(${rot} ${fmt(p.x)} ${fmt(p.y)})`,
      }),
    );

    root.appendChild(g);
    animatedShards.push({
      el: g,
      floatAmp: 3.2 + (size % 3),
      rotAmp: 3.5,
      phase,
      dirRad: ((deg - 90) * Math.PI) / 180,
    });
  }

  // Three delicate starlight fracture glints catching the broken crystal edges
  for (const [deg, r, sz] of [
    [256, 405, 11],
    [301, 386, 13],
    [345, 412, 10],
  ]) {
    const p = polar(cx, cy, r, deg);
    root.appendChild(
      svgEl('circle', {
        cx: fmt(p.x),
        cy: fmt(p.y),
        r: sz * 1.5,
        fill: 'url(#star-flare-grad)',
        opacity: '0.32',
      }),
    );
    root.appendChild(
      svgEl('path', {
        d: fourPointStarPath(p.x, p.y, sz, sz * 0.2),
        class: 'star-node',
      }),
    );
  }

  let simTime = 0;
  let enabled = true;

  return {
    element: root,
    setEnabled(nextEnabled) {
      enabled = Boolean(nextEnabled);
      root.style.display = enabled ? '' : 'none';
    },
    update(dt, speedMultiplier = 1) {
      if (!enabled || speedMultiplier <= 0) return;
      simTime += dt * speedMultiplier;

      for (const s of animatedShards) {
        const wave = Math.sin(simTime * 0.55 + s.phase);
        const crossWave = Math.cos(simTime * 0.38 + s.phase * 1.3);
        const dx = Math.cos(s.dirRad) * wave * s.floatAmp + crossWave * (s.floatAmp * 0.35);
        const dy = Math.sin(s.dirRad) * wave * s.floatAmp - crossWave * (s.floatAmp * 0.35);
        const rot = wave * s.rotAmp;
        s.el.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) rotate(${rot.toFixed(2)}deg)`;
      }
    },
  };
}
