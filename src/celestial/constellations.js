import { svgEl, fourPointStarPath, fmt } from './svg-utils.js';

/**
 * Curated Northern Hemisphere star-chart constellations with authentic J2000 coordinates
 * arranged gracefully across the dark upper cosmic quadrants.
 */
const CONSTELLATIONS = [
  {
    id: 'cassiopeia',
    name: 'CASSIOPEIA',
    alphaStar: 'SCHEDAR',
    coords: 'RA 01h 00m · DEC +60°',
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
    id: 'ursa-minor',
    name: 'URSA MINOR',
    alphaStar: 'POLARIS',
    coords: 'RA 02h 31m · DEC +89°',
    labelOffset: [16, -14],
    stars: [
      [1728, 128, 5.2], // Polaris
      [1768, 168, 3.1],
      [1808, 196, 3.0],
      [1842, 224, 3.2],
      [1878, 214, 3.4],
      [1886, 250, 3.7], // Kochab
      [1846, 258, 3.3],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 3],
    ],
  },
  {
    id: 'lyra',
    name: 'LYRA',
    alphaStar: 'VEGA',
    coords: 'RA 18h 36m · DEC +39°',
    labelOffset: [-8, 136],
    stars: [
      [1935, 338, 5.6], // Vega
      [1986, 382, 3.3],
      [2036, 366, 3.0],
      [2054, 428, 3.6],
      [2002, 444, 3.4],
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
    alphaStar: 'DENEB',
    coords: 'RA 20h 41m · DEC +45°',
    labelOffset: [16, 18],
    stars: [
      [2265, 365, 4.6], // Deneb
      [2232, 430, 3.8], // Sadr
      [2196, 502, 3.3], // Albireo
      [2156, 405, 3.2],
      [2306, 462, 3.2],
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

    // Invisible generous hit area for Milestone 5 click/hover interactivity
    const xs = c.stars.map((s) => s[0]);
    const ys = c.stars.map((s) => s[1]);
    const minX = Math.min(...xs) - 24;
    const minY = Math.min(...ys) - 24;
    const maxX = Math.max(...xs) + 24;
    const maxY = Math.max(...ys) + 24;
    g.appendChild(
      svgEl('rect', {
        x: fmt(minX),
        y: fmt(minY),
        width: fmt(maxX - minX),
        height: fmt(maxY - minY),
        fill: 'transparent',
        class: 'constellation-hit-area',
      }),
    );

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

    // Primary engraved label + J2000 coordinate subtitle (shown in Celestial mode or when selected)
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
    const coordsLabel = svgEl(
      'text',
      {
        x: fmt(anchorX + dx),
        y: fmt(anchorY + dy + 15),
        class: 'constellation-coords',
      },
      `${c.alphaStar} · ${c.coords}`,
    );

    g.appendChild(label);
    g.appendChild(coordsLabel);
    layer.appendChild(g);

    return { ...c, element: g, label, coordsLabel };
  });

  parentSvg.appendChild(layer);

  let activeId = null;

  function select(id) {
    activeId = activeId === id ? null : id;
    for (const item of items) {
      item.element.classList.toggle('is-selected', item.id === activeId);
    }
    return items.find((item) => item.id === activeId) || null;
  }

  return {
    element: layer,
    items,
    select,
    getSelected: () => items.find((item) => item.id === activeId) || null,
  };
}
