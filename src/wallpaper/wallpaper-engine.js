/**
 * Official Wallpaper Engine Web Wallpaper Integration.
 *
 * Registers `window.wallpaperPropertyListener` synchronously on module load per
 * https://docs.wallpaperengine.io/en/web/customization/properties.html so initial
 * properties and pause/resume events are never missed before DOM bootstrap finishes.
 */

import { getLookPresetPatch } from '../core/performance.js';

let boundContext = null;
let pendingUserProps = {};
let pendingGeneralProps = {};
let pendingPaused = null;
let globalFpsCap = null;
let requestedUserFps = null;

function parseNumber(val, fallback) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function mapUserPropertiesToPatch(props) {
  const patch = {};

  if (props.language) patch.language = String(props.language.value);
  if (props.lookpreset) {
    const presetVal = String(props.lookpreset.value);
    patch.lookPreset = presetVal;
    const presetPatch = getLookPresetPatch(presetVal);
    if (presetPatch) Object.assign(patch, presetPatch);
  }
  if (props.colortheme) patch.colorTheme = String(props.colortheme.value);
  if (props.visualquality) patch.visualQuality = String(props.visualquality.value);
  if (props.fpslimit) {
    const req = parseNumber(props.fpslimit.value, 60);
    requestedUserFps = req;
    patch.fpsLimit = globalFpsCap ? Math.min(req, globalFpsCap) : req;
  }
  if (props.adaptivefps) patch.adaptiveFps = Boolean(props.adaptivefps.value);
  if (props.batterysaver) patch.batterySaverMode = Boolean(props.batterysaver.value);
  if (props.animationspeed) patch.animationSpeed = parseNumber(props.animationspeed.value, 1.0);
  if (props.ambientglow) patch.ambientGlow = parseNumber(props.ambientglow.value, 1.0);
  if (props.nebulaintensity) {
    const val = parseNumber(props.nebulaintensity.value, 1.0);
    patch.nebulaIntensity = val;
    patch.nebulaEnabled = val > 0.001;
  }
  if (props.dustintensity) patch.dustIntensity = parseNumber(props.dustintensity.value, 1.0);
  if (props.meteorintensity) {
    const val = parseNumber(props.meteorintensity.value, 1.0);
    patch.meteorIntensity = val;
    patch.shootingStarsEnabled = val > 0.001;
  }
  if (props.audiointensity) patch.audioIntensity = parseNumber(props.audiointensity.value, 1.0);
  if (props.audiobassresponse) patch.audioBassResponse = parseNumber(props.audiobassresponse.value, 1.0);
  if (props.audiohaloresponse) patch.audioHaloResponse = parseNumber(props.audiohaloresponse.value, 1.0);
  if (props.showlyrics) patch.showLyrics = Boolean(props.showlyrics.value);
  if (props.parallaxstrength) {
    const val = parseNumber(props.parallaxstrength.value, 1.0);
    patch.parallaxStrength = val;
    patch.mouseParallaxEnabled = val > 0.001;
  }
  if (props.dashboardvisible) patch.dashboardVisible = Boolean(props.dashboardvisible.value);
  if (props.textscale) patch.textScale = parseNumber(props.textscale.value, 1.0);
  if (props.enableiss) patch.enableIss = Boolean(props.enableiss.value);
  if (props.clockformat24h) patch.clockFormat24h = Boolean(props.clockformat24h.value);
  if (props.crystallinefracture) patch.crystallineFracture = Boolean(props.crystallinefracture.value);
  if (props.dynamicdaynight) patch.dynamicDayNight = Boolean(props.dynamicdaynight.value);
  if (props.astroclocksync) patch.astroClockSync = Boolean(props.astroclocksync.value);
  if (props.showastroclockrings) patch.showAstroClockRings = Boolean(props.showastroclockrings.value);
  if (props.showconstellations) patch.showConstellations = Boolean(props.showconstellations.value);
  if (props.showplanets) patch.showPlanets = Boolean(props.showplanets.value);
  if (props.showecliptic) patch.showEcliptic = Boolean(props.showecliptic.value);
  if (props.showhorizon) patch.showHorizon = Boolean(props.showhorizon.value);
  if (props.showcelestialequator) patch.showCelestialEquator = Boolean(props.showcelestialequator.value);
  if (props.showgalacticplane) patch.showGalacticPlane = Boolean(props.showgalacticplane.value);
  if (props.showdeepsky) patch.showDeepSky = Boolean(props.showdeepsky.value);
  if (props.showmilkyway) patch.showMilkyWay = Boolean(props.showmilkyway.value);
  if (props.bortleclass) patch.bortleClass = parseNumber(props.bortleclass.value, 4);
  if (props.observerpreset) patch.observerPreset = String(props.observerpreset.value);
  if (props.observerlat) {
    const lat = parseNumber(props.observerlat.value, NaN);
    if (Number.isFinite(lat)) patch.observerLat = lat;
  }
  if (props.observerlon) {
    const lon = parseNumber(props.observerlon.value, NaN);
    if (Number.isFinite(lon)) patch.observerLon = lon;
  }
  if (props.observerelevation) {
    const elev = parseNumber(props.observerelevation.value, NaN);
    if (Number.isFinite(elev)) patch.observerElevation = elev;
  }

  return patch;
}

function applyGeneral(props) {
  if (!boundContext || !props) return;
  if (typeof props.fps === 'number' && Number.isFinite(props.fps) && props.fps > 0) {
    globalFpsCap = props.fps;
    const baseFps = requestedUserFps ?? boundContext.settings.get().fpsLimit;
    const effectiveFps = Math.min(baseFps, globalFpsCap);
    // Respect Wallpaper Engine global FPS cap while restoring requestedUserFps if the cap is raised back
    if (effectiveFps !== boundContext.settings.get().fpsLimit) {
      boundContext.settings.update({ fpsLimit: effectiveFps });
    }
  }
}

function applyPaused(isPaused) {
  if (!boundContext) return;
  if (isPaused) {
    boundContext.loop.pause('wallpaper');
  } else {
    boundContext.loop.resume('wallpaper');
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
  globalFpsCap = null;
  requestedUserFps = settings.get().fpsLimit;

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

  // Dev-only URL query harness (stripped from production builds)
  if (import.meta.env?.DEV && typeof window !== 'undefined' && window.location.search) {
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
