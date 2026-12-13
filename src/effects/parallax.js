/**
 * Multi-layer damped 3D mouse parallax controller.
 * Smoothly interpolates pointer coordinates in [-1, 1] using frame-rate-independent
 * exponential damping and distributes layered depth motion across WebGL, SVG, and mist.
 */
export function createParallaxController({ celestialStage, atmosphereLayer }) {
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;

  function onPointerMove(e) {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    targetX = Math.max(-1, Math.min(1, (e.clientX / w) * 2 - 1));
    targetY = Math.max(-1, Math.min(1, (e.clientY / h) * 2 - 1));
  }

  function onPointerLeave() {
    targetX = 0;
    targetY = 0;
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerleave', onPointerLeave, { passive: true });
  window.addEventListener('blur', onPointerLeave, { passive: true });

  function update(dt, { enabled = true, strength = 1.0 } = {}) {
    const effectiveStrength = enabled ? Math.max(0, Math.min(2, strength)) : 0;
    const goalX = targetX * effectiveStrength;
    const goalY = targetY * effectiveStrength;

    // Frame-rate-independent exponential smoothing (silky at both 30 FPS and 60 FPS)
    const smoothing = 1 - Math.exp(-4.2 * dt);
    currentX += (goalX - currentX) * smoothing;
    currentY += (goalY - currentY) * smoothing;

    // Snap tiny residuals to 0 so idle state settles cleanly
    if (Math.abs(currentX) < 0.0004 && Math.abs(goalX) < 0.0004) currentX = 0;
    if (Math.abs(currentY) < 0.0004 && Math.abs(goalY) < 0.0004) currentY = 0;

    // 1. Midground SVG Celestial Stage: subtle 3D perspective tilt + planar shift
    if (celestialStage) {
      const rotY = currentX * 4.2;
      const rotX = -currentY * 2.8;
      const shiftX = currentX * 11;
      const shiftY = currentY * 7;
      celestialStage.style.transform = `perspective(1800px) translate3d(${shiftX.toFixed(2)}px, ${shiftY.toFixed(2)}px, 0) rotateY(${rotY.toFixed(3)}deg) rotateX(${rotX.toFixed(3)}deg)`;
    }

    // 2. Background atmospheric mist depth counter-shift (scaled slightly to prevent edge exposure)
    if (atmosphereLayer) {
      const mistX = -currentX * 12;
      const mistY = -currentY * 8;
      atmosphereLayer.style.transform = `translate3d(${mistX.toFixed(2)}px, ${mistY.toFixed(2)}px, 0) scale(1.03)`;
    }

    return { x: currentX, y: currentY };
  }

  function destroy() {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('blur', onPointerLeave);
  }

  return {
    update,
    getCurrent: () => ({ x: currentX, y: currentY }),
    destroy,
  };
}
