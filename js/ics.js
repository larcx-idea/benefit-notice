/* Benefit Notice: calendar file (.ics) for the key dates. Pure function. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.BN = root.BN || {}).ics = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function esc(s) {
    return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }

  function fold(line) {
    // RFC 5545: lines longer than 75 octets are folded. ASCII-only output keeps this simple.
    const out = [];
    let s = line;
    while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); }
    out.push(s);
    return out.join('\r\n');
  }

  function ascii(s) {
    return String(s || '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/[^\x20-\x7E\n]/g, '');
  }

  /**
   * events: [{ date:'YYYY-MM-DD', title, description }]; stamp: 'YYYYMMDDTHHMMSSZ'
   */
  function build(events, stamp) {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Benefit Notice//Overpayment dates//EN', 'CALSCALE:GREGORIAN'];
    events.forEach((e, i) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return;
      const d = e.date.replace(/-/g, '');
      const next = new Date(Date.UTC(+e.date.slice(0, 4), +e.date.slice(5, 7) - 1, +e.date.slice(8, 10) + 1));
      const end = next.getUTCFullYear() + String(next.getUTCMonth() + 1).padStart(2, '0') + String(next.getUTCDate()).padStart(2, '0');
      lines.push('BEGIN:VEVENT');
      lines.push('UID:benefit-notice-' + d + '-' + i + '@local');
      lines.push('DTSTAMP:' + (stamp || '20260101T000000Z'));
      lines.push('DTSTART;VALUE=DATE:' + d);
      lines.push('DTEND;VALUE=DATE:' + end);
      lines.push(fold('SUMMARY:' + esc(ascii(e.title))));
      if (e.description) lines.push(fold('DESCRIPTION:' + esc(ascii(e.description))));
      lines.push('BEGIN:VALARM', 'TRIGGER:-P3D', 'ACTION:DISPLAY', fold('DESCRIPTION:' + esc(ascii(e.title).slice(0, 60))), 'END:VALARM');
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  return { build };
});
