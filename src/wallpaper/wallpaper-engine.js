/**
 * Official Wallpaper Engine Web Wallpaper Integration.
 *
 * Registers `window.wallpaperPropertyListener` synchronously on module load per
 * https://docs.wallpaperengine.io/en/web/customization/properties.html so initial
 * properties and pause/resume events are never missed before DOM bootstrap finishes.
 */

let boundContext = null;
let pendingUserProps = {};
let pendingGeneralProps = {};
let pendingPaused = null;

function parseNumber(val, fallback) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function mapUserPropertiesToPatch(props) {
  const patch = {};

  if (props.colortheme) {
    patch.colorTheme = String(props.colortheme.value);
  }
  if (props.visualquality) {
    patch.visualQuality = String(props.visualquality.value);
  }
  if (props.fpslimit) {
    patch.fpsLimit = parseNumber(props.fpslimit.value, 60);
  }
  if (props.animationspeed) {
    patch.animationSpeed = parseNumber(props.animationspeed.value, 1.0);
  }
  if (props.ambientglow) {
    patch.ambientGlow = parseNumber(props.ambientglow.value, 1.0);
  }
  if (props.nebulaintensity) {
    const val = parseNumber(props.nebulaintensity.value, 1.0);
    patch.nebulaIntensity = val;
    patch.nebulaEnabled = val > 0.001;
  }
  if (props.dustintensity) {
    patch.dustIntensity = parseNumber(props.dustintensity.value, 1.0);
  }
  if (props.meteorintensity) {
    const val = parseNumber(props.meteorintensity.value, 1.0);
    patch.meteorIntensity = val;
    patch.shootingStarsEnabled = val > 0.001;
  }
  if (props.audiointensity) {
    patch.audioIntensity = parseNumber(props.audiointensity.value, 1.0);
  }
  if (props.parallaxstrength) {
    const val = parseNumber(props.parallaxstrength.value, 1.0);
    patch.parallaxStrength = val;
    patch.mouseParallaxEnabled = val > 0.001;
  }
  if (props.dashboardvisible) {
    patch.dashboardVisible = Boolean(props.dashboardvisible.value);
  }
  if (props.clockformat24h) {
    patch.clockFormat24h = Boolean(props.clockformat24h.value);
  }
  if (props.crystallinefracture) {
    patch.crystallineFracture = Boolean(props.crystallinefracture.value);
  }
  if (props.observerlat) {
    const lat = parseNumber(props.observerlat.value, NaN);
    if (Number.isFinite(lat)) patch.observerLat = lat;
  }
  if (props.observerlon) {
    const lon = parseNumber(props.observerlon.value, NaN);
    if (Number.isFinite(lon)) patch.observerLon = lon;
  }

  return patch;
}

function applyGeneral(props) {
  if (!boundContext || !props) return;
  if (typeof props.fps === 'number' && Number.isFinite(props.fps) && props.fps > 0) {
    boundContext.settings.update({ fpsLimit: props.fps });
  }
}

function applyPaused(isPaused) {
  if (!boundContext) return;
  if (isPaused) {
    boundContext.loop.pause();
  } else {
    boundContext.loop.resume();
  }
}

// Register synchronously at top-level startup
if (typeof window !== 'undefined') {
  window.wallpaperPropertyListener = {
    applyUserProperties(properties) {
      if (!properties) return;
      if (!boundContext) {
        pendingUserProps = { ...pendingUserProps, ...properties };
        return;
      }
      const patch = mapUserPropertiesToPatch(properties);
      if (Object.keys(patch).length > 0) {
        boundContext.settings.update(patch);
      }
    },
    applyGeneralProperties(properties) {
      if (!properties) return;
      if (!boundContext) {
        pendingGeneralProps = { ...pendingGeneralProps, ...properties };
        return;
      }
      applyGeneral(properties);
    },
    setPaused(isPaused) {
      const paused = Boolean(isPaused);
      if (!boundContext) {
        pendingPaused = paused;
        return;
      }
      applyPaused(paused);
    },
  };
}

/**
 * Binds the live settings store and animation loop to the Wallpaper Engine listener
 * and flushes any properties/pause states received before bootstrap completed.
 */
export function bindWallpaperEngine({ settings, loop }) {
  boundContext = { settings, loop };

  if (Object.keys(pendingUserProps).length > 0) {
    const patch = mapUserPropertiesToPatch(pendingUserProps);
    pendingUserProps = {};
    if (Object.keys(patch).length > 0) {
      settings.update(patch);
    }
  }

  if (Object.keys(pendingGeneralProps).length > 0) {
    const gen = pendingGeneralProps;
    pendingGeneralProps = {};
    applyGeneral(gen);
  }

  if (pendingPaused !== null) {
    const paused = pendingPaused;
    pendingPaused = null;
    applyPaused(paused);
  }

  // Dev-only URL query harness (stripped from production builds) to test Wallpaper Engine properties in browser
  if (import.meta.env.DEV && typeof window !== 'undefined' && window.location.search) {
    const params = new URLSearchParams(window.location.search);
    const simulated = {};
    for (const [k, raw] of params.entries()) {
      const val = raw === 'true' ? true : raw === 'false' ? false : raw;
      simulated[k] = { value: val };
    }
    if (Object.keys(simulated).length > 0 && window.wallpaperPropertyListener) {
      window.wallpaperPropertyListener.applyUserProperties(simulated);
    }
  }
}
