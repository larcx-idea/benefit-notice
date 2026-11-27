'use strict';
/* Campos v. Kijakazi settlement check (issue #1). The settlement covers SSI only:
 * class = an SSI overpayment for any month March 2020 - April 2023; the automatic
 * waiver = March - September 2020, with exclusions the letter does not show.
 * Sources: SSA EM-24005 REV 3 and Justice in Aging (see rules/ssa-rules.json). */
const test = require('node:test');
const assert = require('node:assert/strict');
const RULES = require('../rules/ssa-rules.json');
const campos = require('../js/campos.js');
const ch = require('../js/chooser.js');

const LETTER = '2026-11-02';
const run = (program, periodFrom, periodTo, noticeDate) =>
  campos.check({ program, periodFrom, periodTo, noticeDate: noticeDate === undefined ? LETTER : noticeDate }, RULES);
const allText = (r) => [r.title].concat(r.lead, r.points, r.actions).join(' ');
// It may apply; it never says the person is covered or will get a waiver.
const PROMISES = /(?<!whether )you (are|will be) (covered|eligible)|you qualify|will be waived|is waived automatically/i;

test('rules: Campos windows match SSA EM-24005 REV 3 and sit inside each other', () => {
  const C = RULES.campos;
  assert.deepEqual([C.class_window.from, C.class_window.to], ['2020-03', '2023-04']);
  assert.deepEqual([C.waiver_window.from, C.waiver_window.to], ['2020-03', '2020-09']);
  assert.equal(C.covid_fault.from, '2020-03');
  for (const k of Object.keys(C)) if (k !== 'note') assert.ok(C[k].text && C[k].cite.length, k);
  assert.ok(C.class_window.cite.includes('ssa_em_24005'));
  assert.match(RULES.citations.ssa_em_24005.url, /^https:\/\/secure\.ssa\.gov\//);
});

test('reads the month formats people type, and refuses to guess two-digit years', () => {
  const m = (y, mo) => y * 12 + mo - 1;
  for (const t of ['March 2020', 'Mar. 2020', 'march 1, 2020', '1 March 2020', '03/2020', '3-2020', '2020-03', '2020/03/15', '03/15/2020', ' MARCH  2020 ']) {
    assert.deepEqual(campos.parseMonth(t), { lo: m(2020, 3), hi: m(2020, 3) }, t);
  }
  assert.deepEqual(campos.parseMonth('Sept 2020'), { lo: m(2020, 9), hi: m(2020, 9) });
  assert.deepEqual(campos.parseMonth('2020'), { lo: m(2020, 1), hi: m(2020, 12) }, 'a year alone is a range');
  for (const t of ['3/20', 'March 20', '13/2020', '0202', 'sometime', '', null]) assert.equal(campos.parseMonth(t), null, String(t));
  // Whole ranges typed into the first box.
  const span = (txt) => { const p = campos.readPeriod(txt, '', LETTER); return p.from && p.to ? [p.from.lo, p.to.lo] : null; };
  assert.deepEqual(span('09/2020-04/2023'), [m(2020, 9), m(2023, 4)]);
  assert.deepEqual(span('March-September 2020'), [m(2020, 3), m(2020, 9)]);
  assert.deepEqual(span('Mar to Sept 2020'), [m(2020, 3), m(2020, 9)]);
  assert.deepEqual(span('March 2020-June 2021'), [m(2020, 3), m(2021, 6)]);
  assert.deepEqual(span('March 2020 \u2013 June 2021'), [m(2020, 3), m(2021, 6)]);
  assert.equal(span('2020-03-2021-06'), null, 'not guessed');
});

test('SSI, months inside March-September 2020: callout says the settlement may apply', () => {
  const r = run('ssi', 'April 2020', 'August 2020');
  assert.equal(r.kind, 'ssi_waiver');
  assert.equal(r.callout, true);
  assert.equal(r.waiver, 'inside');
  const text = allText(r);
  assert.match(r.title, /may cover/);
  assert.match(text, /Campos v\. Kijakazi/);
  assert.match(text, /automatic interface \(the instructions name Veterans Affairs and Social Security\)/);
  assert.doesNotMatch(text, /automated data match/, 'JIA wording is not attributed to SSA');
  assert.match(text, /fraud, similar fault or misuse by a representative payee/);
  assert.match(text, /cannot tell you whether you are covered/);
  assert.match(text, /ask for a waiver at any time/i);
  assert.match(text, /normal underpayment rules/);
  assert.doesNotMatch(text, /paid back to you/, 'refund wording is not a promise of cash back');
  // Even when every month is in the window: the streamlined process and COVID-19
  // circumstances matter if SSA decides the months do not qualify.
  assert.equal(r.covid, true);
  assert.match(text, /streamlined waiver process/);
  assert.match(text, /COVID-19 circumstances/);
  assert.doesNotMatch(text, PROMISES);
  assert.ok(r.cite.includes('ssa_em_24005') && r.cite.includes('ssa_campos'));
});

test('a letter dated after summer 2025 that still asks for 2020 months says SSA may have found they do not qualify', () => {
  const late = run('ssi', 'April 2020', 'August 2020', '2026-11-02');
  assert.match(allText(late), /expected to apply Campos waivers by summer 2025\. This letter is dated after that/);
  assert.ok(late.cite.includes('ssa_em_24061'));
  const early = run('ssi', 'April 2020', 'August 2020', '2025-03-03');
  assert.equal(early.kind, 'ssi_waiver');
  assert.doesNotMatch(allText(early), /dated after that/);
});

// Review HP1: an SSI letter dated 2026-11-02 has Nov 12 (keep payment), Dec 2
// (withholding) and Dec 31 (appeal). The note must not point only at the last one
// or suggest waiting.
test('every Campos callout puts the deadlines first and names the earliest key date', () => {
  const cases = [
    ['ssi', 'April 2020', 'August 2020'], ['ssi', 'January 2020', 'December 2020'], ['ssi', 'January 2021', 'June 2021'],
    ['ssi', '', ''], ['ssi', '2020', 'June 2021'], ['unclear', 'May 2020', 'May 2020'], ['unclear', '', ''], ['both', 'April 2020', 'May 2020'],
  ];
  for (const [p, f, t] of cases) {
    const r = campos.check({ program: p, periodFrom: f, periodTo: t, noticeDate: LETTER, nextDate: '2026-11-12' }, RULES);
    assert.equal(r.callout, true, p + ' ' + f);
    const deadline = r.actions.find((x) => /key dates/.test(x));
    assert.ok(deadline, 'deadline line present: ' + r.kind);
    assert.match(deadline, /Do not let any date in your key dates pass while you check, especially the earliest one \(Thursday, November 12, 2026\)/);
    assert.equal(r.actions[0], deadline, 'deadline is the first action: ' + r.kind);
    const text = allText(r);
    assert.doesNotMatch(text, /appeal deadline in your key dates/, 'old wording named only the last date');
    assert.doesNotMatch(text, /\bfirst\b(?! and last month)/i, 'nothing to do "first" before the deadlines: ' + r.kind);
    assert.doesNotMatch(text, /\bbefore you (file|appeal|act)/i);
  }
  // Without a known next date the wording still says "any date".
  assert.match(run('ssi', 'April 2020', 'August 2020').actions[0], /any date in your key dates pass while you check, especially the earliest one\./);
});

test('COVID-19 examples follow EM-24005 D.1 and do not widen it', () => {
  const t = RULES.campos.covid_fault.text;
  assert.match(t, /your own COVID-19 illness or a related serious illness/);
  assert.match(t, /dying or becoming seriously ill from COVID-19 or a related illness/);
  assert.match(t, /not complete/);
  assert.doesNotMatch(t, /other serious illness/);
});

test('each Campos rule cites only sources that support it', () => {
  const C = RULES.campos;
  assert.ok(!C.rights_kept.cite.includes('ssa_em_24005'));
  assert.deepEqual(C.notices_content.cite, ['jia_campos_advocates']);
  assert.deepEqual(C.waiver_exclusions.cite, ['ssa_em_24005']);
  const r = run('ssi', 'January 2021', 'June 2021');
  assert.match(allText(r), /class lawyers said the notices would explain how to ask for a waiver/);
  assert.ok(r.cite.includes('jia_campos_advocates'));
});

test('SSI, months partly inside the waiver window: only those months, plus COVID-19 circumstances', () => {
  const r = run('ssi', 'January 2020', 'December 2020');
  assert.equal(r.kind, 'ssi_waiver');
  assert.equal(r.waiver, 'partial');
  assert.equal(r.covid, true);
  const text = allText(r);
  assert.match(text, /Some of the months you typed/);
  assert.match(text, /not waived automatically/);
  assert.match(text, /COVID-19 circumstances/);
  assert.doesNotMatch(text, PROMISES);
  // A range typed in one box reads the same as two boxes.
  const one = run('ssi', 'March 2020 to June 2021', '');
  assert.equal(one.kind, 'ssi_waiver');
  assert.equal(one.waiver, 'partial');
  // Months typed the wrong way round still overlap.
  assert.equal(run('ssi', 'August 2020', 'April 2020').waiver, 'inside');
});

test('SSI, months after September 2020 but by April 2023: class period, no automatic waiver', () => {
  const r = run('ssi', 'January 2021', 'June 2021');
  assert.equal(r.kind, 'ssi_period');
  assert.equal(r.callout, true);
  assert.equal(r.waiver, 'outside');
  assert.equal(r.pandemic, 'inside');
  assert.match(allText(r), /would not be waived automatically/);
  assert.match(allText(r), /COVID-19 circumstances/);
  assert.equal(run('ssi', 'October 2020', '').kind, 'ssi_period', 'a first month alone still counts');
});

test('SSI, months outside the windows: no Campos note at all', () => {
  for (const [f, t] of [['March 2025', 'October 2025'], ['May 2023', 'December 2023'], ['January 2019', 'February 2020']]) {
    const r = run('ssi', f, t);
    assert.equal(r.kind, 'none', f + ' to ' + t);
    assert.equal(r.callout, false);
    assert.equal(allText(r).trim(), '');
  }
  // A letter dated before March 2020 cannot be about pandemic months, even with no months typed.
  assert.equal(run('ssi', '', '', '2019-05-01').kind, 'none');
});

test('Title II, months inside the window: no settlement callout, only an informational note', () => {
  const r = run('title2', 'April 2020', 'August 2020');
  assert.equal(r.callout, false);
  assert.equal(r.kind, 'title2_info');
  const text = allText(r);
  assert.match(text, /covers only SSI/);
  assert.match(text, /not eligible for a Campos waiver/);
  assert.match(text, /Title II and SSI overpayments in any month since March 2020/);
  assert.doesNotMatch(text, /may cover some of these months/);
  assert.deepEqual(r.cite, ['ssa_em_24005']);
  assert.equal(run('title2', 'March 2025', 'October 2025').kind, 'none');
  assert.equal(run('title2', '', '').kind, 'none', 'nothing about Campos on a Title II letter until months are known');
});

test('unknown months or program: says "check", never "covered"', () => {
  const ssi = run('ssi', '', '');
  assert.equal(ssi.kind, 'check_months');
  assert.equal(ssi.callout, true);
  assert.match(allText(ssi), /Type the first and last month/);
  assert.doesNotMatch(allText(ssi), PROMISES);

  const unreadable = run('ssi', 'sometime in spring', '');
  assert.equal(unreadable.kind, 'check_months');
  assert.match(allText(unreadable), /could not read the months/);

  const yearOnly = run('ssi', '2020', 'June 2021');
  assert.equal(yearOnly.waiver, 'maybe');
  assert.equal(yearOnly.kind, 'check_months');
  assert.match(allText(yearOnly), /cannot tell whether that range is included/);

  const unclear = run('unclear', 'May 2020', 'May 2020');
  assert.equal(unclear.kind, 'check_program');
  assert.equal(unclear.callout, true);
  assert.match(unclear.title, /If this letter is about SSI/);
  assert.match(allText(unclear), /covers only SSI/);
  assert.match(allText(unclear), /Not every overpayment from those months qualifies/);

  const unclearNoMonths = run('unclear', '', '');
  assert.equal(unclearNoMonths.kind, 'check_program');
  assert.match(allText(unclearNoMonths), /Type the first and last month/);
  assert.ok(unclearNoMonths.actions.some((x) => /any date in your key dates/.test(x)), 'deadline line even with no months');
  assert.equal(run('both', 'April 2020', 'May 2020').kind, 'check_program');
  // An empty form says nothing.
  assert.equal(run('unclear', '', '', '').kind, 'none');
});

test('the chooser keeps every option and its ranking, and adds what to check', () => {
  const base = { program: 'ssi', amount: 5000, agree: 'agree', reported: 'yes_proof', knew: 'no', canAfford: 'no' };
  const plain = ch.recommend(base, RULES, null, null);
  const withCampos = ch.recommend(Object.assign({}, base, { campos: run('ssi', 'January 2020', 'December 2020') }), RULES, null, null);
  assert.deepEqual(withCampos.options.map((o) => [o.id, o.fit]), plain.options.map((o) => [o.id, o.fit]));
  assert.equal(withCampos.top, plain.top);
  assert.equal(withCampos.summary, plain.summary);
  const how = withCampos.options.find((o) => o.id === 'waiver').how;
  const line = how.find((x) => /Campos settlement already waived/.test(x));
  assert.ok(line);
  assert.match(line, /^Also ask SSA/);
  assert.match(line, /If SSA has not applied a Campos waiver and you think you should have received one, you can ask for a waiver or appeal and say so/);
  assert.notEqual(how[0], line, 'the usual steps come first');
  assert.ok(!how.some((x) => /^First\b/.test(x)));
  assert.ok(how.some((x) => /COVID-19 circumstances/.test(x) && /since March 2020/.test(x)));
  assert.equal(withCampos.options.find((o) => o.id === 'waiver').form, 'SSA-632', 'still offered: SSA decides who is covered');

  const t2 = ch.recommend(Object.assign({}, base, { program: 'title2', campos: run('title2', 'April 2020', 'August 2020') }), RULES, null, null);
  const t2how = t2.options.find((o) => o.id === 'waiver').how;
  assert.ok(!t2how.some((x) => /Campos settlement already waived/.test(x)), 'no Campos waiver line for Title II');
  assert.ok(t2how.some((x) => /COVID-19 circumstances/.test(x)));
  assert.ok(!plain.options.find((o) => o.id === 'waiver').how.some((x) => /Campos|COVID/.test(x)));
});
