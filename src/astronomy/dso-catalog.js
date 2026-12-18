/**
 * ASTRAEUM — Offline Deep-Sky Object Catalog (Top 30 Messier & Southern Sky Gems)
 *
 * Authentic J2000.0 coordinates, visual magnitudes, angular sizes, and distances (light-years).
 * Types: 'G' (Galaxy), 'N' (Nebula), 'OC' (Open Cluster), 'GC' (Globular Cluster).
 */

import { j2000StarUnitVector } from './astronomy-core.js';

export const DSO_TYPE_NAMES = Object.freeze({
  G: 'Galaxy',
  N: 'Nebula',
  OC: 'Open Cluster',
  GC: 'Globular Cluster',
});

const RAW_DSOS = [
  ['M31', 'Andromeda Galaxy', 'G', 'And', 10.6847, 41.2687, 3.4, 178, 2537000],
  ['M33', 'Triangulum Galaxy', 'G', 'Tri', 23.4621, 30.6602, 5.7, 73, 2730000],
  ['M42', 'Orion Nebula', 'N', 'Ori', 83.8221, -5.3911, 4.0, 85, 1344],
  ['M45', 'Pleiades', 'OC', 'Tau', 56.75, 24.1167, 1.6, 110, 444],
  ['M1', 'Crab Nebula', 'N', 'Tau', 83.6331, 22.0145, 8.4, 6, 6500],
  ['M44', 'Beehive Cluster', 'OC', 'Cnc', 130.1, 19.6667, 3.7, 95, 577],
  ['M81', "Bode's Galaxy", 'G', 'UMa', 148.8882, 69.0653, 6.9, 27, 11800000],
  ['M51', 'Whirlpool Galaxy', 'G', 'CVn', 202.4696, 47.1952, 8.4, 11, 23500000],
  ['M104', 'Sombrero Galaxy', 'G', 'Vir', 189.9976, -11.6231, 8.0, 9, 31100000],
  ['M13', 'Great Hercules Cluster', 'GC', 'Her', 250.4235, 36.4613, 5.8, 20, 22200],
  ['M5', 'Rose Cluster', 'GC', 'Ser', 229.6384, 2.081, 5.7, 23, 24500],
  ['M4', 'Cat’s Eye Globular', 'GC', 'Sco', 245.8967, -26.5257, 5.6, 26, 7200],
  ['M6', 'Butterfly Cluster', 'OC', 'Sco', 265.0833, -32.2533, 4.2, 25, 1590],
  ['M7', 'Ptolemy Cluster', 'OC', 'Sco', 268.4625, -34.7933, 3.3, 80, 980],
  ['M8', 'Lagoon Nebula', 'N', 'Sgr', 270.9042, -24.3867, 6.0, 90, 4100],
  ['M20', 'Trifid Nebula', 'N', 'Sgr', 270.675, -22.9717, 6.3, 28, 4100],
  ['M17', 'Omega Nebula', 'N', 'Sgr', 275.1958, -16.1767, 6.0, 11, 5500],
  ['M16', 'Eagle Nebula', 'N', 'Ser', 274.7, -13.8067, 6.0, 7, 5700],
  ['M22', 'Sagittarius Cluster', 'GC', 'Sgr', 279.0998, -23.9047, 5.1, 32, 10600],
  ['M57', 'Ring Nebula', 'N', 'Lyr', 283.3962, 33.0292, 8.8, 1.4, 2570],
  ['M27', 'Dumbbell Nebula', 'N', 'Vul', 299.9015, 22.7212, 7.5, 8, 1360],
  ['NGC 869', 'Double Cluster (h Per)', 'OC', 'Per', 34.75, 57.1333, 3.7, 30, 7500],
  ['NGC 3372', 'Carina Nebula', 'N', 'Car', 161.265, -59.8678, 1.0, 120, 8500],
  ['NGC 5139', 'Omega Centauri', 'GC', 'Cen', 201.697, -47.4795, 3.7, 36, 17090],
  ['NGC 5128', 'Centaurus A', 'G', 'Cen', 201.3651, -43.0191, 6.8, 25, 12000000],
  ['NGC 4755', 'Jewel Box Cluster', 'OC', 'Cru', 193.4125, -60.3617, 4.2, 10, 6440],
  ['NGC 104', '47 Tucanae', 'GC', 'Tuc', 6.0236, -72.0813, 4.1, 31, 14500],
  ['LMC', 'Large Magellanic Cloud', 'G', 'Dor', 80.8942, -69.7561, 0.9, 645, 163000],
  ['SMC', 'Small Magellanic Cloud', 'G', 'Tuc', 13.1583, -72.8003, 2.7, 320, 200000],
  ['NGC 2070', 'Tarantula Nebula', 'N', 'Dor', 84.6767, -69.1008, 8.0, 40, 160000],
];

export const DEEP_SKY_OBJECTS = Object.freeze(
  RAW_DSOS.map(([id, name, type, con, ra, dec, mag, sizeArcmin, ly]) => {
    const [ux, uy, uz] = j2000StarUnitVector(ra, dec, 0, 0, 0);
    return Object.freeze({
      id,
      name,
      type,
      typeName: DSO_TYPE_NAMES[type] || 'Deep-Sky Object',
      con,
      ra,
      dec,
      mag,
      sizeArcmin,
      ly,
      ux,
      uy,
      uz,
    });
  }),
);

/**
 * Returns true when a Deep-Sky Object is a prime "Tonight's Best" target:
 * well-placed above horizon extinction (>= 30° altitude) and within binocular/small-scope
 * brightness reach for the active Bortle limiting magnitude.
 */
export function isDsoTonightBest(obj, altDeg, magLimit = 5.5) {
  if (!obj || !Number.isFinite(altDeg)) return false;
  return altDeg >= 30 && obj.mag <= magLimit + 2.5;
}
