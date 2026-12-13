export const SVG_NS = 'http://www.w3.org/2000/svg';

export function svgEl(tag, attrs = {}, textContent) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) {
      node.setAttribute(k, String(v));
    }
  }
  if (textContent !== undefined) {
    node.textContent = textContent;
  }
  return node;
}

/**
 * Polar to Cartesian where 0 degrees is 12 o'clock (top) and angles increase clockwise.
 */
export function polar(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export function fmt(n) {
  return Number(n.toFixed(2));
}

/**
 * SVG path for a circular arc from startDeg to endDeg (0 = top, clockwise).
 */
export function describeArc(cx, cy, r, startDeg, endDeg, sweep = 1) {
  const start = polar(cx, cy, r, startDeg);
  const end = polar(cx, cy, r, endDeg);
  const span = Math.abs(endDeg - startDeg);
  const largeArc = span > 180 ? 1 : 0;
  return `M ${fmt(start.x)} ${fmt(start.y)} A ${fmt(r)} ${fmt(r)} 0 ${largeArc} ${sweep} ${fmt(end.x)} ${fmt(end.y)}`;
}

/**
 * SVG path for an annular trapezoidal sector (faceted mechanical ring cell).
 */
export function describeRingSector(cx, cy, rInner, rOuter, startDeg, endDeg) {
  const p1 = polar(cx, cy, rOuter, startDeg);
  const p2 = polar(cx, cy, rOuter, endDeg);
  const p3 = polar(cx, cy, rInner, endDeg);
  const p4 = polar(cx, cy, rInner, startDeg);
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;

  return [
    `M ${fmt(p1.x)} ${fmt(p1.y)}`,
    `A ${fmt(rOuter)} ${fmt(rOuter)} 0 ${largeArc} 1 ${fmt(p2.x)} ${fmt(p2.y)}`,
    `L ${fmt(p3.x)} ${fmt(p3.y)}`,
    `A ${fmt(rInner)} ${fmt(rInner)} 0 ${largeArc} 0 ${fmt(p4.x)} ${fmt(p4.y)}`,
    'Z',
  ].join(' ');
}

/**
 * Four-point astronomical star flare path centered at (cx, cy).
 */
export function fourPointStarPath(cx, cy, outerR, innerR = outerR * 0.22) {
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const p = polar(cx, cy, r, i * 45);
    pts.push(`${i === 0 ? 'M' : 'L'} ${fmt(p.x)} ${fmt(p.y)}`);
  }
  return `${pts.join(' ')} Z`;
}

/**
 * Eight-point compass/star highlight path centered at (cx, cy).
 */
export function eightPointStarPath(cx, cy, majorR, minorR, innerR) {
  const pts = [];
  for (let i = 0; i < 16; i++) {
    let r = innerR;
    if (i % 4 === 0) r = majorR;
    else if (i % 2 === 0) r = minorR;
    const p = polar(cx, cy, r, i * 22.5);
    pts.push(`${i === 0 ? 'M' : 'L'} ${fmt(p.x)} ${fmt(p.y)}`);
  }
  return `${pts.join(' ')} Z`;
}

export function diamondPath(cx, cy, rx, ry = rx) {
  return `M ${fmt(cx)} ${fmt(cy - ry)} L ${fmt(cx + rx)} ${fmt(cy)} L ${fmt(cx)} ${fmt(cy + ry)} L ${fmt(cx - rx)} ${fmt(cy)} Z`;
}
