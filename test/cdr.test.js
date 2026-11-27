'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const cdr = require('../js/cdr.js');
const samples = require('../js/samples.js');
const PDFLib = require('../vendor/pdf-lib.min.js');
const pdf = require('../js/pdf.js');

/** All text drawn in a PDF built by pdf.buildPacket (standard fonts write hex strings). */
async function pdfText(bytes) {
  const doc = await PDFLib.PDFDocument.load(bytes);
  let out = '';
  for (const page of doc.getPages()) {
    const c = page.node.Contents();
    const streams = c instanceof PDFLib.PDFArray ? c.asArray().map((r) => doc.context.lookup(r)) : [c];
    for (const st of streams) out += Buffer.from(PDFLib.decodePDFRawStream(st).decode()).toString('latin1');
  }
  return out.replace(/<([0-9A-Fa-f]+)>/g, (m, hex) => Buffer.from(hex, 'hex').toString('latin1'));
}

test('normalize cleans untrusted input', () => {
  const m = cdr.normalize({
    person: { name: '  Pat  ', lastDecision: '2023-01-01', extra: 'x' },
    providers: [{ name: 'Dr. A', phone: 5550100, bogus: 'drop me' }, null, 'string', {}],
    medications: 'not an array',
    remarks: 'x'.repeat(60000),
  });
  assert.equal(m.person.name, 'Pat');
  assert.equal(m.providers.length, 1, 'null, strings and empty rows are dropped');
  assert.equal(m.providers[0].phone, '5550100');
  assert.equal(m.providers[0].bogus, undefined);
  assert.deepEqual(m.medications, []);
  assert.equal(m.remarks.length, cdr.LIMITS.long, 'only text past the (very high) limit is cut');
  assert.deepEqual(cdr.normalize(null), cdr.empty());
});

test('backup export and import round-trip', () => {
  const s = samples.cdrState('2026-11-27');
  const text = cdr.exportJSON(s, '2026-11-27');
  const parsed = JSON.parse(text);
  assert.equal(parsed.app, 'benefit-notice');
  assert.equal(parsed.kind, 'cdr');
  const back = cdr.importJSON(text);
  assert.deepEqual(back, cdr.normalize(s));
  assert.equal(back.providers.length, 3);
});

test('import rejects bad files', () => {
  assert.throws(() => cdr.importJSON('{not json'), /not valid JSON/);
  assert.throws(() => cdr.importJSON('[1,2]'), /does not look like/);
  assert.throws(() => cdr.importJSON('{"app":"other"}'), /different app/);
});

test('sections follow the SSA-454 topic order', () => {
  const secs = cdr.sections(samples.cdrState('2026-11-27'));
  assert.deepEqual(secs.map((s) => s.key), ['person', 'contact', 'conditions', 'providers', 'medications', 'tests', 'services', 'work', 'education', 'activities', 'remarks']);
  const person = secs[0];
  assert.ok(person.pairs.some((p) => /Social Security number/.test(p[0]) && /by hand/.test(p[1])), 'SSN is never collected');
  assert.equal(secs.find((s) => s.key === 'medications').rows.length, 3);
});

test('timeline is newest first and includes upcoming visits', () => {
  const ev = cdr.timeline(samples.cdrState('2026-11-27'));
  assert.ok(ev.length > 10);
  for (let i = 1; i < ev.length; i++) assert.ok(ev[i - 1].date >= ev[i].date);
  assert.ok(ev.some((e) => e.type === 'upcoming'));
  assert.ok(ev.some((e) => e.type === 'decision'));
});

test('gaps point at what SSA will ask for', () => {
  const empty = cdr.gaps(cdr.empty());
  assert.ok(empty.some((g) => /last disability decision/.test(g)));
  assert.ok(empty.some((g) => /doctors/.test(g)));
  const s = samples.cdrState('2026-11-27');
  const g = cdr.gaps(s);
  assert.ok(g.some((x) => /Lakeside Counseling: add address/.test(x)));
  assert.ok(g.some((x) => /Ibuprofen/.test(x)));
  assert.ok(!g.some((x) => /Dr\. A\. Rivera/.test(x)));
});

test('timeline drops impossible or half-typed dates', () => {
  const ev = cdr.timeline({ person: { lastDecision: '2026-13-45', reviewDue: '0202-01-01' }, tests: [{ name: 'MRI', date: '2026-02-30' }, { name: 'X-ray', date: '2026-02-03' }] });
  assert.deepEqual(ev.map((e) => e.date), ['2026-02-03']);
});

// Regression: the reviewer typed 1,735 characters into "How it limits you"; after a
// reload only 1,000 were left, and the backup and PDF lost the end of the text.
test('long notes (3,000+ characters) survive normalize, backup export/import, the worksheet and its PDF', async () => {
  const long = (label) => label + ' ' + 'I cannot stand for more than ten minutes. '.repeat(75) + 'END-' + label.toUpperCase();
  const model = {
    person: { name: 'Pat Sample', lastDecision: '2023-01-01' },
    conditions: [{ name: 'Back injury', notes: long('notes') }],
    providers: [{ name: 'Dr. A', reason: long('reason') }],
    services: [{ agency: 'State VR', details: long('details') }],
    work: [{ employer: 'Shop', duties: long('duties') }],
    activities: long('activities') + long('more').repeat(3),
    remarks: long('remarks').repeat(2),
  };
  assert.ok(model.conditions[0].notes.length > 3000);
  const m = cdr.normalize(model);
  assert.equal(m.conditions[0].notes, model.conditions[0].notes);
  assert.equal(m.providers[0].reason, model.providers[0].reason);
  assert.equal(m.services[0].details, model.services[0].details);
  assert.equal(m.work[0].duties, model.work[0].duties);
  assert.equal(m.activities, model.activities.trim());
  assert.equal(m.remarks, model.remarks.trim());

  const report = {};
  const back = cdr.importJSON(cdr.exportJSON(model, '2026-11-27'), report);
  assert.deepEqual(back, m, 'backup round trip keeps every character');
  assert.deepEqual(report, {}, 'nothing reported as cut');

  const sheet = pdf.cdrSheet(cdr.sections(model), {});
  const flat = JSON.stringify(sheet);
  for (const end of ['END-NOTES', 'END-REASON', 'END-DETAILS', 'END-DUTIES', 'END-ACTIVITIES', 'END-REMARKS']) assert.ok(flat.includes(end), end + ' in the worksheet');
  const text = await pdfText(await pdf.buildPacket(PDFLib, [{ type: 'sheet', sheet }], {}));
  for (const end of ['END-NOTES', 'END-REASON', 'END-DETAILS', 'END-DUTIES', 'END-ACTIVITIES', 'END-REMARKS']) assert.ok(text.includes(end), end + ' in the PDF');
});

test('limits are far above real use, maxFor matches them, and anything cut is reported', () => {
  assert.ok(cdr.LIMITS.textarea >= 20000);
  assert.ok(cdr.LIMITS.text >= 2000);
  assert.equal(cdr.maxFor('conditions.0.notes'), cdr.LIMITS.textarea);
  assert.equal(cdr.maxFor('work.3.duties'), cdr.LIMITS.textarea);
  assert.equal(cdr.maxFor('providers.0.phone'), cdr.LIMITS.text);
  assert.equal(cdr.maxFor('person.name'), cdr.LIMITS.text);
  assert.equal(cdr.maxFor('activities'), cdr.LIMITS.long);
  assert.equal(cdr.maxFor('remarks'), cdr.LIMITS.long);
  const report = {};
  const rows = Array.from({ length: cdr.LIMITS.items + 3 }, (_, i) => ({ name: 'Med ' + i }));
  const m = cdr.normalize({ medications: rows, conditions: [{ notes: 'y'.repeat(cdr.LIMITS.textarea + 5) }] }, report);
  assert.equal(m.medications.length, cdr.LIMITS.items);
  assert.equal(report.droppedRows, 3);
  assert.equal(report.truncated, 1);
});

test('gaps treat a saved date that is not a real date as missing', () => {
  const g = cdr.gaps({ person: { lastDecision: '2026-13-45', reviewDue: '9999-99-99' }, providers: [{ name: 'Dr. B', phone: '1', address: 'x', lastVisit: '9999-99-99' }], work: [{ employer: 'Shop', start: '0202-01-01', grossMonthly: '500' }] });
  assert.ok(g.some((x) => /Check the date of your last disability decision/.test(x)));
  assert.ok(g.some((x) => /Check the date your review form is due/.test(x)));
  assert.ok(g.some((x) => /Dr\. B: add a real last visit date/.test(x)));
  assert.ok(g.some((x) => /Work at Shop: add start date/.test(x)));
});
