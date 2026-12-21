import {
  formatCompassCardinal,
  formatRightAscension,
  formatSignedDeg,
  formatTimeInZone,
  rotateUnitToHorizontal,
} from '../astronomy/astronomy-core.js';
import { formatLatLon } from '../astronomy/observer-location.js';
import { isDsoTonightBest } from '../astronomy/dso-catalog.js';
import { bortleToMagLimit } from '../effects/environment.js';
import {
  getLocale,
  localizeBodyName,
  localizeLunarPhase,
  localizeSectorName,
} from '../core/i18n.js';
import {
  buildAmbientCaptions,
  computeTonightSummary,
  getImminentEventBanner,
} from '../astronomy/passive-summary.js';

export const DISPLAY_MODES = Object.freeze(['observatory', 'minimal', 'telemetry', 'planetarium']);

const MODE_LABELS = Object.freeze({
  observatory: 'observatory',
  minimal: 'quiet',
  telemetry: 'celestial',
  planetarium: 'planetarium',
});

const TWILIGHT_LABELS = Object.freeze({
  day: 'DAYLIGHT',
  civil: 'CIVIL TWILIGHT',
  nautical: 'NAUTICAL TWILIGHT',
  astronomical: 'ASTRO TWILIGHT',
  night: 'ASTRO NIGHT',
});

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function kvRow(k, v) {
  return `<div class="insp-row"><span class="insp-k">${escapeHtml(k)}</span><span class="insp-v">${escapeHtml(v)}</span></div>`;
}

/**
 * Manages instrument-integrated editorial telemetry, display modes (OBSERVATORY, QUIET,
 * CELESTIAL, PLANETARIUM), object inspector, lunar panel, celestial events calendar,
 * observer location switcher, and hover tooltips.
 */
export function createDashboardController({
  settingsStore = null,
  locationManager = null,
  onModeChange = null,
  onPlanetariumView = null,
  onCloseInspector = null,
  onTimeAction = null,
  onSkySearch = null,
} = {}) {
  const root = document.getElementById('astraeum-root');
  const modeButtons = Array.from(document.querySelectorAll('.mode-item[data-mode]'));

  const dom = {
    time: document.getElementById('readout-time'),
    seconds: document.getElementById('readout-seconds'),
    meridiem: document.getElementById('readout-meridiem'),
    modeLabel: document.getElementById('readout-mode-label'),
    day: document.getElementById('readout-day'),
    date: document.getElementById('readout-date'),
    utc: document.getElementById('readout-utc'),
    lunar: document.getElementById('readout-lunar'),
    meridian: document.getElementById('meridian-label'),
    statusSector: document.getElementById('status-sector'),
    statusEpoch: document.getElementById('status-epoch'),
    twilightBadge: document.getElementById('twilight-badge'),
    observerChipName: document.getElementById('observer-chip-name'),
    observerChipCoords: document.getElementById('observer-chip-coords'),
    ephemerisJd: document.getElementById('ephem-jd'),
    ephemerisUtc: document.getElementById('ephem-utc'),
    ephemerisGmst: document.getElementById('ephem-gmst'),
    ephemerisLast: document.getElementById('ephem-last'),
    ephemerisSolar: document.getElementById('ephem-solar'),
    ephemerisSunRs: document.getElementById('ephem-sun-rs'),
    ephemerisLunar: document.getElementById('ephem-lunar'),
    ephemerisMoonRs: document.getElementById('ephem-moon-rs'),
    ephemerisPlanets: document.getElementById('ephem-planets'),
    moonDetailPanel: document.getElementById('moon-detail-strip'),
    moonDetailText: document.getElementById('moon-detail-text'),
    // Tooltip
    tooltip: document.getElementById('sky-hover-tooltip'),
    tooltipTitle: document.getElementById('tooltip-title'),
    tooltipCat: document.getElementById('tooltip-cat'),
    tooltipSub: document.getElementById('tooltip-sub'),
    // Inspector drawer
    inspectorPanel: document.getElementById('sky-inspector-panel'),
    inspectorCat: document.getElementById('inspector-category'),
    inspectorTitle: document.getElementById('inspector-title'),
    inspectorBody: document.getElementById('inspector-body'),
    inspectorClose: document.getElementById('inspector-close'),
    // Events drawer
    eventsTrigger: document.getElementById('events-trigger'),
    eventsPanel: document.getElementById('events-panel'),
    eventsBody: document.getElementById('events-body'),
    eventsClose: document.getElementById('events-close'),
    // Observer drawer
    observerTrigger: document.getElementById('observer-trigger'),
    observerPanel: document.getElementById('observer-panel'),
    observerClose: document.getElementById('observer-close'),
    observerTelemetry: document.getElementById('observer-telemetry'),
    savedList: document.getElementById('saved-observatories-list'),
    presetSelect: document.getElementById('observer-preset-select'),
    obsNameInput: document.getElementById('obs-name-input'),
    obsLatInput: document.getElementById('obs-lat-input'),
    obsLonInput: document.getElementById('obs-lon-input'),
    obsElevInput: document.getElementById('obs-elev-input'),
    obsTzInput: document.getElementById('obs-tz-input'),
    obsApplyBtn: document.getElementById('obs-apply-btn'),
    obsSaveBtn: document.getElementById('obs-save-btn'),
    obsAutoBtn: document.getElementById('obs-auto-btn'),
    obsStatusMsg: document.getElementById('obs-status-msg'),
    // Planetarium bar & Time-travel strip
    planetariumHide: document.getElementById('planetarium-hide-btn'),
    planetariumShow: document.getElementById('planetarium-show-btn'),
    planetariumExit: document.getElementById('planetarium-exit-btn'),
    skySearchInput: document.getElementById('sky-search-input'),
    timeTravelBar: document.getElementById('time-travel-bar'),
    timeLiveBtn: document.getElementById('time-live-btn'),
    timeSpeedBtn: document.getElementById('time-speed-btn'),
    timeReadout: document.getElementById('time-travel-readout'),
    // Passive desktop summary elements (#4, #5)
    passiveBanner: document.getElementById('passive-event-banner'),
    tonightHeading: document.getElementById('tonight-heading'),
    tonightDarkVal: document.getElementById('tonight-dark-val'),
    tonightMoonVal: document.getElementById('tonight-moon-val'),
    tonightDsoVal: document.getElementById('tonight-dso-val'),
  };

  const prev = {};
  let currentMode = 'observatory';
  let moonDetailOpen = false;
  let eventsOpen = false;
  let observerOpen = false;
  let activeInspector = null;
  let latestSnapshot = null;
  let lastEventsKey = '';
  let lastCaptionRotateMs = 0;
  let ambientCaptionIdx = 0;
  let activeBannerJumpMs = null;

  function setIfChanged(key, el, value) {
    if (el && prev[key] !== value) {
      el.textContent = value;
      prev[key] = value;
    }
  }

  function currentLang() {
    return settingsStore ? settingsStore.get().language || 'en' : 'en';
  }

  function applyLanguage(lang = currentLang()) {
    const loc = getLocale(lang);
    const sub = document.querySelector('.observatory-subtitle');
    if (sub) sub.textContent = loc.subtitle;
    if (dom.eventsTrigger) dom.eventsTrigger.textContent = loc.eventsBtn;

    // Mode switcher buttons (bottom-right)
    for (const btn of modeButtons) {
      const m = loc.modes[btn.dataset.mode];
      if (!m) continue;
      const tEl = btn.querySelector('.mode-title');
      const sEl = btn.querySelector('.mode-sub');
      if (tEl) tEl.textContent = m.title;
      if (sEl) sEl.textContent = m.sub;
    }
    setIfChanged('modeLabel', dom.modeLabel, loc.modes[currentMode]?.label || MODE_LABELS[currentMode]);

    // Time-travel strip
    document.querySelectorAll('[data-tjump]').forEach((btn) => {
      const lbl = loc.timeButtons[btn.dataset.tjump];
      if (lbl) btn.textContent = lbl;
    });
    if (dom.timeLiveBtn) dom.timeLiveBtn.textContent = loc.timeButtons.live;

    // Planetarium bar
    if (dom.skySearchInput) dom.skySearchInput.placeholder = loc.searchPlaceholder;
    document.querySelectorAll('.pbar-btn[data-pview]').forEach((btn) => {
      const v = btn.dataset.pview;
      if (v === 'zenith') btn.textContent = loc.planetarium.zenith;
      else if (loc.cardinals[v]) btn.textContent = loc.cardinals[v];
    });
    document.querySelectorAll('.pbar-toggle[data-ptoggle]').forEach((btn) => {
      const lbl = loc.planetarium[btn.dataset.ptoggle];
      if (lbl) btn.textContent = lbl;
    });
    if (dom.planetariumHide) dom.planetariumHide.textContent = loc.planetarium.hideUi;
    if (dom.planetariumShow) dom.planetariumShow.textContent = loc.planetarium.showUi;
    if (dom.planetariumExit) dom.planetariumExit.textContent = loc.planetarium.exit;

    // Drawers
    const evEyebrow = dom.eventsPanel?.querySelector('.drawer-eyebrow');
    const evTitle = dom.eventsPanel?.querySelector('.drawer-title');
    if (evEyebrow) evEyebrow.textContent = loc.eventsEyebrow;
    if (evTitle) evTitle.textContent = loc.eventsTitle;
    const obsEyebrow = dom.observerPanel?.querySelector('.drawer-eyebrow');
    const obsTitle = dom.observerPanel?.querySelector('.drawer-title');
    if (obsEyebrow) obsEyebrow.textContent = loc.observerEyebrow;
    if (obsTitle) obsTitle.textContent = loc.observerTitle;
    if (dom.obsApplyBtn) dom.obsApplyBtn.textContent = loc.applyBtn;
    if (dom.obsSaveBtn) dom.obsSaveBtn.textContent = loc.saveSiteBtn;
    if (dom.obsAutoBtn) dom.obsAutoBtn.textContent = loc.autoDetectBtn;

    lastEventsKey = '';
    if (eventsOpen) renderEventsList();
  }

  function setMode(nextMode) {
    if (!DISPLAY_MODES.includes(nextMode)) return;
    currentMode = nextMode;
    if (root) {
      root.dataset.mode = currentMode;
      // Clicking PLANETARIUM (or any other mode) restores hidden Planetarium controls
      root.classList.remove('planetarium-ui-hidden');
    }
    const loc = getLocale(currentLang());
    setIfChanged('modeLabel', dom.modeLabel, loc.modes[currentMode]?.label || MODE_LABELS[currentMode]);
    for (const btn of modeButtons) {
      btn.classList.toggle('is-active', btn.dataset.mode === currentMode);
    }
    if (onModeChange) onModeChange(currentMode);
  }

  function cycleMode() {
    const cycle = ['observatory', 'minimal', 'telemetry'];
    const idx = cycle.indexOf(currentMode);
    const next = cycle[(idx + 1) % cycle.length];
    setMode(next);
    return next;
  }

  function setEventsOpen(open) {
    eventsOpen = Boolean(open);
    if (dom.eventsPanel) dom.eventsPanel.classList.toggle('is-open', eventsOpen);
    if (dom.eventsTrigger) dom.eventsTrigger.classList.toggle('is-active', eventsOpen);
    if (eventsOpen) {
      setObserverOpen(false);
      renderEventsList();
    }
  }

  function setObserverOpen(open) {
    observerOpen = Boolean(open);
    if (dom.observerPanel) dom.observerPanel.classList.toggle('is-open', observerOpen);
    if (dom.observerTrigger) dom.observerTrigger.classList.toggle('is-active', observerOpen);
    if (observerOpen) {
      setEventsOpen(false);
      syncObserverForm();
      renderObserverTelemetry();
    }
  }

  function closeInspector() {
    activeInspector = null;
    moonDetailOpen = false;
    if (dom.inspectorPanel) dom.inspectorPanel.classList.remove('is-open');
    if (dom.moonDetailPanel) dom.moonDetailPanel.classList.remove('is-open');
    const moonEl = document.getElementById('instrument-moon');
    if (moonEl) moonEl.classList.remove('is-active');
    if (onCloseInspector) onCloseInspector();
  }

  function renderInspector(payload) {
    if (!payload) {
      closeInspector();
      return;
    }
    activeInspector = payload;
    const snap = latestSnapshot;
    const tz = snap?.location?.timeZone;
    const use24h = settingsStore ? settingsStore.get().clockFormat24h : true;

    if (dom.inspectorCat) dom.inspectorCat.textContent = (payload.category || 'CELESTIAL OBJECT').toUpperCase();
    if (dom.inspectorTitle) dom.inspectorTitle.textContent = (payload.title || '—').toUpperCase();

    let html = '';

    if (payload.type === 'moon' && snap?.lunar) {
      const m = snap.lunar;
      html += `<div class="inspector-grid">`;
      html += kvRow('PHASE', `${m.phaseName} (${m.isWaxing ? 'Waxing' : 'Waning'})`);
      html += kvRow('ILLUMINATION', `${m.illuminationPercent.toFixed(1)}%`);
      html += kvRow('LUNAR AGE', `${m.ageDays.toFixed(2)} days`);
      html += kvRow('DISTANCE', `${Math.round(m.distanceKm).toLocaleString()} km${m.isSupermoonNow ? ' · SUPERMOON' : ''}`);
      html += kvRow('ANGULAR SIZE', `${m.angularDiameterArcmin.toFixed(1)}′`);
      html += kvRow('ALT / AZ', `${m.altDeg.toFixed(1)}° / ${m.azDeg.toFixed(1)}° (${formatCompassCardinal(m.azDeg)})`);
      html += kvRow('RA / DEC', `${m.raFormatted} / ${m.decFormatted}`);
      html += kvRow('CONSTELLATION', m.constellation);
      html += kvRow('MOONRISE', formatTimeInZone(m.moonrise, tz, use24h));
      html += kvRow('MOONSET', formatTimeInZone(m.moonset, tz, use24h));
      html += kvRow('NEXT FULL MOON', m.nextFullMoon ? `${m.nextFullMoon.toISOString().slice(0, 10)}${m.isNextFullSupermoon ? ' (Supermoon)' : ''}` : '—');
      html += kvRow('NEXT NEW MOON', m.nextNewMoon ? m.nextNewMoon.toISOString().slice(0, 10) : '—');
      html += kvRow('NEXT PERIGEE', m.nextPerigee ? `${m.nextPerigee.date.toISOString().slice(0, 10)} (${Math.round(m.nextPerigee.distKm).toLocaleString()} km)` : '—');
      html += kvRow('NEXT APOGEE', m.nextApogee ? `${m.nextApogee.date.toISOString().slice(0, 10)} (${Math.round(m.nextApogee.distKm).toLocaleString()} km)` : '—');
      html += `</div>`;
    } else if ((payload.type === 'planet' || payload.type === 'sun') && payload.data) {
      const b = snap?.solarSystem?.byId?.[payload.data.id] || payload.data;
      html += `<div class="inspector-grid">`;
      html += kvRow('VISIBILITY', b.visible ? `Above Horizon (Alt ${b.altDeg.toFixed(1)}°)` : `Below Horizon (Alt ${b.altDeg.toFixed(1)}°)`);
      html += kvRow('ALT / AZ', `${b.altDeg.toFixed(1)}° / ${b.azDeg.toFixed(1)}° (${formatCompassCardinal(b.azDeg)})`);
      html += kvRow('RA / DEC', `${b.raFormatted} / ${b.decFormatted}`);
      html += kvRow('DISTANCE', `${b.distanceAu.toFixed(4)} AU (${(b.distanceKm / 1e6).toFixed(2)} M km)`);
      if (b.mag !== null && b.mag !== undefined) html += kvRow('MAGNITUDE', `${b.mag.toFixed(2)} mag`);
      if (b.angularDiameterArcsec) {
        const sizeStr = b.angularDiameterArcsec >= 120
          ? `${(b.angularDiameterArcsec / 60).toFixed(1)}′`
          : `${b.angularDiameterArcsec.toFixed(1)}″`;
        html += kvRow('ANGULAR DIAMETER', sizeStr);
      }
      if (b.id !== 'sun') {
        html += kvRow('ELONGATION', `${b.elongationDeg.toFixed(1)}°${b.isRetrograde ? ' · RETROGRADE ℞' : ''}`);
      }
      if ((b.id === 'venus' || b.id === 'mercury') && Number.isFinite(b.phaseFraction)) {
        html += kvRow('TELESCOPIC PHASE', `${(b.phaseFraction * 100).toFixed(0)}% illuminated`);
      }
      html += kvRow('RISE / SET', `${formatTimeInZone(b.riseTime, tz, use24h)} / ${formatTimeInZone(b.setTime, tz, use24h)}`);
      html += kvRow('CONSTELLATION', `${b.constellation} (${b.constellationSymbol || ''})`);
      if (b.id === 'saturn' && Number.isFinite(b.ringTiltDeg)) {
        html += kvRow('RING TILT', `${b.ringTiltDeg.toFixed(1)}°`);
      }
      html += `</div>`;

      // Jupiter Galilean Moons live schematic strip
      if (b.id === 'jupiter' && Array.isArray(b.galileanMoons)) {
        html += `<div class="drawer-section-label">GALILEAN MOONS (RELATIVE TO JUPITER)</div>`;
        html += `<div class="galilean-strip">`;
        for (const gm of b.galileanMoons) {
          const side = gm.xJr >= 0 ? `${gm.xJr.toFixed(1)} R♃ E` : `${Math.abs(gm.xJr).toFixed(1)} R♃ W`;
          html += `<span class="galilean-pill">${escapeHtml(gm.name)}: ${escapeHtml(side)}</span>`;
        }
        html += `</div>`;
      }

      // Active planetary events involving this body
      const related = (snap?.solarSystem?.activeEvents || []).filter((e) => e.body.includes(b.name));
      if (related.length > 0) {
        html += `<div class="drawer-section-label">ACTIVE CONFIGURATIONS</div>`;
        for (const ev of related) {
          html += `<p class="insp-note"><strong>${escapeHtml(ev.title)}:</strong> ${escapeHtml(ev.description)}</p>`;
        }
      }
    } else if (payload.type === 'constellation' && payload.data) {
      const c = payload.data;
      const liveHor = snap?.matrices?.eqjToHor && Number.isFinite(c.ux)
        ? rotateUnitToHorizontal(snap.matrices.eqjToHor, c.ux, c.uy, c.uz, true)
        : { altDeg: c.altDeg, azDeg: c.azDeg };
      html += `<div class="inspector-grid">`;
      html += kvRow('OFFICIAL NAME', `${c.displayName} (${c.iau})`);
      if (c.genitive) html += kvRow('GENITIVE', c.genitive);
      html += kvRow('CENTER (J2000)', `RA ${formatRightAscension(c.ra / 15)} · DEC ${formatSignedDeg(c.dec, 1)}`);
      html += kvRow('LOCAL ALT / AZ', `${liveHor.altDeg.toFixed(1)}° / ${liveHor.azDeg.toFixed(1)}° (${formatCompassCardinal(liveHor.azDeg)})`);
      html += `</div>`;
      if (c.brightest && c.brightest.length > 0) {
        html += `<div class="drawer-section-label">BRIGHTEST STARS</div>`;
        html += `<div class="inspector-grid">`;
        for (const s of c.brightest) {
          const distStr = s.ly ? `${Math.round(s.ly).toLocaleString()} ly` : 'dist. n/a';
          html += kvRow(s.name, `mag ${s.mag.toFixed(2)} · ${distStr}`);
        }
        html += `</div>`;
      }
    } else if (payload.type === 'star' && payload.data) {
      const { star, altDeg, azDeg } = payload.data;
      const liveHor = snap?.matrices?.eqjToHor && Number.isFinite(star.ux)
        ? rotateUnitToHorizontal(snap.matrices.eqjToHor, star.ux, star.uy, star.uz, true)
        : { altDeg, azDeg };
      html += `<div class="inspector-grid">`;
      html += kvRow('CATALOG ID', star.hip ? `HIP ${star.hip}` : 'Hipparcos');
      if (star.bf) html += kvRow('DESIGNATION', star.bf);
      html += kvRow('CONSTELLATION', star.con || '—');
      html += kvRow('MAGNITUDE', `${star.mag.toFixed(2)} mag`);
      html += kvRow('SPECTRAL / B-V', `${star.spect || '—'} · B−V ${star.bv >= 0 ? '+' : ''}${star.bv.toFixed(2)}`);
      html += kvRow('DISTANCE', star.ly ? `${star.ly.toLocaleString()} light-years` : 'Unknown');
      html += kvRow('J2000 RA / DEC', `${formatRightAscension(star.ra / 15)} / ${formatSignedDeg(star.dec, 2)}`);
      html += kvRow('PROPER MOTION', `${star.pmra.toFixed(1)}, ${star.pmdec.toFixed(1)} mas/yr`);
      html += kvRow('LOCAL ALT / AZ', `${liveHor.altDeg.toFixed(1)}° / ${liveHor.azDeg.toFixed(1)}° (${formatCompassCardinal(liveHor.azDeg)})`);
      html += `</div>`;
    } else if (payload.type === 'dso' && payload.data) {
      const d = payload.data;
      const liveHor = snap?.matrices?.eqjToHor && Number.isFinite(d.ux)
        ? rotateUnitToHorizontal(snap.matrices.eqjToHor, d.ux, d.uy, d.uz, true)
        : { altDeg: d.altDeg, azDeg: d.azDeg };
      const distStr = d.ly >= 1e6 ? `${(d.ly / 1e6).toFixed(2)} M light-years` : `${d.ly.toLocaleString()} light-years`;
      const magLimit = bortleToMagLimit(settingsStore ? settingsStore.get().bortleClass : 4);
      const isBest = isDsoTonightBest(d, liveHor.altDeg, magLimit);
      const obsStatus = isBest
        ? `Tonight's Best (Alt ${liveHor.altDeg.toFixed(0)}° ≥ 30°)`
        : liveHor.altDeg > 0
          ? `Above Horizon (Alt ${liveHor.altDeg.toFixed(1)}°)`
          : `Below Horizon (Alt ${liveHor.altDeg.toFixed(1)}°)`;
      html += `<div class="inspector-grid">`;
      html += kvRow('CATALOG ID', d.id);
      html += kvRow('OBJECT TYPE', d.typeName);
      html += kvRow('OBSERVABILITY', obsStatus);
      html += kvRow('CONSTELLATION', d.con);
      html += kvRow('MAGNITUDE', `${d.mag.toFixed(1)} mag`);
      html += kvRow('ANGULAR SIZE', `${d.sizeArcmin}′`);
      html += kvRow('DISTANCE', distStr);
      html += kvRow('J2000 RA / DEC', `${formatRightAscension(d.ra / 15)} / ${formatSignedDeg(d.dec, 2)}`);
      html += kvRow('LOCAL ALT / AZ', `${liveHor.altDeg.toFixed(1)}° / ${liveHor.azDeg.toFixed(1)}° (${formatCompassCardinal(liveHor.azDeg)})`);
      html += `</div>`;
    }

    if (dom.inspectorBody) dom.inspectorBody.innerHTML = html;
    if (dom.inspectorPanel) dom.inspectorPanel.classList.add('is-open');
  }

  function toggleMoonDetail(force) {
    moonDetailOpen = typeof force === 'boolean' ? force : !moonDetailOpen;
    if (moonDetailOpen && latestSnapshot?.lunar) {
      renderInspector({
        type: 'moon',
        selectionKey: 'body:moon',
        title: 'THE MOON',
        category: `NATURAL SATELLITE · ${latestSnapshot.lunar.phaseName}`,
        data: latestSnapshot.lunar,
      });
    } else {
      closeInspector();
    }
    if (dom.moonDetailPanel) {
      dom.moonDetailPanel.classList.toggle('is-open', moonDetailOpen);
    }
    return moonDetailOpen;
  }

  function renderEventsList() {
    if (!dom.eventsBody || !latestSnapshot) return;
    const events = latestSnapshot.events || [];
    const activePlanetary = latestSnapshot.solarSystem?.activeEvents || [];
    const lang = currentLang();
    const loc = getLocale(lang);
    const hourBucket = Math.floor((latestSnapshot.time?.julianDate || 0) * 24);
    const key = `${lang}|${latestSnapshot.location.lat.toFixed(2)}|${latestSnapshot.location.lon.toFixed(2)}|${hourBucket}|${events.length}|${activePlanetary.length}`;
    if (key === lastEventsKey && dom.eventsBody.childElementCount > 0) return;
    lastEventsKey = key;

    let html = '';
    if (activePlanetary.length > 0) {
      html += `<div class="drawer-section-label">${escapeHtml(loc.happeningNow)}</div>`;
      for (const ap of activePlanetary.slice(0, 3)) {
        html += `<div class="event-card is-local">
          <div class="event-card-top">
            <span class="event-name">${escapeHtml(ap.title)}</span>
            <span class="event-badge badge-local">${escapeHtml(loc.activeBadge)}</span>
          </div>
          <div class="event-desc">${escapeHtml(ap.description)}</div>
        </div>`;
      }
    }

    html += `<div class="drawer-section-label">${escapeHtml(loc.upcomingEvents)} (${escapeHtml(latestSnapshot.location.name)})</div>`;
    for (const ev of events.slice(0, 14)) {
      const badgeCls = ev.locallyVisible ? 'badge-local' : 'badge-global';
      const badgeText = ev.locallyVisible ? loc.localBadge : loc.globalBadge;
      const daysTxt = ev.daysAway < 1 ? loc.today : loc.inDays(ev.daysAway);
      html += `<div class="event-card ${ev.locallyVisible ? 'is-local' : ''}">
        <div class="event-card-top">
          <span class="event-name">${escapeHtml(ev.name)}</span>
          <div class="event-top-right">
            <button type="button" class="event-preview-btn" data-preview-ms="${ev.date.getTime()}">${escapeHtml(loc.previewBtn)}</button>
            <span class="event-badge ${badgeCls}">${escapeHtml(badgeText)}</span>
          </div>
        </div>
        <div class="event-meta">${escapeHtml(ev.localTime)} · ${escapeHtml(daysTxt)}</div>
        <div class="event-meta event-utc">${escapeHtml(ev.utcTime)}</div>
        <div class="event-vis">${escapeHtml(ev.localVisibility)}</div>
        <div class="event-desc">${escapeHtml(ev.description)}</div>
      </div>`;
    }
    dom.eventsBody.innerHTML = html;
  }

  function renderObserverTelemetry() {
    if (!dom.observerTelemetry || !latestSnapshot) return;
    const { location, time, solar, lunar } = latestSnapshot;
    const use24h = settingsStore ? settingsStore.get().clockFormat24h : true;
    const tz = location.timeZone;
    dom.observerTelemetry.innerHTML = [
      kvRow('COORDINATES', formatLatLon(location.lat, location.lon)),
      kvRow('ELEVATION', `${location.elevationM} m`),
      kvRow('TIMEZONE', `${tz}`),
      kvRow('LMST / LAST', `${time.lmstString} / ${time.lastString}`),
      kvRow('SUNRISE / SET', `${formatTimeInZone(solar.riseTime, tz, use24h)} / ${formatTimeInZone(solar.setTime, tz, use24h)}`),
      kvRow('MOONRISE / SET', `${formatTimeInZone(lunar.moonrise, tz, use24h)} / ${formatTimeInZone(lunar.moonset, tz, use24h)}`),
      kvRow('SOLAR ALT', `${solar.altDeg.toFixed(1)}° (${TWILIGHT_LABELS[solar.twilightPhase] || ''})`),
      kvRow('EQ OF TIME', `${solar.equationOfTimeFormatted || '0m 00s'} (Apparent − Mean)`),
      kvRow('LUNAR ALT', `${lunar.altDeg.toFixed(1)}° (${lunar.illuminationPercent.toFixed(0)}%)`),
    ].join('');
  }

  function syncObserverForm() {
    if (!locationManager) return;
    const active = locationManager.getActive();
    const saved = locationManager.getSaved();
    const builtins = locationManager.getBuiltins();

    if (dom.obsNameInput) dom.obsNameInput.value = active.name;
    if (dom.obsLatInput) dom.obsLatInput.value = active.lat.toFixed(4);
    if (dom.obsLonInput) dom.obsLonInput.value = active.lon.toFixed(4);
    if (dom.obsElevInput) dom.obsElevInput.value = String(active.elevationM ?? 0);
    if (dom.obsTzInput) dom.obsTzInput.value = active.timeZone || '';

    if (dom.presetSelect && dom.presetSelect.options.length === 0) {
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = '— Choose a global observatory —';
      dom.presetSelect.appendChild(placeholder);
      for (const b of builtins) {
        const opt = document.createElement('option');
        opt.value = b.id;
        opt.textContent = `${b.name} (${formatLatLon(b.lat, b.lon)})`;
        dom.presetSelect.appendChild(opt);
      }
    }
    if (dom.presetSelect) dom.presetSelect.value = builtins.some((b) => b.id === active.id) ? active.id : '';

    if (dom.savedList) {
      dom.savedList.innerHTML = '';
      for (const s of saved) {
        const row = document.createElement('div');
        row.className = `saved-item ${s.id === active.id ? 'is-active' : ''}`;
        const pickBtn = document.createElement('button');
        pickBtn.type = 'button';
        pickBtn.className = 'saved-pick-btn';
        pickBtn.textContent = s.name;
        pickBtn.addEventListener('click', () => {
          locationManager.selectPreset(s.id);
          syncObserverForm();
        });
        row.appendChild(pickBtn);

        if (saved.length > 1) {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'saved-del-btn';
          delBtn.textContent = '×';
          delBtn.title = 'Remove saved observatory';
          delBtn.addEventListener('click', () => {
            locationManager.deleteSaved(s.id);
            syncObserverForm();
          });
          row.appendChild(delBtn);
        }
        dom.savedList.appendChild(row);
      }
    }
  }

  function showTooltip(payload, clientX, clientY) {
    if (!dom.tooltip) return;
    if (!payload) {
      dom.tooltip.classList.remove('is-visible');
      return;
    }
    if (dom.tooltipTitle) dom.tooltipTitle.textContent = payload.title || '';
    if (dom.tooltipCat) dom.tooltipCat.textContent = payload.category || '';
    if (dom.tooltipSub) dom.tooltipSub.textContent = payload.subtitle || '';
    dom.tooltip.classList.add('is-visible');
    if (Number.isFinite(clientX) && Number.isFinite(clientY)) {
      moveTooltip(clientX, clientY);
    }
  }

  function moveTooltip(clientX, clientY) {
    if (!dom.tooltip || !dom.tooltip.classList.contains('is-visible')) return;
    const pad = 16;
    const maxX = Math.max(pad, window.innerWidth - 280);
    const maxY = Math.max(pad, window.innerHeight - 96);
    const x = Math.min(maxX, clientX + 18);
    const y = Math.min(maxY, Math.max(pad, clientY - 12));
    dom.tooltip.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  function syncPlanetariumToggleButtons() {
    if (!settingsStore) return;
    const st = settingsStore.get();
    document.querySelectorAll('.pbar-toggle[data-ptoggle]').forEach((btn) => {
      const key = btn.dataset.ptoggle;
      btn.classList.toggle('is-active', Boolean(st[key]));
    });
  }

  function update({ clock, lunar, ephemeris, snapshot = null }) {
    if (snapshot) latestSnapshot = snapshot;
    const tz = snapshot?.location?.timeZone;
    const use24h = settingsStore ? settingsStore.get().clockFormat24h : true;

    setIfChanged('time', dom.time, clock.timeString);
    setIfChanged('seconds', dom.seconds, clock.secondsString);
    setIfChanged('meridiem', dom.meridiem, clock.meridiem);
    setIfChanged('day', dom.day, clock.dayName);
    setIfChanged('date', dom.date, clock.dateString);
    setIfChanged('utc', dom.utc, clock.utcOffset);
    setIfChanged(
      'meridian',
      dom.meridian,
      `MERIDIAN · ${clock.utcOffset} · LMST ${ephemeris.lmstString || ephemeris.gmstString}`,
    );

    if (snapshot?.location) {
      setIfChanged('obsName', dom.observerChipName, snapshot.location.name.toUpperCase());
      setIfChanged('obsCoords', dom.observerChipCoords, formatLatLon(snapshot.location.lat, snapshot.location.lon));
    }

    const lang = currentLang();
    const loc = getLocale(lang);
    setIfChanged('lunar', dom.lunar, `${localizeLunarPhase(lunar.phaseName, lang)} · ${lunar.illuminationPercent.toFixed(0)}% ${loc.lit}`);
    setIfChanged(
      'statusSector',
      dom.statusSector,
      `${localizeSectorName(ephemeris.solarSector, lang)} ${loc.sector} · λ ${ephemeris.eclipticLonDeg.toFixed(1)}°`,
    );
    setIfChanged(
      'statusEpoch',
      dom.statusEpoch,
      `LMST ${ephemeris.lmstString || ephemeris.gmstString} · GMST ${ephemeris.gmstString} · EoT ${ephemeris.equationOfTimeFormatted || '0m 00s'}`,
    );

    if (snapshot?.solar) {
      setIfChanged('twilight', dom.twilightBadge, loc.twilight[snapshot.solar.twilightPhase] || TWILIGHT_LABELS[snapshot.solar.twilightPhase] || 'NIGHT');
    }

    // Detailed ephemeris strip (visible in Celestial / telemetry mode)
    setIfChanged('ephemerisJd', dom.ephemerisJd, `JD ${ephemeris.julianDateFormatted} (ΔT ${Math.round(ephemeris.deltaTSec || 69)}s)`);
    setIfChanged('ephemerisUtc', dom.ephemerisUtc, clock.utcTimeString || '');
    setIfChanged('ephemerisGmst', dom.ephemerisGmst, `${ephemeris.gmstString} / ${ephemeris.lmstString || ephemeris.gmstString}`);
    setIfChanged('ephemerisLast', dom.ephemerisLast, ephemeris.lastFullString || ephemeris.gmstFullString);
    setIfChanged(
      'ephemerisSolar',
      dom.ephemerisSolar,
      `RA ${ephemeris.solarRaFormatted} · DEC ${ephemeris.solarDecFormatted} · EoT ${ephemeris.equationOfTimeFormatted || '0m 00s'}`,
    );
    if (snapshot?.solar) {
      setIfChanged(
        'ephemerisSunRs',
        dom.ephemerisSunRs,
        `${formatTimeInZone(snapshot.solar.riseTime, tz, use24h)} / ${formatTimeInZone(snapshot.solar.setTime, tz, use24h)}`,
      );
    }
    setIfChanged(
      'ephemerisLunar',
      dom.ephemerisLunar,
      `${ephemeris.nextLunarEvent} IN ${ephemeris.daysToNextEvent.toFixed(1)}D`,
    );
    setIfChanged(
      'ephemerisMoonRs',
      dom.ephemerisMoonRs,
      `${formatTimeInZone(lunar.moonrise, tz, use24h)} / ${formatTimeInZone(lunar.moonset, tz, use24h)}`,
    );
    if (snapshot?.solarSystem) {
      const visNames = snapshot.solarSystem.planets
        .filter((p) => p.visible)
        .map((p) => localizeBodyName(p.name, lang).slice(0, 3).toUpperCase());
      setIfChanged('ephemerisPlanets', dom.ephemerisPlanets, visNames.length > 0 ? visNames.join(' · ') : loc.noneAboveHorizon);
    }

    setIfChanged(
      'moonDetailText',
      dom.moonDetailText,
      `AGE ${lunar.ageDays.toFixed(1)}D · ${lunar.illuminationPercent.toFixed(1)}% · ${Math.round(lunar.distanceKm || 384400).toLocaleString()} KM · ALT ${Math.round(lunar.altDeg ?? 0)}°`,
    );

    if (observerOpen) renderObserverTelemetry();
    if (eventsOpen) renderEventsList();
    if (activeInspector && dom.inspectorPanel?.classList.contains('is-open')) {
      renderInspector(activeInspector);
    }

    // #4 Passive Event Banner (within 48h of major event / active shower peak)
    if (dom.passiveBanner && snapshot) {
      const banner = getImminentEventBanner(snapshot, lang);
      if (banner) {
        setIfChanged('passiveBanner', dom.passiveBanner, banner.text);
        activeBannerJumpMs = banner.jumpMs;
        dom.passiveBanner.classList.add('is-visible');
      } else {
        activeBannerJumpMs = null;
        dom.passiveBanner.classList.remove('is-visible');
      }
    }

    // #5 "Tonight" Summary Card (inside Celestial ephemeris panel)
    if (snapshot && dom.tonightDarkVal) {
      const magLimit = bortleToMagLimit(settingsStore ? settingsStore.get().bortleClass : 4);
      const tonight = computeTonightSummary(snapshot, { magLimit, use24h, lang });
      if (tonight) {
        if (dom.tonightHeading) setIfChanged('tonightHead', dom.tonightHeading, lang === 'ms' ? 'MALAM INI' : 'TONIGHT');
        setIfChanged('tonightDark', dom.tonightDarkVal, `${tonight.sunset} / ${tonight.darkStart}`);
        setIfChanged('tonightMoon', dom.tonightMoonVal, tonight.moonlessNote);
        const dsoText = tonight.bestDsos.length > 0
          ? tonight.bestDsos.map((d) => d.id).join(' · ')
          : (lang === 'ms' ? 'TIADA ≥ 30°' : 'NONE ≥ 30°');
        setIfChanged('tonightDso', dom.tonightDsoVal, dsoText);
      }
    }
  }

  // --- Wire UI Controls ---
  for (const btn of modeButtons) {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  }
  if (dom.inspectorClose) dom.inspectorClose.addEventListener('click', closeInspector);
  document.addEventListener('click', (e) => {
    if (!activeInspector) return;
    if (e.target.closest('#sky-inspector-panel, #instrument-moon, #sky-search-input')) return;
    closeInspector();
  });
  if (dom.eventsTrigger) dom.eventsTrigger.addEventListener('click', () => setEventsOpen(!eventsOpen));
  if (dom.passiveBanner) {
    dom.passiveBanner.addEventListener('click', () => {
      if (Number.isFinite(activeBannerJumpMs) && onTimeAction) {
        onTimeAction({ jumpToMs: activeBannerJumpMs });
      } else {
        setEventsOpen(true);
      }
    });
  }
  if (dom.eventsClose) dom.eventsClose.addEventListener('click', () => setEventsOpen(false));
  if (dom.observerTrigger) dom.observerTrigger.addEventListener('click', () => setObserverOpen(!observerOpen));
  if (dom.observerClose) dom.observerClose.addEventListener('click', () => setObserverOpen(false));
  if (dom.planetariumHide) {
    dom.planetariumHide.addEventListener('click', () => {
      if (root) root.classList.add('planetarium-ui-hidden');
      setEventsOpen(false);
      setObserverOpen(false);
      closeInspector();
      showTooltip(null);
    });
  }
  if (dom.planetariumShow) {
    dom.planetariumShow.addEventListener('click', () => {
      if (root) root.classList.remove('planetarium-ui-hidden');
    });
  }
  if (dom.planetariumExit) dom.planetariumExit.addEventListener('click', () => setMode('observatory'));

  if (dom.skySearchInput) {
    dom.skySearchInput.addEventListener('keydown', (e) => {
      e.stopPropagation(); // Keep Space/G/H/etc. from triggering global wallpaper hotkeys while typing
      if (e.key === 'Enter' && onSkySearch) {
        const res = onSkySearch(dom.skySearchInput.value);
        dom.skySearchInput.classList.toggle('is-miss', !res?.found);
        if (res?.found) dom.skySearchInput.blur();
      } else if (e.key === 'Escape') {
        dom.skySearchInput.value = '';
        dom.skySearchInput.classList.remove('is-miss');
        dom.skySearchInput.blur();
      }
    });
    dom.skySearchInput.addEventListener('input', () => {
      dom.skySearchInput.classList.remove('is-miss');
    });
  }

  // Event card PREVIEW button delegation
  if (dom.eventsBody) {
    dom.eventsBody.addEventListener('click', (e) => {
      const btn = e.target.closest('.event-preview-btn[data-preview-ms]');
      if (!btn) return;
      const targetMs = Number(btn.dataset.previewMs);
      if (Number.isFinite(targetMs) && onTimeAction) {
        onTimeAction({ jumpToMs: targetMs });
        setEventsOpen(false);
      }
    });
  }

  // Time-travel strip buttons
  document.querySelectorAll('[data-tstep]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const deltaMs = Number(btn.dataset.tstep);
      if (Number.isFinite(deltaMs) && onTimeAction) onTimeAction({ stepMs: deltaMs });
    });
  });
  document.querySelectorAll('[data-tjump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.tjump;
      if (preset && onTimeAction) onTimeAction({ jumpPreset: preset });
    });
  });
  if (dom.timeLiveBtn) {
    dom.timeLiveBtn.addEventListener('click', () => {
      if (onTimeAction) onTimeAction({ resetLive: true });
    });
  }
  if (dom.timeSpeedBtn) {
    dom.timeSpeedBtn.addEventListener('click', () => {
      if (onTimeAction) onTimeAction({ cycleSpeed: true });
    });
  }

  function updateTimeTravelUi({ isSimulated, speedRate, simDate, timeZone }) {
    if (dom.timeTravelBar) {
      dom.timeTravelBar.classList.toggle('is-simulated', Boolean(isSimulated));
    }
    if (dom.timeLiveBtn) {
      dom.timeLiveBtn.classList.toggle('is-active', !isSimulated);
    }
    if (dom.timeSpeedBtn) {
      dom.timeSpeedBtn.textContent = `${speedRate}×`;
      dom.timeSpeedBtn.classList.toggle('is-active', speedRate > 1);
    }
    if (dom.timeReadout) {
      const loc = getLocale(currentLang());
      if (!isSimulated) {
        dom.timeReadout.textContent = loc.realTime;
      } else {
        const use24h = settingsStore ? settingsStore.get().clockFormat24h : true;
        const dStr = simDate.toISOString().slice(0, 10);
        const tStr = formatTimeInZone(simDate, timeZone, use24h);
        dom.timeReadout.textContent = `${loc.simPrefix} · ${dStr} ${tStr}`;
      }
    }
  }

  if (dom.presetSelect && locationManager) {
    dom.presetSelect.addEventListener('change', () => {
      if (dom.presetSelect.value) {
        locationManager.selectPreset(dom.presetSelect.value);
        syncObserverForm();
      }
    });
  }
  const parseOptionalNumber = (input) => {
    const raw = input?.value ?? '';
    return raw.trim() === '' ? NaN : Number(raw);
  };
  if (dom.obsApplyBtn && locationManager) {
    dom.obsApplyBtn.addEventListener('click', () => {
      locationManager.setManual({
        name: dom.obsNameInput?.value,
        lat: parseOptionalNumber(dom.obsLatInput),
        lon: parseOptionalNumber(dom.obsLonInput),
        elevationM: parseOptionalNumber(dom.obsElevInput),
        timeZone: dom.obsTzInput?.value,
      });
      syncObserverForm();
      if (dom.obsStatusMsg) dom.obsStatusMsg.textContent = 'Observer coordinates applied.';
    });
  }
  if (dom.obsSaveBtn && locationManager) {
    dom.obsSaveBtn.addEventListener('click', () => {
      locationManager.setManual({
        name: dom.obsNameInput?.value,
        lat: parseOptionalNumber(dom.obsLatInput),
        lon: parseOptionalNumber(dom.obsLonInput),
        elevationM: parseOptionalNumber(dom.obsElevInput),
        timeZone: dom.obsTzInput?.value,
      });
      locationManager.saveCurrent(dom.obsNameInput?.value);
      syncObserverForm();
      if (dom.obsStatusMsg) dom.obsStatusMsg.textContent = 'Observatory saved offline.';
    });
  }
  if (dom.obsAutoBtn && locationManager) {
    dom.obsAutoBtn.addEventListener('click', async () => {
      if (dom.obsStatusMsg) dom.obsStatusMsg.textContent = 'Requesting location permission…';
      const res = await locationManager.requestAutomaticLocation();
      if (res.ok) {
        syncObserverForm();
        if (dom.obsStatusMsg) dom.obsStatusMsg.textContent = `Updated to ${res.location.name}.`;
      } else if (dom.obsStatusMsg) {
        dom.obsStatusMsg.textContent = res.reason;
      }
    });
  }

  // Planetarium view & layer buttons
  document.querySelectorAll('.pbar-btn[data-pview]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.pbar-btn[data-pview]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      if (onPlanetariumView) onPlanetariumView({ preset: btn.dataset.pview });
    });
  });
  document.querySelectorAll('.pbar-btn[data-pzoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (onPlanetariumView) onPlanetariumView({ zoomDelta: btn.dataset.pzoom === 'in' ? 0.2 : -0.2 });
    });
  });
  document.querySelectorAll('.pbar-toggle[data-ptoggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!settingsStore) return;
      const key = btn.dataset.ptoggle;
      const cur = Boolean(settingsStore.get()[key]);
      settingsStore.update({ [key]: !cur });
      syncPlanetariumToggleButtons();
    });
  });

  // Hover explanations for Planetarium left-rail controls
  document.querySelectorAll('#planetarium-bar [data-tip]').forEach((el) => {
    el.addEventListener('pointerenter', (e) => {
      const label = el.tagName === 'INPUT' ? 'SKY SEARCH' : el.textContent.trim();
      showTooltip(
        { title: label, category: 'PLANETARIUM CONTROL', subtitle: el.dataset.tip },
        e.clientX,
        e.clientY,
      );
    });
    el.addEventListener('pointerleave', () => showTooltip(null));
  });

  if (settingsStore) {
    settingsStore.subscribe((st, changed) => {
      syncPlanetariumToggleButtons();
      if (changed.includes('language')) {
        applyLanguage(st.language);
      }
    });
    syncPlanetariumToggleButtons();
    applyLanguage(settingsStore.get().language);
  }

  setMode('observatory');

  return {
    update,
    setMode,
    cycleMode,
    toggleMoonDetail,
    renderInspector,
    closeInspector,
    setEventsOpen,
    setObserverOpen,
    showTooltip,
    moveTooltip,
    updateTimeTravelUi,
    getMode: () => currentMode,
    modeButtons,
  };
}
