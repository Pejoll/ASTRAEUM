import { formatUtcOffsetForZone } from '../astronomy/observer-location.js';
import { getLocale } from './i18n.js';

const DAYS = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

const MONTHS = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
];

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function formatUtcOffset(date, timeZone = null) {
  if (timeZone) {
    return formatUtcOffsetForZone(date, timeZone);
  }
  const totalMinutes = -date.getTimezoneOffset();
  const sign = totalMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(totalMinutes);
  const hours = pad2(Math.floor(abs / 60));
  const minutes = pad2(abs % 60);
  return `UTC${sign}${hours}:${minutes}`;
}

const partsFormatterCache = new Map();
const resolvedLocalTz = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'LOCAL';
  } catch {
    return 'LOCAL';
  }
})();

let cachedHandKey = '';
let cachedHandH = 0;
let cachedHandM = 0;
let cachedHandS = 0;

function getPartsFormatter(timeZone) {
  let fmt = partsFormatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'long',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    partsFormatterCache.set(timeZone, fmt);
  }
  return fmt;
}

function extractLocalParts(now, timeZone, lang = 'en') {
  const loc = getLocale(lang);
  const locDays = loc.days || DAYS;
  const locMonths = loc.months || MONTHS;

  if (timeZone) {
    try {
      const parts = getPartsFormatter(timeZone).formatToParts(now);

      const get = (type) => parts.find((p) => p.type === type)?.value;
      const hours24 = Number(get('hour')) % 24;
      const minutes = Number(get('minute'));
      const seconds = Number(get('second'));
      const dayNum = Number(get('day'));
      const monthIdx = Number(get('month')) - 1;
      const year = Number(get('year'));
      const enDay = (get('weekday') || DAYS[now.getDay()]).toUpperCase();
      const dayIdx = DAYS.indexOf(enDay);
      const dayName = dayIdx >= 0 ? locDays[dayIdx] : locDays[now.getDay()];

      if (Number.isFinite(hours24) && Number.isFinite(minutes) && Number.isFinite(seconds)) {
        return {
          hours24,
          minutes,
          seconds,
          ms: now.getMilliseconds(),
          dayName,
          dateString: `${pad2(dayNum)} ${locMonths[monthIdx] || locMonths[now.getMonth()]} ${year}`,
        };
      }
    } catch {
      // Fall back to OS local timezone cleanly
    }
  }

  return {
    hours24: now.getHours(),
    minutes: now.getMinutes(),
    seconds: now.getSeconds(),
    ms: now.getMilliseconds(),
    dayName: locDays[now.getDay()],
    dateString: `${pad2(now.getDate())} ${locMonths[now.getMonth()]} ${now.getFullYear()}`,
  };
}

/**
 * Lightweight 60 Hz hand-angle calculator (avoids per-frame Intl & string allocations).
 */
export function getClockHandAngles(now = new Date(), timeZone = null) {
  let hours24;
  let minutes;
  let seconds;
  const ms = now.getMilliseconds();

  if (timeZone) {
    const secKey = `${timeZone}|${Math.floor(now.getTime() / 1000)}`;
    if (secKey !== cachedHandKey) {
      const parts = extractLocalParts(now, timeZone);
      cachedHandH = parts.hours24;
      cachedHandM = parts.minutes;
      cachedHandS = parts.seconds;
      cachedHandKey = secKey;
    }
    hours24 = cachedHandH;
    minutes = cachedHandM;
    seconds = cachedHandS;
  } else {
    hours24 = now.getHours();
    minutes = now.getMinutes();
    seconds = now.getSeconds();
  }

  const smoothSeconds = seconds + ms / 1000;
  const smoothMinutes = minutes + smoothSeconds / 60;
  const smoothHours12 = (hours24 % 12) + smoothMinutes / 60;

  return {
    secondAngleDeg: (smoothSeconds / 60) * 360,
    minuteAngleDeg: (smoothMinutes / 60) * 360,
    hour12AngleDeg: (smoothHours12 / 12) * 360,
  };
}

export function getClockSnapshot(now = new Date(), use24h = true, timeZone = null, lang = 'en') {
  const { hours24, minutes, seconds, ms, dayName, dateString } = extractLocalParts(now, timeZone, lang);

  const smoothSeconds = seconds + ms / 1000;
  const smoothMinutes = minutes + smoothSeconds / 60;
  const smoothHours24 = hours24 + smoothMinutes / 60;
  const smoothHours12 = (hours24 % 12) + smoothMinutes / 60;

  let displayHour = hours24;
  let meridiem = '';
  if (!use24h) {
    meridiem = hours24 >= 12 ? 'PM' : 'AM';
    displayHour = hours24 % 12 || 12;
  }

  const utcString = `${pad2(now.getUTCHours())}:${pad2(now.getUTCMinutes())}:${pad2(now.getUTCSeconds())} UTC`;

  return {
    now,
    hours24,
    minutes,
    seconds,
    ms,
    timeString: `${pad2(displayHour)}:${pad2(minutes)}`,
    secondsString: `:${pad2(seconds)}`,
    utcTimeString: utcString,
    meridiem,
    dayName,
    dateString,
    utcOffset: formatUtcOffset(now, timeZone),
    timeZone: timeZone || resolvedLocalTz,
    // Continuous angles in degrees (0 = 12 o'clock / top)
    secondAngleDeg: (smoothSeconds / 60) * 360,
    minuteAngleDeg: (smoothMinutes / 60) * 360,
    hour12AngleDeg: (smoothHours12 / 12) * 360,
    hour24AngleDeg: (smoothHours24 / 24) * 360,
    // Julian Date (UT / UTC epoch)
    julianDate: now.getTime() / 86400000 + 2440587.5,
  };
}
