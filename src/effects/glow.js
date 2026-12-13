/**
 * Subtle ambient luminosity modulation for SVG star-flare nodes, central observatory core aura,
 * and gentle organic 3D perspective breathing on the secondary medallion discs.
 * Driven exclusively by the centralized animation loop (zero CSS infinite animations).
 */
export function createAmbientGlowController({ svg, moonDiscElement, compassDiscElement }) {
  const starNodes = Array.from(svg.querySelectorAll('.star-node')).map((el, idx) => ({
    el,
    phase: idx * 1.17 + 0.4,
    speed: 0.75 + (idx % 4) * 0.24,
  }));

  const coreAura = svg.querySelector('.core-aura');
  const instrumentAura = svg.querySelector('.instrument-aura');

  let simTime = 0;

  return {
    update(dt, speedMultiplier = 1, glowIntensity = 1) {
      if (speedMultiplier <= 0) return;
      simTime += dt * speedMultiplier;

      const glowScale = Math.max(0.15, Math.min(1.5, glowIntensity));

      // Gentle breathing glow on central observatory core & instrument halo
      if (coreAura) {
        const pulse = 0.84 + 0.16 * Math.sin(simTime * 0.62);
        coreAura.style.opacity = (pulse * glowScale).toFixed(3);
      }
      if (instrumentAura) {
        const haloPulse = 0.88 + 0.12 * Math.sin(simTime * 0.34 + 1.2);
        instrumentAura.style.opacity = (haloPulse * glowScale).toFixed(3);
      }

      // Asynchronous starlight glints on 4-point star nodes
      for (const node of starNodes) {
        const wave = 0.5 + 0.5 * Math.sin(simTime * node.speed + node.phase);
        const opacity = (0.42 + 0.58 * (wave * wave)) * Math.min(1.15, glowScale);
        node.el.style.opacity = Math.min(1, opacity).toFixed(3);
      }

      // Subtle weightless 3D orbital tilt on the Moon & Compass medallion discs (anchored at 0,0)
      if (moonDiscElement) {
        const rotY = Math.sin(simTime * 0.28) * 12;
        const rotX = Math.cos(simTime * 0.21) * 5.5;
        moonDiscElement.style.transform = `perspective(700px) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg)`;
      }
      if (compassDiscElement) {
        const rotY = Math.cos(simTime * 0.24 + 1.1) * 10;
        const rotX = Math.sin(simTime * 0.19 + 0.6) * 4.8;
        compassDiscElement.style.transform = `perspective(700px) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg)`;
      }
    },
  };
}
