/**
 * Cylindrical 3D clock hover parallax controller.
 * Tilts ONLY `#astrolabe-clock-body` while extruding its 16 seamless cylindrical barrel slices,
 * 60 longitudinal fluted side-wall ribs (connecting front bezel to rear cylinder rim), recessed
 * inner chamber wall, multi-depth 3D crystal shards, elevated clock hands, and extruded central hub—
 * leaving the entire background sky, mist, arcs, constellations, and side medallions untouched.
 */
export function createParallaxController({ clockElement, cylinderLayers = [], cylinderRibs = [] }) {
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

    // Frame-rate-independent exponential smoothing (heavy machined horological inertia)
    const smoothing = 1 - Math.exp(-4.4 * dt);
    currentX += (goalX - currentX) * smoothing;
    currentY += (goalY - currentY) * smoothing;

    if (Math.abs(currentX) < 0.0004 && Math.abs(goalX) < 0.0004) currentX = 0;
    if (Math.abs(currentY) < 0.0004 && Math.abs(goalY) < 0.0004) currentY = 0;

    // 1. Foreshorten the clock face cleanly into a 3D ellipse toward the cursor
    if (clockElement) {
      const rotY = currentX * 10.5;
      const rotX = -currentY * 8.0;
      const shiftX = currentX * 6;
      const shiftY = currentY * 4;
      clockElement.style.transform = `perspective(1450px) translate3d(${shiftX.toFixed(2)}px, ${shiftY.toFixed(2)}px, 0) rotateY(${rotY.toFixed(3)}deg) rotateX(${rotX.toFixed(3)}deg)`;
    }

    // 2. Extrude every cylindrical casing slice, internal chamber ring, 3D crystal shard & domed hub
    const scaleX = 1.25;
    const scaleY = 1.15;
    for (let i = 0; i < cylinderLayers.length; i++) {
      const layer = cylinderLayers[i];
      const dx = currentX * layer.depth * scaleX;
      const dy = currentY * layer.depth * scaleY;
      layer.el.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`;
    }

    // 3. Stretch the 60 longitudinal watch-case flutes straight from front rim (z=0) to back rim (z=-44)
    const mag = Math.hypot(currentX, currentY);
    const dirX = mag > 0.001 ? -currentX / mag : 0;
    const dirY = mag > 0.001 ? -currentY / mag : 0;
    for (let i = 0; i < cylinderRibs.length; i++) {
      const rib = cylinderRibs[i];
      const backDx = currentX * rib.backDepth * scaleX;
      const backDy = currentY * rib.backDepth * scaleY;
      rib.el.setAttribute('x2', (rib.bx + backDx).toFixed(2));
      rib.el.setAttribute('y2', (rib.by + backDy).toFixed(2));

      // Specular shading along the exposed curved side wall of the cylinder
      const facing = Math.max(0, rib.nx * dirX + rib.ny * dirY);
      const opacity = rib.baseOpacity * (0.25 + 0.75 * facing) * Math.min(1, mag * 3.5);
      rib.el.style.opacity = opacity.toFixed(3);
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
