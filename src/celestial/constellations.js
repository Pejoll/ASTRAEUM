/**
 * Backwards-compatible wrapper exposing the unified 88-constellation celestial sky layer
 * and default observer location metadata.
 */

export { createCelestialSkyLayer as createConstellationLayer } from './celestial-sky.js';

export const DEFAULT_OBSERVER_LOCATION = Object.freeze({
  name: 'SUNGAI PETANI, KEDAH',
  latDeg: 5.647,
  lonDeg: 100.4877,
});
