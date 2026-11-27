'use strict';
/* Headless check of the real page: loads index.html and every script in jsdom,
 * drives the sample flows, and checks what a user would see. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { JSDOM, ResourceLoader, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'http://localhost/';

class LocalLoader extends ResourceLoader {
  constructor(block) { super(); this.block = block || []; }
  fetch(url, options) {
    if (!url.startsWith(ORIGIN)) return null; // the page must not load anything remote
    const rel = decodeURIComponent(url.slice(ORIGIN.length).split(/[?#]/)[0]);
    if (this.block.includes(rel)) return Promise.reject(new Error('404 ' + rel)); // simulate a file that failed to load
    if (rel.endsWith('.css')) return Promise.resolve(Buffer.from('')); // jsdom cannot parse modern CSS; layout is not tested here
    return Promise.resolve(fs.readFileSync(path.join(ROOT, rel)));
  }
}

function tick(ms) { return new Promise((r) => setTimeout(r, ms || 0)); }

async function load(opts) {
  const errors = [];
  const remote = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push(String(e && (e.stack || e.message) || e)));
  vc.on('error', (e) => errors.push(String(e)));
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of html.matchAll(/(?:src|href)="(https?:[^"]+)"/g)) {
    if (!/^https:\/\/(www\.lawhelp\.org|github\.com\/larcx-idea)/.test(m[1])) remote.push(m[1]);
  }
  const dom = new JSDOM(html, {
    url: ORIGIN + ((opts && opts.hash) || ''),
    runScripts: 'dangerously',
    resources: new LocalLoader(opts && opts.block),
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(window) {
      window.__downloads = [];
      window.URL.createObjectURL = () => 'blob:local';
      window.URL.revokeObjectURL = () => {};
      window.print = () => {};
      window.HTMLAnchorElement.prototype.click = function () { window.__downloads.push(this.download); };
      if (opts && opts.storage) for (const [k, v] of Object.entries(opts.storage)) window.localStorage.setItem(k, v);
    },
  });
  await new Promise((resolve) => dom.window.addEventListener('load', resolve));
  await tick(10);
  return { dom, window: dom.window, document: dom.window.document, errors, remote };
}

async function waitFor(fn, ms) {
  const end = Date.now() + (ms || 8000);
  while (Date.now() < end) { if (fn()) return true; await tick(25); }
  return false;
}

test('page loads every script with no errors and no remote resources', async () => {
  const { window, document, errors, remote } = await load();
  assert.deepEqual(errors, []);
  assert.deepEqual(remote, []);
  assert.equal(typeof window.PDFLib.PDFDocument, 'function');
  assert.ok(window.BN_RULES.version);
  assert.equal(document.title, 'Benefit Notice');
  assert.match(document.querySelector('.banner').textContent, /Not legal advice/);
  assert.ok(document.querySelectorAll('#clue-checks input').length >= 5);
  assert.ok(document.querySelectorAll('#cause-select option').length > 5);
  assert.ok(document.querySelectorAll('#expense-lines input').length >= 10);
  assert.match(document.querySelector('#out-warnings').textContent, /Enter the date printed/);
  assert.ok(document.querySelector('#cite-list').children.length > 20);
  window.close();
});

test('sample letter: program, countdown dates, withholding and options render', async () => {
  const { window, document, errors } = await load();
  document.getElementById('btn-sample-letter').click();
  assert.match(document.getElementById('out-program').textContent, /Title II/);
  assert.match(document.getElementById('out-program').textContent, /Strong match/);
  const items = document.querySelectorAll('#out-dates .tl-item');
  assert.equal(items.length, 4);
  assert.match(items[1].textContent, /nothing is withheld/);
  assert.match(items[1].textContent, /In 1[5-8] days/); // 18, or a little less if day 30 is a weekend or holiday
  assert.match(document.getElementById('out-warnings').textContent, /arrived 3 days later/);
  assert.match(document.getElementById('out-withholding').textContent, /\$710/);
  assert.match(document.getElementById('out-summary').textContent, /do both/i);
  const first = document.querySelector('#out-options .option');
  assert.match(first.textContent, /Do both/);
  assert.ok(first.classList.contains('fit-strong'));
  assert.ok(document.querySelector('#out-options a[href*="secure.ssa.gov/poms"]'), 'options link to POMS');
  assert.equal(document.getElementById('btn-ics').disabled, false);
  document.getElementById('btn-ics').click();
  assert.deepEqual(window.__downloads, ['overpayment-dates.ics']);
  assert.deepEqual(errors, []);
  window.close();
});

test('typing in the form updates results live', async () => {
  const { window, document } = await load();
  const date = document.getElementById('f-notice-date');
  date.value = '2026-01-05';
  date.dispatchEvent(new window.Event('input', { bubbles: true }));
  const ssi = document.querySelector('#clue-checks input[value="ssi_name"]');
  ssi.checked = true;
  ssi.dispatchEvent(new window.Event('change', { bubbles: true }));
  const first = document.querySelector('#payday-radios input[value="first"]');
  first.checked = true;
  first.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.match(document.getElementById('out-program').textContent, /SSI/);
  const text = document.getElementById('out-dates').textContent;
  assert.match(text, /keep your monthly SSI/);
  assert.match(text, /January 15, 2026/); // 10-day continuation target
  const amount = document.getElementById('f-amount');
  amount.value = '$1,500';
  amount.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.match(document.getElementById('out-notes').textContent, /\$2,000 or less/);
  window.close();
});

test('budget tab: tests, drafts and packet PDF', async () => {
  const { window, document, errors } = await load();
  document.getElementById('btn-sample-letter').click();
  document.getElementById('tab-forms').click();
  assert.equal(document.getElementById('panel-forms').hidden, false);
  assert.equal(document.getElementById('panel-letter').hidden, true);
  const budgetText = document.getElementById('out-budget').textContent;
  assert.match(budgetText, /Meets it/);
  assert.match(budgetText, /\$1,720/);
  assert.match(document.querySelector('[data-draft="reasons"]').value, /do not agree with the amount/);
  assert.match(document.querySelector('[data-draft="fault"]').value, /told SSA/);
  const checked = Array.from(document.querySelectorAll('#packet-choices input')).filter((i) => i.checked).map((i) => i.value);
  assert.deepEqual(checked, ['letter', 'SSA-561', 'SSA-632', 'SSA-634']);
  document.getElementById('btn-preview').click();
  assert.match(document.getElementById('packet-preview').textContent, /Answer sheet for Form SSA-632/);
  document.getElementById('btn-packet').click();
  assert.ok(await waitFor(() => window.__downloads.length === 1), 'packet downloaded');
  assert.match(window.__downloads[0], /^overpayment-paperwork-\d{4}-\d{2}-\d{2}\.pdf$/);
  assert.ok(window.__lastPacketBytes > 3000);
  assert.match(document.getElementById('packet-status').textContent, /Downloaded \(4 parts\)/);
  assert.deepEqual(errors, []);
  window.close();
});

test('disability review: sample, gaps, timeline, worksheet PDF and backup', async () => {
  const { window, document, errors } = await load({ hash: '#review' });
  assert.equal(document.getElementById('panel-review').hidden, false);
  document.getElementById('btn-sample-cdr').click();
  assert.equal(document.querySelectorAll('[data-list="providers"] .row-card').length, 3);
  assert.ok(document.querySelectorAll('#cdr-timeline li').length > 10);
  assert.match(document.getElementById('cdr-gaps').textContent, /Lakeside Counseling/);
  document.querySelector('[data-add="medications"]').click();
  assert.equal(document.querySelectorAll('[data-list="medications"] .row-card').length, 4);
  document.querySelector('[data-remove="medications"][data-index="3"]').click();
  assert.equal(document.querySelectorAll('[data-list="medications"] .row-card').length, 3);
  document.getElementById('btn-cdr-pdf').click();
  assert.ok(await waitFor(() => window.__downloads.length === 1));
  assert.ok(window.__lastCdrBytes > 2000);
  document.getElementById('btn-cdr-export').click();
  assert.match(window.__downloads[1], /^disability-review-log-.*\.json$/);
  assert.deepEqual(errors, []);
  window.close();
});

test('answers persist in this browser, and the larger-text mode toggles', async () => {
  const first = await load();
  first.document.getElementById('btn-sample-letter').click();
  first.document.getElementById('btn-size').click();
  assert.equal(first.document.documentElement.dataset.size, 'large');
  await tick(400); // debounced save
  assert.equal(first.document.getElementById('save-warning').hidden, true);
  const saved = {};
  for (let i = 0; i < first.window.localStorage.length; i++) {
    const k = first.window.localStorage.key(i);
    saved[k] = first.window.localStorage.getItem(k);
  }
  first.window.close();
  assert.ok(Object.keys(saved).every((k) => k.startsWith('benefit-notice:v1:')));
  const second = await load({ storage: saved });
  assert.equal(second.document.documentElement.dataset.size, 'large');
  assert.equal(second.document.getElementById('f-amount').value, '4870');
  assert.match(second.document.getElementById('out-program').textContent, /Title II/);
  second.window.close();
});

test('the page still works when storage is blocked', async () => {
  const { window, document, errors } = await load({ hash: '#letter' });
  Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
  assert.equal(document.getElementById('save-warning').hidden, true, 'no warning before anything is saved');
  document.getElementById('btn-sample-letter').click();
  await tick(400);
  assert.match(document.getElementById('out-program').textContent, /Title II/);
  assert.equal(document.getElementById('save-warning').hidden, false, 'says answers are not being kept');
  assert.match(document.getElementById('save-warning').textContent, /not keeping your answers/);
  assert.deepEqual(errors, []);
  window.close();
});

test('works when opened straight from disk (file://), with storage unavailable', async () => {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => { const m = String(e && e.message || e); if (!/Could not parse CSS stylesheet/.test(m)) errors.push(m); });
  const dom = await JSDOM.fromFile(path.join(ROOT, 'index.html'), { runScripts: 'dangerously', resources: 'usable', virtualConsole: vc });
  await new Promise((resolve) => dom.window.addEventListener('load', resolve));
  const doc = dom.window.document;
  assert.equal(dom.window.location.protocol, 'file:');
  doc.getElementById('btn-sample-letter').click();
  assert.match(doc.getElementById('out-program').textContent, /Title II/);
  assert.equal(doc.querySelectorAll('#out-dates .tl-item').length, 4);
  await tick(400);
  assert.deepEqual(errors, []);
  dom.window.close();
});

function typeInto(window, el, value) {
  el.value = value;
  el.dispatchEvent(new window.Event('input', { bubbles: true }));
}

test('a saved half-typed year (0202) cannot break the page: Sample and Erase still work', async () => {
  const bad = JSON.stringify({ letter: { noticeDate: '0202-11-15', receivedDate: '9995-01-01', words: 'not a list', equity: 7 } });
  const { window, document, errors } = await load({ storage: { 'benefit-notice:v1:state': bad, 'benefit-notice:v1:cdr': JSON.stringify({ person: { lastDecision: '2026-13-45' } }) } });
  assert.deepEqual(errors, []);
  assert.match(document.getElementById('out-warnings').textContent, /does not look right/);
  assert.equal(document.querySelectorAll('#out-dates .tl-item').length, 0);
  // The sample loads over it.
  document.getElementById('btn-sample-letter').click();
  assert.equal(document.querySelectorAll('#out-dates .tl-item').length, 4);
  // Tabs work.
  document.getElementById('tab-review').click();
  assert.equal(document.getElementById('panel-review').hidden, false);
  document.getElementById('tab-letter').click();
  // Erase (two clicks) clears storage and the form.
  await tick(400);
  const btn = document.getElementById('btn-clear-all');
  btn.click(); btn.click();
  assert.equal(document.getElementById('f-notice-date').value, '');
  assert.match(document.getElementById('out-warnings').textContent, /Enter the date printed/);
  await tick(400);
  const left = [];
  for (let i = 0; i < window.localStorage.length; i++) left.push(window.localStorage.key(i));
  assert.ok(!left.includes('benefit-notice:v1:state') || JSON.parse(window.localStorage.getItem('benefit-notice:v1:state')).letter.noticeDate === '');
  assert.deepEqual(errors, []);
  window.close();
});

test('typing a year digit by digit never throws', async () => {
  const { window, document, errors } = await load();
  const date = document.getElementById('f-notice-date');
  for (const v of ['0002-11-15', '0020-11-15', '0202-11-15', '2026-11-15', '9999-11-15', '2026-11-15']) typeInto(window, date, v);
  const received = document.querySelector('[data-bind="letter.receivedDate"]');
  for (const v of ['0002-11-20', '0202-11-20', '2026-11-20']) typeInto(window, received, v);
  assert.equal(document.querySelectorAll('#out-dates .tl-item').length >= 4, true);
  assert.deepEqual(errors, []);
  window.close();
});

test('calendar button is off when every date has passed', async () => {
  const { window, document } = await load();
  typeInto(window, document.getElementById('f-notice-date'), '2020-01-06');
  assert.ok(document.querySelectorAll('#out-dates .tl-item').length > 0);
  assert.equal(document.getElementById('btn-ics').disabled, true);
  window.close();
});

test('official PDF: SSN, claim number and signature rows have no input, and edits survive a form change', async () => {
  const PDFLib = require('../vendor/pdf-lib.min.js');
  const src = await PDFLib.PDFDocument.create();
  const page = src.addPage([612, 792]);
  const form = src.getForm();
  ['ClaimantName', 'SSN', 'ClaimNumber', 'Signature', 'Reasons', 'Telephone', 'SSAClaim#', 'Text7'].forEach((n, i) => {
    const f = form.createTextField(n);
    if (n === 'ClaimantName') f.setMaxLength(10);
    if (n === 'Text7') f.acroField.dict.set(PDFLib.PDFName.of('TU'), PDFLib.PDFHexString.fromText('S.S.N.'));
    f.addToPage(page, { x: 50, y: 740 - i * 40, width: 300, height: 24 });
  });
  const bytes = await src.save();

  const { window, document, errors } = await load({ hash: '#forms' });
  document.getElementById('btn-sample-letter').click();
  let lastFill = null;
  const realFill = window.BN.pdf.fill;
  window.BN.pdf.fill = async (P, b, values) => { lastFill = values; return realFill(P, b, values); };
  const input = document.getElementById('pdf-file');
  const file = new window.File([bytes], 'SSA-561.pdf', { type: 'application/pdf' });
  Object.defineProperty(input, 'files', { value: [file] });
  input.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.ok(await waitFor(() => document.querySelector('#fill-fields .fill-table')), 'fill table rendered');

  const rows = Array.from(document.querySelectorAll('#fill-fields tr'));
  const row = (label) => rows.find((r) => r.querySelector('th').textContent.toLowerCase().includes(label));
  for (const label of ['ssn', 'claim number', 'signature', 's.s.n.', 'ssa claim']) {
    const r = row(label);
    assert.ok(r, label + ' row shown');
    assert.equal(r.querySelector('input, textarea, select'), null, label + ' has no input box');
    assert.match(r.textContent, /Write this by hand/);
  }
  assert.match(row('claimant name').textContent, /fits 10 characters/i);
  assert.match(row('claimant name').textContent, /only the first 10 will be printed/);
  const phone = row('telephone').querySelector('input');
  assert.equal(phone.value, '555-0142');
  typeInto(window, phone, '555-0199');
  const kind = document.getElementById('fill-kind');
  kind.value = 'SSA-632';
  kind.dispatchEvent(new window.Event('change', { bubbles: true }));
  const phoneAfter = Array.from(document.querySelectorAll('#fill-fields tr')).find((r) => /telephone/i.test(r.textContent)).querySelector('input');
  assert.equal(phoneAfter.value, '555-0199', 'edit kept after changing the form choice');

  document.getElementById('btn-fill').click();
  assert.ok(await waitFor(() => window.__downloads.some((d) => /SSA-561-filled\.pdf$/.test(d))), 'filled PDF downloaded');
  assert.deepEqual(Object.keys(lastFill).sort(), ['ClaimantName', 'Reasons', 'Telephone']);
  assert.match(document.getElementById('fill-status').textContent, /Filled 3 fields/);
  assert.match(document.getElementById('fill-status').textContent, /Cut short to fit the box: claimant name/);
  assert.deepEqual(errors, []);
  window.close();
});

// Regression (blocking): with only a letter date typed, the page said "You agree
// with the amount, so there is nothing to dispute", marked reconsideration
// "Probably not" and said "Best fit from your answers: ... waiver (SSA-632)".
test('only a letter date entered: nothing is ruled out and no answer is put in the person\'s mouth', async () => {
  const { window, document, errors } = await load();
  typeInto(window, document.getElementById('f-notice-date'), '2026-11-20');
  const summary = document.getElementById('out-summary').textContent;
  assert.doesNotMatch(summary, /Best fit/);
  assert.match(summary, /Do you agree you were overpaid this amount/);
  const options = document.getElementById('out-options').textContent;
  assert.doesNotMatch(options, /You agree with the amount|nothing to dispute/);
  assert.doesNotMatch(options, /You said you can afford/);
  const recon = Array.from(document.querySelectorAll('#out-options .option')).find((o) => /Dispute it/.test(o.textContent));
  assert.ok(recon);
  assert.ok(!recon.classList.contains('fit-unlikely'), 'reconsideration is not marked "Probably not"');
  assert.doesNotMatch(recon.textContent, /Probably not/);
  // Answering the question does rank it.
  const agree = document.querySelector('input[name="agree"][value="agree"]');
  agree.checked = true;
  agree.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.match(document.getElementById('out-options').textContent, /You said the amount looks right/);
  assert.deepEqual(errors, []);
  window.close();
});

// Regression (blocking): 1,735 characters typed into "How it limits you" came back
// as 1,000 after a reload, and the next edit overwrote storage with the cut text.
test('disability review: a 3,000-character note survives reload, the next edit, print and the PDF', async () => {
  const note = 'I need help with bathing and dressing most days. '.repeat(62) + 'END-OF-NOTE';
  assert.ok(note.length > 3000);
  const saved = { person: { name: 'Pat Sample', lastDecision: '2023-01-01' }, conditions: [{ name: 'Back injury', since: '2020-01-01', change: 'Worse', notes: note }], activities: 'A'.repeat(4500) + 'END-ACT' };
  const { window, document, errors } = await load({ hash: '#review', storage: { 'benefit-notice:v1:cdr': JSON.stringify(saved) } });
  const box = document.querySelector('[data-row="conditions.0.notes"]');
  assert.equal(box.value, note, 'full note shown after reload');
  assert.ok(box.maxLength >= 20000, 'the box carries the same limit the model keeps');
  assert.equal(document.querySelector('[data-cdr="activities"]').value.length, 4507);
  assert.equal(document.getElementById('cdr-status').textContent, '', 'nothing reported as cut');
  // Edit another field: the debounced save must write the full note back.
  typeInto(window, document.querySelector('[data-cdr="contact.name"]'), 'Sam');
  await tick(400);
  const stored = JSON.parse(window.localStorage.getItem('benefit-notice:v1:cdr'));
  assert.equal(stored.conditions[0].notes, note);
  assert.ok(stored.activities.endsWith('END-ACT'));
  // Print view and PDF carry the end of the text.
  document.querySelector('[data-print="review"]').click();
  assert.match(document.getElementById('print-area').textContent, /END-OF-NOTE/);
  let parts = null;
  const real = window.BN.pdf.buildPacket;
  window.BN.pdf.buildPacket = (P, p, o) => { parts = p; return real(P, p, o); };
  document.getElementById('btn-cdr-pdf').click();
  assert.ok(await waitFor(() => window.__downloads.length === 1));
  assert.match(JSON.stringify(parts), /END-OF-NOTE/);
  assert.match(JSON.stringify(parts), /END-ACT/);
  assert.deepEqual(errors, []);
  window.close();
});

test('a row text box shows a count near its limit', async () => {
  const { window, document } = await load({ hash: '#review' });
  document.querySelector('[data-add="conditions"]').click();
  const box = document.querySelector('[data-row="conditions.0.notes"]');
  const count = box.parentNode.querySelector('.char-count');
  assert.equal(count.hidden, true);
  typeInto(window, box, 'x'.repeat(Math.ceil(box.maxLength * 0.85)));
  assert.equal(count.hidden, false);
  assert.match(count.textContent, /of 20,000 characters/);
  window.close();
});

test('Erase everything also clears the packet preview and the official-PDF table from the screen', async () => {
  const PDFLib = require('../vendor/pdf-lib.min.js');
  const src = await PDFLib.PDFDocument.create();
  src.getForm().createTextField('ClaimantName').addToPage(src.addPage([612, 792]), { x: 50, y: 700, width: 300, height: 24 });
  const bytes = await src.save();
  const { window, document, errors } = await load({ hash: '#forms' });
  document.getElementById('btn-sample-letter').click();
  document.getElementById('btn-preview').click();
  const preview = document.getElementById('packet-preview');
  assert.match(preview.textContent, /Jordan Sample/);
  const input = document.getElementById('pdf-file');
  Object.defineProperty(input, 'files', { value: [new window.File([bytes], 'SSA-632.pdf', { type: 'application/pdf' })], configurable: true });
  input.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.ok(await waitFor(() => document.querySelector('#fill-fields .fill-table')));
  assert.match(document.getElementById('fill-fields').innerHTML, /Jordan Sample/);
  const btn = document.getElementById('btn-clear-all');
  btn.click(); btn.click();
  assert.equal(preview.hidden, true);
  assert.equal(preview.textContent, '');
  assert.equal(document.getElementById('fill-fields').innerHTML, '');
  assert.equal(document.getElementById('fill-status').textContent, '');
  assert.doesNotMatch(document.body.innerHTML, /Jordan Sample/);
  assert.deepEqual(errors, []);
  window.close();
});

test('a monthly withholding typed above the payment is flagged, not shown as "$0 left"', async () => {
  const { window, document } = await load();
  typeInto(window, document.getElementById('f-notice-date'), '2026-11-20');
  typeInto(window, document.querySelector('[data-bind="letter.monthlyBenefit"]'), '1200');
  const stated = document.querySelector('input[name="stated"][value="amount"]');
  stated.checked = true;
  stated.dispatchEvent(new window.Event('change', { bubbles: true }));
  typeInto(window, document.querySelector('[data-bind="letter.statedAmount"]'), '4870');
  assert.match(document.getElementById('out-withholding').textContent, /more than your monthly payment/);
  typeInto(window, document.querySelector('[data-bind="letter.monthlyBenefit"]'), '1e308');
  assert.doesNotMatch(document.getElementById('out-withholding').textContent, /Infinity|\u221e/);
  window.close();
});

test('the packet status warns when a name cannot be printed in the PDF font', async () => {
  const { window, document, errors } = await load({ hash: '#forms' });
  document.getElementById('btn-sample-letter').click();
  typeInto(window, document.querySelector('[data-bind="profile.beneficiary"]'), 'Nguy\u1EC5n \u738B');
  document.getElementById('btn-packet').click();
  assert.ok(await waitFor(() => /Downloaded/.test(document.getElementById('packet-status').textContent)));
  const st = document.getElementById('packet-status').textContent;
  assert.match(st, /lost their accent marks: \u1EC5/);
  assert.match(st, /left out: \u738B/);
  assert.deepEqual(errors, []);
  window.close();
});

// Issue #1: Campos v. Kijakazi settlement (SSI overpayments from the COVID-19 period).
function choose(window, el, value) {
  el.value = value;
  el.dispatchEvent(new window.Event('change', { bubbles: true }));
}
function follows(a, b) { return !!(a.compareDocumentPosition(b) & 4); } // b comes after a

test('Campos: an SSI letter for March-September 2020 shows the settlement callout above the ranked options', async () => {
  const { window, document, errors } = await load();
  typeInto(window, document.getElementById('f-notice-date'), '2026-11-02');
  choose(window, document.querySelector('[data-bind="letter.programOverride"]'), 'ssi');
  typeInto(window, document.querySelector('[data-bind="letter.periodFrom"]'), 'April 2020');
  typeInto(window, document.querySelector('[data-bind="letter.periodTo"]'), 'August 2020');
  const box = document.getElementById('out-campos');
  assert.equal(box.hidden, false);
  const note = box.querySelector('.alert-campos');
  assert.ok(note, 'settlement callout shown');
  assert.equal(note.dataset.campos, 'ssi_waiver');
  assert.match(note.textContent, /may cover some of these months/);
  assert.match(note.textContent, /cannot tell you whether you are covered/);
  assert.match(note.textContent, /Not legal advice/);
  assert.ok(note.querySelector('a[href^="https://secure.ssa.gov/apps10/reference.nsf/"]'), 'links SSA\'s instructions');
  assert.ok(note.querySelector('a[href="https://www.ssa.gov/campos/"]'), 'links SSA\'s Campos page');
  // Above the summary and every option, and nothing else is hidden.
  assert.ok(follows(box, document.getElementById('out-summary')));
  assert.ok(follows(box, document.querySelector('#out-options .option')));
  assert.ok(document.querySelectorAll('#out-options .option').length >= 4);
  assert.match(document.getElementById('out-dates').textContent, /Last day to ask for reconsideration/);
  const waiver = Array.from(document.querySelectorAll('#out-options .option')).find((o) => /forgive it/.test(o.textContent));
  assert.match(waiver.textContent, /Campos settlement already waived/);
  // The banner's not-advice line is still there.
  assert.match(document.querySelector('.banner').textContent, /Not legal advice/);
  // Partly outside: still the callout, now with COVID-19 circumstances.
  typeInto(window, document.querySelector('[data-bind="letter.periodTo"]'), 'March 2021');
  assert.match(document.querySelector('#out-campos .alert-campos').textContent, /Some of the months you typed/);
  assert.match(document.getElementById('out-campos').textContent, /COVID-19 circumstances/);
  // Outside every window: the note goes away.
  typeInto(window, document.querySelector('[data-bind="letter.periodFrom"]'), 'March 2025');
  typeInto(window, document.querySelector('[data-bind="letter.periodTo"]'), 'October 2025');
  assert.equal(document.getElementById('out-campos').hidden, true);
  assert.equal(document.getElementById('out-campos').textContent, '');
  assert.deepEqual(errors, []);
  window.close();
});

test('Campos: a Title II letter for 2020 months gets an information note, not the settlement callout', async () => {
  const { window, document, errors } = await load();
  document.getElementById('btn-sample-letter').click();
  assert.equal(document.getElementById('out-campos').hidden, true, 'sample (2025 months) has no Campos note');
  const before = Array.from(document.querySelectorAll('#out-options .option h3')).map((x) => x.textContent);
  typeInto(window, document.querySelector('[data-bind="letter.periodFrom"]'), 'April 2020');
  typeInto(window, document.querySelector('[data-bind="letter.periodTo"]'), 'August 2020');
  const box = document.getElementById('out-campos');
  assert.equal(box.hidden, false);
  assert.equal(box.querySelector('.alert-campos'), null, 'no settlement callout for Title II');
  assert.equal(box.querySelector('.alert-info').dataset.campos, 'title2_info');
  assert.match(box.textContent, /covers only SSI/);
  const after = Array.from(document.querySelectorAll('#out-options .option h3')).map((x) => x.textContent);
  assert.deepEqual(after, before, 'same options in the same order');
  assert.match(document.getElementById('out-summary').textContent, /do both/i);
  assert.deepEqual(errors, []);
  window.close();
});

test('Campos: an SSI letter with no months typed says to check them', async () => {
  const { window, document, errors } = await load();
  typeInto(window, document.getElementById('f-notice-date'), '2026-11-02');
  const box = document.getElementById('out-campos');
  assert.match(box.textContent, /If this letter is about SSI/, 'program not known yet: check');
  choose(window, document.querySelector('[data-bind="letter.programOverride"]'), 'ssi');
  assert.equal(box.querySelector('.alert-campos').dataset.campos, 'check_months');
  assert.match(box.textContent, /Type the first and last month/);
  typeInto(window, document.querySelector('[data-bind="letter.periodFrom"]'), 'spring');
  assert.match(box.textContent, /could not read the months/);
  assert.deepEqual(errors, []);
  window.close();
});

// Review HP1: the note must point at the earliest date still ahead, not only the appeal.
test('Campos: the callout names the earliest key date still ahead and puts it first', async () => {
  const { window, document, errors } = await load();
  const D = window.BN.dates;
  typeInto(window, document.getElementById('f-notice-date'), D.addDays(D.todayISO(), -2));
  choose(window, document.querySelector('[data-bind="letter.programOverride"]'), 'ssi');
  typeInto(window, document.querySelector('[data-bind="letter.periodFrom"]'), 'March-September 2020');
  const next = document.querySelector('#out-dates .tl-item.kind-action:not(.tl-passed) .tl-date').textContent;
  const items = Array.from(document.querySelectorAll('#out-campos li')).map((li) => li.textContent);
  assert.match(items[0], /Do not let any date in your key dates pass while you check, especially the earliest one/);
  assert.ok(items[0].includes('(' + next + ')'), items[0] + ' should name ' + next);
  const nextTitle = document.querySelector('#out-dates .tl-item.kind-action:not(.tl-passed) h3').textContent;
  assert.match(nextTitle, /keep your monthly SSI/, 'earliest is the SSI 10-day date, not the appeal');
  assert.doesNotMatch(document.getElementById('out-campos').textContent, /\bfirst\b(?! and last month)/i);
  assert.deepEqual(errors, []);
  window.close();
});

// Review HP3: a missing js/campos.js must not blank the results.
test('Campos: if js/campos.js fails to load, key dates and options still render', async () => {
  const { window, document, errors } = await load({ block: ['js/campos.js'] });
  assert.equal(window.BN.campos, undefined);
  typeInto(window, document.getElementById('f-notice-date'), '2026-11-02');
  choose(window, document.querySelector('[data-bind="letter.programOverride"]'), 'ssi');
  typeInto(window, document.querySelector('[data-bind="letter.periodFrom"]'), 'April 2020');
  typeInto(window, document.querySelector('[data-bind="letter.periodTo"]'), 'August 2020');
  assert.equal(document.querySelectorAll('#out-dates .tl-item').length, 5);
  assert.ok(document.querySelectorAll('#out-options .option').length >= 4);
  assert.match(document.getElementById('out-summary').textContent, /Do you agree you were overpaid/);
  assert.equal(document.getElementById('out-campos').hidden, true);
  assert.doesNotMatch(document.getElementById('out-warnings').textContent, /could not be worked out/);
  assert.ok(errors.every((e) => /campos\.js/.test(e)), 'only the blocked file is reported: ' + errors.join(' | '));
  window.close();
});

// Review nonblocking 10: the aria-live note is not rebuilt on unrelated keystrokes.
test('Campos: typing elsewhere does not rebuild the note', async () => {
  const { window, document } = await load();
  typeInto(window, document.getElementById('f-notice-date'), '2026-11-02');
  choose(window, document.querySelector('[data-bind="letter.programOverride"]'), 'ssi');
  typeInto(window, document.querySelector('[data-bind="letter.periodFrom"]'), 'April 2020');
  const node = document.querySelector('#out-campos section');
  assert.ok(node);
  typeInto(window, document.getElementById('f-amount'), '3500');
  typeInto(window, document.querySelector('[data-bind="letter.monthlyBenefit"]'), '900');
  assert.equal(document.querySelector('#out-campos section'), node, 'same element, not re-rendered');
  typeInto(window, document.querySelector('[data-bind="letter.periodFrom"]'), 'January 2021');
  assert.notEqual(document.querySelector('#out-campos section'), node, 're-rendered when the months change');
  // The lighter style for "check" notes.
  typeInto(window, document.querySelector('[data-bind="letter.periodFrom"]'), '');
  assert.ok(document.querySelector('#out-campos section').classList.contains('is-check'));
  window.close();
});
