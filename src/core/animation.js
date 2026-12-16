/**
 * Centralized delta-time animation loop with FPS capping and multi-source pause arbitration.
 * Tracks independent pause reasons (e.g. 'wallpaper', 'hidden') so Wallpaper Engine's
 * fullscreen pause is never overridden by unrelated visibility events.
 */
export function createAnimationLoop({ fpsLimit = 60, onPauseChange = null } = {}) {
  const callbacks = new Set();
  const pauseReasons = new Set();
  let rafId = null;
  let running = false;
  let targetFps = fpsLimit;
  let lastFrameTime = 0;
  let lastTickTime = 0;
  let elapsed = 0;

  const isPaused = () => pauseReasons.size > 0;

  function frame(now) {
    if (!running || isPaused()) return;
    rafId = window.requestAnimationFrame(frame);

    const minInterval = targetFps > 0 ? 1000 / targetFps : 0;
    if (lastFrameTime > 0 && now - lastFrameTime < minInterval - 0.5) {
      return;
    }

    const rawDt = lastTickTime > 0 ? (now - lastTickTime) / 1000 : 1 / 60;
    const dt = Math.min(Math.max(rawDt, 0), 0.1);
    lastFrameTime = now;
    lastTickTime = now;
    elapsed += dt;

    for (const cb of callbacks) {
      cb(dt, elapsed, now);
    }
  }

  function start() {
    if (running) return;
    running = true;
    lastFrameTime = 0;
    lastTickTime = 0;
    if (!isPaused()) {
      rafId = window.requestAnimationFrame(frame);
    }
  }

  function pause(reason = 'default') {
    const wasPaused = isPaused();
    pauseReasons.add(reason);
    if (!wasPaused) {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (onPauseChange) onPauseChange(true);
    }
  }

  function resume(reason = 'default') {
    const wasPaused = isPaused();
    pauseReasons.delete(reason);
    if (wasPaused && !isPaused()) {
      lastFrameTime = 0;
      lastTickTime = 0;
      if (onPauseChange) onPauseChange(false);
      if (running && rafId === null) {
        rafId = window.requestAnimationFrame(frame);
      }
    }
  }

  function setFpsLimit(fps) {
    if (typeof fps === 'number' && Number.isFinite(fps) && fps >= 10) {
      targetFps = fps;
    }
  }

  function subscribe(cb) {
    callbacks.add(cb);
    return () => callbacks.delete(cb);
  }

  function destroy() {
    running = false;
    pauseReasons.add('destroyed');
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    callbacks.clear();
  }

  return {
    start,
    pause,
    resume,
    setFpsLimit,
    getFpsLimit: () => targetFps,
    subscribe,
    destroy,
    isPaused,
  };
}
