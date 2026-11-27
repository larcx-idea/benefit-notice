/* Benefit Notice: date helpers. Dates are plain 'YYYY-MM-DD' strings and all
 * arithmetic happens in UTC so time zones and daylight saving never shift a day. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.BN = root.BN || {}).dates = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DAY = 86400000;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function pad(n) { return String(n).padStart(2, '0'); }

  /** Years a person can plausibly type for a letter, a doctor visit or a job.
   * Anything outside (for example "0202" while a year is half typed in a date
   * box) is treated as not a date yet, so the arithmetic below never leaves the
   * range that four-digit 'YYYY-MM-DD' strings can hold. */
  const MIN_YEAR = 1900;
  const MAX_YEAR = 2199;

  /** Parse 'YYYY-MM-DD' (any four-digit year); returns UTC milliseconds or null when invalid. */
  function toUTC(iso) {
    if (typeof iso !== 'string') return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3];
    const dt = new Date(Date.UTC(2000, mo - 1, d));
    dt.setUTCFullYear(y, mo - 1, d); // setUTCFullYear does not remap years 0-99 to 1900-1999
    const t = dt.getTime();
    if (!isFinite(t) || dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return t;
  }

  /** A real calendar date in the range people actually use (1900-2199). */
  function isValid(iso) {
    const t = toUTC(iso);
    if (t === null) return false;
    const y = new Date(t).getUTCFullYear();
    return y >= MIN_YEAR && y <= MAX_YEAR;
  }

  function fromUTC(t) {
    const d = new Date(t);
    const y = d.getUTCFullYear();
    if (!isFinite(y) || y < 0 || y > 9999) throw new Error('Date out of range');
    return String(y).padStart(4, '0') + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }

  function make(y, m, d) { return fromUTC(Date.UTC(y, m - 1, d)); }

  function addDays(iso, n) {
    const t = toUTC(iso);
    if (t === null) throw new Error('Invalid date: ' + iso);
    return fromUTC(t + n * DAY);
  }

  /** Whole days from a to b (positive when b is later). */
  function diffDays(a, b) {
    const ta = toUTC(a), tb = toUTC(b);
    if (ta === null || tb === null) throw new Error('Invalid date');
    return Math.round((tb - ta) / DAY);
  }

  function weekday(iso) {
    const t = toUTC(iso);
    if (t === null) throw new Error('Invalid date: ' + iso);
    return new Date(t).getUTCDay();
  }

  /** Local calendar date of a JS Date as 'YYYY-MM-DD'. */
  function todayISO(now) {
    const d = now instanceof Date ? now : new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function nthWeekday(y, month, dow, n) {
    // n-th (1-based) weekday `dow` of a month; n = -1 means last.
    if (n > 0) {
      const first = new Date(Date.UTC(y, month - 1, 1)).getUTCDay();
      const day = 1 + ((dow - first + 7) % 7) + (n - 1) * 7;
      return make(y, month, day);
    }
    const lastDate = new Date(Date.UTC(y, month, 0));
    const back = (lastDate.getUTCDay() - dow + 7) % 7;
    return make(y, month, lastDate.getUTCDate() - back);
  }

  function observed(iso) {
    const w = weekday(iso);
    if (w === 6) return addDays(iso, -1);
    if (w === 0) return addDays(iso, 1);
    return iso;
  }

  const holidayCache = {};
  /** US federal holidays (observed dates) for a year, under 5 U.S.C. 6103. */
  function federalHolidays(y) {
    if (holidayCache[y]) return holidayCache[y];
    const list = [
      observed(make(y, 1, 1)),
      nthWeekday(y, 1, 1, 3),   // Birthday of Martin Luther King, Jr.
      nthWeekday(y, 2, 1, 3),   // Washington's Birthday
      nthWeekday(y, 5, 1, -1),  // Memorial Day
      observed(make(y, 6, 19)), // Juneteenth
      observed(make(y, 7, 4)),
      nthWeekday(y, 9, 1, 1),   // Labor Day
      nthWeekday(y, 10, 1, 2),  // Columbus Day
      observed(make(y, 11, 11)),
      nthWeekday(y, 11, 4, 4),  // Thanksgiving
      observed(make(y, 12, 25)),
    ];
    // New Year's Day of next year observed on Dec 31 of this year.
    const nextNY = observed(make(y + 1, 1, 1));
    if (nextNY.startsWith(String(y))) list.push(nextNY);
    holidayCache[y] = new Set(list);
    return holidayCache[y];
  }

  function isBusinessDay(iso) {
    const w = weekday(iso);
    if (w === 0 || w === 6) return false;
    return !federalHolidays(+iso.slice(0, 4)).has(iso);
  }

  /** Same day if it is a business day, otherwise the business day before. */
  function onOrBeforeBusinessDay(iso) {
    let d = iso;
    for (let i = 0; i < 10 && !isBusinessDay(d); i++) d = addDays(d, -1);
    return d;
  }

  /** Same day if it is a business day, otherwise the next one (how 20 CFR 404.3 extends a deadline). */
  function onOrAfterBusinessDay(iso) {
    let d = iso;
    for (let i = 0; i < 10 && !isBusinessDay(d); i++) d = addDays(d, 1);
    return d;
  }

  function formatLong(iso) {
    const t = toUTC(iso);
    if (t === null) return '';
    const d = new Date(t);
    return WEEKDAYS[d.getUTCDay()] + ', ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear();
  }

  function formatShort(iso) {
    const t = toUTC(iso);
    if (t === null) return '';
    const d = new Date(t);
    return MONTHS[d.getUTCMonth()].slice(0, 3) + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear();
  }

  return {
    toUTC, isValid, addDays, diffDays, weekday, todayISO, federalHolidays,
    isBusinessDay, onOrBeforeBusinessDay, onOrAfterBusinessDay, formatLong, formatShort, make, MIN_YEAR, MAX_YEAR,
  };
});
