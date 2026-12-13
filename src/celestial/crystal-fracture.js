import { svgEl, polar, fmt, fourPointStarPath } from './svg-utils.js';

export const FRACTURED_SECTOR_INDICES = new Set([9, 10, 11]); // IX, X, XI (upper-left arc: 255°..345°)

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
 * Irregular, organic broken-glass shards with dramatic size contrast, sharp acute needle tips,
 * concave snapped edges, wide radial dispersion (r=296..478), and real dark-space voids between clusters.
 */
const HERO_SHARDS = [
  // --- Cluster 1 (255°..276°): Snapped jagged lower-left edge breaking cleanly off intact VIII ---
  // Tall jagged snapped chunk retaining curved base near VIII
  {
    pts: [[255.8, 330], [263.5, 333], [260.2, 362], [268.8, 381], [261.5, 412], [255.2, 408], [257.4, 372]],
    facet: [[256.8, 333], [262.8, 335], [259.6, 362], [266.2, 380], [258.5, 372]],
    creases: [[[257.4, 372], [268.5, 381]], [[260.2, 362], [261.5, 410]]],
    bright: true,
    floatAmp: 1.8,
    rotAmp: 0.7,
    phase: 0.2,
  },
  // Razor-thin dagger sliver sheared off inward into the cavity
  {
    pts: [[266.5, 344], [279.5, 365], [274.2, 373], [268.5, 355]],
    facet: [[267.5, 346], [278.5, 365], [274.5, 370]],
    creases: [],
    bright: true,
    floatAmp: 4.8,
    rotAmp: 2.8,
    phase: 1.4,
  },
  // Tilted broken IX fragment drifting outward past the rim
  {
    pts: [[267.5, 386], [279.5, 378], [284.5, 416], [273, 434], [265, 416]],
    facet: [[269, 388], [278.5, 380], [281.5, 412], [272.5, 411]],
    creases: [[[272.5, 411], [273, 432]], [[266, 415], [283.5, 415]]],
    numeral: { text: 'IX', deg: 274.5, r: 403, tilt: -72 },
    bright: false,
    floatAmp: 3.6,
    rotAmp: 1.9,
    phase: 2.1,
  },
  // Long sharp spear-shard blown far outward beyond the vernier track
  {
    pts: [[277, 444], [292.5, 424], [295.5, 431], [281.5, 456]],
    facet: [[278.5, 445], [292, 426], [293.5, 430]],
    creases: [],
    bright: true,
    floatAmp: 6.4,
    rotAmp: 3.4,
    phase: 0.7,
  },

  // --- Wide dramatic void around 285°..294° with only 1 tiny floating triangular chip ---
  {
    pts: [[286.5, 326], [292.8, 314], [293.5, 336]],
    facet: [[288, 326], [292.2, 317], [292.5, 332]],
    creases: [],
    bright: false,
    floatAmp: 5.2,
    rotAmp: 3.2,
    phase: 3.5,
  },

  // --- Cluster 2 (295°..318°): Dramatic shattered X explosion with wild angle & radial scatter ---
  // Large jagged concave crystal slab carrying tilted X
  {
    pts: [[295.5, 344], [309, 332], [313.5, 354], [306.5, 368], [315.5, 388], [303.5, 398], [293.5, 376]],
    facet: [[297, 346], [308, 335], [311.5, 353], [304.5, 367], [296, 373]],
    creases: [[[296, 373], [306.5, 368]], [[306.5, 368], [303.5, 396]]],
    numeral: { text: 'X', deg: 303.8, r: 364, tilt: -38 },
    bright: false,
    floatAmp: 4.6,
    rotAmp: 2.5,
    phase: 1.9,
  },
  // Long dramatic crescent-needle glass shard arcing far outside at r=436..476
  {
    pts: [[298.5, 432], [316.5, 412], [321.5, 421], [306.5, 452], [297, 464]],
    facet: [[299.5, 433], [315.5, 415], [318.5, 421], [305, 446]],
    creases: [[[305, 446], [306.5, 451]]],
    bright: true,
    floatAmp: 6.8,
    rotAmp: 3.6,
    phase: 4.1,
  },
  // Small sharp wedge tumbling inward across the inner ring boundary (r=298..324)
  {
    pts: [[308.5, 298], [316.5, 314], [307, 326], [304.5, 312]],
    facet: [[308.8, 301], [314.8, 314], [307.5, 322]],
    creases: [],
    bright: true,
    floatAmp: 5.6,
    rotAmp: 3.8,
    phase: 2.8,
  },
  // Sharp jagged splinter peeling off the outer side of X
  {
    pts: [[314.5, 396], [324, 384], [328.5, 408], [319, 414]],
    facet: [[316, 396], [323.2, 386], [326, 405]],
    creases: [],
    bright: false,
    floatAmp: 5.0,
    rotAmp: 2.9,
    phase: 5.3,
  },

  // --- Cluster 3 (324°..345°): Snapped XI shard & tapering fracture tail into intact XII ---
  // Asymmetric snapped XI crystal chunk drifted slightly inward
  {
    pts: [[322.5, 336], [336.5, 328], [339.5, 352], [332, 378], [321, 364], [326.5, 350]],
    facet: [[324, 337], [335.5, 330], [337.5, 351], [327.5, 351]],
    creases: [[[327.5, 351], [332, 376]], [[322, 363], [338.5, 352]]],
    numeral: { text: 'XI', deg: 330.5, r: 353, tilt: -14 },
    bright: false,
    floatAmp: 3.4,
    rotAmp: 1.8,
    phase: 0.8,
  },
  // Razor-thin flying shard lifted outward above XI
  {
    pts: [[328.5, 396], [340.5, 382], [344, 390], [331.5, 414]],
    facet: [[329.5, 397], [339.8, 384], [341.8, 389]],
    creases: [],
    bright: true,
    floatAmp: 4.5,
    rotAmp: 2.4,
    phase: 3.1,
  },
  // Snapped triangular heel still clinging near intact XII's edge
  {
    pts: [[340.5, 332], [346.5, 330], [347.2, 368], [343, 354]],
    facet: [[341.5, 333], [346, 331.5], [346.2, 361]],
    creases: [],
    bright: true,
    floatAmp: 1.5,
    rotAmp: 0.6,
    phase: 4.6,
  },
  // Tiny stray shard flung high outside XII-XI gap
  {
    pts: [[336, 424], [344.5, 415], [345.5, 428], [339, 434]],
    facet: [[337, 424], [343.5, 417], [344, 426]],
    creases: [],
    bright: false,
    floatAmp: 4.9,
    rotAmp: 2.7,
    phase: 1.1,
  },
];

// Asymmetric scattered micro-splinters & razor glass needles of varied shapes/sizes
const MICRO_SPLINTERS = [
  // [deg, r, length, width, rotDeg, phase, style]
  [251, 428, 12, 3.2, 22, 0.8, 'light'],
  [258, 448, 6.5, 2.8, -34, 1.5, 'light'],
  [264, 309, 9.5, 2.4, 48, 2.3, 'light'],
  [271, 466, 14, 2.6, -18, 0.4, 'light'],
  [278, 326, 5.5, 3.5, 65, 3.1, 'light'],
  [284, 396, 8, 2.2, -52, 1.9, 'light'],
  [289, 362, 11, 2.4, 16, 4.2, 'light'],
  [288, 468, 7, 3.8, -28, 2.7, 'light'],
  [292, 410, 6, 2.5, 74, 0.9, 'light'],
  [295, 486, 15, 2.8, -12, 3.8, 'light'],
  [302, 314, 8.5, 2.3, 38, 1.2, 'light'],
  [307, 474, 6.5, 3.2, -45, 4.7, 'light'],
  [313, 444, 13, 2.5, 29, 2.0, 'light'],
  [318, 362, 7.5, 2.2, -62, 5.1, 'light'],
  [321, 478, 9, 3.0, 14, 0.6, 'light'],
  [325, 304, 6, 2.4, -33, 3.4, 'light'],
  [333, 456, 10.5, 2.3, 44, 1.7, 'light'],
  [342, 444, 5.5, 2.8, -21, 2.9, 'light'],
  [349, 378, 7, 2.1, 56, 4.4, 'light'],
  [262, 418, 4.8, 2.4, -71, 3.6, 'light'],
  [299, 412, 5.2, 2.0, 11, 1.8, 'light'],
  [321, 324, 5.0, 2.6, -40, 4.9, 'light'],
  // Dramatic dark-etched floating shards in the luminous lower-left mist (echoing reference atmosphere)
  [212, 496, 16, 5.2, 28, 2.3, 'mist'],
  [222, 524, 9.5, 3.6, -24, 3.7, 'mist'],
  [234, 488, 12, 3.4, 52, 0.9, 'mist'],
  [200, 536, 8, 4.0, -42, 4.4, 'mist'],
  [244, 466, 7.5, 2.6, 18, 1.6, 'mist'],
  [218, 556, 6.5, 3.2, -61, 2.8, 'mist'],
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
 * Builds the suspended irregular broken-glass shards and scattered needle splinters.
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

    // Main jagged crystal polygon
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

    // Subtly etched tilted Roman numeral on hero fragments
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

  // Scattered needle splinters & asymmetric glass chips
  for (const [deg, r, len, wid, rot, phase, style] of MICRO_SPLINTERS) {
    const p = polar(cx, cy, r, deg);
    const g = svgEl('g', { class: 'crystal-splinter' });
    g.style.transformOrigin = `${fmt(p.x)}px ${fmt(p.y)}px`;

    // Asymmetric jagged triangle/sliver polygon
    const d = [
      `M ${fmt(p.x)} ${fmt(p.y - len)}`,
      `L ${fmt(p.x + wid)} ${fmt(p.y + len * 0.28)}`,
      `L ${fmt(p.x - wid * 0.35)} ${fmt(p.y + len * 0.65)}`,
      `L ${fmt(p.x - wid * 0.85)} ${fmt(p.y - len * 0.08)}`,
      'Z',
    ].join(' ');

    g.appendChild(
      svgEl('path', {
        d,
        class: style === 'mist' ? 'crystal-splinter-mist' : 'crystal-splinter-body',
        transform: `rotate(${rot} ${fmt(p.x)} ${fmt(p.y)})`,
      }),
    );

    root.appendChild(g);
    animatedShards.push({
      el: g,
      floatAmp: 3.4 + (len % 3.2),
      rotAmp: 4.2,
      phase,
      dirRad: ((deg - 90) * Math.PI) / 180,
    });
  }

  // Asymmetric starlight fracture glints catching sharp glass points
  for (const [deg, r, sz] of [
    [256, 409, 10],
    [295.5, 344, 14],
    [321, 421, 9],
    [346, 331, 11],
  ]) {
    const p = polar(cx, cy, r, deg);
    root.appendChild(
      svgEl('circle', {
        cx: fmt(p.x),
        cy: fmt(p.y),
        r: sz * 1.45,
        fill: 'url(#star-flare-grad)',
        opacity: '0.32',
      }),
    );
    root.appendChild(
      svgEl('path', {
        d: fourPointStarPath(p.x, p.y, sz, sz * 0.18),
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
        const wave = Math.sin(simTime * 0.52 + s.phase);
        const crossWave = Math.cos(simTime * 0.36 + s.phase * 1.37);
        const dx = Math.cos(s.dirRad) * wave * s.floatAmp + crossWave * (s.floatAmp * 0.35);
        const dy = Math.sin(s.dirRad) * wave * s.floatAmp - crossWave * (s.floatAmp * 0.35);
        const rot = wave * s.rotAmp;
        s.el.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) rotate(${rot.toFixed(2)}deg)`;
      }
    },
  };
}
