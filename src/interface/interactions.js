import { ASTROLABE_CENTER } from '../celestial/astrolabe.js';

const RING_BANDS = [
  { id: 'inner-rete', minR: 60, maxR: 264 },
  { id: 'celestial-glyphs', minR: 264, maxR: 320 },
  { id: 'hour-dial', minR: 320, maxR: 420 },
  { id: 'vernier', minR: 420, maxR: 474 },
  { id: 'outer-halo', minR: 474, maxR: 545 },
];

/**
 * Wallpaper Engine-compatible interactivity (left-click and pointer hover only;
 * zero keyboard, right-click, or mouse-wheel dependencies).
 */
export function createInteractionController({
  svg,
  astrolabe,
  ringRegistry,
  moon,
  compass,
  constellations,
  dashboard,
}) {
  let hoveredRingId = null;

  function clientToSvgPoint(clientX, clientY) {
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    return pt.matrixTransform(ctm.inverse());
  }

  function setHoveredRing(nextId) {
    if (hoveredRingId === nextId) return;
    if (hoveredRingId) {
      const prevRing = ringRegistry.get(hoveredRingId);
      if (prevRing) {
        prevRing.hovered = false;
        prevRing.element.classList.remove('is-hovered');
      }
    }
    hoveredRingId = nextId;
    if (hoveredRingId) {
      const nextRing = ringRegistry.get(hoveredRingId);
      if (nextRing) {
        nextRing.hovered = true;
        nextRing.element.classList.add('is-hovered');
      }
    }
  }

  // Smooth radial ring hover detection (avoids flicker across individual vernier tick lines)
  function onPointerMove(e) {
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    if (!pt) {
      setHoveredRing(null);
      return;
    }

    const r = Math.hypot(pt.x - ASTROLABE_CENTER.cx, pt.y - ASTROLABE_CENTER.cy);
    let matched = null;
    for (const band of RING_BANDS) {
      if (r > band.minR && r <= band.maxR) {
        matched = band.id;
        break;
      }
    }
    setHoveredRing(matched);
  }

  function onPointerLeave() {
    setHoveredRing(null);
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerleave', onPointerLeave, { passive: true });

  // 1. Central Observatory Core: left-click cycles display modes with subtle pulse feedback
  const coreEl = astrolabe.core;
  coreEl.classList.add('is-interactive');
  const onCoreClick = (e) => {
    if (e.button !== 0) return;
    dashboard.cycleMode();
    coreEl.classList.remove('is-pulsing');
    // Force reflow so rapid clicks retrigger the gentle pulse cleanly
    void coreEl.getBoundingClientRect();
    coreEl.classList.add('is-pulsing');
  };
  coreEl.addEventListener('click', onCoreClick);

  // 2. Moon Phase Medallion: left-click reveals/hides extended lunar cycle details
  const moonEl = moon.element;
  moonEl.classList.add('is-interactive');
  const onMoonClick = (e) => {
    if (e.button !== 0) return;
    const isOpen = dashboard.toggleMoonDetail();
    moonEl.classList.toggle('is-active', isOpen);
  };
  moonEl.addEventListener('click', onMoonClick);

  // 3. Sidereal Compass Medallion: left-click toggles Celestial ephemeris telemetry mode
  const compassEl = compass.element;
  compassEl.classList.add('is-interactive');
  const onCompassClick = (e) => {
    if (e.button !== 0) return;
    const nextMode = dashboard.getMode() === 'telemetry' ? 'observatory' : 'telemetry';
    dashboard.setMode(nextMode);
  };
  compassEl.addEventListener('click', onCompassClick);

  // 4. Constellations: left-click highlights constellation chart & reveals J2000 coordinates
  const constellationCleanups = constellations.items.map((item) => {
    item.element.classList.add('is-interactive');
    const handler = (e) => {
      if (e.button !== 0) return;
      constellations.select(item.id);
    };
    item.element.addEventListener('click', handler);
    return () => item.element.removeEventListener('click', handler);
  });

  function destroy() {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerleave', onPointerLeave);
    coreEl.removeEventListener('click', onCoreClick);
    moonEl.removeEventListener('click', onMoonClick);
    compassEl.removeEventListener('click', onCompassClick);
    for (const cleanup of constellationCleanups) cleanup();
  }

  return {
    getHoveredRing: () => hoveredRingId,
    destroy,
  };
}
