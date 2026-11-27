'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const RULES = require('../rules/ssa-rules.json');
const budget = require('../js/budget.js');

test('poverty guideline by household size and area (2026 HHS)', () => {
  assert.equal(budget.fplAnnual(1, 'contiguous', RULES), 15960);
  assert.equal(budget.fplAnnual(3, 'contiguous', RULES), 27320);
  assert.equal(budget.fplAnnual(8, 'contiguous', RULES), 55720);
  assert.equal(budget.fplAnnual(2, 'alaska', RULES), 27050);
  assert.equal(budget.fplAnnual(4, 'hawaii', RULES), 37950);
  assert.equal(budget.fplAnnual(0, 'nowhere', RULES), 15960);
});

test('waiver resource limits', () => {
  assert.equal(budget.resourceLimit(1, RULES), 6000);
  assert.equal(budget.resourceLimit(2, RULES), 10000);
  assert.equal(budget.resourceLimit(4, RULES), 12400);
});

test('money parsing accepts $ and commas and ignores junk', () => {
  assert.equal(budget.num('$1,234.50'), 1234.5);
  assert.equal(budget.num(' 80 '), 80);
  assert.equal(budget.num('abc'), 0);
  assert.equal(budget.num(-5), 0);
});

test('defeat-the-purpose margin is $250 a month', () => {
  const at = budget.compute({ householdSize: 1, income: { ss: 2250 }, expenses: { housing: 2000 } }, RULES);
  assert.equal(at.surplus, 250);
  assert.equal(at.dtpMet, true);
  const over = budget.compute({ householdSize: 1, income: { ss: 2250.01 }, expenses: { housing: 2000 } }, RULES);
  assert.equal(over.dtpMet, false);
  const rich = budget.compute({ householdSize: 1, income: { ss: 1000 }, expenses: { housing: 1000 }, resources: { savings: 6001 } }, RULES);
  assert.equal(rich.resourcesOk, false);
  assert.equal(rich.dtpMet, false);
});

test('150% poverty test uses income only, plus the resource limit', () => {
  const b = budget.compute({ householdSize: 2, area: 'contiguous', income: { ss: 2700 }, expenses: {}, resources: { checking: 500 } }, RULES);
  assert.equal(b.fpl150, 32460);
  assert.equal(b.annualIncome, 32400);
  assert.equal(b.deemedFPL, true);
  const above = budget.compute({ householdSize: 2, income: { ss: 2710 } }, RULES);
  assert.equal(above.deemedFPL, false);
});

test('one-time yearly costs are spread over 12 months; suggested payment never below $10', () => {
  const b = budget.compute({ householdSize: 1, income: { ss: 1500 }, expenses: { housing: 1000 }, oneTimeYearly: 1200 }, RULES);
  assert.equal(b.oneTimeMonthly, 100);
  assert.equal(b.expenses, 1100);
  assert.equal(b.suggestedPayment, 400);
  const tight = budget.compute({ householdSize: 1, income: { ss: 900 }, expenses: { housing: 950 } }, RULES);
  assert.equal(tight.suggestedPayment, 10);
  assert.equal(tight.title2Beyond60Ok, true);
});

test('empty worksheet is not complete', () => {
  const b = budget.compute({}, RULES);
  assert.equal(b.complete, false);
  assert.equal(b.dtpMet, false);
  assert.equal(b.deemedFPL, false);
});

test('expenses alone do not pass the waiver tests: income is needed first', () => {
  const b = budget.compute({ householdSize: 1, expenses: { housing: 900, food: 300 } }, RULES);
  assert.equal(b.complete, true);
  assert.equal(b.incomeEntered, false);
  assert.equal(b.dtpMet, false);
  assert.equal(b.deemedFPL, false);
});

// Regression: monthly benefit 1e308 showed "$Infinity a month" and household
// size 1e9 showed trillion-dollar limits.
test('absurd numbers are capped instead of producing Infinity or trillion-dollar limits', () => {
  assert.equal(budget.num(1e308), budget.MAX_AMOUNT);
  assert.equal(budget.num('1e308'), budget.MAX_AMOUNT);
  const b = budget.compute({ householdSize: 1e9, income: { ss: 1e308, wages: 1e308 }, expenses: { housing: 1e308 } }, RULES);
  assert.ok(Number.isFinite(b.income) && Number.isFinite(b.surplus) && Number.isFinite(b.expenses));
  assert.equal(b.householdSize, budget.MAX_HOUSEHOLD);
  assert.equal(b.householdCapped, true);
  assert.ok(b.fpl150 < 1e6, 'poverty limit stays in a real range');
  assert.ok(b.resourceLimit < 1e6);
  assert.equal(budget.compute({ householdSize: 4 }, RULES).householdCapped, false);
});
