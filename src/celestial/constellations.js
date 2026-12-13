import { svgEl, fourPointStarPath, fmt } from './svg-utils.js';

/**
 * Curated stylized star-chart constellations arranged in the dark upper cosmic quadrants
 * so they enrich the background without competing with the main astrolabe.
 */
const CONSTELLATIONS = [
  {
    id: 'cassiopeia',
    name: 'CASSIOPEIA',
    designation: 'CAS · NORTHERN',
    labelOffset: [16, -24],
    stars: [
      [560, 185, 4.2],
      [632, 232, 3.6],
      [705, 198, 4.8],
      [764, 260, 3.4],
      [838, 224, 3.8],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
  {
    id: 'lyra',
    name: 'LYRA',
    designation: 'LYR · VEGA SECTOR',
    labelOffset: [14, -18],
    stars: [
      [1945, 225, 5.8], // Vega
      [2002, 272, 3.3],
      [2056, 255, 3.0],
      [2078, 322, 3.6],
      [2022, 338, 3.4],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 1],
    ],
  },
  {
    id: 'cygnus',
    name: 'CYGNUS',
    designation: 'CYG · MERIDIAN',
    labelOffset: [18, 22],
    stars: [
      [2195, 345, 4.6], // Deneb
      [2162, 412, 3.8], // Sadr
      [2126, 488, 3.3], // Albireo
      [2085, 386, 3.2],
      [2238, 444, 3.2],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [3, 1],
      [1, 4],
    ],
  },
];

export function createConstellationLayer(parentSvg) {
  const layer = svgEl('g', {
    id: 'layer-constellations',
    class: 'constellation-layer',
  });

  const items = CONSTELLATIONS.map((c) => {
    const g = svgEl('g', {
      class: 'constellation-group',
      'data-constellation': c.id,
    });

    // Connecting celestial chart lines
    for (const [a, b] of c.edges) {
      const [x1, y1] = c.stars[a];
      const [x2, y2] = c.stars[b];
      g.appendChild(
        svgEl('line', {
          x1: fmt(x1),
          y1: fmt(y1),
          x2: fmt(x2),
          y2: fmt(y2),
          class: 'constellation-edge',
        }),
      );
    }

    // Star nodes
    for (const [x, y, size] of c.stars) {
      g.appendChild(
        svgEl('circle', {
          cx: fmt(x),
          cy: fmt(y),
          r: fmt(size * 0.55),
          class: 'constellation-star-core',
        }),
      );
      if (size >= 4) {
        g.appendChild(
          svgEl('path', {
            d: fourPointStarPath(x, y, size * 1.9, size * 0.34),
            class: 'constellation-star-flare',
          }),
        );
      }
    }

    // Quiet engraved label (brightens on hover/selection in Milestone 5)
    const [anchorX, anchorY] = c.stars[0];
    const [dx, dy] = c.labelOffset;
    const label = svgEl(
      'text',
      {
        x: fmt(anchorX + dx),
        y: fmt(anchorY + dy),
        class: 'constellation-label',
      },
      c.name,
    );
    g.appendChild(label);

    layer.appendChild(g);
    return { ...c, element: g, label };
  });

  parentSvg.appendChild(layer);

  return {
    element: layer,
    items,
  };
}
