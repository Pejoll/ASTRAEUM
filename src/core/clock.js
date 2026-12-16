import { formatUtcOffsetForZone } from '../astronomy/observer-location.js';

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

function extractLocalParts(now, timeZone) {
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        weekday: 'long',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(now);

      const get = (type) => parts.find((p) => p.type === type)?.value;
      const hours24 = Number(get('hour')) % 24;
      const minutes = Number(get('minute'));
      const seconds = Number(get('second'));
      const dayNum = Number(get('day'));
      const monthIdx = Number(get('month')) - 1;
      const year = Number(get('year'));
      const dayName = (get('weekday') || DAYS[now.getDay()]).toUpperCase();

      if (Number.isFinite(hours24) && Number.isFinite(minutes) && Number.isFinite(seconds)) {
        return {
          hours24,
          minutes,
          seconds,
          ms: now.getMilliseconds(),
          dayName,
          dateString: `${pad2(dayNum)} ${MONTHS[monthIdx] || MONTHS[now.getMonth()]} ${year}`,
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
    dayName: DAYS[now.getDay()],
    dateString: `${pad2(now.getDate())} ${MONTHS[now.getMonth()]} ${now.getFullYear()}`,
  };
}

export function getClockSnapshot(now = new Date(), use24h = true, timeZone = null) {
  const { hours24, minutes, seconds, ms, dayName, dateString } = extractLocalParts(now, timeZone);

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
    timeZone: timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'LOCAL',
    // Continuous angles in degrees (0 = 12 o'clock / top)
    secondAngleDeg: (smoothSeconds / 60) * 360,
    minuteAngleDeg: (smoothMinutes / 60) * 360,
    hour12AngleDeg: (smoothHours12 / 12) * 360,
    hour24AngleDeg: (smoothHours24 / 24) * 360,
    // Julian Date (UT / UTC epoch)
    julianDate: now.getTime() / 86400000 + 2440587.5,
  };
}
