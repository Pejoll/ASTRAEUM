const QUALITY_PROFILES = Object.freeze({
  low: {
    maxDpr: 1.0,
    starScale: 0.55,
    particleScale: 0.5,
    nebulaLayers: 2,
    antialias: false,
  },
  medium: {
    maxDpr: 1.25,
    starScale: 0.8,
    particleScale: 0.75,
    nebulaLayers: 3,
    antialias: true,
  },
  high: {
    maxDpr: 1.5,
    starScale: 1.0,
    particleScale: 1.0,
    nebulaLayers: 4,
    antialias: true,
  },
});

export function getQualityProfile(quality = 'high') {
  return QUALITY_PROFILES[quality] || QUALITY_PROFILES.high;
}

export function computeEffectiveDpr(quality = 'high') {
  const profile = getQualityProfile(quality);
  const nativeDpr = window.devicePixelRatio || 1;
  return Math.min(nativeDpr, profile.maxDpr);
}
