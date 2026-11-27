/* Benefit Notice: Campos v. Kijakazi settlement check. Reads the "Months it
 * covers" answers (free text such as "March 2020" or "03/2020"), compares them
 * with the settlement windows in the rules file, and says whether the settlement
 * may matter for this letter. It never says someone is covered: SSA decides,
 * and some exclusions (an automatic interface, fraud, payee misuse) cannot be
 * seen from the letter. Pure functions, no DOM. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dates.js'));
  else (root.BN = root.BN || {}).campos = factory(root.BN.dates);
})(typeof self !== 'undefined' ? self : this, function (dates) {
  'use strict';

  const MONTH_WORDS = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5,
    jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
    oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
  };
  const MIN_YEAR = 1900, MAX_YEAR = 2199;
  const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /** Months as one integer (year * 12 + month index) so ranges compare simply. */
  function idx(y, m) { return y * 12 + (m - 1); }
  function ym(s) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(s || ''));
    return m ? idx(+m[1], +m[2]) : null;
  }
  function label(i) { return NAMES[i % 12] + ' ' + Math.floor(i / 12); }
  function okYear(y) { return y >= MIN_YEAR && y <= MAX_YEAR; }
  function okMonth(m) { return m >= 1 && m <= 12; }

  /**
   * Read one month typed by a person. Returns { lo, hi } (month integers; equal
   * for an exact month, January..December for a year alone) or null.
   * Accepts "March 2020", "Mar. 2020", "march 1, 2020", "1 March 2020",
   * "03/2020", "3-2020", "2020-03", "2020/03/15", "03/15/2020" and "2020".
   * Two-digit years ("3/20", "March 20") are ambiguous, so they are not read.
   */
  function parseMonth(text) {
    if (typeof text !== 'string') return null;
    const t = text.slice(0, 100).trim().toLowerCase().replace(/[,.]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return null;
    let m;
    const exact = (y, mo) => (okYear(y) && okMonth(mo) ? { lo: idx(y, mo), hi: idx(y, mo) } : null);
    if ((m = /^(\d{4})\s?[-/]\s?(\d{1,2})(?:\s?[-/]\s?\d{1,2})?$/.exec(t))) return exact(+m[1], +m[2]);
    if ((m = /^(\d{1,2})\s?[-/]\s?(\d{4})$/.exec(t))) return exact(+m[2], +m[1]);
    if ((m = /^(\d{1,2})\s?[-/]\s?(\d{1,2})\s?[-/]\s?(\d{4})$/.exec(t))) return exact(+m[3], +m[1]);
    if ((m = /^([a-z]+)(?: (\d{1,2})(?:st|nd|rd|th)?)?(?: of)? (\d{4})$/.exec(t)) && MONTH_WORDS[m[1]]) return exact(+m[3], MONTH_WORDS[m[1]]);
    if ((m = /^(\d{1,2}) ([a-z]+) (\d{4})$/.exec(t)) && MONTH_WORDS[m[2]]) return exact(+m[3], MONTH_WORDS[m[2]]);
    if ((m = /^(\d{4})$/.exec(t))) { const y = +m[1]; return okYear(y) ? { lo: idx(y, 1), hi: idx(y, 12) } : null; }
    return null;
  }

  /** "March 2020 to June 2021" typed into one box: split it into two, or null. */
  function splitRange(text) {
    const t = String(text || '').trim();
    let m;
    // "March-September 2020", "Mar to Sept 2020": two month names sharing one year.
    if ((m = /^([a-z]+)\.?\s*(?:-|\u2013|\u2014|\s(?:to|through|thru|until)\s)\s*([a-z]+)\.?,?\s+(\d{4})$/i.exec(t)) &&
        MONTH_WORDS[m[1].toLowerCase()] && MONTH_WORDS[m[2].toLowerCase()]) return [m[1] + ' ' + m[3], m[2] + ' ' + m[3]];
    // "09/2020-04/2023", "March 2020-June 2021": a bare hyphen right after a four-digit year.
    if ((m = /^(.+?\d{4})\s*-\s*(.+)$/.exec(t)) && parseMonth(m[1]) && parseMonth(m[2])) return [m[1], m[2]];
    // " to ", " through ", an en or em dash, or a hyphen with a space on either side
    // (a bare hyphen belongs to dates like 2020-03).
    const parts = t.split(/\s+(?:to|through|thru|until)\s+|\s*[\u2013\u2014]\s*|\s+-\s*|\s*-\s+/i);
    return parts.length === 2 ? parts : null;
  }

  /**
   * The overpayment months as bounds: the first month is somewhere in
   * [sLo, sHi] and the last month in [eLo, eHi]. Unknown ends stay open
   * (-Infinity / Infinity), except that an overpayment cannot end after the
   * month of the letter.
   */
  function readPeriod(fromText, toText, noticeDate) {
    // A month is short; cutting long pastes keeps the patterns below fast.
    let fromT = typeof fromText === 'string' ? fromText.slice(0, 100).trim() : '';
    let toT = typeof toText === 'string' ? toText.slice(0, 100).trim() : '';
    if (fromT && !toT && !parseMonth(fromT)) {
      const sp = splitRange(fromT);
      if (sp) { fromT = sp[0]; toT = sp[1]; }
    }
    const from = parseMonth(fromT);
    const to = parseMonth(toT);
    const typed = !!(fromT || toT);
    const unreadable = (fromT && !from) || (toT && !to);
    const noticeMonth = dates.isValid(noticeDate) ? idx(+noticeDate.slice(0, 4), +noticeDate.slice(5, 7)) : Infinity;
    let sLo = -Infinity, sHi = noticeMonth, eLo = -Infinity, eHi = noticeMonth;
    if (from) { sLo = from.lo; sHi = from.hi; if (eLo < from.lo) eLo = from.lo; }
    if (to) { eLo = to.lo; eHi = to.hi; if (sHi > to.hi) sHi = to.hi; }
    if (from && to && to.hi < from.lo) {
      // Typed the wrong way round: read it as the span between the two.
      sLo = to.lo; sHi = to.hi; eLo = from.lo; eHi = from.hi;
    }
    return { from, to, typed, unreadable: !!unreadable, known: !!(from || to), sLo, sHi, eLo, eHi, noticeMonth };
  }

  /**
   * Where the period sits against a window [wLo, wHi]:
   * 'inside' (every month is in it), 'partial' (some months certainly are, some
   * may not be), 'outside' (no month can be), or 'maybe' (cannot tell).
   */
  function overlap(p, wLo, wHi) {
    if (p.eHi < wLo || p.sLo > wHi) return 'outside';
    const certainLo = Math.max(p.sHi, wLo), certainHi = Math.min(p.eLo, wHi);
    const certain = p.sHi <= p.eLo && certainLo <= certainHi;
    if (certain && p.sLo >= wLo && p.eHi <= wHi) return 'inside';
    return certain ? 'partial' : 'maybe';
  }

  const hit = (s) => s === 'inside' || s === 'partial';

  /**
   * input: { program: 'title2'|'ssi'|'both'|'unclear', periodFrom, periodTo, noticeDate,
   *          nextDate (optional: the earliest key date that has not passed) }
   * Returns { kind, callout, covid, title, lead, points, actions, cite, waiver, pandemic, period }.
   * kind: 'ssi_waiver' | 'ssi_period' | 'check_months' | 'check_program' | 'title2_info' | 'none'.
   * callout is true when the settlement itself may matter (SSI or not yet known);
   * a Title II note is informational only. covid is true when the note explains
   * that SSA must consider COVID-19 circumstances in a waiver decision.
   * The deadline reminder is always the first action: nothing here should read
   * as a reason to wait.
   */
  function check(input, rules) {
    const a = input || {};
    const C = rules.campos;
    const program = ['title2', 'ssi', 'both'].indexOf(a.program) !== -1 ? a.program : 'unclear';
    const period = readPeriod(a.periodFrom, a.periodTo, a.noticeDate);
    const wLo = ym(C.waiver_window.from), wHi = ym(C.waiver_window.to);
    const cLo = ym(C.class_window.from), cHi = ym(C.class_window.to);
    const covidLo = ym(C.covid_fault.from);
    const waiver = overlap(period, wLo, wHi);
    const pandemic = overlap(period, cLo, cHi);
    const out = { kind: 'none', callout: false, covid: false, title: '', lead: [], points: [], actions: [], cite: [], waiver, pandemic, period, program };
    if (pandemic === 'outside') return out; // the months (or the letter date) rule it out
    const dateKnown = dates.isValid(a.noticeDate);
    const covid = C.covid_fault.text + ' Put these in the "why it was not my fault" part of a waiver request.';
    const waiverRange = label(wLo) + ' through ' + label(wHi);
    const classRange = label(cLo) + ' through ' + label(cHi);
    const deadline = 'Do not let any date in your key dates pass while you check, especially the earliest one' +
      (dates.isValid(a.nextDate) ? ' (' + dates.formatLong(a.nextDate) + ')' : '') +
      '. If you disagree with the amount, ask for reconsideration on time.';
    const readHint = period.unreadable
      ? 'We could not read the months you typed. Use a month name and a four-digit year, like "March 2020".'
      : 'Type the first and last month of the overpayment in part A (for example "March 2020" and "June 2021") to check.';
    const cite = (...keys) => Array.from(new Set([].concat(...keys.map((k) => C[k].cite))));

    if (program === 'title2') {
      if (!period.known) return out; // nothing to say about a Title II letter until the months are known
      out.kind = 'title2_info';
      out.title = 'COVID-19 circumstances can count for Title II too';
      out.lead.push(C.title2_excluded.text);
      if (hit(waiver) || waiver === 'maybe') out.lead.push(C.streamlined_2020.text);
      out.lead.push(covid);
      out.covid = true;
      out.cite = cite('title2_excluded', 'streamlined_2020', 'covid_fault');
      return out;
    }

    out.callout = true;
    out.actions.push(deadline);
    if (program === 'ssi' && hit(waiver)) {
      out.kind = 'ssi_waiver';
      out.title = 'The Campos settlement may cover some of these months';
      out.lead.push('A court settlement, Campos v. Kijakazi, covers SSI overpayments from the COVID-19 pandemic. ' + C.waiver_window.text);
      out.lead.push(waiver === 'inside'
        ? 'The months you typed are all from ' + waiverRange + '.'
        : 'Some of the months you typed are from ' + waiverRange + '. Months outside that range are not waived automatically.');
      out.lead.push(C.waiver_exclusions.text + ' The letter usually does not show this, so this page cannot tell you whether you are covered. SSA decides.');
      if (dateKnown && a.noticeDate >= C.late_letter.after) {
        out.lead.push(C.late_letter.text + ' This letter is dated after that. If it still asks you to repay months from ' + waiverRange +
          ', SSA may have decided they do not qualify. Ask SSA why.');
      }
      // These matter most when SSA decides the months do not qualify.
      out.points.push(C.streamlined_2020.text);
      out.points.push(covid);
      out.covid = true;
      out.actions.push('Ask SSA whether a Campos waiver has been applied to your ' + waiverRange + ' months, and how much of this letter\'s amount is for those months.');
      out.actions.push(C.notices.text + ' Look for one, or for a notice that a Campos waiver was applied, and keep it with this letter.');
      out.actions.push(C.rights_kept.text + ' ' + C.argue_campos.text + ' ' + rules.waiver.any_time.text);
      out.cite = cite('waiver_window', 'class_window', 'waiver_exclusions', 'late_letter', 'streamlined_2020', 'covid_fault', 'notices', 'rights_kept', 'argue_campos');
      return out;
    }

    if (program === 'ssi' && waiver === 'outside') { // and the months are, or may be, in the class period
      out.kind = 'ssi_period';
      out.title = 'These months ' + (pandemic === 'maybe' ? 'may be' : 'are') + ' in the Campos settlement period';
      out.lead.push('A court settlement, Campos v. Kijakazi, covers people with SSI overpayments for any month from ' + classRange + '. Its automatic waiver only covers ' + waiverRange + ', so the months you typed would not be waived automatically.');
      out.lead.push(covid);
      out.covid = true;
      out.actions.push(rules.waiver.any_time.text + ' ' + C.rights_kept.text);
      out.actions.push(C.notices.text + ' ' + C.notices_content.text + ' If you got one, keep it with this letter.');
      out.cite = cite('class_window', 'waiver_window', 'covid_fault', 'rights_kept', 'notices', 'notices_content');
      return out;
    }

    if (program === 'ssi') {
      out.kind = 'check_months';
      out.title = 'Check the months: the Campos settlement may matter';
      out.lead.push('If this SSI overpayment includes any month from ' + classRange + ', the Campos v. Kijakazi settlement may matter. Overpayments for ' + waiverRange +
        ' may be waived without you doing anything (with some exclusions), and for other months since ' + label(covidLo) + ' SSA\'s instructions say staff must consider COVID-19 circumstances you describe when they decide a waiver.');
      out.lead.push(period.known && !period.unreadable ? 'From the months you typed we cannot tell whether that range is included. Check the month-by-month list on the letter.' : readHint);
      out.cite = cite('class_window', 'waiver_window', 'covid_fault');
      return out;
    }

    // Program not clear yet (or both). Without a letter date or months there is nothing to check.
    if (!period.typed && !dateKnown) { out.callout = false; out.actions = []; return out; }
    out.kind = 'check_program';
    out.title = 'If this letter is about SSI, check the Campos settlement';
    out.actions.push('Tick the words in part B, or choose the program, to see what applies.');
    if (!period.known) {
      // Short on purpose: nothing typed yet points to the pandemic months.
      out.lead.push('If this letter is about SSI and covers any month from ' + classRange + ', the Campos v. Kijakazi settlement may matter. ' + readHint);
      out.cite = cite('class_window', 'waiver_window');
      return out;
    }
    out.lead.push((hit(pandemic) ? 'The months you typed include' : 'The months you typed may include') + ' part of the COVID-19 period (' + classRange +
      '). If the letter is about SSI, the Campos v. Kijakazi settlement may matter: SSI overpayments for ' + waiverRange + ' may be waived without you doing anything. ' +
      C.waiver_exclusions.text + ' ' + C.title2_excluded.text);
    if (period.unreadable) out.lead.push(readHint);
    out.lead.push(covid);
    out.covid = true;
    out.cite = cite('class_window', 'waiver_window', 'waiver_exclusions', 'title2_excluded', 'covid_fault');
    return out;
  }

  return { parseMonth, readPeriod, overlap, check };
});
