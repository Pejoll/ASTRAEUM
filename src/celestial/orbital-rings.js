/**
 * Registry of independently controllable mechanical rings.
 * Each ring tracks its own angular velocity, direction, offset, opacity, glow, and animation mode.
 */
export function createOrbitalRingRegistry(cx, cy) {
  const rings = new Map();

  function register({
    id,
    element,
    radius,
    speedDegPerSec = 0,
    direction = 1,
    offsetDeg = 0,
    opacity = 1,
    glow = 1,
    mode = 'continuous', // 'continuous' | 'oscillate' | 'clock' | 'static'
    oscillateAmpDeg = 0,
    oscillatePeriodSec = 60,
  }) {
    element.style.transformOrigin = `${cx}px ${cy}px`;
    const ring = {
      id,
      element,
      radius,
      speedDegPerSec,
      direction,
      offsetDeg,
      angleDeg: offsetDeg,
      opacity,
      glow,
      mode,
      oscillateAmpDeg,
      oscillatePeriodSec,
      hovered: false,
    };
    rings.set(id, ring);
    applyTransform(ring);
    return ring;
  }

  function applyTransform(ring) {
    ring.element.style.transform = `rotate(${ring.angleDeg.toFixed(4)}deg)`;
  }

  function setAngle(id, angleDeg) {
    const ring = rings.get(id);
    if (!ring) return;
    ring.angleDeg = angleDeg;
    applyTransform(ring);
  }

  function update(dt, elapsed, speedMultiplier = 1) {
    if (speedMultiplier <= 0) return;

    for (const ring of rings.values()) {
      if (ring.mode === 'continuous' && ring.speedDegPerSec !== 0) {
        ring.angleDeg = (ring.angleDeg + ring.speedDegPerSec * ring.direction * speedMultiplier * dt) % 360;
        applyTransform(ring);
      } else if (ring.mode === 'oscillate' && ring.oscillateAmpDeg > 0) {
        const omega = (Math.PI * 2) / Math.max(ring.oscillatePeriodSec, 1);
        ring.angleDeg = ring.offsetDeg + Math.sin(elapsed * omega * speedMultiplier) * ring.oscillateAmpDeg;
        applyTransform(ring);
      }
    }
  }

  return {
    register,
    setAngle,
    update,
    get: (id) => rings.get(id),
    list: () => Array.from(rings.values()),
  };
}
