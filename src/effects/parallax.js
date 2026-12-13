/**
 * Volumetric 3D hover controller for the multi-plane CSS preserve-3d astrolabe rig.
 * Tilts ONLY `#astrolabe-3d-rig` in true 3D perspective so its 7 Z-separated rings, hands,
 * and central core visibly separate in depth, while the entire background stays anchored.
 */
export function createParallaxController({ clockRig }) {
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let simTime = 0;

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

  function update(dt, { enabled = true, strength = 1.0, animationSpeed = 1.0 } = {}) {
    if (animationSpeed > 0) {
      simTime += dt * animationSpeed;
    }

    const effectiveStrength = enabled ? Math.max(0, Math.min(2, strength)) : 0;
    const goalX = targetX * effectiveStrength;
    const goalY = targetY * effectiveStrength;

    // Frame-rate-independent exponential damping for heavy horological inertia
    const smoothing = 1 - Math.exp(-4.2 * dt);
    currentX += (goalX - currentX) * smoothing;
    currentY += (goalY - currentY) * smoothing;

    if (Math.abs(currentX) < 0.0004 && Math.abs(goalX) < 0.0004) currentX = 0;
    if (Math.abs(currentY) < 0.0004 && Math.abs(goalY) < 0.0004) currentY = 0;

    if (clockRig) {
      // Gentle subtle idle 3D float + expressive cursor-driven 3D tilt revealing multi-plane Z depth
      const idleRotY = animationSpeed > 0 ? Math.sin(simTime * 0.22) * 2.4 : 0;
      const idleRotX = animationSpeed > 0 ? Math.cos(simTime * 0.17) * 1.6 : 0;

      const rotY = currentX * 15.5 + idleRotY;
      const rotX = -currentY * 12.5 + idleRotX;

      clockRig.style.transform = `rotateY(${rotY.toFixed(3)}deg) rotateX(${rotX.toFixed(3)}deg)`;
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
