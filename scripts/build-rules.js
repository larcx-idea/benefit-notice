#!/usr/bin/env node
/* Regenerates rules/ssa-rules.js from rules/ssa-rules.json so the page works
 * from file:// (browsers block fetch() there). Run: npm run build:rules
 * With --check, exits non-zero if the generated file is out of date (used in CI). */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = path.join(root, 'rules', 'ssa-rules.json');
const out = path.join(root, 'rules', 'ssa-rules.js');

function generate() {
  const json = JSON.parse(fs.readFileSync(src, 'utf8'));
  return '/* GENERATED from rules/ssa-rules.json by scripts/build-rules.js. Edit the JSON, then run `npm run build:rules`. */\n' +
    '(function (root) {\n  var RULES = ' + JSON.stringify(json, null, 2).replace(/\n/g, '\n  ') + ';\n' +
    '  if (typeof module === \'object\' && module.exports) module.exports = RULES;\n' +
    '  else root.BN_RULES = RULES;\n' +
    '})(typeof self !== \'undefined\' ? self : this);\n';
}

const text = generate();
if (process.argv.includes('--check')) {
  const current = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  if (current !== text) {
    console.error('rules/ssa-rules.js is out of date. Run: npm run build:rules');
    process.exit(1);
  }
  console.log('rules/ssa-rules.js is up to date.');
} else {
  fs.writeFileSync(out, text);
  console.log('Wrote ' + path.relative(root, out));
}
