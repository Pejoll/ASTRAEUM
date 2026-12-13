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

export function formatUtcOffset(date) {
  // getTimezoneOffset returns minutes behind UTC (e.g. -480 for UTC+08:00)
  const totalMinutes = -date.getTimezoneOffset();
  const sign = totalMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(totalMinutes);
  const hours = pad2(Math.floor(abs / 60));
  const minutes = pad2(abs % 60);
  return `UTC${sign}${hours}:${minutes}`;
}

export function getClockSnapshot(now = new Date(), use24h = true) {
  const hours24 = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const ms = now.getMilliseconds();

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

  return {
    now,
    hours24,
    minutes,
    seconds,
    timeString: `${pad2(displayHour)}:${pad2(minutes)}`,
    secondsString: `:${pad2(seconds)}`,
    meridiem,
    dayName: DAYS[now.getDay()],
    dateString: `${pad2(now.getDate())} ${MONTHS[now.getMonth()]} ${now.getFullYear()}`,
    utcOffset: formatUtcOffset(now),
    // Continuous angles in degrees (0 = 12 o'clock / top)
    secondAngleDeg: (smoothSeconds / 60) * 360,
    minuteAngleDeg: (smoothMinutes / 60) * 360,
    hour12AngleDeg: (smoothHours12 / 12) * 360,
    hour24AngleDeg: (smoothHours24 / 24) * 360,
    // Julian Date (standard Gregorian conversion from Unix epoch)
    julianDate: now.getTime() / 86400000 + 2440587.5,
  };
}
