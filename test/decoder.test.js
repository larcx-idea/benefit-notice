'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const RULES = require('../rules/ssa-rules.json');
const dec = require('../js/decoder.js');

const byId = (out) => Object.fromEntries(out.items.map((i) => [i.id, i]));

test('classifies an SSI letter', () => {
  const r = dec.classifyProgram({ words: ['ssi_name', 'resources'], payday: 'first', claimSuffix: 'no' });
  assert.equal(r.program, 'ssi');
  assert.equal(r.confidence, 'high');
  assert.ok(r.clues.length >= 3);
});

test('classifies a Title II letter', () => {
  const r = dec.classifyProgram({ words: ['t2_name', 'medicare'], payday: 'wednesday', claimSuffix: 'yes' });
  assert.equal(r.program, 'title2');
  assert.equal(r.confidence, 'high');
});

test('classifies both, unclear, and respects an explicit choice', () => {
  assert.equal(dec.classifyProgram({ words: ['ssi_name', 't2_name'], payday: 'two' }).program, 'both');
  assert.equal(dec.classifyProgram({}).program, 'unclear');
  assert.equal(dec.classifyProgram({ payday: 'third' }).program, 'unclear');
  const o = dec.classifyProgram({ words: ['ssi_name'], programOverride: 'title2' });
  assert.equal(o.program, 'title2');
  assert.equal(o.confidence, 'stated');
});

test('Title II deadlines from the letter date', () => {
  const out = dec.computeDeadlines({ program: 'title2', noticeDate: '2026-03-02', amount: 5000 }, RULES, '2026-03-10');
  const m = byId(out);
  assert.equal(m.received.target, '2026-03-07');
  assert.equal(m.protect.target, '2026-04-01');
  assert.equal(m.appeal.target, '2026-05-01');
  assert.equal(m.appeal.legal, '2026-05-06');
  assert.equal(m.recovery.target, '2026-05-31');
  assert.equal(m.continue, undefined, 'no SSI continuation item for Title II');
  assert.equal(m.protect.daysLeft, 22);
  assert.equal(m.protect.status, 'ok');
  assert.ok(m.protect.cite.includes('cfr_404_502a'));
  assert.ok(m.recovery.cite.includes('gn_02201_011'));
  // dates come out in order
  const targets = out.items.map((i) => i.target);
  assert.deepEqual(targets, targets.slice().sort());
  assert.equal(out.notes.find((n) => n.id === 'tolerance'), undefined);
});

test('SSI deadlines include the 10-day continuation window and 60-day recovery start', () => {
  const out = dec.computeDeadlines({ program: 'ssi', noticeDate: '2026-03-02', reducesPayment: 'yes', amount: 900 }, RULES, '2026-03-05');
  const m = byId(out);
  assert.equal(m.continue.target, '2026-03-12');
  assert.equal(m.continue.legal, '2026-03-17');
  assert.equal(m.continue.status, 'urgent');
  assert.equal(m.protect.target, '2026-04-01');
  assert.equal(m.recovery.target, '2026-05-01');
  assert.equal(m.appeal.legal, '2026-05-06');
  assert.ok(out.notes.find((n) => n.id === 'tolerance'), '$900 is under the $2,000 tolerance');
  const none = dec.computeDeadlines({ program: 'ssi', noticeDate: '2026-03-02', reducesPayment: 'no' }, RULES, '2026-03-05');
  assert.equal(byId(none).continue, undefined);
});

test('safe dates step back from weekends and federal holidays', () => {
  const sat = dec.computeDeadlines({ program: 'title2', noticeDate: '2026-10-01' }, RULES, '2026-10-02');
  assert.equal(byId(sat).protect.legal, '2026-10-31');
  assert.equal(byId(sat).protect.target, '2026-10-30');
  const xmas = dec.computeDeadlines({ program: 'title2', noticeDate: '2026-10-26' }, RULES, '2026-10-27');
  assert.equal(byId(xmas).appeal.target, '2026-12-24');
});

test('unclear program uses the earlier date of the two programs', () => {
  const out = dec.computeDeadlines({ program: 'unclear', noticeDate: '2026-03-02', reducesPayment: 'unsure' }, RULES, '2026-03-03');
  const m = byId(out);
  assert.equal(m.recovery.target, '2026-05-01', 'SSI 60 days is earlier than Title II 90 days');
  assert.ok(m.continue, 'continuation window shown when unsure');
  assert.equal(m.recovery.alsoProgram, 'title2');
});

test('warnings: missing date, future date, late letter, missed appeal', () => {
  assert.equal(dec.computeDeadlines({ program: 'title2', noticeDate: '' }, RULES, '2026-03-03').warnings[0].id, 'no_date');
  const ids = (o) => o.warnings.map((w) => w.id);
  assert.ok(ids(dec.computeDeadlines({ program: 'title2', noticeDate: '2026-04-01' }, RULES, '2026-03-03')).includes('future'));
  assert.ok(ids(dec.computeDeadlines({ program: 'title2', noticeDate: '2026-03-02', receivedDate: '2026-03-12' }, RULES, '2026-03-13')).includes('arrived_late'));
  assert.ok(!ids(dec.computeDeadlines({ program: 'title2', noticeDate: '2026-03-02', receivedDate: '2026-03-05' }, RULES, '2026-03-13')).includes('arrived_late'));
  const late = dec.computeDeadlines({ program: 'title2', noticeDate: '2026-01-02' }, RULES, '2026-03-20');
  assert.ok(ids(late).includes('late'));
  assert.equal(byId(late).appeal.status, 'passed');
});

test('default withholding by notice date and program', () => {
  assert.equal(dec.defaultWithholding('title2', '2023-06-01', RULES).rate, 1.0);
  assert.equal(dec.defaultWithholding('title2', '2024-06-01', RULES).rate, 0.10);
  assert.equal(dec.defaultWithholding('title2', '2025-04-25', RULES).rate, 0.5);
  assert.equal(dec.defaultWithholding('title2', '2026-11-01', RULES).rate, 0.5);
  assert.equal(dec.defaultWithholding('ssi', '2026-11-01', RULES).rate, 0.10);
});

test('withholding estimate: letter amount wins, SSI 10% uses total income', () => {
  const t2 = dec.estimateWithholding({ program: 'title2', noticeDate: '2026-11-01', amount: 4870, monthlyBenefit: 1420, stated: 'half' }, RULES);
  assert.equal(t2.monthly, 710);
  assert.equal(t2.months, 7);
  assert.equal(t2.leftEachMonth, 710);
  const def = dec.estimateWithholding({ program: 'title2', noticeDate: '2026-11-01', amount: 1000, monthlyBenefit: 1000, stated: 'unsure' }, RULES);
  assert.equal(def.monthly, 500);
  assert.equal(def.source, 'default');
  const ssi = dec.estimateWithholding({ program: 'ssi', amount: 1200, monthlyBenefit: 900, otherIncome: 300, stated: 'ten' }, RULES);
  assert.equal(ssi.monthly, 120);
  assert.equal(ssi.months, 10);
  const amt = dec.estimateWithholding({ program: 'title2', amount: 1000, monthlyBenefit: 1000, stated: 'amount', statedAmount: 75 }, RULES);
  assert.equal(amt.monthly, 75);
  assert.equal(amt.months, 14);
});

test('citations on each date are unique', () => {
  const out = dec.computeDeadlines({ program: 'unclear', noticeDate: '2026-11-15', reducesPayment: 'unsure' }, RULES, '2026-11-27');
  for (const it of out.items) assert.equal(new Set(it.cite).size, it.cite.length, it.id);
});

test('computeDeadlines never throws on missing input or an implausible year', () => {
  assert.equal(dec.computeDeadlines(null, RULES, '2026-11-27').items.length, 0);
  assert.equal(dec.computeDeadlines(undefined, RULES, '2026-11-27').warnings[0].id, 'no_date');
  for (const d of ['0202-11-15', '0226-01-01', '9990-06-01', '9999-12-31', '2026-02-30']) {
    for (const program of ['title2', 'ssi', 'both', 'unclear']) {
      const out = dec.computeDeadlines({ program, noticeDate: d, receivedDate: d, reducesPayment: 'yes', amount: 500 }, RULES, '2026-11-27');
      assert.equal(out.items.length, 0, d + ' ' + program);
      assert.match(out.warnings[0].text, /does not look right/);
    }
  }
  // A bad received date or today is ignored, not fatal.
  const ok = dec.computeDeadlines({ program: 'title2', noticeDate: '2026-11-15', receivedDate: '0202-11-20' }, RULES, '0202-01-01');
  assert.equal(ok.items.length, 4);
  const w = dec.estimateWithholding({ program: 'title2', noticeDate: '0202-11-15', amount: 1000, monthlyBenefit: 1000 }, RULES);
  assert.ok(w.monthly > 0);
});

test('withholding: absurd inputs stay finite, and a monthly amount above the payment is capped and flagged', () => {
  const huge = dec.estimateWithholding({ program: 'title2', noticeDate: '2026-11-15', amount: 5000, monthlyBenefit: 1e308, stated: 'half' }, RULES);
  assert.ok(Number.isFinite(huge.monthly));
  assert.ok(Number.isFinite(huge.leftEachMonth));
  const over = dec.estimateWithholding({ program: 'title2', noticeDate: '2026-11-15', amount: 5000, monthlyBenefit: 1200, stated: 'amount', statedAmount: 5000 }, RULES);
  assert.equal(over.exceedsBenefit, true);
  assert.equal(over.monthly, 1200);
  assert.equal(over.months, 5);
  const fine = dec.estimateWithholding({ program: 'title2', noticeDate: '2026-11-15', amount: 5000, monthlyBenefit: 1200, stated: 'amount', statedAmount: 300 }, RULES);
  assert.equal(fine.exceedsBenefit, false);
  assert.equal(fine.monthly, 300);
});

test('late warning reads the appeal period from the rules file', () => {
  const r = JSON.parse(JSON.stringify(RULES));
  r.title2.reconsideration_days.value = 65;
  const out = dec.computeDeadlines({ program: 'title2', noticeDate: '2026-01-02' }, r, '2026-04-20');
  const late = out.warnings.find((w) => w.id === 'late');
  assert.ok(late);
  assert.match(late.text, /normal 65-day appeal period/);
});
