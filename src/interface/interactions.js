/**
 * Wallpaper Engine-compatible interactivity (left-click, drag, and pointer hover only;
 * zero keyboard or right-click dependencies).
 *
 * Eliminates the legacy dead getScreenCTM() / empty ringRegistry hover loop while adding
 * pointer activity tracking (for adaptive idle FPS), hover tooltip tracking, and smooth
 * Planetarium mode sky panning.
 */
export function createInteractionController({
  astrolabe,
  moon,
  compass,
  dashboard,
  onUserActivity = null,
  onPlanetariumDrag = null,
}) {
  let dragging = false;
  let lastDragX = 0;
  let lastDragY = 0;

  function onPointerMove(e) {
    if (onUserActivity) onUserActivity();
    dashboard.moveTooltip(e.clientX, e.clientY);

    if (dragging && dashboard.getMode() === 'planetarium' && onPlanetariumDrag) {
      const dx = e.clientX - lastDragX;
      const dy = e.clientY - lastDragY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      onPlanetariumDrag(dx, dy);
    }
  }

  function onPointerDown(e) {
    if (onUserActivity) onUserActivity();
    if (e.button !== 0) return;
    if (dashboard.getMode() === 'planetarium' && !e.target.closest('.observatory-drawer, .planetarium-bar, .observatory-modes, button, input, select')) {
      dragging = true;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
    }
  }

  function onPointerUp() {
    dragging = false;
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerUp, { passive: true });

  // 1. Central Observatory Core: left-click cycles OBSERVATORY -> QUIET -> CELESTIAL
  const coreEl = astrolabe.core;
  coreEl.classList.add('is-interactive');
  const onCoreClick = (e) => {
    if (e.button !== 0) return;
    if (dashboard.getMode() === 'planetarium') return;
    dashboard.cycleMode();
  };
  coreEl.addEventListener('click', onCoreClick);

  // 2. Moon Phase Medallion: left-click opens dedicated Lunar Information Panel
  const moonEl = moon.element;
  moonEl.classList.add('is-interactive');
  const onMoonClick = (e) => {
    if (e.button !== 0) return;
    const isOpen = dashboard.toggleMoonDetail();
    moonEl.classList.toggle('is-active', isOpen);
  };
  moonEl.addEventListener('click', onMoonClick);

  // 3. Sidereal Compass Medallion: left-click toggles CELESTIAL ephemeris mode
  const compassEl = compass.element;
  compassEl.classList.add('is-interactive');
  const onCompassClick = (e) => {
    if (e.button !== 0) return;
    const nextMode = dashboard.getMode() === 'telemetry' ? 'observatory' : 'telemetry';
    dashboard.setMode(nextMode);
  };
  compassEl.addEventListener('click', onCompassClick);

  function destroy() {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    coreEl.removeEventListener('click', onCoreClick);
    moonEl.removeEventListener('click', onMoonClick);
    compassEl.removeEventListener('click', onCompassClick);
  }

  return {
    destroy,
  };
}
