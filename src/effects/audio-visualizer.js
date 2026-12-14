/**
 * ASTRAEUM — Curved Ecliptic Audio Visualizer
 *
 * Anchors 72 precision frequency bars along the lower sweeping Ecliptic Trajectory curve
 * (`M 420 1465 Q 1580 1235 2600 725`), shooting downward behind both the 3D clock and
 * the luminous white/lavender horizon mist.
 *
 * Wallpaper Engine integration:
 * - Automatically binds `window.wallpaperRegisterAudioListener(audioArray)` (128 stereo bins)
 *   when running inside Wallpaper Engine (`"supportsaudioprocessing": true` in project.json).
 * - Falls back to a graceful ambient harmonic preview spectrum in standalone browser dev mode
 *   so the visualizer can be inspected live without Wallpaper Engine.
 */

const THEME_VISUALIZER_PALETTES = {
  violet: {
    top: 'rgba(240, 237, 247, 0.94)',
    mid: 'rgba(185, 166, 235, 0.68)',
    bottom: 'rgba(130, 108, 200, 0.04)',
    tip: 'rgba(244, 240, 255, 0.85)',
  },
  sapphire: {
    top: 'rgba(236, 243, 252, 0.94)',
    mid: 'rgba(150, 184, 240, 0.68)',
    bottom: 'rgba(90, 130, 210, 0.04)',
    tip: 'rgba(240, 246, 255, 0.85)',
  },
  obsidian: {
    top: 'rgba(242, 244, 248, 0.92)',
    mid: 'rgba(182, 188, 208, 0.64)',
    bottom: 'rgba(120, 126, 148, 0.04)',
    tip: 'rgba(246, 248, 252, 0.82)',
  },
  gilded: {
    top: 'rgba(248, 243, 232, 0.94)',
    mid: 'rgba(216, 192, 144, 0.68)',
    bottom: 'rgba(168, 138, 92, 0.04)',
    tip: 'rgba(252, 246, 234, 0.85)',
  },
};

// Exact quadratic Bézier matching the lower Ecliptic Trajectory line in astrolabe.js (2560 x 1440 SVG space)
const CURVE_P0 = { x: 420, y: 1465 };
const CURVE_P1 = { x: 1580, y: 1235 };
const CURVE_P2 = { x: 2600, y: 725 };

const BAR_COUNT = 72;

// Register Wallpaper Engine audio listener synchronously at module evaluation so it is never missed
let hasLiveAudioEngine = false;
let lastLiveAudioMs = 0;
let liveAudioCallback = null;

if (typeof window !== 'undefined' && typeof window.wallpaperRegisterAudioListener === 'function') {
  hasLiveAudioEngine = true;
  window.wallpaperRegisterAudioListener((audioArray) => {
    lastLiveAudioMs = performance.now();
    if (liveAudioCallback) {
      liveAudioCallback(audioArray);
    }
  });
}

function sampleLowerEcliptic(t) {
  const mt = 1 - t;
  const x = mt * mt * CURVE_P0.x + 2 * mt * t * CURVE_P1.x + t * t * CURVE_P2.x;
  const y = mt * mt * CURVE_P0.y + 2 * mt * t * CURVE_P1.y + t * t * CURVE_P2.y;
  const dx = 2 * mt * (CURVE_P1.x - CURVE_P0.x) + 2 * t * (CURVE_P2.x - CURVE_P1.x);
  const dy = 2 * mt * (CURVE_P1.y - CURVE_P0.y) + 2 * t * (CURVE_P2.y - CURVE_P1.y);
  const len = Math.hypot(dx, dy) || 1;
  // Outward downward normal (+Y direction, shooting toward the bottom of the screen)
  let nx = -dy / len;
  let ny = dx / len;
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  return { x, y, nx, ny, angle: Math.atan2(ny, nx) };
}

export function createAudioVisualizer(canvas, { theme = 'violet', glow = 1.0, intensity = 1.0 } = {}) {
  const ctx = canvas.getContext('2d');
  let palette = THEME_VISUALIZER_PALETTES[theme] || THEME_VISUALIZER_PALETTES.violet;
  let currentGlow = glow;
  let currentIntensity = intensity;
  let simTime = 0;
  let smoothedBass = 0;

  // Smoothed bar heights (0..1) and raw target bins
  const smoothed = new Float32Array(BAR_COUNT);
  const targets = new Float32Array(BAR_COUNT);

  // Pre-sample anchor points evenly along the visible portion of the lower Ecliptic Trajectory curve
  const anchors = Array.from({ length: BAR_COUNT }, (_, i) => {
    const t = 0.03 + (i / (BAR_COUNT - 1)) * 0.95;
    return sampleLowerEcliptic(t);
  });

  // Connect live Wallpaper Engine stereo audio array (128 floats: 0..63 left, 64..127 right)
  // with smooth Automatic Gain Control (AGC) + treble compensation so both quiet & loud audio pop cleanly.
  let rollingPeak = 0.18;

  liveAudioCallback = (audioArray) => {
    if (!audioArray || audioArray.length < 32) return;
    const half = Math.min(64, Math.floor(audioArray.length / 2));

    let frameMax = 0.0001;
    const rawBins = new Float32Array(BAR_COUNT);
    for (let i = 0; i < BAR_COUNT; i++) {
      const u = i / (BAR_COUNT - 1);
      const bin = Math.min(half - 1, Math.floor(Math.pow(u, 1.45) * (half - 1)));
      const left = Number(audioArray[bin]) || 0;
      const right = Number(audioArray[half + bin]) || 0;
      // Compensate natural high-frequency rolloff so treble bars dance as richly as bass bars
      const weighted = (left + right) * 0.5 * (1.0 + u * 2.2);
      rawBins[i] = weighted;
      if (weighted > frameMax) frameMax = weighted;
    }

    // Smooth AGC envelope: fast rise on loud hits, gentle decay during quiet passages
    if (frameMax > rollingPeak) {
      rollingPeak += (frameMax - rollingPeak) * 0.35;
    } else {
      rollingPeak = Math.max(0.08, rollingPeak * 0.992);
    }

    const normScale = 1 / Math.max(0.08, rollingPeak);
    for (let i = 0; i < BAR_COUNT; i++) {
      const norm = rawBins[i] * normScale;
      targets[i] = Math.min(1.0, Math.pow(Math.max(0, norm), 0.82) * 1.05);
    }
  };

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize(effectiveDpr = Math.min(window.devicePixelRatio || 1, 2)) {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = effectiveDpr;
    canvas.width = Math.max(1, Math.round(viewW * dpr));
    canvas.height = Math.max(1, Math.round(viewH * dpr));
  }

  resize();

  function updateAmbientPreviewSpectrum(time) {
    // Graceful celestial harmonic wave for standalone browser preview (disabled in Wallpaper Engine)
    for (let i = 0; i < BAR_COUNT; i++) {
      const u = i / (BAR_COUNT - 1);
      const bell = Math.sin(u * Math.PI);
      const bass = 0.5 + 0.5 * Math.sin(time * 2.4 - u * 5.2);
      const mid = 0.5 + 0.5 * Math.sin(time * 4.1 + u * 11.5);
      const shimmer = 0.5 + 0.5 * Math.cos(time * 6.3 - u * 19.0);
      const pulse = 0.65 + 0.35 * Math.pow(0.5 + 0.5 * Math.sin(time * 1.85), 2.0);
      targets[i] = (0.08 + (bass * 0.44 + mid * 0.32 + shimmer * 0.16) * (0.35 + 0.65 * bell)) * pulse;
    }
  }

  function update(dt, speedMultiplier = 1.0) {
    if (currentIntensity <= 0.001) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const step = dt * Math.max(0.25, speedMultiplier);
    simTime += step;

    if (!hasLiveAudioEngine) {
      if (speedMultiplier > 0) {
        updateAmbientPreviewSpectrum(simTime);
      }
    } else if (performance.now() - lastLiveAudioMs > 500) {
      targets.fill(0);
    }

    // Smooth horological ballistics: crisp attack, silky decay
    const attack = 1 - Math.exp(-22 * dt);
    const decay = 1 - Math.exp(-7.5 * dt);

    let bassSum = 0;
    for (let i = 0; i < BAR_COUNT; i++) {
      const target = targets[i] * currentIntensity;
      const rate = target > smoothed[i] ? attack : decay;
      smoothed[i] += (target - smoothed[i]) * rate;
      if (smoothed[i] < 0.002) smoothed[i] = 0;
      if (i < 14) bassSum += smoothed[i];
    }
    smoothedBass = Math.min(1, bassSum / 14);

    // Render in exact 2560 x 1440 xMidYMid meet coordinates matching #astrolabe-svg
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, viewW, viewH);

    const scale = Math.min(viewW / 2560, viewH / 1440);
    const offsetX = (viewW - 2560 * scale) * 0.5;
    const offsetY = (viewH - 1440 * scale) * 0.5;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const glowFactor = Math.min(1.3, Math.max(0.25, currentGlow));
    const maxBarLen = 290;
    const barWidth = 8.5;

    for (let i = 0; i < BAR_COUNT; i++) {
      const v = Math.min(1.35, smoothed[i]);
      const barLen = 10 + v * maxBarLen;
      if (barLen <= 10.5 && hasLiveAudioEngine) continue;

      const a = anchors[i];
      // Shoot downward perpendicular-ish to the lower Ecliptic curve toward the bottom mist
      const endX = a.x + a.nx * barLen;
      const endY = a.y + a.ny * barLen;

      const grad = ctx.createLinearGradient(a.x, a.y, endX, endY);
      grad.addColorStop(0, palette.top);
      grad.addColorStop(0.45, palette.mid);
      grad.addColorStop(1, palette.bottom);

      ctx.strokeStyle = grad;
      ctx.lineWidth = barWidth;
      ctx.lineCap = 'round';
      ctx.globalAlpha = Math.min(0.92, (0.34 + v * 0.58) * glowFactor);

      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 2);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // Subtle glowing needle highlight right along the bar's center
      ctx.strokeStyle = palette.tip;
      ctx.lineWidth = 2.0;
      ctx.globalAlpha = Math.min(0.75, (0.18 + v * 0.45) * glowFactor);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 2);
      ctx.lineTo(a.x + a.nx * (barLen * 0.65), a.y + a.ny * (barLen * 0.65));
      ctx.stroke();
    }

    ctx.restore();
  }

  return {
    resize,
    update,
    setTheme(nextTheme) {
      palette = THEME_VISUALIZER_PALETTES[nextTheme] || THEME_VISUALIZER_PALETTES.violet;
    },
    setGlow(value) {
      currentGlow = value;
    },
    setIntensity(value) {
      currentIntensity = Math.max(0, Math.min(2, Number(value) || 0));
      if (currentIntensity <= 0.001) smoothedBass = 0;
    },
    getBassEnergy() {
      return smoothedBass;
    },
    setAudioBins(values) {
      if (!Array.isArray(values)) return;
      for (let i = 0; i < BAR_COUNT; i++) {
        targets[i] = Math.max(0, Math.min(1.2, Number(values[i % values.length]) || 0));
      }
    },
    dispose() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
