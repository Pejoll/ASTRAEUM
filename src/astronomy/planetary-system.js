/**
 * ASTRAEUM — Real-Time Solar System Engine (Offline, VSOP87 via astronomy-engine)
 *
 * Computes accurate geocentric & topocentric apparent positions for:
 * Sun, Mercury, Venus, Earth (heliocentric reference), Mars, Jupiter (+ Galilean moons),
 * Saturn (+ ring tilt), Uranus, and Neptune, plus active planetary event detection.
 */

import {
  Astronomy,
  KM_PER_AU,
  RAD2DEG,
  formatRightAscension,
  formatSignedDeg,
  normalizeDeg,
} from './astronomy-core.js';

// Equatorial physical radii (km) for apparent angular diameter calculation
const BODY_RADIUS_KM = {
  Sun: 695700,
  Mercury: 2439.7,
  Venus: 6051.8,
  Earth: 6378.137,
  Mars: 3396.2,
  Jupiter: 71492,
  Saturn: 60268,
  Uranus: 25559,
  Neptune: 24764,
};

const PLANET_VISUALS = {
  Sun: { color: '#fff2cc', accent: '#ffd37a', glyph: '☉' },
  Mercury: { color: '#cfc8be', accent: '#a89f94', glyph: '☿' },
  Venus: { color: '#f8eed8', accent: '#e8d4a8', glyph: '♀' },
  Earth: { color: '#8ab8f0', accent: '#5d95db', glyph: '⊕' },
  Mars: { color: '#e8906b', accent: '#d16b47', glyph: '♂' },
  Jupiter: { color: '#e6cfa8', accent: '#c9a675', glyph: '♃' },
  Saturn: { color: '#e5d4a0', accent: '#cbb274', glyph: '♄' },
  Uranus: { color: '#a8dce8', accent: '#7bc3d4', glyph: '♅' },
  Neptune: { color: '#7ea2f0', accent: '#5a80d9', glyph: '♆' },
};

const SKY_BODIES = [
  Astronomy.Body.Sun,
  Astronomy.Body.Mercury,
  Astronomy.Body.Venus,
  Astronomy.Body.Mars,
  Astronomy.Body.Jupiter,
  Astronomy.Body.Saturn,
  Astronomy.Body.Uranus,
  Astronomy.Body.Neptune,
];

function computeAngularDiameterArcsec(bodyName, distAu) {
  const radiusKm = BODY_RADIUS_KM[bodyName];
  if (!radiusKm || !distAu || distAu <= 0) return null;
  const distKm = distAu * KM_PER_AU;
  return 2 * Math.asin(Math.min(1, radiusKm / distKm)) * RAD2DEG * 3600;
}

function angularSeparationDeg(ra1Deg, dec1Deg, ra2Deg, dec2Deg) {
  const r1 = (ra1Deg * Math.PI) / 180;
  const d1 = (dec1Deg * Math.PI) / 180;
  const r2 = (ra2Deg * Math.PI) / 180;
  const d2 = (dec2Deg * Math.PI) / 180;
  const cosSep =
    Math.sin(d1) * Math.sin(d2) +
    Math.cos(d1) * Math.cos(d2) * Math.cos(r1 - r2);
  return Math.acos(Math.max(-1, Math.min(1, cosSep))) * RAD2DEG;
}

/**
 * Computes daily cached rise/set times for all solar system bodies.
 */
export function computePlanetaryRiseSetCache(date, observer) {
  const searchStart = Astronomy.MakeTime(new Date(date.getTime() - 12 * 3600000));
  const map = {};
  for (const body of SKY_BODIES) {
    const rise = Astronomy.SearchRiseSet(body, observer, +1, searchStart, 2);
    const set = Astronomy.SearchRiseSet(body, observer, -1, searchStart, 2);
    map[body] = {
      riseTime: rise ? rise.date : null,
      setTime: set ? set.date : null,
    };
  }
  return map;
}

/**
 * Computes real-time apparent & geocentric positions for the full solar system.
 */
export function computeSolarSystemSnapshot(date, observer, riseSetCache = null) {
  const astroTime = Astronomy.MakeTime(date);
  const prevTime = Astronomy.MakeTime(new Date(date.getTime() - 86400000));
  const rs = riseSetCache || computePlanetaryRiseSetCache(date, observer);

  const bodies = [];
  const byId = {};

  for (const body of SKY_BODIES) {
    const eqApp = Astronomy.Equator(body, astroTime, observer, true, true);
    const eqJ2000 = Astronomy.Equator(body, astroTime, observer, false, true);
    const hor = Astronomy.Horizon(astroTime, observer, eqApp.ra, eqApp.dec, 'normal');
    const con = Astronomy.Constellation(eqJ2000.ra, eqJ2000.dec);
    const vis = PLANET_VISUALS[body];

    const isSun = body === Astronomy.Body.Sun;
    let mag = isSun ? -26.74 : null;
    let phaseFraction = 1;
    let ringTiltDeg = null;
    let elongationDeg = 0;
    let isRetrograde = false;
    let galileanMoons = null;
    let eclipticLonDeg = 0;

    if (isSun) {
      eclipticLonDeg = normalizeDeg(Astronomy.SunPosition(astroTime).elon);
    } else {
      const illum = Astronomy.Illumination(body, astroTime);
      mag = illum.mag;
      phaseFraction = illum.phase_fraction;
      if (body === Astronomy.Body.Saturn) {
        ringTiltDeg = illum.ring_tilt;
      }

      const elong = Astronomy.Elongation(body, astroTime);
      elongationDeg = elong.elongation;

      // Retrograde detection via apparent RA derivative over 24h
      const eqPrev = Astronomy.Equator(body, prevTime, observer, true, true);
      const dRa = ((eqApp.ra - eqPrev.ra + 36) % 24) - 12;
      isRetrograde = dRa < 0;

      // Geocentric ecliptic longitude for planetary alignment/elongation checks
      const geoVec = Astronomy.GeoVector(body, astroTime, true);
      eclipticLonDeg = normalizeDeg(Astronomy.Ecliptic(geoVec).elon);

      if (body === Astronomy.Body.Jupiter) {
        const jm = Astronomy.JupiterMoons(astroTime);
        // Project Galilean moons in Jupiter's equatorial plane (x=E-W in Jupiter radii, y=N-S)
        const jupR = Astronomy.JUPITER_EQUATORIAL_RADIUS_KM;
        const kmScale = KM_PER_AU / jupR;
        galileanMoons = ['io', 'europa', 'ganymede', 'callisto'].map((mName) => {
          const v = jm[mName];
          return {
            name: mName.charAt(0).toUpperCase() + mName.slice(1),
            xJr: Number((v.x * kmScale).toFixed(2)),
            yJr: Number((v.y * kmScale).toFixed(2)),
            zJr: Number((v.z * kmScale).toFixed(2)),
          };
        });
      }
    }

    const helio = isSun ? { x: 0, y: 0, z: 0 } : Astronomy.HelioVector(body, astroTime);
    const helioDistAu = Math.hypot(helio.x, helio.y, helio.z);
    const angularDiameterArcsec = computeAngularDiameterArcsec(body, eqApp.dist);

    const entry = {
      id: body.toLowerCase(),
      body,
      name: body,
      category: isSun ? 'Star (Host)' : 'Planet',
      glyph: vis.glyph,
      color: vis.color,
      accent: vis.accent,
      raHours: eqApp.ra,
      raDeg: eqApp.ra * 15,
      decDeg: eqApp.dec,
      j2000RaHours: eqJ2000.ra,
      j2000DecDeg: eqJ2000.dec,
      raFormatted: formatRightAscension(eqApp.ra),
      decFormatted: formatSignedDeg(eqApp.dec, 1),
      altDeg: hor.altitude,
      azDeg: hor.azimuth,
      distanceAu: eqApp.dist,
      distanceKm: eqApp.dist * KM_PER_AU,
      helioDistAu,
      eclipticLonDeg,
      mag,
      phaseFraction,
      angularDiameterArcsec,
      elongationDeg,
      isRetrograde,
      ringTiltDeg,
      galileanMoons,
      constellation: con.name,
      constellationSymbol: con.symbol,
      visible: hor.altitude > 0,
      riseTime: rs[body]?.riseTime ?? null,
      setTime: rs[body]?.setTime ?? null,
    };

    bodies.push(entry);
    byId[entry.id] = entry;
  }

  // Include Earth as heliocentric reference object (observer's planet)
  const earthHelio = Astronomy.HelioVector(Astronomy.Body.Earth, astroTime);
  const earthHelioDistAu = Math.hypot(earthHelio.x, earthHelio.y, earthHelio.z);
  const earthEclLon = normalizeDeg(Astronomy.EclipticLongitude(Astronomy.Body.Earth, astroTime));
  const earthEntry = {
    id: 'earth',
    body: Astronomy.Body.Earth,
    name: 'Earth',
    category: 'Home Planet (Observer)',
    glyph: PLANET_VISUALS.Earth.glyph,
    color: PLANET_VISUALS.Earth.color,
    accent: PLANET_VISUALS.Earth.accent,
    distanceAu: 0,
    distanceKm: 0,
    helioDistAu: earthHelioDistAu,
    helioLonDeg: earthEclLon,
    visible: true,
    constellation: 'Observer Reference Frame',
  };
  byId.earth = earthEntry;

  const activeEvents = detectActivePlanetaryEvents(bodies);

  return {
    bodies,
    planets: bodies.filter((b) => b.id !== 'sun'),
    earth: earthEntry,
    byId,
    activeEvents,
  };
}

/**
 * Detects astronomically accurate active planetary configurations:
 * conjunctions (apparent line-of-sight proximity), oppositions, greatest elongations,
 * retrograde motion, and apparent ecliptic groupings.
 */
export function detectActivePlanetaryEvents(bodies) {
  const planets = bodies.filter((b) => b.id !== 'sun');
  const events = [];

  // 1. Retrograde motion
  for (const p of planets) {
    if (p.isRetrograde) {
      events.push({
        type: 'retrograde',
        title: `${p.name} Retrograde`,
        body: p.name,
        description: `${p.name} shows apparent westward retrograde motion against ${p.constellation} due to Earth's relative orbital velocity.`,
      });
    }
  }

  // 2. Near-Opposition (superior planets, elongation >= 168 deg)
  for (const p of planets) {
    if (['mars', 'jupiter', 'saturn', 'uranus', 'neptune'].includes(p.id) && p.elongationDeg >= 168) {
      events.push({
        type: 'opposition',
        title: `${p.name} Near Opposition`,
        body: p.name,
        description: `${p.name} is ${p.elongationDeg.toFixed(1)}° from the Sun (nearly opposite Earth from the Sun), offering prime all-night viewing.`,
      });
    }
  }

  // 3. Greatest Elongation proximity (Mercury >= 17°, Venus >= 42°)
  const mercury = planets.find((p) => p.id === 'mercury');
  if (mercury && mercury.elongationDeg >= 17) {
    events.push({
      type: 'elongation',
      title: 'Mercury Near Greatest Elongation',
      body: 'Mercury',
      description: `Mercury is ${mercury.elongationDeg.toFixed(1)}° from the Sun, near its widest apparent separation for twilight observation.`,
    });
  }
  const venus = planets.find((p) => p.id === 'venus');
  if (venus && venus.elongationDeg >= 42) {
    events.push({
      type: 'elongation',
      title: 'Venus Near Greatest Elongation',
      body: 'Venus',
      description: `Venus is ${venus.elongationDeg.toFixed(1)}° from the Sun, prominently positioned away from solar glare.`,
    });
  }

  // 4. Close apparent planetary conjunctions (angular separation <= 5°)
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      const a = planets[i];
      const b = planets[j];
      const sep = angularSeparationDeg(a.raDeg, a.decDeg, b.raDeg, b.decDeg);
      if (sep <= 5.0) {
        events.push({
          type: 'conjunction',
          title: `${a.name}–${b.name} Conjunction`,
          body: `${a.name}/${b.name}`,
          separationDeg: sep,
          description: `Apparent sky separation of ${sep.toFixed(2)}° in ${a.constellation} (a line-of-sight perspective from Earth, not physical proximity in space).`,
        });
      }
    }
  }

  // 5. Apparent ecliptic planetary grouping (3+ naked-eye planets above horizon within 95° of ecliptic arc)
  const visibleBright = planets.filter(
    (p) => p.visible && ['mercury', 'venus', 'mars', 'jupiter', 'saturn'].includes(p.id),
  );
  if (visibleBright.length >= 3) {
    const lons = visibleBright.map((p) => p.eclipticLonDeg).sort((a, b) => a - b);
    let maxGap = 0;
    for (let i = 0; i < lons.length; i++) {
      const next = i + 1 < lons.length ? lons[i + 1] : lons[0] + 360;
      maxGap = Math.max(maxGap, next - lons[i]);
    }
    const span = 360 - maxGap;
    if (span <= 115) {
      events.push({
        type: 'alignment',
        title: `Apparent ${visibleBright.length}-Planet Ecliptic Arc`,
        body: visibleBright.map((p) => p.name).join(', '),
        description: `${visibleBright.map((p) => p.name).join(', ')} are simultaneously visible above the horizon across a ${Math.round(span)}° arc of the ecliptic—an apparent perspective caused by their shared orbital plane, not a physical alignment in space.`,
      });
    }
  }

  return events;
}
