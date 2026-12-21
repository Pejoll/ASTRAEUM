/**
 * ASTRAEUM — Unified Interactive Celestial Sky SVG Layer
 *
 * Renders scientifically accurate, location-aware celestial layers in 2560x1440 SVG space:
 * 1. Independently configurable celestial reference systems:
 *    - Celestial Equator, Ecliptic, Galactic Plane, Celestial Poles (NCP/SCP),
 *      Local Meridian, Local Horizon + cardinal compass points, Zenith & Nadir, Alt/Az Grid.
 * 2. All 88 official IAU constellations (stick figures, bright star nodes, labels,
 *    automatic HUD clearance in Observatory mode, full-sky expansion in Planetarium mode,
 *    and 2 pooled rhythmic random star glares).
 * 3. Real-time Solar System objects (Sun, Moon with real phase orientation, Mercury..Neptune
 *    with Saturn rings & Jupiter Galilean moon ticks) at their true topocentric Alt/Az.
 * 4. Interactive bright named star reticles & hover/click picking across all sky objects.
 */

import { svgEl, fourPointStarPath, fmt } from './svg-utils.js';
import {
  formatCompassCardinal,
  formatRightAscension,
  formatSignedDeg,
  rotateUnitToHorizontal,
} from '../astronomy/astronomy-core.js';
import {
  STAGE_H,
  STAGE_W,
  projectHorizontalToStage,
  sampleAltitudeCircle,
  sampleGreatCircle,
  sampleLocalMeridian,
  segmentsToSvgPath,
} from '../astronomy/sky-projection.js';
import { DEEP_SKY_OBJECTS, isDsoTonightBest } from '../astronomy/dso-catalog.js';
import { getLocale, localizeBodyName, localizeConstellationName } from '../core/i18n.js';

export function createCelestialSkyLayer(parentSvg, { onHover = null, onSelect = null } = {}) {
  const root = svgEl('g', {
    id: 'layer-celestial-sky',
    class: 'celestial-sky-layer',
  });

  // --- Sub-layer 1: Celestial Reference Systems ---
  const refGroup = svgEl('g', { id: 'layer-sky-references', class: 'sky-references-layer' });
  const refPaths = {
    grid: svgEl('path', { class: 'sky-ref-line sky-ref-grid', d: '' }),
    equator: svgEl('path', { class: 'sky-ref-line sky-ref-equator', d: '' }),
    ecliptic: svgEl('path', { class: 'sky-ref-line sky-ref-ecliptic', d: '' }),
    galactic: svgEl('path', { class: 'sky-ref-line sky-ref-galactic', d: '' }),
    meridian: svgEl('path', { class: 'sky-ref-line sky-ref-meridian', d: '' }),
    horizon: svgEl('path', { class: 'sky-ref-line sky-ref-horizon', d: '' }),
  };
  for (const el of Object.values(refPaths)) refGroup.appendChild(el);

  const horizonLabelsGroup = svgEl('g', { class: 'sky-horizon-cardinals' });
  const cardinalDirs = [
    ['N', 0],
    ['NE', 45],
    ['E', 90],
    ['SE', 135],
    ['S', 180],
    ['SW', 225],
    ['W', 270],
    ['NW', 315],
  ];
  const cardinalEls = cardinalDirs.map(([label, az]) => {
    const t = svgEl('text', { class: 'sky-cardinal-label', 'text-anchor': 'middle' }, label);
    horizonLabelsGroup.appendChild(t);
    return { label, az, el: t };
  });
  refGroup.appendChild(horizonLabelsGroup);

  // Poles + Zenith/Nadir markers
  const makeMarker = (cls, text) => {
    const g = svgEl('g', { class: `sky-point-marker ${cls}` });
    g.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 4.5, class: 'sky-marker-ring' }));
    g.appendChild(svgEl('line', { x1: -8, y1: 0, x2: 8, y2: 0, class: 'sky-marker-cross' }));
    g.appendChild(svgEl('line', { x1: 0, y1: -8, x2: 0, y2: 8, class: 'sky-marker-cross' }));
    const lbl = svgEl('text', { x: 10, y: 3, class: 'sky-marker-label' }, text);
    g.appendChild(lbl);
    g.style.display = 'none';
    refGroup.appendChild(g);
    return g;
  };

  const markers = {
    ncp: makeMarker('is-pole', 'NCP'),
    scp: makeMarker('is-pole', 'SCP'),
    zenith: makeMarker('is-zenith', 'ZENITH'),
    nadir: makeMarker('is-nadir', 'NADIR'),
  };

  // Active meteor shower radiant markers (shown in Planetarium mode)
  const radiantMarkers = Array.from({ length: 3 }, () => {
    const g = svgEl('g', { class: 'sky-point-marker is-radiant' });
    g.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 9, class: 'sky-marker-ring', 'stroke-dasharray': '2.5 3' }));
    g.appendChild(svgEl('line', { x1: -12, y1: 0, x2: -4, y2: 0, class: 'sky-marker-cross' }));
    g.appendChild(svgEl('line', { x1: 4, y1: 0, x2: 12, y2: 0, class: 'sky-marker-cross' }));
    g.appendChild(svgEl('line', { x1: 0, y1: -12, x2: 0, y2: -4, class: 'sky-marker-cross' }));
    g.appendChild(svgEl('line', { x1: 0, y1: 4, x2: 0, y2: 12, class: 'sky-marker-cross' }));
    const lbl = svgEl('text', { x: 14, y: 3, class: 'sky-marker-label' }, '');
    g.appendChild(lbl);
    g.style.display = 'none';
    refGroup.appendChild(g);
    return { g, lbl };
  });

  root.appendChild(refGroup);

  // --- Sub-layer 1b: Long-Exposure Star & Planet Trails (Planetarium mode) ---
  const trailsGroup = svgEl('g', { id: 'layer-star-trails', class: 'star-trails-layer' });
  trailsGroup.style.display = 'none';
  root.appendChild(trailsGroup);

  // --- Sub-layer 2: 88 Official IAU Constellations ---
  const constGroup = svgEl('g', { id: 'layer-constellations', class: 'constellation-layer' });
  root.appendChild(constGroup);

  // --- Sub-layer 3: Interactive Bright Star Markers & Labels ---
  const brightStarsGroup = svgEl('g', { id: 'layer-bright-stars', class: 'bright-stars-layer' });
  root.appendChild(brightStarsGroup);

  // --- Sub-layer 3b: Deep-Sky Objects (30 Messier & Southern Sky Gems) ---
  const dsoGroup = svgEl('g', { id: 'layer-deep-sky', class: 'dso-layer' });
  root.appendChild(dsoGroup);

  // --- Sub-layer 4: Real-Time Solar System Objects (Sun, Moon, 7 Planets) ---
  const planetsGroup = svgEl('g', { id: 'layer-solar-system', class: 'solar-system-layer' });
  root.appendChild(planetsGroup);

  // --- Sub-layer 5: 2 Pooled Rhythmic Star Glares (zero runtime DOM allocation) ---
  const glareGroup = svgEl('g', { class: 'constellation-glare-layer' });
  const glarePool = [0, 1].map(() => {
    const g = svgEl('g', { class: 'constellation-glare', opacity: '0' });
    g.style.display = 'none';
    g.style.pointerEvents = 'none';
    g.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 12, fill: 'url(#star-flare-grad)', opacity: '0.68' }));
    g.appendChild(svgEl('path', { d: fourPointStarPath(0, 0, 22, 1.9), fill: '#ffffff', opacity: '0.95' }));
    g.appendChild(
      svgEl('path', {
        d: fourPointStarPath(0, 0, 10, 1.3),
        fill: '#e7e2f2',
        opacity: '0.72',
        transform: 'rotate(45)',
      }),
    );
    glareGroup.appendChild(g);
    return { el: g, active: false, age: 0, duration: 0.5, x: 0, y: 0, rotStart: 0, starKey: '' };
  });
  root.appendChild(glareGroup);

  parentSvg.appendChild(root);

  let constellationItems = [];
  let planetNodes = new Map();
  let brightStarPool = [];
  let visibleOpenStars = [];
  let glareCooldown = 0.4;
  let selectedKey = null;
  let lastRenderSignature = '';
  let isDomeMode = false;
  const trailHistory = new Map(); // id -> { color, isPlanet, points: [[x,y], ...] }
  const trailPathPool = [];
  let lastTrailViewKey = '';

  function attachInteractiveHandlers(el, getPayload) {
    el.classList.add('is-interactive');
    el.addEventListener('pointerenter', () => {
      if (!onHover || isDomeMode) return;
      const payload = getPayload();
      // In clock mode (!isDomeMode), only reveal constellation names on click, not hover
      if (payload.type === 'constellation') return;
      onHover(payload);
    });
    el.addEventListener('pointerleave', () => {
      if (onHover) onHover(null);
    });
    el.addEventListener('click', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      const payload = getPayload();
      selectedKey = selectedKey === payload.selectionKey ? null : payload.selectionKey;
      syncSelectionClasses();
      if (onSelect) onSelect(selectedKey ? payload : null);
    });
  }

  function syncSelectionClasses() {
    for (const item of constellationItems) {
      const isSel = selectedKey === `constellation:${item.id}`;
      item.element.classList.toggle('is-selected', isSel);
    }
    for (const [id, node] of planetNodes.entries()) {
      node.root.classList.toggle('is-selected', selectedKey === `body:${id}`);
    }
    for (const bs of brightStarPool) {
      bs.root.classList.toggle('is-selected', Boolean(bs.currentKey && selectedKey === bs.currentKey));
    }
    for (const dso of dsoNodes) {
      dso.root.classList.toggle('is-selected', selectedKey === `dso:${dso.obj.id}`);
    }
  }

  // Reference-line hover hints
  const refDescriptions = {
    equator: { title: 'Celestial Equator', category: 'Reference Circle', subtitle: 'Declination 0°00′ · Projection of Earth’s equator onto the celestial sphere' },
    ecliptic: { title: 'Ecliptic Plane', category: 'Reference Circle', subtitle: 'Apparent annual path of the Sun · Inclined 23°26′ to the celestial equator' },
    galactic: { title: 'Galactic Equator', category: 'Reference Circle', subtitle: 'IAU Galactic Latitude b = 0° · Midplane of the Milky Way Galaxy' },
    meridian: { title: 'Local Meridian', category: 'Reference Circle', subtitle: 'North–Zenith–South great circle · Hour Angle 0h (culmination line)' },
    horizon: { title: 'Local Horizon', category: 'Reference Circle', subtitle: 'Apparent Altitude 0° · Boundary of local celestial visibility' },
  };
  for (const [key, info] of Object.entries(refDescriptions)) {
    const pathEl = refPaths[key];
    pathEl.classList.add('is-interactive');
    pathEl.addEventListener('pointerenter', () => {
      if (isDomeMode) return;
      if (onHover) onHover({ type: 'reference', selectionKey: `ref:${key}`, ...info });
    });
    pathEl.addEventListener('pointerleave', () => {
      if (onHover) onHover(null);
    });
  }

  function setConstellationsCatalog(constellations) {
    constGroup.replaceChildren();
    constellationItems = constellations.map((c) => {
      const g = svgEl('g', {
        class: 'constellation-group',
        'data-constellation': c.id,
      });

      const hitRect = svgEl('rect', {
        x: 0,
        y: 0,
        width: 10,
        height: 10,
        fill: 'transparent',
        class: 'constellation-hit-area',
      });
      g.appendChild(hitRect);

      const pathEl = svgEl('path', { class: 'constellation-edge', d: '' });
      g.appendChild(pathEl);

      // Highlight nodes for brightest stars in the constellation
      const starNodes = (c.brightest || []).slice(0, 3).map((b) => {
        const dot = svgEl('circle', { r: fmt(Math.max(1.8, Math.min(3.4, 3.0 - b.mag * 0.25))), class: 'constellation-star-core' });
        g.appendChild(dot);
        return { ...b, el: dot };
      });

      const label = svgEl('text', { class: 'constellation-label' }, c.name);
      const coordsLabel = svgEl('text', { class: 'constellation-coords' }, '');
      g.appendChild(label);
      g.appendChild(coordsLabel);
      constGroup.appendChild(g);

      const item = {
        ...c,
        element: g,
        hitRect,
        pathEl,
        starNodes,
        label,
        coordsLabel,
        visible: false,
        altDeg: 0,
        azDeg: 0,
      };

      attachInteractiveHandlers(g, () => ({
        type: 'constellation',
        selectionKey: `constellation:${item.id}`,
        title: item.displayName,
        category: `IAU Constellation (${item.iau})`,
        subtitle: `Alt ${Math.round(item.altDeg)}° · Az ${Math.round(item.azDeg)}° (${formatCompassCardinal(item.azDeg)})`,
        data: item,
      }));

      return item;
    });
    lastRenderSignature = '';
  }

  // Pre-build a pool of 45 interactive bright-star label/hit nodes (zero per-frame DOM churn)
  for (let i = 0; i < 45; i++) {
    const g = svgEl('g', { class: 'bright-star-node' });
    g.style.display = 'none';
    const hit = svgEl('circle', { cx: 0, cy: 0, r: 12, fill: 'transparent' });
    const ring = svgEl('circle', { cx: 0, cy: 0, r: 4.8, class: 'bright-star-ring' });
    const label = svgEl('text', { x: 9, y: 3, class: 'bright-star-label' }, '');
    g.appendChild(hit);
    g.appendChild(ring);
    g.appendChild(label);
    brightStarsGroup.appendChild(g);

    const slot = { root: g, ring, label, currentData: null, currentKey: null };
    attachInteractiveHandlers(g, () => {
      const d = slot.currentData;
      return {
        type: 'star',
        selectionKey: slot.currentKey,
        title: d.star.displayName,
        category: `Star · ${d.star.spect || 'Hipparcos'} (${d.star.con})`,
        subtitle: `Mag ${d.star.mag.toFixed(2)} · Alt ${Math.round(d.altDeg)}° · Az ${Math.round(d.azDeg)}°`,
        data: d,
      };
    });
    brightStarPool.push(slot);
  }

  // Pre-build 30 engraved Deep-Sky Object markers (Galaxy oval, Nebula dashed box, Open/Globular cluster)
  const dsoNodes = DEEP_SKY_OBJECTS.map((obj) => {
    const g = svgEl('g', { class: `dso-node dso-type-${obj.type.toLowerCase()}`, 'data-dso': obj.id });
    g.style.display = 'none';
    g.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 12, fill: 'transparent' }));
    if (obj.type === 'G') {
      g.appendChild(svgEl('ellipse', { cx: 0, cy: 0, rx: 6.5, ry: 3.4, transform: 'rotate(-28)', class: 'dso-symbol' }));
    } else if (obj.type === 'N') {
      g.appendChild(svgEl('rect', { x: -4.5, y: -4.5, width: 9, height: 9, class: 'dso-symbol dso-nebula' }));
    } else if (obj.type === 'GC') {
      g.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 4.8, class: 'dso-symbol' }));
      g.appendChild(svgEl('line', { x1: -4.8, y1: 0, x2: 4.8, y2: 0, class: 'dso-symbol' }));
      g.appendChild(svgEl('line', { x1: 0, y1: -4.8, x2: 0, y2: 4.8, class: 'dso-symbol' }));
    } else {
      g.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 5.0, class: 'dso-symbol dso-open' }));
    }
    const label = svgEl('text', { x: 9, y: 3, class: 'dso-label' }, obj.id);
    g.appendChild(label);
    dsoGroup.appendChild(g);

    const record = { obj, root: g, label, altDeg: 0, azDeg: 0 };
    attachInteractiveHandlers(g, () => ({
      type: 'dso',
      selectionKey: `dso:${obj.id}`,
      title: `${obj.id} · ${obj.name}`,
      category: `${obj.typeName} (${obj.con})`,
      subtitle: `Mag ${obj.mag.toFixed(1)} · Alt ${Math.round(record.altDeg)}° · Az ${Math.round(record.azDeg)}°`,
      data: { ...obj, altDeg: record.altDeg, azDeg: record.azDeg },
    }));
    return record;
  });

  function ensurePlanetNode(id, meta) {
    if (planetNodes.has(id)) return planetNodes.get(id);
    const g = svgEl('g', { class: `sky-body-node sky-body-${id}`, 'data-body': id });
    g.style.display = 'none';

    const hit = svgEl('circle', { cx: 0, cy: 0, r: 18, fill: 'transparent' });
    const halo = svgEl('circle', { cx: 0, cy: 0, r: id === 'sun' ? 16 : id === 'moon' ? 14 : 9, class: 'sky-body-halo' });
    const isInnerPhase = id === 'venus' || id === 'mercury';
    const discR = id === 'sun' ? 7.5 : id === 'moon' ? 6.8 : id === 'jupiter' || id === 'venus' ? 4.4 : 3.4;
    const disc = svgEl('circle', {
      cx: 0,
      cy: 0,
      r: discR,
      fill: isInnerPhase ? 'rgba(14, 10, 26, 0.88)' : (meta.color || '#f4f0ff'),
      stroke: isInnerPhase ? (meta.accent || '#f4f0ff') : 'none',
      'stroke-width': isInnerPhase ? '0.6' : '0',
      class: 'sky-body-disc',
    });

    g.appendChild(hit);
    g.appendChild(halo);

    let ringEl = null;
    if (id === 'saturn') {
      ringEl = svgEl('ellipse', {
        cx: 0,
        cy: 0,
        rx: 9.5,
        ry: 3.1,
        fill: 'none',
        stroke: meta.accent || '#e5d4a0',
        'stroke-width': '1.2',
        opacity: '0.88',
      });
      g.appendChild(ringEl);
    }

    g.appendChild(disc);

    // Telescopic lit phase overlay for inner planets (Venus & Mercury)
    let phaseEl = null;
    if (isInnerPhase) {
      phaseEl = svgEl('path', { fill: meta.color || '#f4f0ff' });
      g.appendChild(phaseEl);
    }

    // Optional tiny Galilean moon dots for Jupiter
    let moonDots = null;
    if (id === 'jupiter') {
      moonDots = [0, 1, 2, 3].map(() => {
        const dot = svgEl('circle', { cx: 0, cy: 0, r: 1.2, fill: '#f0edf7', opacity: '0.85' });
        g.appendChild(dot);
        return dot;
      });
    }

    const label = svgEl('text', { x: 12, y: 3, class: 'sky-body-label' }, meta.name.toUpperCase());
    g.appendChild(label);
    planetsGroup.appendChild(g);

    const record = { root: g, disc, discR, phaseEl, halo, ringEl, moonDots, label, currentBody: null };
    attachInteractiveHandlers(g, () => {
      const b = record.currentBody;
      return {
        type: id === 'moon' ? 'moon' : id === 'sun' ? 'sun' : 'planet',
        selectionKey: `body:${id}`,
        title: b.name,
        category: b.category,
        subtitle: `Alt ${Math.round(b.altDeg)}° · Az ${Math.round(b.azDeg)}° (${formatCompassCardinal(b.azDeg)})${b.mag !== null && b.mag !== undefined ? ` · Mag ${b.mag.toFixed(1)}` : ''}`,
        data: b,
      };
    });

    planetNodes.set(id, record);
    return record;
  }

  function update(
    snapshot,
    view,
    settings,
    pickableBrightStars = null,
    { force = false, milkyWayOpacity = 1.0, magLimit = 5.8 } = {},
  ) {
    if (!snapshot || !snapshot.matrices) return;
    const isDome = view.mode === 'dome';
    const fullView = Boolean(isDome && view.fullView);
    isDomeMode = isDome;

    const sig = [
      snapshot.time.gmstDeg.toFixed(2),
      snapshot.location.lat.toFixed(3),
      snapshot.location.lon.toFixed(3),
      view.mode,
      fullView ? 1 : 0,
      Math.round((view.centerAzDeg ?? 180) * 10),
      Math.round((view.centerAltDeg ?? 90) * 10),
      (view.zoom ?? 1).toFixed(2),
      settings.showConstellations,
      settings.showConstellationLabels,
      settings.showStarLabels,
      settings.showPlanets,
      settings.showPlanetLabels,
      settings.showCelestialEquator,
      settings.showEcliptic,
      settings.showGalacticPlane,
      settings.showCelestialPoles,
      settings.showMeridian,
      settings.showHorizon,
      settings.showZenithNadir,
      settings.showAltAzGrid,
      settings.showDeepSky,
      settings.tonightsBestDsoOnly,
      settings.showMilkyWay,
      settings.showStarTrails,
      settings.language || 'en',
      snapshot.iss ? `${Math.round(snapshot.iss.altDeg)}:${Math.round(snapshot.iss.azDeg)}` : 'no-iss',
      milkyWayOpacity.toFixed(2),
      magLimit.toFixed(2),
    ].join('|');

    if (!force && sig === lastRenderSignature) return;
    lastRenderSignature = sig;

    const { eqjToHor, eqdToHor, eclToHor, galToHor } = snapshot.matrices;

    // 1. Update Reference Circles
    refPaths.equator.style.display = settings.showCelestialEquator ? '' : 'none';
    if (settings.showCelestialEquator) {
      refPaths.equator.setAttribute('d', segmentsToSvgPath(sampleGreatCircle(eqdToHor, view, 144, !isDome)));
    }

    refPaths.ecliptic.style.display = settings.showEcliptic ? '' : 'none';
    if (settings.showEcliptic) {
      refPaths.ecliptic.setAttribute('d', segmentsToSvgPath(sampleGreatCircle(eclToHor, view, 144, !isDome)));
    }

    refPaths.galactic.style.display = settings.showGalacticPlane ? '' : 'none';
    if (settings.showGalacticPlane) {
      refPaths.galactic.setAttribute('d', segmentsToSvgPath(sampleGreatCircle(galToHor, view, 144, !isDome)));
    }

    refPaths.meridian.style.display = settings.showMeridian ? '' : 'none';
    if (settings.showMeridian) {
      refPaths.meridian.setAttribute('d', segmentsToSvgPath(sampleLocalMeridian(view, 96)));
    }

    refPaths.horizon.style.display = settings.showHorizon ? '' : 'none';
    horizonLabelsGroup.style.display = settings.showHorizon ? '' : 'none';
    if (settings.showHorizon) {
      const cardDict = getLocale(settings.language || 'en').cardinals;
      refPaths.horizon.setAttribute('d', segmentsToSvgPath(sampleAltitudeCircle(0, view, 144)));
      for (const c of cardinalEls) {
        const pt = projectHorizontalToStage(0, c.az, view);
        if (pt.inFront && pt.x > 40 && pt.x < STAGE_W - 40 && pt.y > 40 && pt.y < STAGE_H - 30) {
          c.el.style.display = '';
          c.el.textContent = cardDict[c.label] || c.label;
          c.el.setAttribute('x', fmt(pt.x));
          c.el.setAttribute('y', fmt(pt.y + 18));
        } else {
          c.el.style.display = 'none';
        }
      }
    }

    refPaths.grid.style.display = settings.showAltAzGrid ? '' : 'none';
    if (settings.showAltAzGrid) {
      const gridSegs = [
        ...sampleAltitudeCircle(30, view, 120),
        ...sampleAltitudeCircle(60, view, 120),
      ];
      refPaths.grid.setAttribute('d', segmentsToSvgPath(gridSegs));
    }

    // Poles & Zenith/Nadir
    const placePointMarker = (el, visible, altDeg, azDeg) => {
      if (!visible) {
        el.style.display = 'none';
        return;
      }
      const pt = projectHorizontalToStage(altDeg, azDeg, view);
      if (pt.inFront && pt.x > 40 && pt.x < STAGE_W - 40 && pt.y > 40 && pt.y < STAGE_H - 40) {
        el.style.display = '';
        el.setAttribute('transform', `translate(${fmt(pt.x)}, ${fmt(pt.y)})`);
      } else {
        el.style.display = 'none';
      }
    };

    const ncp = rotateUnitToHorizontal(eqdToHor, 0, 0, 1, false);
    const scp = rotateUnitToHorizontal(eqdToHor, 0, 0, -1, false);
    placePointMarker(markers.ncp, settings.showCelestialPoles && (fullView || ncp.altDeg > -5), ncp.altDeg, ncp.azDeg);
    placePointMarker(markers.scp, settings.showCelestialPoles && (fullView || scp.altDeg > -5), scp.altDeg, scp.azDeg);
    placePointMarker(markers.zenith, settings.showZenithNadir, 90, 0);
    placePointMarker(markers.nadir, settings.showZenithNadir && isDome, -90, 0);

    // 2. Update All 88 IAU Constellations
    constGroup.style.display = settings.showConstellations ? '' : 'none';
    const nextOpenStars = [];

    if (settings.showConstellations) {
      for (const item of constellationItems) {
        const centroidHor = rotateUnitToHorizontal(eqjToHor, item.ux, item.uy, item.uz, true);
        item.altDeg = centroidHor.altDeg;
        item.azDeg = centroidHor.azDeg;

        let pathD = '';
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        let maxAlt = -90;
        let visibleVertices = 0;

        for (const poly of item.lineVecs) {
          let segOpen = false;
          let prevPt = null;
          for (const v of poly) {
            const h = rotateUnitToHorizontal(eqjToHor, v.ux, v.uy, v.uz, true);
            if (h.altDeg > maxAlt) maxAlt = h.altDeg;
            const pt = projectHorizontalToStage(h.altDeg, h.azDeg, view);

            if ((!fullView && h.altDeg < -1.0) || !pt.inFront) {
              segOpen = false;
              prevPt = null;
              continue;
            }
            if (prevPt && Math.hypot(pt.x - prevPt.x, pt.y - prevPt.y) > 480) {
              segOpen = false;
            }

            pathD += `${segOpen ? 'L' : 'M'}${pt.x.toFixed(1)},${pt.y.toFixed(1)} `;
            segOpen = true;
            prevPt = pt;

            if (pt.x >= 20 && pt.x <= STAGE_W - 20 && pt.y >= 20 && pt.y <= STAGE_H - 20) {
              visibleVertices++;
              if (pt.x < minX) minX = pt.x;
              if (pt.x > maxX) maxX = pt.x;
              if (pt.y < minY) minY = pt.y;
              if (pt.y > maxY) maxY = pt.y;
            }
          }
        }

        const isVisible = visibleVertices >= 2 && (fullView || maxAlt > 1.5) && Number.isFinite(minX);
        item.visible = isVisible;
        if (!isVisible) {
          item.element.style.display = 'none';
          continue;
        }

        item.element.style.display = '';
        item.pathEl.setAttribute('d', pathD.trim());

        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        const horizonFade = fullView
          ? (maxAlt >= 0 ? 1.0 : 0.45)
          : Math.max(0.22, Math.min(1.0, (maxAlt - 1) / 14));
        const dClock = isDome ? 9999 : Math.hypot(cx - 1340, cy - 645);
        const clockClearance = dClock < 370 ? 0.28 : dClock < 480 ? 0.65 : 1.0;
        item.element.style.opacity = fmt(horizonFade * clockClearance);

        item.hitRect.setAttribute('x', fmt(minX - 18));
        item.hitRect.setAttribute('y', fmt(minY - 18));
        item.hitRect.setAttribute('width', fmt(Math.max(36, maxX - minX + 36)));
        item.hitRect.setAttribute('height', fmt(Math.max(36, maxY - minY + 36)));

        // Position brightest star dots & collect open-sky glare candidates
        let anchorPt = { x: cx, y: cy };
        let bestDist = -1;
        for (const sn of item.starNodes) {
          const raRad = (sn.ra * Math.PI) / 180;
          const decRad = (sn.dec * Math.PI) / 180;
          const h = rotateUnitToHorizontal(
            eqjToHor,
            Math.cos(decRad) * Math.cos(raRad),
            Math.cos(decRad) * Math.sin(raRad),
            Math.sin(decRad),
            true,
          );
          const pt = projectHorizontalToStage(h.altDeg, h.azDeg, view);
          if ((fullView || h.altDeg > 0) && pt.inFront && pt.x > 40 && pt.x < STAGE_W - 40 && pt.y > 40 && pt.y < STAGE_H - 40) {
            sn.el.style.display = '';
            sn.el.setAttribute('cx', fmt(pt.x));
            sn.el.setAttribute('cy', fmt(pt.y));
            const dc = isDome ? 9999 : Math.hypot(pt.x - 1340, pt.y - 645);
            if (dc > bestDist) {
              bestDist = dc;
              anchorPt = pt;
            }
            if (h.altDeg > 8 && dc > 440) {
              nextOpenStars.push({ x: pt.x, y: pt.y, key: `${item.id}:${sn.hip}` });
            }
          } else {
            sn.el.style.display = 'none';
          }
        }

        const isSel = selectedKey === `constellation:${item.id}`;
        const showLbl = settings.showConstellationLabels && (isDome || item.rank <= 2 || isSel);
        item.label.style.display = showLbl || isSel ? '' : 'none';
        item.coordsLabel.style.display = showLbl || isSel ? '' : 'none';

        if (anchorPt) {
          const nearRight = anchorPt.x > 2180;
          const lx = nearRight ? anchorPt.x - 14 : anchorPt.x + 14;
          let ly = Math.max(88, Math.min(STAGE_H - 90, anchorPt.y - 10));
          const anchor = nearRight ? 'end' : 'start';

          if (!isDome) {
            if ((lx > 2020 || (anchor === 'start' && lx > 1920)) && ly < 180) ly = 190;
            if (lx < 520 && ly < 180) ly = 190;
            if (lx > 2060 && lx < 2400 && ly > 540 && ly < 875) ly = ly < 690 ? 525 : 888;
            if (lx > 270 && lx < 560 && ly > 220 && ly < 480) ly = ly < 350 ? 205 : 495;
          }

          item.label.textContent = localizeConstellationName(item.name, settings.language || 'en').toUpperCase();
          item.label.setAttribute('x', fmt(lx));
          item.label.setAttribute('y', fmt(ly));
          item.label.setAttribute('text-anchor', anchor);
          item.coordsLabel.setAttribute('x', fmt(lx));
          item.coordsLabel.setAttribute('y', fmt(ly + 14));
          item.coordsLabel.setAttribute('text-anchor', anchor);
          item.coordsLabel.textContent = `${item.iau} · ALT ${Math.round(centroidHor.altDeg)}° · AZ ${Math.round(centroidHor.azDeg)}°`;
        }
      }
    }
    visibleOpenStars = nextOpenStars;

    // 3. Update Bright Named Star Interactive Nodes
    if (Array.isArray(pickableBrightStars)) {
      const limit = isDome ? 45 : 22;
      let used = 0;
      for (const bs of pickableBrightStars) {
        if (used >= limit || used >= brightStarPool.length) break;
        if (!isDome && Math.hypot(bs.x - 1340, bs.y - 645) < 420) continue;
        const slot = brightStarPool[used++];
        slot.currentData = bs;
        slot.currentKey = `star:${bs.star.hip || bs.star.displayName}`;
        slot.root.style.display = '';
        slot.root.setAttribute('transform', `translate(${fmt(bs.x)}, ${fmt(bs.y)})`);
        // Never clutter clock modes with star text labels; show star names only in Planetarium mode
        slot.label.style.display = isDome && settings.showStarLabels ? '' : 'none';
        slot.label.textContent = bs.star.name || bs.star.bf;
      }
      for (let i = used; i < brightStarPool.length; i++) {
        brightStarPool[i].root.style.display = 'none';
        brightStarPool[i].currentData = null;
        brightStarPool[i].currentKey = null;
      }
    }

    // 3b. Update Active Meteor Shower Radiant Markers (Planetarium mode)
    const activeShowers = isDome ? (snapshot.activeShowers || []) : [];
    let radIdx = 0;
    for (const sh of activeShowers) {
      if (radIdx >= radiantMarkers.length) break;
      if (!fullView && sh.radiantAltDeg <= 0) continue;
      const pt = projectHorizontalToStage(sh.radiantAltDeg, sh.radiantAzDeg, view);
      if (!pt.inFront || pt.x < 40 || pt.x > STAGE_W - 40 || pt.y < 40 || pt.y > STAGE_H - 40) continue;
      const slot = radiantMarkers[radIdx++];
      slot.g.style.display = '';
      slot.g.setAttribute('transform', `translate(${fmt(pt.x)}, ${fmt(pt.y)})`);
      slot.g.style.opacity = sh.radiantAltDeg < 0 ? '0.42' : '0.86';
      slot.lbl.textContent = `${sh.name.toUpperCase()} RADIANT · ZHR ${sh.zhr}`;
    }
    for (let i = radIdx; i < radiantMarkers.length; i++) {
      radiantMarkers[i].g.style.display = 'none';
    }

    // 3c. Update Deep-Sky Objects (visible in Planetarium & Celestial modes when above horizon)
    const showDso = Boolean(settings.showDeepSky);
    const bestOnly = Boolean(settings.tonightsBestDsoOnly);
    dsoGroup.style.display = showDso ? '' : 'none';
    if (showDso) {
      for (const rec of dsoNodes) {
        const h = rotateUnitToHorizontal(eqjToHor, rec.obj.ux, rec.obj.uy, rec.obj.uz, true);
        rec.altDeg = h.altDeg;
        rec.azDeg = h.azDeg;
        const isBest = isDsoTonightBest(rec.obj, h.altDeg, magLimit);
        rec.isTonightBest = isBest;
        rec.root.classList.toggle('is-tonights-best', isBest);

        if (bestOnly && !isBest) {
          rec.root.style.display = 'none';
          continue;
        }
        const pt = projectHorizontalToStage(h.altDeg, h.azDeg, view);
        const clearOfClock = isDome || Math.hypot(pt.x - 1340, pt.y - 645) > 420;
        if ((fullView || h.altDeg > 2) && pt.inFront && clearOfClock && pt.x > 40 && pt.x < STAGE_W - 40 && pt.y > 40 && pt.y < STAGE_H - 40) {
          rec.root.style.display = '';
          rec.root.setAttribute('transform', `translate(${fmt(pt.x)}, ${fmt(pt.y)})`);
          rec.root.style.opacity = fullView && h.altDeg < 0 ? '0.48' : '1';
          rec.label.style.display = isDome ? '' : 'none';
        } else {
          rec.root.style.display = 'none';
        }
      }
    }

    // 4. Update Real-Time Solar System Objects (Sun, Moon, Mercury..Neptune)
    planetsGroup.style.display = settings.showPlanets ? '' : 'none';
    if (settings.showPlanets && snapshot.solarSystem) {
      const skyList = [
        ...snapshot.solarSystem.bodies,
        {
          id: 'moon',
          name: 'Moon',
          category: `Natural Satellite · ${snapshot.lunar.phaseName}`,
          color: '#f2edf9',
          accent: '#c9b8ef',
          altDeg: snapshot.lunar.altDeg,
          azDeg: snapshot.lunar.azDeg,
          raHours: snapshot.lunar.raHours,
          decDeg: snapshot.lunar.decDeg,
          raFormatted: snapshot.lunar.raFormatted,
          decFormatted: snapshot.lunar.decFormatted,
          distanceKm: snapshot.lunar.distanceKm,
          mag: snapshot.lunar.mag,
          constellation: snapshot.lunar.constellation,
          visible: snapshot.lunar.visible,
          lunarState: snapshot.lunar,
        },
      ];

      for (const b of skyList) {
        const node = ensurePlanetNode(b.id, b);
        node.currentBody = b;

        const pt = projectHorizontalToStage(b.altDeg, b.azDeg, view);
        const above = fullView || b.altDeg > -1.0;
        if (!above || !pt.inFront || pt.x < 30 || pt.x > STAGE_W - 30 || pt.y < 30 || pt.y > STAGE_H - 30) {
          node.root.style.display = 'none';
          continue;
        }

        // In Observatory mode, avoid covering the central 3D clock face directly
        const dClock = isDome ? 9999 : Math.hypot(pt.x - 1340, pt.y - 645);
        node.root.style.display = '';
        node.root.setAttribute('transform', `translate(${fmt(pt.x)}, ${fmt(pt.y)})`);
        node.root.style.opacity = dClock < 380 ? '0.35' : (fullView && b.altDeg < 0 ? '0.52' : '1');

        node.label.style.display = settings.showPlanetLabels ? '' : 'none';
        const retroTag = b.isRetrograde ? ' ℞' : '';
        node.label.textContent = `${localizeBodyName(b.name, settings.language || 'en').toUpperCase()}${retroTag}`;

        // Venus & Mercury real telescopic illuminated phase
        if (node.phaseEl && Number.isFinite(b.phaseFraction)) {
          const r = node.discR;
          const k = Math.max(0.02, Math.min(0.99, b.phaseFraction));
          const termRx = Math.max(0.15, Math.abs(2 * k - 1) * r);
          const innerSweep = k > 0.5 ? 1 : 0;
          node.phaseEl.setAttribute(
            'd',
            `M 0 ${fmt(-r)} A ${fmt(r)} ${fmt(r)} 0 0 1 0 ${fmt(r)} A ${fmt(termRx)} ${fmt(r)} 0 0 ${innerSweep} 0 ${fmt(-r)} Z`,
          );
        }

        // Saturn ring tilt orientation
        if (node.ringEl && Number.isFinite(b.ringTiltDeg)) {
          const ry = Math.max(1.0, Math.abs(Math.sin((b.ringTiltDeg * Math.PI) / 180)) * 4.8);
          node.ringEl.setAttribute('ry', fmt(ry));
          node.ringEl.setAttribute('transform', 'rotate(-22)');
        }

        // Jupiter Galilean moons mini-orrery dots when visible
        if (node.moonDots && Array.isArray(b.galileanMoons)) {
          const showMoons = isDome || selectedKey === 'body:jupiter';
          for (let i = 0; i < 4; i++) {
            const m = b.galileanMoons[i];
            const dot = node.moonDots[i];
            if (showMoons && m) {
              dot.style.display = '';
              dot.setAttribute('cx', fmt(m.xJr * 0.72));
              dot.setAttribute('cy', fmt(-m.yJr * 0.72));
            } else {
              dot.style.display = 'none';
            }
          }
        }
      }
    }

    // 4b. Opt-in live ISS marker (only shown when enableIss is active and ISS is above horizon)
    if (snapshot.iss && (fullView || snapshot.iss.visible)) {
      const issNode = ensurePlanetNode('iss', { name: 'ISS', color: '#8ef5ff', accent: '#c9faff' });
      issNode.currentBody = {
        id: 'iss',
        name: 'ISS',
        category: 'Low Earth Orbit Station (Opt-In TLE)',
        altDeg: snapshot.iss.altDeg,
        azDeg: snapshot.iss.azDeg,
        distanceAu: snapshot.iss.rangeKm / 149597870.7,
        distanceKm: snapshot.iss.rangeKm,
        mag: -2.0,
        visible: snapshot.iss.visible,
        raFormatted: '—',
        decFormatted: '—',
        constellation: 'LEO',
        elongationDeg: 0,
      };
      const pt = projectHorizontalToStage(snapshot.iss.altDeg, snapshot.iss.azDeg, view);
      if (pt.inFront && pt.x > 30 && pt.x < STAGE_W - 30 && pt.y > 30 && pt.y < STAGE_H - 30) {
        issNode.root.style.display = '';
        issNode.root.setAttribute('transform', `translate(${fmt(pt.x)}, ${fmt(pt.y)})`);
        issNode.label.style.display = '';
        issNode.label.textContent = `ISS · ${Math.round(snapshot.iss.altDeg)}°`;
      } else {
        issNode.root.style.display = 'none';
      }
    } else if (planetNodes.has('iss')) {
      planetNodes.get('iss').root.style.display = 'none';
    }

    // 5. Long-Exposure Star & Planet Trails (Planetarium mode only)
    const trailsEnabled = isDome && Boolean(settings.showStarTrails);
    trailsGroup.style.display = trailsEnabled ? '' : 'none';
    const trailViewKey = `${view.mode}|${fullView ? 1 : 0}|${Math.round((view.centerAzDeg ?? 180) * 10)}|${Math.round((view.centerAltDeg ?? 90) * 10)}|${(view.zoom ?? 1).toFixed(2)}|${snapshot.location.lat.toFixed(2)}|${snapshot.location.lon.toFixed(2)}`;
    if (!trailsEnabled || trailViewKey !== lastTrailViewKey) {
      trailHistory.clear();
      lastTrailViewKey = trailViewKey;
      for (const p of trailPathPool) p.style.display = 'none';
    }
    if (trailsEnabled) {
      const MAX_PTS = 34;
      const recordPt = (id, x, y, color, isPlanet) => {
        let entry = trailHistory.get(id);
        if (!entry) {
          entry = { color, isPlanet, points: [] };
          trailHistory.set(id, entry);
        }
        const pts = entry.points;
        const last = pts[pts.length - 1];
        if (last) {
          const dist = Math.hypot(x - last[0], y - last[1]);
          if (dist < 1.2) return;
          if (dist > 180) pts.length = 0; // Break across projection wrap
        }
        pts.push([x, y]);
        if (pts.length > MAX_PTS) pts.shift();
      };

      if (Array.isArray(pickableBrightStars)) {
        const starCap = Math.min(36, pickableBrightStars.length);
        for (let i = 0; i < starCap; i++) {
          const bs = pickableBrightStars[i];
          if (bs.x > 20 && bs.x < STAGE_W - 20 && bs.y > 20 && bs.y < STAGE_H - 20) {
            recordPt(`s:${bs.star.hip || bs.star.displayName}`, bs.x, bs.y, 'var(--color-ink-sky)', false);
          }
        }
      }
      for (const [id, node] of planetNodes.entries()) {
        if (node.root.style.display === 'none' || !node.currentBody) continue;
        const pt = projectHorizontalToStage(node.currentBody.altDeg, node.currentBody.azDeg, view);
        if (pt.inFront && pt.x > 20 && pt.x < STAGE_W - 20 && pt.y > 20 && pt.y < STAGE_H - 20) {
          recordPt(`p:${id}`, pt.x, pt.y, node.currentBody.color || 'var(--color-accent-pale)', true);
        }
      }

      let poolIdx = 0;
      for (const entry of trailHistory.values()) {
        if (entry.points.length < 2) continue;
        let pathEl = trailPathPool[poolIdx++];
        if (!pathEl) {
          pathEl = svgEl('path', { class: 'star-trail-path', fill: 'none' });
          trailsGroup.appendChild(pathEl);
          trailPathPool.push(pathEl);
        }
        let d = `M ${fmt(entry.points[0][0])} ${fmt(entry.points[0][1])}`;
        for (let i = 1; i < entry.points.length; i++) {
          d += ` L ${fmt(entry.points[i][0])} ${fmt(entry.points[i][1])}`;
        }
        pathEl.style.display = '';
        pathEl.setAttribute('d', d);
        pathEl.setAttribute('stroke', entry.color);
        pathEl.setAttribute('stroke-width', entry.isPlanet ? '1.8' : '1.05');
        pathEl.setAttribute('stroke-opacity', entry.isPlanet ? '0.62' : '0.36');
      }
      for (let i = poolIdx; i < trailPathPool.length; i++) {
        trailPathPool[i].style.display = 'none';
      }
    }

    syncSelectionClasses();
  }

  function spawnGlare() {
    if (visibleOpenStars.length === 0) return;
    const slot = glarePool.find((g) => !g.active);
    if (!slot) return;
    const pick = visibleOpenStars[Math.floor(Math.random() * visibleOpenStars.length)];
    slot.active = true;
    slot.age = 0;
    slot.duration = 0.5;
    slot.x = pick.x;
    slot.y = pick.y;
    slot.rotStart = Math.random() * 40 - 20;
    slot.starKey = pick.key;
    slot.el.style.display = '';
    slot.el.setAttribute('opacity', '0');
  }

  function animate(dt, animationSpeed = 1.0, glow = 1.0) {
    if (animationSpeed <= 0) return;
    const step = dt * animationSpeed;
    glareCooldown -= step;
    if (glareCooldown <= 0) {
      spawnGlare();
      if (Math.random() < 0.45) spawnGlare();
      glareCooldown = 1.0;
    }

    const glowScale = Math.min(1.25, Math.max(0.25, glow));
    for (const slot of glarePool) {
      if (!slot.active) continue;
      slot.age += step;
      const t = slot.age / slot.duration;
      if (t >= 1) {
        slot.active = false;
        slot.el.style.display = 'none';
        continue;
      }
      const env = Math.pow(Math.sin(t * Math.PI), 1.25);
      const scale = 0.42 + env * 0.78;
      const rot = slot.rotStart + t * 22;
      slot.el.setAttribute('transform', `translate(${fmt(slot.x)}, ${fmt(slot.y)}) rotate(${fmt(rot)}) scale(${fmt(scale)})`);
      slot.el.setAttribute('opacity', fmt(env * 0.92 * glowScale));
    }
  }

  function clearSelection() {
    selectedKey = null;
    syncSelectionClasses();
  }

  function invalidate() {
    lastRenderSignature = '';
  }

  function searchObject(rawQuery, snapshot, namedStars = []) {
    const q = String(rawQuery || '').trim().toLowerCase();
    if (!q || !snapshot?.matrices) return { found: false };
    const { eqjToHor } = snapshot.matrices;

    const selectAndReturn = (payload, altDeg, azDeg) => {
      selectedKey = payload.selectionKey;
      syncSelectionClasses();
      if (onSelect) onSelect(payload);
      return { found: true, name: payload.title, altDeg, azDeg, category: payload.category };
    };

    // 1. Solar System bodies (Sun, Moon, 7 planets, and live ISS when enabled)
    const bodies = [
      { id: 'sun', name: 'Sun', category: 'G2V Main-Sequence Star', ...snapshot.solar, mag: -26.74, distanceLabel: `${snapshot.solar.distanceAu.toFixed(4)} AU`, angularDiameterArcsec: 1920 },
      { id: 'moon', name: 'Moon', category: `Earth Satellite · ${snapshot.lunar.phaseName}`, ...snapshot.lunar, mag: snapshot.lunar.mag, distanceLabel: `${Math.round(snapshot.lunar.distanceKm).toLocaleString()} km`, angularDiameterArcsec: snapshot.lunar.angularDiameterArcmin * 60 },
      ...(snapshot.solarSystem?.planets || []),
      ...(snapshot.iss ? [{
        id: 'iss',
        name: 'ISS',
        category: 'Low Earth Orbit Station (SGP4)',
        altDeg: snapshot.iss.altDeg,
        azDeg: snapshot.iss.azDeg,
        distanceAu: snapshot.iss.rangeKm / 149597870.7,
        distanceKm: snapshot.iss.rangeKm,
        mag: -2.0,
        visible: snapshot.iss.visible,
        raFormatted: '—',
        decFormatted: '—',
        constellation: 'LEO',
        elongationDeg: 0,
      }] : []),
    ];
    const bodyMatch = bodies.find((b) => b.name.toLowerCase() === q)
      || bodies.find((b) => b.name.toLowerCase().includes(q));
    if (bodyMatch) {
      return selectAndReturn({
        type: bodyMatch.id === 'moon' ? 'moon' : bodyMatch.id === 'sun' ? 'sun' : 'planet',
        selectionKey: `body:${bodyMatch.id}`,
        title: bodyMatch.name,
        category: bodyMatch.category,
        subtitle: `Alt ${Math.round(bodyMatch.altDeg)}° · Az ${Math.round(bodyMatch.azDeg)}° (${formatCompassCardinal(bodyMatch.azDeg)})`,
        data: bodyMatch,
      }, bodyMatch.altDeg, bodyMatch.azDeg);
    }

    // 2. All 88 IAU Constellations
    const matchCon = (c, exact) => {
      const fields = [c.name, c.displayName, c.genitive, c.id, c.iau].filter(Boolean).map((s) => s.toLowerCase());
      return exact ? fields.some((f) => f === q) : fields.some((f) => f.includes(q));
    };
    const conMatch = constellationItems.find((c) => matchCon(c, true))
      || constellationItems.find((c) => matchCon(c, false));
    if (conMatch) {
      const h = rotateUnitToHorizontal(eqjToHor, conMatch.ux, conMatch.uy, conMatch.uz, true);
      return selectAndReturn({
        type: 'constellation',
        selectionKey: `constellation:${conMatch.id}`,
        title: conMatch.name,
        category: `IAU Constellation (${conMatch.id})`,
        subtitle: `RA ${formatRightAscension(conMatch.ra / 15)} · Dec ${formatSignedDeg(conMatch.dec, 1)}`,
        data: conMatch,
      }, h.altDeg, h.azDeg);
    }

    // 3. Deep-Sky Objects (30 Messier/NGC)
    const dsoMatch = DEEP_SKY_OBJECTS.find((d) => d.id.toLowerCase() === q || d.name.toLowerCase() === q)
      || DEEP_SKY_OBJECTS.find((d) => d.id.toLowerCase().includes(q) || d.name.toLowerCase().includes(q));
    if (dsoMatch) {
      const h = rotateUnitToHorizontal(eqjToHor, dsoMatch.ux, dsoMatch.uy, dsoMatch.uz, true);
      const distStr = dsoMatch.ly >= 1e6
        ? `${(dsoMatch.ly / 1e6).toFixed(2)} M ly`
        : `${dsoMatch.ly.toLocaleString()} ly`;
      return selectAndReturn({
        type: 'dso',
        selectionKey: `dso:${dsoMatch.id}`,
        title: `${dsoMatch.id} — ${dsoMatch.name}`,
        category: `${dsoMatch.typeName} · ${dsoMatch.con}`,
        subtitle: `Mag ${dsoMatch.mag.toFixed(1)} · ${distStr}`,
        data: { ...dsoMatch, altDeg: h.altDeg, azDeg: h.azDeg },
      }, h.altDeg, h.azDeg);
    }

    // 4. Named Bright Stars from Hipparcos catalog
    const starMatch = namedStars.find((s) => (s.name || '').toLowerCase() === q || (s.displayName || '').toLowerCase() === q)
      || namedStars.find((s) => (s.name || '').toLowerCase().includes(q) || (s.displayName || '').toLowerCase().includes(q));
    if (starMatch) {
      const h = rotateUnitToHorizontal(eqjToHor, starMatch.ux, starMatch.uy, starMatch.uz, true);
      return selectAndReturn({
        type: 'star',
        selectionKey: `star:${starMatch.hip || starMatch.displayName}`,
        title: starMatch.displayName || starMatch.name,
        category: `Catalog Star · ${starMatch.con || 'IAU'}`,
        subtitle: `Mag ${starMatch.mag.toFixed(2)} · Alt ${Math.round(h.altDeg)}° · Az ${Math.round(h.azDeg)}°`,
        data: { star: starMatch, altDeg: h.altDeg, azDeg: h.azDeg },
      }, h.altDeg, h.azDeg);
    }

    return { found: false };
  }

  return {
    element: root,
    setConstellationsCatalog,
    update,
    animate,
    searchObject,
    clearSelection,
    invalidate,
    getConstellations: () => constellationItems,
    setSkyOpacity(opacity) {
      root.style.opacity = String(Math.max(0.15, Math.min(1, opacity)));
    },
  };
}
