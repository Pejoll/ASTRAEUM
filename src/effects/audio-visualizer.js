/**
 * ASTRAEUM — Curved Ecliptic Audio Visualizer (Optimized)
 *
 * Preserves the exact 72 downward-shooting frequency bars along the lower sweeping
 * Ecliptic Trajectory curve (`M 420 1465 Q 1580 1235 2600 725`) while fixing:
 * - Zero per-frame createLinearGradient() allocations (uses 1 shared vertical gradient)
 * - Zero per-callback Float32Array allocations
 * - Clear-once idle behaviour when intensity === 0
 * - Independent audioIntensity, bassResponse, and haloResponse controls
 * - Paused gating so incoming Wallpaper Engine audio packets do zero work when paused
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
  emerald: {
    top: 'rgba(235, 250, 245, 0.94)',
    mid: 'rgba(124, 206, 180, 0.68)',
    bottom: 'rgba(64, 152, 126, 0.04)',
    tip: 'rgba(240, 252, 248, 0.85)',
  },
  crimson: {
    top: 'rgba(252, 238, 241, 0.94)',
    mid: 'rgba(222, 132, 150, 0.68)',
    bottom: 'rgba(166, 72, 92, 0.04)',
    tip: 'rgba(255, 244, 246, 0.85)',
  },
  amber: {
    top: 'rgba(252, 244, 234, 0.94)',
    mid: 'rgba(226, 170, 112, 0.68)',
    bottom: 'rgba(172, 112, 58, 0.04)',
    tip: 'rgba(255, 248, 240, 0.85)',
  },
  arctic: {
    top: 'rgba(238, 250, 254, 0.94)',
    mid: 'rgba(132, 206, 230, 0.68)',
    bottom: 'rgba(70, 148, 180, 0.04)',
    tip: 'rgba(244, 252, 255, 0.85)',
  },
  rosette: {
    top: 'rgba(255, 240, 247, 0.95)',
    mid: 'rgba(244, 168, 200, 0.72)',
    bottom: 'rgba(196, 108, 148, 0.04)',
    tip: 'rgba(255, 246, 250, 0.88)',
  },
  nightvision: {
    top: 'rgba(224, 68, 68, 0.90)',
    mid: 'rgba(168, 28, 28, 0.62)',
    bottom: 'rgba(92, 10, 10, 0.04)',
    tip: 'rgba(238, 84, 84, 0.82)',
  },
};

const CURVE_P0 = { x: 420, y: 1465 };
const CURVE_P1 = { x: 1580, y: 1235 };
const CURVE_P2 = { x: 2600, y: 725 };
const BAR_COUNT = 72;

// Register Wallpaper Engine audio listener synchronously at module evaluation so it is never missed
let hasLiveAudioEngine = false;
let lastLiveAudioMs = 0;
let liveAudioCallback = null;
let isVisualizerPaused = false;

if (typeof window !== 'undefined' && typeof window.wallpaperRegisterAudioListener === 'function') {
  hasLiveAudioEngine = true;
  window.wallpaperRegisterAudioListener((audioArray) => {
    if (isVisualizerPaused) return;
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
  let nx = -dy / len;
  let ny = dx / len;
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  return { x, y, nx, ny, angle: Math.atan2(ny, nx) };
}

export function createAudioVisualizer(
  canvas,
  { theme = 'violet', glow = 1.0, intensity = 1.0, bassResponse = 1.0, haloResponse = 1.0, initialDpr = 1.5 } = {},
) {
  const ctx = canvas.getContext('2d');
  let palette = THEME_VISUALIZER_PALETTES[theme] || THEME_VISUALIZER_PALETTES.violet;
  let currentGlow = glow;
  let currentIntensity = intensity;
  let currentBassResponse = bassResponse;
  let currentHaloResponse = haloResponse;
  let simTime = 0;
  let smoothedBass = 0;
  let clearedWhileOff = false;
  let suppressed = false;
  let visualizerMode = 'ecliptic'; // 'ecliptic' | 'dome'
  let domeZoom = 1.0;

  // Fixed pre-allocated typed buffers (zero GC pressure in audio callback & rAF loop)
  const rawBins = new Float32Array(BAR_COUNT);
  const smoothed = new Float32Array(BAR_COUNT);
  const targets = new Float32Array(BAR_COUNT);

  const anchors = Array.from({ length: BAR_COUNT }, (_, i) => {
    const t = 0.03 + (i / (BAR_COUNT - 1)) * 0.95;
    return sampleLowerEcliptic(t);
  });

  // 72 radial unit directions around the Planetarium horizon dome circle (center 1280, 720)
  const DOME_CX = 1280;
  const DOME_CY = 720;
  const DOME_BASE_R = 640;
  const domeDirs = Array.from({ length: BAR_COUNT }, (_, i) => {
    const angle = (i / BAR_COUNT) * Math.PI * 2 - Math.PI * 0.5;
    return { nx: Math.cos(angle), ny: Math.sin(angle) };
  });

  // Pre-build 1 reusable gradient per mode per theme (zero per-frame gradient allocations!)
  let sharedBarGrad = null;
  let sharedDomeGrad = null;
  function rebuildSharedGradient() {
    const g = ctx.createLinearGradient(1500, 725, 1500, 1580);
    g.addColorStop(0, palette.top);
    g.addColorStop(0.55, palette.mid);
    g.addColorStop(1, palette.bottom);
    sharedBarGrad = g;

    const r0 = DOME_BASE_R * domeZoom;
    const rg = ctx.createRadialGradient(DOME_CX, DOME_CY, r0, DOME_CX, DOME_CY, r0 + 108);
    rg.addColorStop(0, palette.top);
    rg.addColorStop(0.55, palette.mid);
    rg.addColorStop(1, palette.bottom);
    sharedDomeGrad = rg;
  }
  rebuildSharedGradient();

  let rollingPeak = 0.18;

  liveAudioCallback = (audioArray) => {
    if (!audioArray || audioArray.length < 32) return;
    const half = Math.min(64, Math.floor(audioArray.length / 2));

    let frameMax = 0.0001;
    for (let i = 0; i < BAR_COUNT; i++) {
      const u = i / (BAR_COUNT - 1);
      const bin = Math.min(half - 1, Math.floor(Math.pow(u, 1.45) * (half - 1)));
      const left = Number(audioArray[bin]) || 0;
      const right = Number(audioArray[half + bin]) || 0;
      const bassBoost = i < 16 ? 0.55 + 0.45 * currentBassResponse : 1.0;
      const weighted = (left + right) * 0.5 * (1.0 + u * 2.2) * bassBoost;
      rawBins[i] = weighted;
      if (weighted > frameMax) frameMax = weighted;
    }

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
  let dpr = Math.min(window.devicePixelRatio || 1, initialDpr);

  function resize(effectiveDpr = Math.min(window.devicePixelRatio || 1, 1.5)) {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.max(0.5, Math.min(2, effectiveDpr));
    canvas.width = Math.max(1, Math.round(viewW * dpr));
    canvas.height = Math.max(1, Math.round(viewH * dpr));
    clearedWhileOff = false;
  }

  resize(initialDpr);

  function updateAmbientPreviewSpectrum(time) {
    for (let i = 0; i < BAR_COUNT; i++) {
      const u = i / (BAR_COUNT - 1);
      const bell = Math.sin(u * Math.PI);
      const bass = (0.5 + 0.5 * Math.sin(time * 2.4 - u * 5.2)) * (0.5 + 0.5 * currentBassResponse);
      const mid = 0.5 + 0.5 * Math.sin(time * 4.1 + u * 11.5);
      const shimmer = 0.5 + 0.5 * Math.cos(time * 6.3 - u * 19.0);
      const pulse = 0.65 + 0.35 * Math.pow(0.5 + 0.5 * Math.sin(time * 1.85), 2.0);
      targets[i] = (0.08 + (bass * 0.44 + mid * 0.32 + shimmer * 0.16) * (0.35 + 0.65 * bell)) * pulse;
    }
  }

  function update(dt, speedMultiplier = 1.0) {
    if (suppressed || currentIntensity <= 0.001) {
      if (!clearedWhileOff) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        clearedWhileOff = true;
      }
      smoothedBass = 0;
      return;
    }
    clearedWhileOff = false;

    const step = dt * Math.max(0.25, speedMultiplier);
    simTime += step;

    if (!hasLiveAudioEngine) {
      if (speedMultiplier > 0) {
        updateAmbientPreviewSpectrum(simTime);
      }
    } else if (performance.now() - lastLiveAudioMs > 500) {
      targets.fill(0);
    }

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
    smoothedBass = Math.min(1, (bassSum / 14) * currentBassResponse * currentHaloResponse);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, viewW, viewH);

    const scale = Math.min(viewW / 2560, viewH / 1440);
    const offsetX = (viewW - 2560 * scale) * 0.5;
    const offsetY = (viewH - 1440 * scale) * 0.5;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const glowFactor = Math.min(1.3, Math.max(0.25, currentGlow));
    const isDome = visualizerMode === 'dome';

    if (isDome) {
      // Symmetrical, uncropped horological corona around the 360° Planetarium horizon circle
      // (max 92px outward fits comfortably inside 1440px height; mirrored L/R removes the 12 o'clock seam)
      const domeR = DOME_BASE_R * domeZoom;
      const maxWave = 72;
      const half = BAR_COUNT / 2;

      const sampleSym = (idx) => {
        const k = ((idx % BAR_COUNT) + BAR_COUNT) % BAR_COUNT;
        // Mirror around vertical axis so left & right hemispheres balance cleanly (no bass->treble cliff)
        const mirror = k < half ? k : BAR_COUNT - 1 - k;
        const bin = Math.min(BAR_COUNT - 1, mirror * 2);
        return Math.min(1.2, smoothed[bin]);
      };

      const smoothSym = (idx) =>
        sampleSym(idx - 2) * 0.12 +
        sampleSym(idx - 1) * 0.22 +
        sampleSym(idx) * 0.32 +
        sampleSym(idx + 1) * 0.22 +
        sampleSym(idx + 2) * 0.12;

      const buildWavePath = (ampScale, phaseShift) => {
        ctx.beginPath();
        for (let i = 0; i < BAR_COUNT; i++) {
          const r = domeR + 4 + smoothSym(i) * maxWave * ampScale;
          const d = domeDirs[(i + phaseShift) % BAR_COUNT];
          const x = DOME_CX + d.nx * r;
          const y = DOME_CY + d.ny * r;

          const nextIdx = (i + 1) % BAR_COUNT;
          const rNext = domeR + 4 + smoothSym(nextIdx) * maxWave * ampScale;
          const dNext = domeDirs[(nextIdx + phaseShift) % BAR_COUNT];
          const midX = (x + DOME_CX + dNext.nx * rNext) * 0.5;
          const midY = (y + DOME_CY + dNext.ny * rNext) * 0.5;

          if (i === 0) {
            const prevIdx = BAR_COUNT - 1;
            const rPrev = domeR + 4 + smoothSym(prevIdx) * maxWave * ampScale;
            const dPrev = domeDirs[(prevIdx + phaseShift) % BAR_COUNT];
            ctx.moveTo((DOME_CX + dPrev.nx * rPrev + x) * 0.5, (DOME_CY + dPrev.ny * rPrev + y) * 0.5);
          }
          ctx.quadraticCurveTo(x, y, midX, midY);
        }
        ctx.closePath();
      };

      // 1. Soft translucent aurora corona fill
      buildWavePath(1.0, 0);
      ctx.moveTo(DOME_CX + domeR, DOME_CY);
      ctx.arc(DOME_CX, DOME_CY, domeR, 0, Math.PI * 2, true);
      ctx.fillStyle = sharedDomeGrad;
      ctx.globalAlpha = Math.min(0.32, 0.24 * glowFactor);
      ctx.fill('evenodd');

      // 2. Delicate gossamer radial filaments shooting outward from the horizon ring
      ctx.strokeStyle = sharedDomeGrad;
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      for (let i = 0; i < BAR_COUNT; i++) {
        const v = smoothSym(i);
        const barLen = 4 + v * maxWave * 0.94;
        if (barLen <= 4.5 && hasLiveAudioEngine) continue;
        const d = domeDirs[i];
        const sx = DOME_CX + d.nx * (domeR + 2);
        const sy = DOME_CY + d.ny * (domeR + 2);
        ctx.globalAlpha = Math.min(0.78, (0.24 + v * 0.54) * glowFactor);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + d.nx * barLen, sy + d.ny * barLen);
        ctx.stroke();
      }

      // 3. Fine luminous outer wave ribbon + whisper-thin harmonic echo
      buildWavePath(1.0, 0);
      ctx.strokeStyle = palette.tip;
      ctx.lineWidth = 1.45;
      ctx.globalAlpha = Math.min(0.84, 0.68 * glowFactor);
      ctx.stroke();

      buildWavePath(0.55, 0);
      ctx.strokeStyle = palette.mid;
      ctx.lineWidth = 0.9;
      ctx.globalAlpha = Math.min(0.45, 0.34 * glowFactor);
      ctx.stroke();

      ctx.restore();
      return;
    }

    const maxBarLen = 290;

    // Pass 1: Outer luminous bars (uses 1 shared gradient)
    ctx.strokeStyle = sharedBarGrad;
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < BAR_COUNT; i++) {
      const v = Math.min(1.35, smoothed[i]);
      const barLen = 10 + v * maxBarLen;
      if (barLen <= 10.5 && hasLiveAudioEngine) continue;

      const a = anchors[i];
      ctx.globalAlpha = Math.min(0.92, (0.34 + v * 0.58) * glowFactor);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 2);
      ctx.lineTo(a.x + a.nx * barLen, a.y + 2 + a.ny * barLen);
      ctx.stroke();
    }

    // Pass 2: Fine bright inner needles (1 single stroke call batched!)
    ctx.strokeStyle = palette.tip;
    ctx.lineWidth = 2.0;
    ctx.globalAlpha = Math.min(0.68, 0.42 * glowFactor);
    ctx.beginPath();
    for (let i = 0; i < BAR_COUNT; i++) {
      const v = Math.min(1.35, smoothed[i]);
      const barLen = 10 + v * maxBarLen;
      if (barLen <= 10.5 && hasLiveAudioEngine) continue;
      const a = anchors[i];
      ctx.moveTo(a.x, a.y + 2);
      ctx.lineTo(a.x + a.nx * (barLen * 0.65), a.y + 2 + a.ny * (barLen * 0.65));
    }
    ctx.stroke();

    ctx.restore();
  }

  return {
    resize,
    update,
    setMode(nextMode, nextZoom = domeZoom) {
      const m = nextMode === 'dome' ? 'dome' : 'ecliptic';
      const z = Math.max(0.6, Math.min(3.0, Number(nextZoom) || 1.0));
      const zoomChanged = Math.abs(z - domeZoom) > 0.001;
      visualizerMode = m;
      domeZoom = z;
      if (zoomChanged) rebuildSharedGradient();
    },
    setSuppressed(next) {
      const s = Boolean(next);
      if (s === suppressed) return;
      suppressed = s;
      if (suppressed) {
        smoothedBass = 0;
        clearedWhileOff = false;
      }
    },
    setPaused(paused) {
      isVisualizerPaused = Boolean(paused);
    },
    setTheme(nextTheme) {
      palette = THEME_VISUALIZER_PALETTES[nextTheme] || THEME_VISUALIZER_PALETTES.violet;
      rebuildSharedGradient();
    },
    setGlow(value) {
      currentGlow = value;
    },
    setIntensity(value) {
      currentIntensity = Math.max(0, Math.min(2, Number(value) || 0));
      if (currentIntensity <= 0.001) {
        smoothedBass = 0;
        clearedWhileOff = false;
      }
    },
    setBassResponse(value) {
      currentBassResponse = Math.max(0, Math.min(2, Number(value) || 0));
    },
    setHaloResponse(value) {
      currentHaloResponse = Math.max(0, Math.min(2, Number(value) || 0));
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
