'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const RULES = require('../rules/ssa-rules.json');
const ch = require('../js/chooser.js');
const budget = require('../js/budget.js');
const samples = require('../js/samples.js');

const opt = (rec, id) => rec.options.find((o) => o.id === id);

test('sample letter: dispute the amount and ask for waiver', () => {
  const s = samples.letterState('2026-11-27');
  const b = budget.compute(s.budget, RULES);
  const rec = ch.recommend(Object.assign({}, s.letter, { program: 'title2', amount: 4870 }), RULES, b, null);
  assert.equal(rec.top, 'both');
  assert.equal(opt(rec, 'recon').fit, 'strong');
  assert.equal(opt(rec, 'waiver').fit, 'strong');
  assert.equal(opt(rec, 'waiver').form, 'SSA-632');
  assert.equal(rec.fault.view, 'likely_not');
  assert.equal(rec.need.basis, 'deemed_fpl');
  assert.ok(opt(rec, 'both').why.some((w) => /reconsideration first/.test(w)));
});

test('agrees, knew, did not report, cannot afford: lower rate is the best fit', () => {
  const rec = ch.recommend({ program: 'title2', amount: 9000, agree: 'agree', reported: 'no', knew: 'yes', canAfford: 'no', stillReceiving: 'yes' }, RULES, null, null);
  assert.equal(rec.fault.view, 'risk');
  assert.equal(rec.top, 'rate');
  assert.equal(opt(rec, 'recon').fit, 'unlikely');
  assert.equal(opt(rec, 'both'), undefined);
});

test('$2,000 or less: simplified waiver, no SSA-632, reconsideration counts as waiver', () => {
  const rec = ch.recommend({ program: 'ssi', amount: 1800, agree: 'agree', reported: 'no', knew: 'unsure', canAfford: 'yes' }, RULES, null, null);
  assert.equal(rec.fault.view, 'presumed_not');
  const w = opt(rec, 'waiver');
  assert.equal(w.fit, 'strong');
  assert.equal(w.form, null);
  assert.match(w.title, /\$2,000 or less/);
  assert.equal(rec.top, 'waiver');
  // At $2,001 the full process applies.
  const big = ch.recommend({ program: 'ssi', amount: 2001, agree: 'agree', canAfford: 'yes' }, RULES, null, null);
  assert.equal(opt(big, 'waiver').form, 'SSA-632');
});

test('needs-based benefit in household is deemed to defeat the purpose', () => {
  const rec = ch.recommend({ program: 'title2', amount: 8000, agree: 'agree', reported: 'yes_noproof', knew: 'no', assistance: true }, RULES, null, null);
  assert.equal(rec.need.basis, 'deemed_assistance');
  assert.equal(opt(rec, 'waiver').fit, 'strong');
});

test('budget with room to repay weakens the waiver unless equity applies', () => {
  const b = budget.compute({ householdSize: 1, income: { ss: 3200 }, expenses: { housing: 1200, food: 400 }, resources: { savings: 2000 } }, RULES);
  const base = { program: 'title2', amount: 8000, agree: 'agree', reported: 'yes_proof', knew: 'no' };
  const weak = ch.recommend(base, RULES, b, null);
  assert.equal(weak.need.status, 'weak');
  assert.equal(opt(weak, 'waiver').fit, 'possible');
  const eq = ch.recommend(Object.assign({ equity: ['official_info'] }, base), RULES, b, null);
  assert.equal(eq.need.basis, 'equity');
  assert.equal(opt(eq, 'waiver').fit, 'strong');
});

test('fraud language: caution, waiver and lower rate unlikely', () => {
  const rec = ch.recommend({ program: 'title2', amount: 12000, agree: 'not_overpaid', fraud: true, canAfford: 'no' }, RULES, null, null);
  assert.equal(rec.fault.view, 'fraud');
  assert.equal(opt(rec, 'waiver').fit, 'unlikely');
  assert.equal(opt(rec, 'rate').fit, 'unlikely');
  assert.ok(rec.cautions.some((c) => /legal aid/.test(c)));
  assert.equal(rec.top, 'recon');
});

test('unsure about the amount: ask SSA to explain first', () => {
  const rec = ch.recommend({ program: 'title2', amount: 5000, agree: 'unsure', cause: 'unknown' }, RULES, null, null);
  assert.equal(opt(rec, 'explain').fit, 'strong');
  assert.ok(opt(rec, 'explain').why.some((w) => /pauses recovery/.test(w)));
  const ssi = ch.recommend({ program: 'ssi', amount: 5000, agree: 'unsure' }, RULES, null, null);
  assert.ok(!opt(ssi, 'explain').why.some((w) => /pauses recovery/.test(w)), 'pause note is Title II only');
});

test('repayment plan tiers follow the 12 / 60 month rules and $10 minimum', () => {
  assert.equal(ch.repayPlan(6000, 600, RULES, 'title2').tier, 'within12');
  assert.equal(ch.repayPlan(6000, 150, RULES, 'title2').tier, 'within60');
  const long = ch.repayPlan(6000, 50, RULES, 'title2');
  assert.equal(long.tier, 'beyond60');
  assert.match(long.text, /SSA-634/);
  assert.match(long.text, /\$3,000/);
  assert.doesNotMatch(ch.repayPlan(6000, 50, RULES, 'ssi').text, /\$3,000/);
  assert.equal(ch.repayPlan(60, 1, RULES, 'title2').pay, 10);
  const none = ch.repayPlan(1200, null, RULES, 'title2');
  assert.equal(none.m12, 100);
  assert.equal(none.m60, 20);
  assert.equal(ch.repayPlan(100, null, RULES, 'title2').m60, 10, 'never below $10');
});

test('not receiving benefits: installment plan wording', () => {
  const rec = ch.recommend({ program: 'title2', amount: 3000, agree: 'agree', stillReceiving: 'no', canAfford: 'no' }, RULES, null, null);
  assert.match(opt(rec, 'rate').title, /installment/);
});

test('a budget with expenses but no income leaves the hardship test open, not weak', () => {
  const b = budget.compute({ householdSize: 1, expenses: { housing: 900 } }, RULES);
  const need = ch.assessNeed({ amount: 5000 }, RULES, b);
  assert.equal(need.status, 'unknown');
  assert.match(need.reasons[0], /household income/);
});

test('display text uses the rules file amount for the simplified waiver', () => {
  const r = JSON.parse(JSON.stringify(RULES));
  r.waiver.tolerance.value = 2500;
  const rec = ch.recommend({ amount: 2400, agree: 'amount', program: 'title2' }, r, null, null);
  const w = opt(rec, 'waiver');
  assert.match(w.title, /\$2,500 or less/);
  assert.match(w.how[0], /\$2,500 or less/);
  const both = opt(rec, 'both');
  assert.match(both.how[0], /\$2,500 or less/);
});

// Regression: with only a letter date typed, the page said "You agree with the
// amount, so there is nothing to dispute", ranked reconsideration "Probably not"
// and said "Best fit from your answers: ... waiver". Blank is not an answer.
test('unanswered questions are not treated as answers', () => {
  const rec = ch.recommend({ program: 'title2', amount: 5000 }, RULES, null, null);
  const recon = opt(rec, 'recon');
  assert.notEqual(recon.fit, 'unlikely', 'reconsideration (the option with a deadline) is not ruled out');
  assert.equal(recon.fit, 'possible');
  assert.ok(!recon.why.some((w) => /You agree|You said the amount looks right|nothing to dispute/.test(w)), recon.why.join(' | '));
  assert.ok(recon.why.some((w) => /have not said yet/.test(w) && /60 days/.test(w)));
  const rate = opt(rec, 'rate');
  assert.equal(rate.fit, 'possible');
  assert.ok(!rate.why.some((w) => /You said you can afford/.test(w)), rate.why.join(' | '));
  assert.doesNotMatch(rec.summary, /Best fit/);
  assert.match(rec.summary, /Do you agree you were overpaid this amount/);
  assert.equal(rec.agreeAnswered, false);
  assert.equal(opt(rec, 'both'), undefined, '"Do both" says "you disagree", so it waits for that answer');
  // Same with no answers at all.
  const none = ch.recommend({}, RULES, null, null);
  assert.equal(opt(none, 'recon').fit, 'possible');
  assert.doesNotMatch(none.summary, /Best fit/);
});

test('explicit answers still rule options out', () => {
  const rec = ch.recommend({ program: 'title2', amount: 5000, agree: 'agree', canAfford: 'yes' }, RULES, null, null);
  assert.equal(opt(rec, 'recon').fit, 'unlikely');
  assert.ok(opt(rec, 'recon').why.some((w) => /You said the amount looks right/.test(w)));
  assert.equal(opt(rec, 'rate').fit, 'unlikely');
  assert.ok(opt(rec, 'rate').why.some((w) => /You said you can afford/.test(w)));
  assert.equal(rec.agreeAnswered, true);
});

test('"Do both" only claims disagreement when the person said so, and "best fit" only for a strong fit', () => {
  const unsure = ch.recommend({ program: 'title2', amount: 8000, agree: 'unsure', assistance: true, reported: 'yes_proof', knew: 'no' }, RULES, null, null);
  const both = opt(unsure, 'both');
  assert.ok(both);
  assert.ok(!both.why.some((w) => /You disagree/.test(w)), both.why[0]);
  assert.match(both.why[0], /not sure/);
  const weak = ch.recommend({ program: 'title2', amount: 8000, agree: 'agree' }, RULES, null, null);
  assert.notEqual(opt(weak, weak.top).fit, 'strong');
  assert.doesNotMatch(weak.summary, /Best fit/);
  assert.match(weak.summary, /Worth considering first/);
});

test('an unclear program does not promise that asking for an explanation pauses recovery', () => {
  const rec = ch.recommend({ program: 'unclear', amount: 5000, agree: 'unsure' }, RULES, null, null);
  const why = opt(rec, 'explain').why.join(' ');
  assert.doesNotMatch(why, /^For Title II, asking/m);
  assert.match(why, /If the letter is about Title II/);
});

test('simplified waiver warns about the household rule (GN 02250.350 B.4)', () => {
  const rec = ch.recommend({ program: 'title2', amount: 1500, agree: 'agree' }, RULES, null, null);
  assert.ok(rec.cautions.some((c) => /another overpaid person in the household/.test(c)));
  const big = ch.recommend({ program: 'title2', amount: 5000, agree: 'agree' }, RULES, null, null);
  assert.ok(!big.cautions.some((c) => /another overpaid person/.test(c)));
});

test('someone still on SSI is told their own SSI counts as a needs-based benefit', () => {
  const need = ch.assessNeed({ program: 'ssi', amount: 5000, stillReceiving: 'yes' }, RULES, null);
  assert.equal(need.status, 'unknown', 'not assumed: the program guess could be wrong');
  assert.ok(need.reasons.some((r) => /own SSI counts/.test(r)));
  assert.equal(ch.assessNeed({ program: 'ssi', amount: 5000, stillReceiving: 'yes', assistance: true }, RULES, null).basis, 'deemed_assistance');
});

test('repayment plan text reads the month counts from the rules file', () => {
  const r = JSON.parse(JSON.stringify(RULES));
  r.rate_change.months_no_financials.value = 18;
  r.rate_change.months_with_financials.value = 72;
  assert.match(ch.repayPlan(7200, null, r, 'title2').text, /18 months.*72 months/);
  assert.match(ch.repayPlan(7200, 400, r, 'title2').text, /within 18 months/);
});
