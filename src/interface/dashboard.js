export const DISPLAY_MODES = Object.freeze(['observatory', 'minimal', 'telemetry']);

const MODE_LABELS = Object.freeze({
  observatory: 'observatory',
  minimal: 'quiet',
  telemetry: 'celestial',
});

/**
 * Manages instrument-integrated editorial telemetry and smooth display-mode transitions.
 * Diffs all DOM text writes to avoid unnecessary layout/paint work during the animation loop.
 */
export function createDashboardController() {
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
    ephemerisJd: document.getElementById('ephem-jd'),
    ephemerisGmst: document.getElementById('ephem-gmst'),
    ephemerisSolar: document.getElementById('ephem-solar'),
    ephemerisLunar: document.getElementById('ephem-lunar'),
    moonDetailPanel: document.getElementById('moon-detail-strip'),
    moonDetailText: document.getElementById('moon-detail-text'),
  };

  const prev = {};
  let currentMode = 'observatory';
  let moonDetailOpen = false;

  function setIfChanged(key, el, value) {
    if (el && prev[key] !== value) {
      el.textContent = value;
      prev[key] = value;
    }
  }

  function setMode(nextMode) {
    if (!DISPLAY_MODES.includes(nextMode)) return;
    currentMode = nextMode;

    if (root) {
      root.dataset.mode = currentMode;
    }
    setIfChanged('modeLabel', dom.modeLabel, MODE_LABELS[currentMode]);

    for (const btn of modeButtons) {
      btn.classList.toggle('is-active', btn.dataset.mode === currentMode);
    }
  }

  function cycleMode() {
    const idx = DISPLAY_MODES.indexOf(currentMode);
    const next = DISPLAY_MODES[(idx + 1) % DISPLAY_MODES.length];
    setMode(next);
    return next;
  }

  function toggleMoonDetail(force) {
    moonDetailOpen = typeof force === 'boolean' ? force : !moonDetailOpen;
    if (dom.moonDetailPanel) {
      dom.moonDetailPanel.classList.toggle('is-open', moonDetailOpen);
    }
    return moonDetailOpen;
  }

  function update({ clock, lunar, ephemeris }) {
    setIfChanged('time', dom.time, clock.timeString);
    setIfChanged('seconds', dom.seconds, clock.secondsString);
    setIfChanged('meridiem', dom.meridiem, clock.meridiem);
    setIfChanged('day', dom.day, clock.dayName);
    setIfChanged('date', dom.date, clock.dateString);
    setIfChanged('utc', dom.utc, clock.utcOffset);
    setIfChanged('meridian', dom.meridian, `MERIDIAN · ${clock.utcOffset} · GMST ${ephemeris.gmstString}`);

    setIfChanged('lunar', dom.lunar, `${lunar.phaseName} · ${lunar.illuminationPercent.toFixed(0)}% LIT`);
    setIfChanged('statusSector', dom.statusSector, `${ephemeris.solarSector} SECTOR · λ ${ephemeris.eclipticLonDeg.toFixed(1)}°`);
    setIfChanged('statusEpoch', dom.statusEpoch, `GMST ${ephemeris.gmstString} · δ☉ ${ephemeris.solarDecFormatted}`);

    // Detailed ephemeris strip (visible in Celestial / telemetry mode)
    setIfChanged('ephemerisJd', dom.ephemerisJd, `JD ${ephemeris.julianDateFormatted}`);
    setIfChanged('ephemerisGmst', dom.ephemerisGmst, ephemeris.gmstFullString);
    setIfChanged(
      'ephemerisSolar',
      dom.ephemerisSolar,
      `RA ${ephemeris.solarRaFormatted} · DEC ${ephemeris.solarDecFormatted}`,
    );
    setIfChanged(
      'ephemerisLunar',
      dom.ephemerisLunar,
      `${ephemeris.nextLunarEvent} IN ${ephemeris.daysToNextEvent.toFixed(1)}D`,
    );

    // Optional expandable lunar detail readout (opened via Moon click in Milestone 5)
    setIfChanged(
      'moonDetailText',
      dom.moonDetailText,
      `AGE ${lunar.ageDays.toFixed(1)}D · ${lunar.illuminationPercent.toFixed(1)}% ILLUM · ${ephemeris.nextLunarEvent} IN ${ephemeris.daysToNextEvent.toFixed(1)}D (APPROX.)`,
    );
  }

  for (const btn of modeButtons) {
    btn.addEventListener('click', () => {
      setMode(btn.dataset.mode);
    });
  }

  setMode('observatory');

  return {
    update,
    setMode,
    cycleMode,
    toggleMoonDetail,
    getMode: () => currentMode,
    modeButtons,
  };
}
