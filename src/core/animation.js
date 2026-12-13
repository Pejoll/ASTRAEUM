/**
 * Centralized delta-time animation loop with FPS capping and pause/resume.
 * All visual modules register callbacks here instead of spawning independent loops.
 */
export function createAnimationLoop({ fpsLimit = 60 } = {}) {
  const callbacks = new Set();
  let rafId = null;
  let running = false;
  let paused = false;
  let targetFps = fpsLimit;
  let lastFrameTime = 0;
  let lastTickTime = 0;
  let elapsed = 0;

  function frame(now) {
    if (!running || paused) return;
    rafId = window.requestAnimationFrame(frame);

    const minInterval = targetFps > 0 ? 1000 / targetFps : 0;
    if (lastFrameTime > 0 && now - lastFrameTime < minInterval - 0.5) {
      return;
    }

    const rawDt = lastTickTime > 0 ? (now - lastTickTime) / 1000 : 1 / 60;
    // Clamp delta-time to prevent large visual jumps after tab/wallpaper resume.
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
    if (!paused) {
      rafId = window.requestAnimationFrame(frame);
    }
  }

  function pause() {
    if (paused) return;
    paused = true;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function resume() {
    if (!paused) return;
    paused = false;
    lastFrameTime = 0;
    lastTickTime = 0;
    if (running && rafId === null) {
      rafId = window.requestAnimationFrame(frame);
    }
  }

  function setFpsLimit(fps) {
    if (typeof fps === 'number' && Number.isFinite(fps) && fps >= 15) {
      targetFps = fps;
    }
  }

  function subscribe(cb) {
    callbacks.add(cb);
    return () => callbacks.delete(cb);
  }

  function destroy() {
    running = false;
    paused = true;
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
    subscribe,
    destroy,
    isPaused: () => paused,
  };
}
