'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../js/dates.js');

test('addDays and diffDays are exact across month ends, leap days and DST', () => {
  assert.equal(dates.addDays('2026-01-31', 1), '2026-02-01');
  assert.equal(dates.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(dates.addDays('2026-03-07', 2), '2026-03-09'); // US DST starts 2026-03-08
  assert.equal(dates.addDays('2026-11-15', 65), '2027-01-19');
  assert.equal(dates.diffDays('2026-11-27', '2026-12-15'), 18);
  assert.equal(dates.diffDays('2026-12-15', '2026-11-27'), -18);
});

test('invalid dates are rejected', () => {
  assert.equal(dates.isValid('2026-02-30'), false);
  assert.equal(dates.isValid('11/27/2026'), false);
  assert.equal(dates.isValid(''), false);
  assert.equal(dates.isValid(undefined), false);
  assert.throws(() => dates.addDays('nope', 1));
});

test('federal holidays use observed dates', () => {
  const h2026 = dates.federalHolidays(2026);
  assert.ok(h2026.has('2026-11-26'), 'Thanksgiving 2026');
  assert.ok(h2026.has('2026-07-03'), 'July 4 2026 is a Saturday, observed Friday');
  assert.ok(h2026.has('2026-01-19'), 'MLK Day 2026');
  assert.ok(h2026.has('2026-05-25'), 'Memorial Day 2026');
  assert.ok(h2026.has('2026-06-19'), 'Juneteenth');
  assert.ok(h2026.has('2026-12-25'));
  assert.ok(dates.federalHolidays(2027).has('2027-12-31'), 'Jan 1 2028 is a Saturday, observed Dec 31 2027');
});

test('onOrBeforeBusinessDay steps back over weekends and holidays', () => {
  assert.equal(dates.onOrBeforeBusinessDay('2026-10-31'), '2026-10-30'); // Saturday -> Friday
  assert.equal(dates.onOrBeforeBusinessDay('2026-11-01'), '2026-10-30'); // Sunday -> Friday
  assert.equal(dates.onOrBeforeBusinessDay('2026-12-25'), '2026-12-24'); // Christmas -> Thursday
  assert.equal(dates.onOrBeforeBusinessDay('2026-12-15'), '2026-12-15'); // ordinary Tuesday
});

test('formatting', () => {
  assert.equal(dates.formatLong('2026-12-15'), 'Tuesday, December 15, 2026');
  assert.equal(dates.formatShort('2027-01-19'), 'Jan 19, 2027');
  assert.equal(dates.todayISO(new Date(2026, 10, 27, 23, 30)), '2026-11-27');
});

test('years outside 1900-2199 are not treated as dates, and arithmetic never writes a short year', () => {
  // A US user typing a year in a date box passes through "0202" on the way to "2026".
  for (const iso of ['0202-11-15', '0001-01-01', '0099-05-05', '0999-12-31', '1899-12-31', '2200-01-01', '9990-01-01', '9999-12-31']) {
    assert.equal(dates.isValid(iso), false, iso);
  }
  assert.equal(dates.isValid('1900-01-01'), true);
  assert.equal(dates.isValid('2199-12-31'), true);
  // Internal arithmetic still round-trips four-digit years instead of producing "202-12-15".
  assert.equal(dates.addDays('0202-11-15', 30), '0202-12-15');
  assert.equal(dates.diffDays('0202-11-15', '0202-12-15'), 30);
  assert.equal(dates.addDays('2199-12-31', 95), '2200-04-05');
  assert.throws(() => dates.addDays('9999-12-31', 1), /out of range/);
  assert.equal(dates.formatShort('2026-13-45'), '');
});

test('onOrAfterBusinessDay moves weekends and holidays forward (20 CFR 404.3)', () => {
  assert.equal(dates.onOrAfterBusinessDay('2026-10-31'), '2026-11-02'); // Saturday -> Monday
  assert.equal(dates.onOrAfterBusinessDay('2027-01-01'), '2027-01-04'); // New Year's Day (Friday) -> Monday
  assert.equal(dates.onOrAfterBusinessDay('2026-11-30'), '2026-11-30');
});
