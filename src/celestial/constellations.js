import { svgEl, fourPointStarPath, fmt } from './svg-utils.js';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

// Default observer location: Kuala Lumpur, Malaysia (configurable via setLocation)
export const DEFAULT_OBSERVER_LOCATION = {
  name: 'KUALA LUMPUR, MY',
  latDeg: 3.139,
  lonDeg: 101.6869,
};

// Panoramic Malaysia sky-chart projection (2560 x 1440 stage: East left -> Meridian -> West right, North top -> South bottom)
const SKY_MERIDIAN_X = 1340;
const SKY_EQUATOR_Y = 495;
const SKY_PX_PER_HA_DEG = 11.4;
const SKY_PX_PER_DEC_DEG = 7.4;

/**
 * 20 iconic real constellations visible across the year from Malaysia (3.14°N, 101.69°E)
 * with authentic J2000 Right Ascension (hours), Declination (degrees), and visual magnitude (mag).
 */
const REAL_CONSTELLATIONS = [
  {
    id: 'orion',
    name: 'ORION',
    alphaStar: 'BETELGEUSE',
    coords: 'RA 05h 55m · DEC +07°',
    stars: [
      { ra: 5.9195, dec: 7.4071, mag: 0.42 },  // 0 Betelgeuse
      { ra: 5.4189, dec: 6.3497, mag: 1.64 },  // 1 Bellatrix
      { ra: 5.5334, dec: -0.2991, mag: 2.23 }, // 2 Mintaka
      { ra: 5.6036, dec: -1.2019, mag: 1.69 }, // 3 Alnilam
      { ra: 5.6793, dec: -1.9426, mag: 1.77 }, // 4 Alnitak
      { ra: 5.7959, dec: -9.6696, mag: 2.09 }, // 5 Saiph
      { ra: 5.2423, dec: -8.2016, mag: 0.13 }, // 6 Rigel
      { ra: 5.5856, dec: 9.9342, mag: 3.33 },  // 7 Meissa
    ],
    edges: [[7, 0], [7, 1], [0, 1], [0, 4], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [5, 6]],
  },
  {
    id: 'canis-major',
    name: 'CANIS MAJOR',
    alphaStar: 'SIRIUS',
    coords: 'RA 06h 45m · DEC −17°',
    stars: [
      { ra: 6.7525, dec: -16.7161, mag: -1.46 }, // 0 Sirius
      { ra: 6.3783, dec: -17.9559, mag: 1.98 },  // 1 Mirzam
      { ra: 7.0633, dec: -15.6333, mag: 4.11 },  // 2 Muliphein
      { ra: 7.1399, dec: -26.3932, mag: 1.84 },  // 3 Wezen
      { ra: 6.9771, dec: -28.9721, mag: 1.50 },  // 4 Adhara
      { ra: 7.4016, dec: -29.3031, mag: 2.45 },  // 5 Aludra
    ],
    edges: [[1, 0], [0, 2], [0, 3], [3, 4], [3, 5]],
  },
  {
    id: 'canis-minor',
    name: 'CANIS MINOR',
    alphaStar: 'PROCYON',
    coords: 'RA 07h 39m · DEC +05°',
    stars: [
      { ra: 7.6550, dec: 5.2250, mag: 0.34 }, // 0 Procyon
      { ra: 7.4525, dec: 8.2893, mag: 2.89 }, // 1 Gomeisa
    ],
    edges: [[0, 1]],
  },
  {
    id: 'taurus',
    name: 'TAURUS',
    alphaStar: 'ALDEBARAN',
    coords: 'RA 04h 35m · DEC +16°',
    stars: [
      { ra: 4.5987, dec: 16.5093, mag: 0.86 }, // 0 Aldebaran
      { ra: 5.4382, dec: 28.6075, mag: 1.65 }, // 1 Elnath
      { ra: 5.6274, dec: 21.1425, mag: 3.00 }, // 2 Zeta Tau
      { ra: 4.4769, dec: 19.1804, mag: 3.53 }, // 3 Ain
      { ra: 4.3299, dec: 15.6276, mag: 3.65 }, // 4 Hyadum I
      { ra: 4.4200, dec: 17.5425, mag: 3.76 }, // 5 Hyadum II
      { ra: 3.7914, dec: 24.1051, mag: 2.87 }, // 6 Alcyone (Pleiades)
    ],
    edges: [[1, 3], [3, 5], [5, 4], [4, 0], [0, 2], [3, 6]],
  },
  {
    id: 'gemini',
    name: 'GEMINI',
    alphaStar: 'POLLUX',
    coords: 'RA 07h 45m · DEC +28°',
    stars: [
      { ra: 7.7553, dec: 28.0262, mag: 1.14 }, // 0 Pollux
      { ra: 7.5767, dec: 31.8883, mag: 1.58 }, // 1 Castor
      { ra: 6.6285, dec: 16.3993, mag: 1.93 }, // 2 Alhena
      { ra: 7.3352, dec: 21.9823, mag: 3.53 }, // 3 Wasat
      { ra: 6.7322, dec: 25.1311, mag: 2.98 }, // 4 Mebsuta
      { ra: 6.3827, dec: 22.5136, mag: 2.88 }, // 5 Tejat
      { ra: 6.2476, dec: 22.5068, mag: 3.31 }, // 6 Propus
    ],
    edges: [[0, 1], [0, 3], [3, 2], [1, 4], [4, 5], [5, 6]],
  },
  {
    id: 'auriga',
    name: 'AURIGA',
    alphaStar: 'CAPELLA',
    coords: 'RA 05h 16m · DEC +46°',
    stars: [
      { ra: 5.2782, dec: 45.9980, mag: 0.08 }, // 0 Capella
      { ra: 5.9921, dec: 44.9474, mag: 1.90 }, // 1 Menkalinan
      { ra: 5.9953, dec: 37.2126, mag: 2.62 }, // 2 Mahasim
      { ra: 5.4382, dec: 28.6075, mag: 1.65 }, // 3 Elnath
      { ra: 4.9499, dec: 33.1661, mag: 2.69 }, // 4 Hassaleh
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]],
  },
  {
    id: 'leo',
    name: 'LEO',
    alphaStar: 'REGULUS',
    coords: 'RA 10h 08m · DEC +12°',
    stars: [
      { ra: 10.1395, dec: 11.9672, mag: 1.35 }, // 0 Regulus
      { ra: 10.1222, dec: 16.7627, mag: 3.52 }, // 1 Eta Leo
      { ra: 10.3329, dec: 19.8415, mag: 2.08 }, // 2 Algieba
      { ra: 10.2782, dec: 23.4173, mag: 3.44 }, // 3 Adhafera
      { ra: 9.8794, dec: 26.0070, mag: 3.88 },  // 4 Rasalas
      { ra: 11.2351, dec: 20.5237, mag: 2.56 }, // 5 Zosma
      { ra: 11.2373, dec: 15.4296, mag: 3.33 }, // 6 Chertan
      { ra: 11.8177, dec: 14.5721, mag: 2.14 }, // 7 Denebola
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 7], [7, 6], [6, 0], [5, 6]],
  },
  {
    id: 'crux',
    name: 'CRUX',
    alphaStar: 'ACRUX',
    coords: 'RA 12h 26m · DEC −63°',
    stars: [
      { ra: 12.4433, dec: -63.0991, mag: 0.76 }, // 0 Acrux
      { ra: 12.7953, dec: -59.6888, mag: 1.25 }, // 1 Mimosa
      { ra: 12.5194, dec: -57.1132, mag: 1.63 }, // 2 Gacrux
      { ra: 12.2524, dec: -58.7489, mag: 2.80 }, // 3 Imai
    ],
    edges: [[0, 2], [1, 3]],
  },
  {
    id: 'carina',
    name: 'CARINA',
    alphaStar: 'CANOPUS',
    coords: 'RA 06h 23m · DEC −53°',
    stars: [
      { ra: 6.3992, dec: -52.6957, mag: -0.74 }, // 0 Canopus
      { ra: 8.3752, dec: -59.5095, mag: 1.86 },  // 1 Avior
      { ra: 9.2848, dec: -59.2752, mag: 2.25 },  // 2 Aspidiske
      { ra: 9.2200, dec: -69.7172, mag: 1.68 },  // 3 Miaplacidus
      { ra: 10.7159, dec: -64.3945, mag: 2.76 }, // 4 Theta Car
    ],
    edges: [[0, 1], [1, 2], [2, 4], [4, 3], [3, 1]],
  },
  {
    id: 'scorpius',
    name: 'SCORPIUS',
    alphaStar: 'ANTARES',
    coords: 'RA 16h 29m · DEC −26°',
    stars: [
      { ra: 16.4901, dec: -26.4320, mag: 0.96 }, // 0 Antares
      { ra: 16.0906, dec: -19.8055, mag: 2.62 }, // 1 Graffias
      { ra: 16.0056, dec: -22.6217, mag: 2.32 }, // 2 Dschubba
      { ra: 15.9809, dec: -26.1141, mag: 2.89 }, // 3 Pi Sco
      { ra: 16.8361, dec: -34.2932, mag: 2.29 }, // 4 Larawag
      { ra: 17.6220, dec: -42.9978, mag: 1.87 }, // 5 Sargas
      { ra: 17.5601, dec: -37.1038, mag: 1.63 }, // 6 Shaula
      { ra: 17.5127, dec: -37.2958, mag: 2.69 }, // 7 Lesath
    ],
    edges: [[1, 2], [2, 3], [2, 0], [0, 4], [4, 5], [5, 6], [6, 7]],
  },
  {
    id: 'cassiopeia',
    name: 'CASSIOPEIA',
    alphaStar: 'SCHEDAR',
    coords: 'RA 00h 40m · DEC +56°',
    stars: [
      { ra: 0.1529, dec: 59.1498, mag: 2.27 }, // 0 Caph
      { ra: 0.6751, dec: 56.5373, mag: 2.23 }, // 1 Schedar
      { ra: 0.9451, dec: 60.7167, mag: 2.47 }, // 2 Gamma Cas
      { ra: 1.4303, dec: 60.2353, mag: 2.68 }, // 3 Ruchbah
      { ra: 1.9066, dec: 63.6701, mag: 3.38 }, // 4 Segin
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  {
    id: 'perseus',
    name: 'PERSEUS',
    alphaStar: 'MIRFAK',
    coords: 'RA 03h 24m · DEC +49°',
    stars: [
      { ra: 3.4054, dec: 49.8612, mag: 1.79 }, // 0 Mirfak
      { ra: 3.1361, dec: 40.9556, mag: 2.12 }, // 1 Algol
      { ra: 3.7153, dec: 47.7875, mag: 3.01 }, // 2 Delta Per
      { ra: 3.9643, dec: 40.0102, mag: 2.89 }, // 3 Epsilon Per
      { ra: 3.9024, dec: 31.8836, mag: 2.85 }, // 4 Zeta Per
      { ra: 3.0799, dec: 53.5064, mag: 2.93 }, // 5 Gamma Per
    ],
    edges: [[5, 0], [0, 1], [0, 2], [2, 3], [3, 4]],
  },
  {
    id: 'cygnus',
    name: 'CYGNUS',
    alphaStar: 'DENEB',
    coords: 'RA 20h 41m · DEC +45°',
    stars: [
      { ra: 20.6905, dec: 45.2803, mag: 1.25 }, // 0 Deneb
      { ra: 20.3705, dec: 40.2567, mag: 2.20 }, // 1 Sadr
      { ra: 19.5120, dec: 27.9597, mag: 3.08 }, // 2 Albireo
      { ra: 20.7702, dec: 33.9703, mag: 2.46 }, // 3 Gienah
      { ra: 19.7496, dec: 45.1308, mag: 2.87 }, // 4 Fawaris
    ],
    edges: [[0, 1], [1, 2], [3, 1], [1, 4]],
  },
  {
    id: 'lyra',
    name: 'LYRA',
    alphaStar: 'VEGA',
    coords: 'RA 18h 36m · DEC +39°',
    stars: [
      { ra: 18.6156, dec: 38.7837, mag: 0.03 }, // 0 Vega
      { ra: 18.7462, dec: 37.6051, mag: 4.34 }, // 1 Zeta Lyr
      { ra: 18.8347, dec: 33.3627, mag: 3.52 }, // 2 Sheliak
      { ra: 18.9824, dec: 32.6896, mag: 3.24 }, // 3 Sulafat
      { ra: 18.9084, dec: 36.8986, mag: 4.30 }, // 4 Delta Lyr
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]],
  },
  {
    id: 'aquila',
    name: 'AQUILA',
    alphaStar: 'ALTAIR',
    coords: 'RA 19h 50m · DEC +09°',
    stars: [
      { ra: 19.8464, dec: 8.8683, mag: 0.76 },  // 0 Altair
      { ra: 19.7710, dec: 10.6133, mag: 2.72 }, // 1 Tarazed
      { ra: 19.9219, dec: 6.4068, mag: 3.71 },  // 2 Alshain
      { ra: 19.4249, dec: 3.1148, mag: 3.36 },  // 3 Delta Aql
      { ra: 19.0902, dec: 13.8635, mag: 2.99 }, // 4 Zeta Aql
      { ra: 19.1039, dec: -4.8826, mag: 3.43 }, // 5 Lambda Aql
    ],
    edges: [[1, 0], [0, 2], [1, 4], [0, 3], [3, 5]],
  },
  {
    id: 'pegasus',
    name: 'PEGASUS',
    alphaStar: 'MARKAB',
    coords: 'RA 23h 04m · DEC +15°',
    stars: [
      { ra: 23.0793, dec: 15.2053, mag: 2.49 }, // 0 Markab
      { ra: 23.0629, dec: 28.0828, mag: 2.42 }, // 1 Scheat
      { ra: 0.2206, dec: 15.1836, mag: 2.83 },  // 2 Algenib
      { ra: 0.1398, dec: 29.0904, mag: 2.06 },  // 3 Alpheratz
      { ra: 21.7364, dec: 9.8750, mag: 2.39 },  // 4 Enif
    ],
    edges: [[0, 1], [1, 3], [3, 2], [2, 0], [0, 4]],
  },
  {
    id: 'aries',
    name: 'ARIES',
    alphaStar: 'HAMAL',
    coords: 'RA 02h 07m · DEC +23°',
    stars: [
      { ra: 2.1196, dec: 23.4624, mag: 2.00 }, // 0 Hamal
      { ra: 1.9107, dec: 20.8080, mag: 2.64 }, // 1 Sheratan
      { ra: 1.8920, dec: 19.2944, mag: 3.88 }, // 2 Mesarthim
      { ra: 2.8331, dec: 27.2605, mag: 3.63 }, // 3 41 Ari
    ],
    edges: [[3, 0], [0, 1], [1, 2]],
  },
  {
    id: 'cetus',
    name: 'CETUS',
    alphaStar: 'MENKAR',
    coords: 'RA 03h 02m · DEC +04°',
    stars: [
      { ra: 3.0380, dec: 4.0897, mag: 2.53 },  // 0 Menkar
      { ra: 2.7219, dec: 3.2367, mag: 3.47 },  // 1 Gamma Cet
      { ra: 2.6580, dec: 0.3286, mag: 4.07 },  // 2 Delta Cet
      { ra: 2.3225, dec: -2.9776, mag: 3.04 }, // 3 Mira
      { ra: 1.8576, dec: -10.335, mag: 3.73 }, // 4 Zeta Cet
      { ra: 0.7265, dec: -17.9866, mag: 2.04 }, // 5 Diphda
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]],
  },
  {
    id: 'ursa-major',
    name: 'URSA MAJOR',
    alphaStar: 'DUBHE',
    coords: 'RA 11h 03m · DEC +62°',
    stars: [
      { ra: 11.0621, dec: 61.7510, mag: 1.79 }, // 0 Dubhe
      { ra: 11.0307, dec: 56.3824, mag: 2.37 }, // 1 Merak
      { ra: 11.8972, dec: 53.6948, mag: 2.44 }, // 2 Phecda
      { ra: 12.2570, dec: 57.0326, mag: 3.31 }, // 3 Megrez
      { ra: 12.9005, dec: 55.9598, mag: 1.77 }, // 4 Alioth
      { ra: 13.3988, dec: 54.9254, mag: 2.27 }, // 5 Mizar
      { ra: 13.7923, dec: 49.3133, mag: 1.86 }, // 6 Alkaid
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]],
  },
  {
    id: 'hydra',
    name: 'HYDRA',
    alphaStar: 'ALPHARD',
    coords: 'RA 09h 27m · DEC −09°',
    stars: [
      { ra: 9.4598, dec: -8.6586, mag: 1.98 }, // 0 Alphard
      { ra: 8.9234, dec: 5.9456, mag: 3.11 },  // 1 Zeta Hya
      { ra: 8.7796, dec: 6.4189, mag: 3.38 },  // 2 Epsilon Hya
      { ra: 8.6279, dec: 5.7038, mag: 4.14 },  // 3 Delta Hya
      { ra: 8.7209, dec: 3.3986, mag: 4.44 },  // 4 Sigma Hya
      { ra: 10.176, dec: -12.354, mag: 3.61 }, // 5 Lambda Hya
    ],
    edges: [[4, 3], [3, 2], [2, 1], [1, 0], [0, 5]],
  },
];

/**
 * Converts J2000 equatorial coordinates (RA hours, Dec deg) to local horizontal coordinates (Alt, Az)
 * plus signed Hour Angle (-180..+180 deg) for an observer at (latDeg, lonDeg).
 */
function equatorialToHorizontal(raHours, decDeg, gmstDeg, latDeg, lonDeg) {
  const lstDeg = ((gmstDeg + lonDeg) % 360 + 360) % 360;
  const haDeg = ((lstDeg - raHours * 15 + 540) % 360) - 180;
  const haRad = haDeg * DEG2RAD;
  const decRad = decDeg * DEG2RAD;
  const latRad = latDeg * DEG2RAD;

  const sinAlt = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
  const altRad = Math.asin(Math.max(-1, Math.min(1, sinAlt)));

  const y = -Math.sin(haRad) * Math.cos(decRad);
  const x = Math.sin(decRad) * Math.cos(latRad) - Math.cos(decRad) * Math.sin(latRad) * Math.cos(haRad);
  const azDeg = ((Math.atan2(y, x) * RAD2DEG) % 360 + 360) % 360;

  return { altDeg: altRad * RAD2DEG, azDeg, haDeg };
}

/**
 * Projects equatorial (haDeg, decDeg) onto the wide 2560 x 1440 Malaysia sky panorama
 * (East rising on the left, meridian overhead, West setting on the right).
 */
function projectToSky(haDeg, decDeg) {
  return {
    x: SKY_MERIDIAN_X + haDeg * SKY_PX_PER_HA_DEG,
    y: SKY_EQUATOR_Y - decDeg * SKY_PX_PER_DEC_DEG,
  };
}

function starVisualSize(mag) {
  return Math.max(2.6, Math.min(5.4, 4.4 - mag * 0.52));
}

export function createConstellationLayer(parentSvg, initialLocation = DEFAULT_OBSERVER_LOCATION) {
  const layer = svgEl('g', {
    id: 'layer-constellations',
    class: 'constellation-layer',
  });

  let observer = { ...DEFAULT_OBSERVER_LOCATION, ...initialLocation };
  let lastGmstDeg = null;
  let activeId = null;

  const items = REAL_CONSTELLATIONS.map((c) => {
    const g = svgEl('g', {
      class: 'constellation-group',
      'data-constellation': c.id,
    });

    const hitRect = svgEl('rect', {
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      fill: 'transparent',
      class: 'constellation-hit-area',
    });
    g.appendChild(hitRect);

    const edgeEls = c.edges.map(() => {
      const line = svgEl('line', { class: 'constellation-edge' });
      g.appendChild(line);
      return line;
    });

    const starEls = c.stars.map((s) => {
      const size = starVisualSize(s.mag);
      const core = svgEl('circle', {
        r: fmt(size * 0.56),
        class: 'constellation-star-core',
      });
      g.appendChild(core);

      let flare = null;
      if (size >= 3.9) {
        flare = svgEl('path', { class: 'constellation-star-flare' });
        g.appendChild(flare);
      }
      return { size, core, flare };
    });

    const label = svgEl('text', { class: 'constellation-label' }, c.name);
    const coordsLabel = svgEl('text', { class: 'constellation-coords' }, `${c.alphaStar} · ${c.coords}`);
    g.appendChild(label);
    g.appendChild(coordsLabel);
    layer.appendChild(g);

    return {
      ...c,
      element: g,
      hitRect,
      edgeEls,
      starEls,
      label,
      coordsLabel,
      visible: false,
      altDeg: 0,
      azDeg: 0,
    };
  });

  parentSvg.appendChild(layer);

  function update(gmstDeg, force = false) {
    if (!force && lastGmstDeg !== null) {
      const delta = Math.abs(((gmstDeg - lastGmstDeg + 540) % 360) - 180);
      if (delta < 0.04) return;
    }
    lastGmstDeg = gmstDeg;

    for (const item of items) {
      let sumX = 0;
      let sumY = 0;
      let sumAlt = 0;
      let maxAlt = -90;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      const projected = item.stars.map((s) => {
        const horiz = equatorialToHorizontal(s.ra, s.dec, gmstDeg, observer.latDeg, observer.lonDeg);
        const pt = projectToSky(horiz.haDeg, s.dec);
        sumX += pt.x;
        sumY += pt.y;
        sumAlt += horiz.altDeg;
        if (horiz.altDeg > maxAlt) maxAlt = horiz.altDeg;
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
        return { ...pt, altDeg: horiz.altDeg, azDeg: horiz.azDeg };
      });

      const n = projected.length;
      const cx = sumX / n;
      const cy = sumY / n;
      const meanAlt = sumAlt / n;
      const primaryHoriz = projected[0];

      // Only show constellations genuinely above Malaysia's horizon & inside the upper sky viewport
      const inSkyBounds = maxX > 90 && minX < 2470 && maxY > 55 && minY < 1090;
      const aboveHorizon = maxAlt > 5 && meanAlt > 1;
      const isVisible = inSkyBounds && aboveHorizon;
      item.visible = isVisible;
      item.altDeg = primaryHoriz.altDeg;
      item.azDeg = primaryHoriz.azDeg;

      if (!isVisible) {
        item.element.style.display = 'none';
        continue;
      }

      item.element.style.display = '';

      // Smooth atmospheric extinction near horizon + gentle dimming if tucked behind the 3D clock
      const horizonFade = Math.max(0, Math.min(1, (meanAlt - 1) / 14));
      const distFromClock = Math.hypot(cx - 1340, cy - 645);
      const clockClearance = distFromClock < 380 ? 0.32 : distFromClock < 480 ? 0.65 : 1.0;
      item.element.style.opacity = fmt(horizonFade * clockClearance);

      // Update generous hit box
      item.hitRect.setAttribute('x', fmt(minX - 24));
      item.hitRect.setAttribute('y', fmt(minY - 24));
      item.hitRect.setAttribute('width', fmt(maxX - minX + 48));
      item.hitRect.setAttribute('height', fmt(maxY - minY + 48));

      // Update chart edges
      for (let i = 0; i < item.edges.length; i++) {
        const [a, b] = item.edges[i];
        const pa = projected[a];
        const pb = projected[b];
        const line = item.edgeEls[i];
        line.setAttribute('x1', fmt(pa.x));
        line.setAttribute('y1', fmt(pa.y));
        line.setAttribute('x2', fmt(pb.x));
        line.setAttribute('y2', fmt(pb.y));
      }

      // Update star cores & 4-point bright star flares
      for (let i = 0; i < item.starEls.length; i++) {
        const pt = projected[i];
        const st = item.starEls[i];
        st.core.setAttribute('cx', fmt(pt.x));
        st.core.setAttribute('cy', fmt(pt.y));
        if (st.flare) {
          st.flare.setAttribute('d', fourPointStarPath(pt.x, pt.y, st.size * 1.95, st.size * 0.34));
        }
      }

      // Choose the star furthest from the central 3D clock (1340, 645) as label anchor so labels sit in open sky
      let labelStar = projected[0];
      let bestClearance = -1;
      for (const pt of projected) {
        if (pt.x < 120 || pt.x > 2440 || pt.y < 85 || pt.y > 1060) continue;
        const dClock = Math.hypot(pt.x - 1340, pt.y - 645);
        if (dClock > bestClearance) {
          bestClearance = dClock;
          labelStar = pt;
        }
      }

      const nearRight = labelStar.x > 2140;
      const lx = nearRight ? labelStar.x - 16 : labelStar.x + 16;
      let ly = Math.max(92, labelStar.y - 12);
      const anchor = nearRight ? 'end' : 'start';

      // Guard top-left title & top-right Sagittarius Sector header from constellation label overlap
      if ((lx > 2020 || (anchor === 'start' && lx > 1920)) && ly < 175) {
        ly = 185;
      }
      if (lx < 520 && ly < 175) {
        ly = 185;
      }

      item.label.setAttribute('x', fmt(lx));
      item.label.setAttribute('y', fmt(ly));
      item.label.setAttribute('text-anchor', anchor);

      item.coordsLabel.setAttribute('x', fmt(lx));
      item.coordsLabel.setAttribute('y', fmt(ly + 15));
      item.coordsLabel.setAttribute('text-anchor', anchor);
      item.coordsLabel.textContent = `${item.alphaStar} · ALT ${Math.round(primaryHoriz.altDeg)}° · AZ ${Math.round(primaryHoriz.azDeg)}°`;
    }
  }

  function setLocation(latDeg, lonDeg, name = 'CUSTOM SKY') {
    observer = {
      name,
      latDeg: Math.max(-90, Math.min(90, Number(latDeg) || DEFAULT_OBSERVER_LOCATION.latDeg)),
      lonDeg: Math.max(-180, Math.min(180, Number(lonDeg) || DEFAULT_OBSERVER_LOCATION.lonDeg)),
    };
    if (lastGmstDeg !== null) {
      update(lastGmstDeg, true);
    }
  }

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
    update,
    setLocation,
    getLocation: () => ({ ...observer }),
    select,
    getSelected: () => items.find((item) => item.id === activeId) || null,
  };
}
