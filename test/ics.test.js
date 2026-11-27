'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const ics = require('../js/ics.js');

test('calendar file has one all-day event per date, CRLF lines, folded at 75 octets', () => {
  const out = ics.build([
    { date: '2026-12-15', title: 'SSA overpayment: ask for reconsideration or waiver by this date', description: 'A long description, with commas; and semicolons. '.repeat(5) },
    { date: '2027-01-14', title: 'Appeal deadline' },
    { date: 'not-a-date', title: 'skipped' },
  ], '20261127T120000Z');
  assert.equal((out.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.match(out, /DTSTART;VALUE=DATE:20261215\r\nDTEND;VALUE=DATE:20261216/);
  assert.match(out, /DTSTART;VALUE=DATE:20270114/);
  assert.match(out, /\\,/);
  assert.match(out, /\\;/);
  const lines = out.split('\r\n');
  for (const l of lines) assert.ok(l.length <= 75, 'line too long: ' + l);
  assert.ok(out.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(out), 'only CRLF line endings');
});
