/**
 * ASTRAEUM — Offline Star & 88-Constellation Catalog Loader
 *
 * Loads local static JSON catalogs compiled from HYG v3.8 (Hipparcos/Yale BSC5)
 * and the 88 official IAU constellations with zero network access.
 * Pre-computes J2000 unit vectors and physically derived B-V spectral RGB colors
 * once at startup so per-frame/per-update sky rotations run in sub-millisecond time.
 */

import { j2000StarUnitVector } from './astronomy-core.js';

/**
 * Converts stellar B-V color index (-0.4 blue O/B .. +2.0 deep red M) to soft,
 * astronomically faithful RGB [0..1] (Ballesteros approximation softened for observatory aesthetics).
 */
export function bvToRgb(bv = 0) {
  const b = Math.max(-0.4, Math.min(2.0, Number(bv) || 0));
  let r = 1;
  let g = 1;
  let bl = 1;

  if (b < 0.0) {
    const t = (b + 0.4) / 0.4;
    r = 0.68 + 0.28 * t;
    g = 0.8 + 0.18 * t;
    bl = 1.0;
  } else if (b < 0.4) {
    const t = b / 0.4;
    r = 0.96 + 0.04 * t;
    g = 0.98;
    bl = 1.0 - 0.06 * t;
  } else if (b < 0.8) {
    const t = (b - 0.4) / 0.4;
    r = 1.0;
    g = 0.98 - 0.08 * t;
    bl = 0.94 - 0.22 * t;
  } else if (b < 1.4) {
    const t = (b - 0.8) / 0.6;
    r = 1.0;
    g = 0.9 - 0.18 * t;
    bl = 0.72 - 0.28 * t;
  } else {
    const t = (b - 1.4) / 0.6;
    r = 1.0;
    g = 0.72 - 0.14 * t;
    bl = 0.44 - 0.14 * t;
  }
  return [r, g, bl];
}

let cachedCatalogPromise = null;

export function loadAstronomicalCatalogs(dtYearsSinceJ2000 = 26.9) {
  if (cachedCatalogPromise) return cachedCatalogPromise;

  cachedCatalogPromise = Promise.all([
    fetch('./assets/data/stars.json').then((r) => {
      if (!r.ok) throw new Error(`Failed to load stars.json (${r.status})`);
      return r.json();
    }),
    fetch('./assets/data/constellations.json').then((r) => {
      if (!r.ok) throw new Error(`Failed to load constellations.json (${r.status})`);
      return r.json();
    }),
  ]).then(([starsJson, constJson]) => {
    const rawStars = starsJson.stars || [];
    const stars = rawStars.map((row) => {
      const [hip, ra, dec, mag, bv, pmra, pmdec, ly, con, name, bf, spect] = row;
      const [ux, uy, uz] = j2000StarUnitVector(ra, dec, pmra, pmdec, dtYearsSinceJ2000);
      const rgb = bvToRgb(bv);
      return {
        hip,
        ra,
        dec,
        mag,
        bv,
        pmra,
        pmdec,
        ly,
        con,
        name: name || '',
        bf: bf || '',
        displayName: name || bf || (hip ? `HIP ${hip}` : `${con} Star`),
        spect: spect || '',
        ux,
        uy,
        uz,
        rgb,
      };
    });

    const constellations = (constJson.constellations || []).map((c) => {
      const [cux, cuy, cuz] = j2000StarUnitVector(c.ra, c.dec, 0, 0, 0);
      const lineVecs = c.lines.map((poly) =>
        poly.map(([raDeg, decDeg]) => {
          const [ux, uy, uz] = j2000StarUnitVector(raDeg, decDeg, 0, 0, 0);
          return { ra: raDeg, dec: decDeg, ux, uy, uz };
        }),
      );
      return {
        ...c,
        ux: cux,
        uy: cuy,
        uz: cuz,
        lineVecs,
      };
    });

    return {
      starsMeta: starsJson.meta,
      constellationsMeta: constJson.meta,
      stars,
      constellations,
    };
  }).catch((err) => {
    cachedCatalogPromise = null;
    throw err;
  });

  return cachedCatalogPromise;
}
