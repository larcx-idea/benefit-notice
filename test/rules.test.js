'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const RULES = require('../rules/ssa-rules.json');

function collectCites(node, out) {
  if (Array.isArray(node)) node.forEach((n) => collectCites(n, out));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === 'cite' && Array.isArray(v)) v.forEach((c) => out.add(c));
      else collectCites(v, out);
    }
  }
  return out;
}

test('generated rules/ssa-rules.js matches the JSON', () => {
  const generated = require('../rules/ssa-rules.js');
  assert.deepEqual(generated, RULES);
});

test('every cited id exists and every citation links to a public source', () => {
  const used = collectCites(RULES, new Set());
  assert.ok(used.size > 20);
  for (const id of used) assert.ok(RULES.citations[id], 'missing citation ' + id);
  for (const [id, c] of Object.entries(RULES.citations)) {
    assert.match(c.url, /^https:\/\//, id);
    assert.ok(c.label && c.title, id);
    assert.ok(c.checked === null || /^\d{4}-\d{2}-\d{2}$/.test(c.checked), id);
  }
});

test('JS modules only cite ids that exist', () => {
  const dir = path.join(__dirname, '..', 'js');
  for (const f of fs.readdirSync(dir)) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of src.matchAll(/'((?:cfr|gn|si|hhs|ssa)_[a-z0-9_]+)'/g)) {
      assert.ok(RULES.citations[m[1]], f + ' cites unknown ' + m[1]);
    }
  }
});

test('core numbers match the cited rules', () => {
  assert.equal(RULES.timing.mailing_presumption_days.value, 5);
  assert.equal(RULES.title2.reconsideration_days.value, 60);
  assert.equal(RULES.ssi.reconsideration_days.value, 60);
  assert.equal(RULES.title2.protect_window_days.value, 30);
  assert.equal(RULES.title2.recovery_start_days.value, 90);
  assert.equal(RULES.ssi.continuation_days.value, 10);
  assert.equal(RULES.ssi.recovery_start_days.value, 60);
  assert.equal(RULES.ssi.default_withholding.rate, 0.10);
  assert.equal(RULES.waiver.tolerance.value, 2000);
  assert.equal(RULES.waiver.dtp_margin.value, 250);
  assert.deepEqual([RULES.waiver.dtp_resources.single, RULES.waiver.dtp_resources.two, RULES.waiver.dtp_resources.each_additional], [6000, 10000, 1200]);
  assert.equal(RULES.rate_change.min_monthly.value, 10);
  assert.equal(RULES.fpl.areas.contiguous.base, 15960);
});

test('Title II default withholding periods have no gaps or overlaps', () => {
  const p = RULES.title2.default_withholding.periods;
  assert.equal(p[0].from, null);
  assert.equal(p[p.length - 1].to, null);
  const dates = require('../js/dates.js');
  for (let i = 1; i < p.length; i++) assert.equal(dates.addDays(p[i - 1].to, 1), p[i].from);
});

test('every cause and form entry is complete', () => {
  for (const [k, c] of Object.entries(RULES.causes)) {
    assert.ok(c.label && c.tip, k);
    assert.ok(['title2', 'ssi', 'any'].includes(c.program), k);
  }
  for (const id of ['SSA-561', 'SSA-632', 'SSA-634', 'SSA-454']) {
    assert.match(RULES.forms[id].official_url, /^https:\/\/www\.ssa\.gov\//);
  }
});
