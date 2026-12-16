/**
 * ASTRAEUM — Unified Spherical & Horizon Sky Projection Engine
 *
 * Replaces the latitude-blind equirectangular (HA, Dec) projection with mathematically
 * faithful horizontal projections:
 *   1. 'panorama' (Observatory default): Smooth azimuthal-equidistant horizon panorama
 *      spanning ~210° azimuth across the 2560×1440 upper sky with true curved horizon,
 *      correct zenith altitude, and zero polar distortion.
 *   2. 'dome' (Planetarium mode): Full interactive stereographic all-sky hemisphere
 *      (centered on Zenith or any user-steered (az, alt) view with zoom).
 */

import { DEG2RAD, RAD2DEG, normalizeDeg } from './astronomy-core.js';

export const STAGE_W = 2560;
export const STAGE_H = 1440;

/**
 * Projects topocentric (altDeg, azDeg) into 2560×1440 SVG logical stage coordinates.
 *
 * @param {number} altDeg - Apparent altitude in degrees (-90..+90)
 * @param {number} azDeg  - Azimuth in degrees (0=N, 90=E, 180=S, 270=W)
 * @param {object} view   - { mode: 'panorama'|'dome', centerAzDeg, centerAltDeg, zoom }
 * @returns {{ x: number, y: number, inFront: boolean, aboveHorizon: boolean, distFromCenter: number }}
 */
export function projectHorizontalToStage(altDeg, azDeg, view = {}) {
  const mode = view.mode || 'panorama';
  const centerAz = view.centerAzDeg ?? 180; // Default looking South (East left, West right)
  const zoom = Math.max(0.6, Math.min(3.0, view.zoom ?? 1.0));

  if (mode === 'dome') {
    // Interactive all-sky stereographic projection centered at (centerAz, centerAlt)
    // Default Planetarium view: Zenith-centered all-sky dome (centerAlt = 90) or horizon-steered
    const centerAlt = view.centerAltDeg ?? 90;
    const cx = STAGE_W * 0.5;
    const cy = STAGE_H * 0.5;
    const domeR = 640 * zoom;

    if (centerAlt >= 89.5) {
      const relAzRad = (azDeg - (centerAz - 180)) * DEG2RAD;
      if (view.fullView) {
        // Full-sphere azimuthal-equidistant projection: Zenith at center, Horizon at r = 0.54*domeR, Nadir at 1.08*domeR
        const zenithDistDeg = Math.max(0, Math.min(180, 90 - altDeg));
        const r = domeR * 0.54 * (zenithDistDeg / 90);
        const x = cx - r * Math.sin(relAzRad);
        const y = cy - r * Math.cos(relAzRad);
        return {
          x,
          y,
          inFront: true,
          aboveHorizon: altDeg >= 0,
          distFromCenter: r / domeR,
        };
      }
      // Classic zenith-centered stereographic sky chart (N at top or rotated by centerAz)
      // r = R * tan((90 - alt) / 2), angle measured clockwise from North (or East on left for sky view)
      const zenithDistRad = Math.max(0, 90 - altDeg) * DEG2RAD;
      const r = domeR * Math.tan(Math.min(Math.PI * 0.48, zenithDistRad * 0.5));
      // Sky chart convention looking UP: North up, East LEFT, South down, West RIGHT
      const x = cx - r * Math.sin(relAzRad);
      const y = cy - r * Math.cos(relAzRad);
      return {
        x,
        y,
        inFront: altDeg > -25,
        aboveHorizon: altDeg >= 0,
        distFromCenter: r / domeR,
      };
    }

    // Steerable stereographic camera centered on arbitrary (centerAz, centerAlt)
    const alt1 = centerAlt * DEG2RAD;
    const az1 = centerAz * DEG2RAD;
    const alt2 = altDeg * DEG2RAD;
    const az2 = azDeg * DEG2RAD;
    const dAz = az2 - az1;

    const sinAlt1 = Math.sin(alt1);
    const cosAlt1 = Math.cos(alt1);
    const sinAlt2 = Math.sin(alt2);
    const cosAlt2 = Math.cos(alt2);
    const cosDAz = Math.cos(dAz);

    const cosC = sinAlt1 * sinAlt2 + cosAlt1 * cosAlt2 * cosDAz;
    if (cosC <= -0.85) {
      return { x: -9999, y: -9999, inFront: false, aboveHorizon: altDeg >= 0, distFromCenter: 99 };
    }
    const k = (2 / (1 + cosC)) * (domeR * 0.85);
    // Looking outward from centerAz: left = smaller Az (East when facing South), right = larger Az (West)
    const x = cx + k * cosAlt2 * Math.sin(dAz);
    const y = cy - k * (cosAlt1 * sinAlt2 - sinAlt1 * cosAlt2 * cosDAz);
    return {
      x,
      y,
      inFront: cosC > -0.15,
      aboveHorizon: altDeg >= 0,
      distFromCenter: Math.hypot(x - cx, y - cy) / domeR,
    };
  }

  // 'panorama' mode (Observatory): Wide stereographic-azimuthal horizon dome
  // Maps the entire visible hemisphere cleanly onto the 2560×1440 frame while preserving
  // local shapes (conformal) and anchoring the horizon gracefully above the lower mist!
  const cx = 1340;
  const horizonBaseY = 1045;
  const scale = 780 * zoom;

  // Stereographic projection centered on (centerAz, alt=38°):
  // Conformal (preserves constellation shapes accurately at ALL latitudes!), no polar stretching!
  const alt0 = 38 * DEG2RAD;
  const az0 = centerAz * DEG2RAD;
  const altR = altDeg * DEG2RAD;
  const azR = azDeg * DEG2RAD;
  const dAz = azR - az0;

  const sinA0 = Math.sin(alt0);
  const cosA0 = Math.cos(alt0);
  const sinA = Math.sin(altR);
  const cosA = Math.cos(altR);
  const cosDAz = Math.cos(dAz);

  const cosC = sinA0 * sinA + cosA0 * cosA * cosDAz;
  if (cosC <= -0.75) {
    return { x: -9999, y: -9999, inFront: false, aboveHorizon: altDeg >= 0, distFromCenter: 99 };
  }

  const k = (2 / (1 + cosC)) * scale;
  // Facing centerAz (e.g. South = 180°): smaller Az (East = 90°) is LEFT (-x), larger Az (West = 270°) is RIGHT (+x)
  const x = cx + k * cosA * Math.sin(dAz);
  const yCenter = horizonBaseY - 475; // ~570 (slightly above clock center so upper sky opens up)
  const y = yCenter - k * (cosA0 * sinA - sinA0 * cosA * cosDAz);

  return {
    x,
    y,
    inFront: cosC > -0.05 && x > -240 && x < STAGE_W + 240 && y > -180 && y < STAGE_H + 180,
    aboveHorizon: altDeg >= 0,
    distFromCenter: Math.hypot(x - cx, y - yCenter) / scale,
  };
}

/**
 * Samples a great circle defined by a 3x3 rotation matrix from its native frame to HOR
 * (e.g. eqdToHor for Celestial Equator, eclToHor for Ecliptic, galToHor for Galactic Plane)
 * into segmented SVG polyline arrays (breaking cleanly whenever points jump behind the view).
 */
export function sampleGreatCircle(rot3x3, view, steps = 144, clipHorizon = false) {
  const segments = [];
  let current = [];

  for (let i = 0; i <= steps; i++) {
    const lon = (i / steps) * Math.PI * 2;
    const ux = Math.cos(lon);
    const uy = Math.sin(lon);
    const uz = 0;

    const hx = rot3x3[0][0] * ux + rot3x3[1][0] * uy + rot3x3[2][0] * uz;
    const hy = rot3x3[0][1] * ux + rot3x3[1][1] * uy + rot3x3[2][1] * uz;
    const hz = rot3x3[0][2] * ux + rot3x3[1][2] * uy + rot3x3[2][2] * uz;

    const altDeg = Math.asin(Math.max(-1, Math.min(1, hz))) * RAD2DEG;
    const azDeg = normalizeDeg(Math.atan2(-hy, hx) * RAD2DEG);

    if (clipHorizon && altDeg < -1) {
      if (current.length >= 2) segments.push(current);
      current = [];
      continue;
    }

    const pt = projectHorizontalToStage(altDeg, azDeg, view);
    if (!pt.inFront) {
      if (current.length >= 2) segments.push(current);
      current = [];
      continue;
    }

    if (current.length > 0) {
      const prev = current[current.length - 1];
      if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > 420) {
        if (current.length >= 2) segments.push(current);
        current = [];
      }
    }
    current.push(pt);
  }
  if (current.length >= 2) segments.push(current);
  return segments;
}

/**
 * Samples a constant-altitude circle (e.g., Horizon at alt=0°, or grid rings at 30°, 60°).
 */
export function sampleAltitudeCircle(altDeg, view, steps = 144) {
  const segments = [];
  let current = [];

  for (let i = 0; i <= steps; i++) {
    const azDeg = (i / steps) * 360;
    const pt = projectHorizontalToStage(altDeg, azDeg, view);
    if (!pt.inFront) {
      if (current.length >= 2) segments.push(current);
      current = [];
      continue;
    }
    if (current.length > 0) {
      const prev = current[current.length - 1];
      if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > 420) {
        if (current.length >= 2) segments.push(current);
        current = [];
      }
    }
    current.push(pt);
  }
  if (current.length >= 2) segments.push(current);
  return segments;
}

/**
 * Samples the local meridian (Az = 0° North through Zenith to Az = 180° South).
 */
export function sampleLocalMeridian(view, steps = 96) {
  const segments = [];
  let current = [];

  // Sweep from South horizon (alt=0, az=180) over Zenith (alt=90) to North horizon (alt=0, az=0)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0..1
    const angle = t * 180; // 0=S horizon, 90=Zenith, 180=N horizon
    const altDeg = angle <= 90 ? angle : 180 - angle;
    const azDeg = angle <= 90 ? 180 : 0;
    const pt = projectHorizontalToStage(altDeg, azDeg, view);
    if (!pt.inFront) {
      if (current.length >= 2) segments.push(current);
      current = [];
      continue;
    }
    if (current.length > 0) {
      const prev = current[current.length - 1];
      if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > 420) {
        if (current.length >= 2) segments.push(current);
        current = [];
      }
    }
    current.push(pt);
  }
  if (current.length >= 2) segments.push(current);
  return segments;
}

export function segmentsToSvgPath(segments) {
  let d = '';
  for (const seg of segments) {
    for (let i = 0; i < seg.length; i++) {
      d += `${i === 0 ? 'M' : 'L'}${seg[i].x.toFixed(1)},${seg[i].y.toFixed(1)} `;
    }
  }
  return d.trim();
}
