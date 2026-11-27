'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const PDFLib = require('../vendor/pdf-lib.min.js');
const RULES = require('../rules/ssa-rules.json');
const pdf = require('../js/pdf.js');
const formspec = require('../js/formspec.js');
const samples = require('../js/samples.js');
const cdr = require('../js/cdr.js');

function isPdf(bytes) { return Buffer.from(bytes.slice(0, 5)).toString('latin1') === '%PDF-'; }

async function makeFillable() {
  const doc = await PDFLib.PDFDocument.create();
  const page = doc.addPage([612, 792]);
  const form = doc.getForm();
  const names = ['ClaimantName', 'SSN', 'Telephone', 'MailingAddress', 'CityStateZip', 'Reasons', 'MonthlyRent', 'Food', 'Signature', 'WageEarnerName', 'Text7'];
  names.forEach((n, i) => {
    const f = form.createTextField(n);
    if (n === 'Reasons') f.enableMultiline();
    f.addToPage(page, { x: 50, y: 740 - i * 40, width: 300, height: 24 });
  });
  const cb = form.createCheckBox('CaseReview');
  cb.addToPage(page, { x: 400, y: 700, width: 14, height: 14 });
  const rg = form.createRadioGroup('ConferenceType');
  rg.addOptionToPage('Informal', page, { x: 400, y: 650, width: 14, height: 14 });
  rg.addOptionToPage('Formal', page, { x: 430, y: 650, width: 14, height: 14 });
  return doc.save();
}

test('winAnsi maps typographic characters and drops what standard fonts cannot draw', () => {
  assert.equal(pdf.winAnsi('“Hi” — it’s fine…'), '"Hi" - it\'s fine...');
  assert.equal(pdf.winAnsi('café 😀 中'), 'café  ');
});

test('builds a packet PDF: cover letter plus three answer sheets', async () => {
  const s = samples.letterState('2026-11-27');
  s.program = 'title2';
  const parts = [
    { type: 'letter', letter: formspec.coverLetter(s, RULES, { recon: true, waiver: true, rate: true }, '2026-11-27') },
    { type: 'sheet', sheet: formspec.answerSheet('SSA-561', s, RULES) },
    { type: 'sheet', sheet: formspec.answerSheet('SSA-632', s, RULES) },
    { type: 'sheet', sheet: formspec.answerSheet('SSA-634', s, RULES) },
  ];
  const bytes = await pdf.buildPacket(PDFLib, parts, { title: 'Test packet' });
  assert.ok(isPdf(bytes));
  const doc = await PDFLib.PDFDocument.load(bytes);
  assert.ok(doc.getPageCount() >= 4, 'each part starts a new page');
  assert.equal(doc.getTitle(), 'Test packet');
  const large = await pdf.buildPacket(PDFLib, parts, { large: true });
  const docL = await PDFLib.PDFDocument.load(large);
  assert.ok(docL.getPageCount() >= doc.getPageCount());
});

test('answer sheets never contain an SSN and carry the user\'s numbers', () => {
  const s = samples.letterState('2026-11-27');
  const sheet = formspec.answerSheet('SSA-632', s, RULES);
  const flat = JSON.stringify(sheet);
  assert.match(flat, /write by hand/);
  assert.match(flat, /\$1,720/);
  assert.match(flat, /\$1,760/);
  const ssi = formspec.answerSheet('SSA-561', Object.assign({}, s, { program: 'ssi' }), RULES);
  assert.ok(ssi.sections.some((x) => /Informal conference/.test(JSON.stringify(x))), 'SSI reconsideration methods listed');
  const letter = formspec.coverLetter(s, RULES, { recon: true, waiver: true }, '2026-11-27');
  assert.ok(letter.paragraphs.some((p) => /do not withhold/.test(p)));
  assert.ok(letter.paragraphs.some((p) => /written confirmation/.test(p)));
});

test('reads, suggests and fills an AcroForm PDF', async () => {
  const bytes = await makeFillable();
  const info = await pdf.inspect(PDFLib, bytes);
  assert.equal(info.ok, true);
  assert.equal(info.fields.length, 13);
  assert.equal(info.fields.find((f) => f.name === 'CaseReview').type, 'checkbox');
  assert.deepEqual(info.fields.find((f) => f.name === 'ConferenceType').options, ['Informal', 'Formal']);

  const s = samples.letterState('2026-11-27');
  const sugg = pdf.suggest(info.fields, { profile: s.profile, reasons: 'The amount is wrong — I reported my job.', budget: s.budget });
  assert.equal(sugg.ClaimantName, 'Jordan Sample');
  assert.equal(sugg.Telephone, '555-0142');
  assert.equal(sugg.MailingAddress, '123 Sample Street');
  assert.equal(sugg.CityStateZip, 'Springfield, ST 00000');
  assert.equal(sugg.MonthlyRent, '950');
  assert.equal(sugg.Food, '320');
  assert.match(sugg.Reasons, /amount is wrong/);
  assert.equal(sugg.SSN, undefined, 'never fills an SSN');
  assert.equal(sugg.Signature, undefined, 'never fills a signature');
  assert.equal(sugg.WageEarnerName, undefined, 'does not guess other people');
  assert.equal(sugg.Text7, undefined);

  const res = await pdf.fill(PDFLib, bytes, Object.assign({}, sugg, { CaseReview: true, ConferenceType: 'Informal' }));
  assert.equal(res.errors.length, 0);
  assert.equal(res.filled, Object.keys(sugg).length + 2);
  const back = (await PDFLib.PDFDocument.load(res.bytes)).getForm();
  assert.equal(back.getTextField('ClaimantName').getText(), 'Jordan Sample');
  assert.equal(back.getTextField('Reasons').getText(), 'The amount is wrong - I reported my job.');
  assert.equal(back.getCheckBox('CaseReview').isChecked(), true);
  assert.equal(back.getRadioGroup('ConferenceType').getSelected(), 'Informal');
  assert.equal(back.getTextField('SSN').getText(), undefined);
});

test('handles PDFs that cannot be filled', async () => {
  const junk = await pdf.inspect(PDFLib, new Uint8Array([1, 2, 3, 4]));
  assert.equal(junk.ok, false);
  assert.equal(junk.reason, 'unreadable');
  const plain = await PDFLib.PDFDocument.create();
  plain.addPage();
  const none = await pdf.inspect(PDFLib, await plain.save());
  assert.equal(none.ok, false);
  assert.equal(none.reason, 'no_fields');
});

test('builds the disability review worksheet PDF', async () => {
  const sheet = pdf.cdrSheet(cdr.sections(samples.cdrState('2026-11-27')), { today: 'Nov 27, 2026' });
  assert.equal(sheet.sections.length, 11);
  const bytes = await pdf.buildPacket(PDFLib, [{ type: 'sheet', sheet }], {});
  assert.ok(isPdf(bytes));
  const empty = await pdf.buildPacket(PDFLib, [{ type: 'sheet', sheet: pdf.cdrSheet(cdr.sections(cdr.empty()), {}) }], {});
  assert.ok(isPdf(empty));
});

test('wrap breaks long text to the page width', async () => {
  const doc = await PDFLib.PDFDocument.create();
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  const lines = pdf.wrap('word '.repeat(200) + 'x'.repeat(300), font, 10, 300);
  assert.ok(lines.length > 10);
  for (const l of lines) assert.ok(font.widthOfTextAtSize(l, 10) <= 300.5);
});

/** A form with the ID-number and signature fields an SSA form has, some named only by tooltip. */
async function makeSensitive() {
  const doc = await PDFLib.PDFDocument.create();
  const page = doc.addPage([612, 792]);
  const form = doc.getForm();
  const fields = [
    ['SSN'], ['Signature1'], ['ClaimNumber'], ['BNC'], ['ClaimantSignature'], ['SSNumber'],
    ['Text3', 'Social Security Number of the person who was overpaid'],
    ['Text4', 'Social Security benefits received each month'],
    ['Text5', 'Please state your reasons for disagreeing'],
    ['City'],
  ];
  fields.forEach(([n, tip], i) => {
    const f = form.createTextField(n);
    f.addToPage(page, { x: 50, y: 760 - i * 36, width: 300, height: 22 });
    if (tip) f.acroField.dict.set(PDFLib.PDFName.of('TU'), PDFLib.PDFHexString.fromText(tip));
  });
  return doc.save();
}

test('never-fill check covers SSN, claim number, BNC and signatures, but not income lines', () => {
  const never = (name, tooltip) => pdf.isNeverField({ name, tooltip: tooltip || '' });
  for (const n of ['SSN', 'BeneficiarySSN', 'SSNumber', 'Signature1', 'ClaimantSignature', 'ClaimNumber', 'ClaimNo', 'BNC', 'SocialSecurity', 'WitnessName']) {
    assert.equal(never(n), true, n);
  }
  assert.equal(never('Text3', 'Social Security Number'), true);
  assert.equal(never('Text9', 'Claim number (from the letter)'), true);
  assert.equal(never('Text4', 'Social Security benefits received'), false);
  assert.equal(never('MonthlySocialSecurity'), false);
  assert.equal(never('DesignatedPerson'), false);
  assert.equal(never('Reasons', 'Please state your reasons'), false);
});

test('fill never writes SSN, claim number or signature fields, even when given values', async () => {
  const bytes = await makeSensitive();
  const info = await pdf.inspect(PDFLib, bytes);
  const s = samples.letterState('2026-11-27');
  const sugg = pdf.suggest(info.fields, { profile: s.profile, reasons: 'The amount is wrong.', budget: s.budget });
  assert.equal(sugg.Text5, 'The amount is wrong.', '"state your reasons" gets the reasons, not the city and state');
  assert.equal(sugg.City, 'Springfield, ST 00000');
  for (const n of ['SSN', 'Signature1', 'ClaimNumber', 'BNC', 'ClaimantSignature', 'SSNumber', 'Text3']) assert.equal(sugg[n], undefined, n);

  const typed = { SSN: '123-45-6789', Signature1: 'Jordan Sample', ClaimNumber: '123-45-6789A', BNC: '25BN123456',
    ClaimantSignature: 'Jordan Sample', SSNumber: '123456789', Text3: '123-45-6789', Text4: '1420', Text5: 'The amount is wrong.' };
  const res = await pdf.fill(PDFLib, bytes, typed);
  assert.deepEqual(res.skipped.sort(), ['BNC', 'ClaimNumber', 'ClaimantSignature', 'SSN', 'SSNumber', 'Signature1', 'Text3']);
  assert.equal(res.filled, 2);
  const back = (await PDFLib.PDFDocument.load(res.bytes)).getForm();
  for (const n of ['SSN', 'Signature1', 'ClaimNumber', 'BNC', 'ClaimantSignature', 'SSNumber', 'Text3']) {
    assert.equal(back.getTextField(n).getText(), undefined, n + ' stays blank');
  }
  assert.equal(back.getTextField('Text4').getText(), '1420');
  assert.equal(back.getTextField('Text5').getText(), 'The amount is wrong.');
  assert.ok(!Buffer.from(res.bytes).toString('latin1').includes('123-45-6789'));
});

// Regression: these plausible names got an input box.
test('never-fill check covers S.S.N., SSA Claim #, Medicare Beneficiary Identifier and "claim #" labels', () => {
  const never = (name, tooltip) => pdf.isNeverField({ name, tooltip: tooltip || '' });
  for (const n of ['S.S.N.', 'SSA Claim #', 'Medicare Beneficiary Identifier', 'MedicareBeneficiaryID', 'Your claim #', 'SSA Number', 'MedicareCard']) assert.equal(never(n), true, n);
  assert.equal(never('Text12', 'S.S.N. of the overpaid person'), true);
  for (const n of ['ClaimantName', 'Claimant', 'Reasons', 'MonthlySocialSecurity', 'Medical', 'Beneficiary Name']) assert.equal(never(n), false, n);
});

/** A form with an XFA layer, like many government PDFs. */
async function makeXFA(withFields) {
  const doc = await PDFLib.PDFDocument.create();
  const page = doc.addPage([612, 792]);
  const form = doc.getForm();
  if (withFields) form.createTextField('ClaimantName').addToPage(page, { x: 50, y: 700, width: 300, height: 24 });
  form.acroForm.dict.set(PDFLib.PDFName.of('XFA'), doc.context.obj([PDFLib.PDFString.of('template'), PDFLib.PDFString.of('x')]));
  // updateFieldAppearances would call getForm(), which strips the XFA layer we just added.
  return doc.save({ updateFieldAppearances: false });
}

// Regression: getForm() strips the XFA layer before hasXFA() ran, so this was always false.
test('XFA forms are recognized: XFA-only gets its own message, XFA + AcroForm is filled without the XFA layer', async () => {
  const only = await pdf.inspect(PDFLib, await makeXFA(false));
  assert.equal(only.ok, false);
  assert.equal(only.reason, 'no_fields');
  assert.equal(only.xfa, true);
  assert.match(only.message, /XFA form/);
  const both = await makeXFA(true);
  const info = await pdf.inspect(PDFLib, both);
  assert.equal(info.ok, true);
  assert.equal(info.xfa, true);
  const res = await pdf.fill(PDFLib, both, { ClaimantName: 'Jordan Sample' });
  assert.equal(res.filled, 1);
  const back = await PDFLib.PDFDocument.load(res.bytes);
  const acro = back.catalog.lookup(PDFLib.PDFName.of('AcroForm'));
  assert.equal(acro.has(PDFLib.PDFName.of('XFA')), false, 'XFA layer removed so viewers show the answers');
  const plain = await pdf.inspect(PDFLib, await makeFillable());
  assert.equal(plain.xfa, false);
});

// Regression: 'Alex Sample Very Long Name' became 'Alex Sampl' with no word about it.
test('fill reports values cut to a field maximum length', async () => {
  const doc = await PDFLib.PDFDocument.create();
  const page = doc.addPage([612, 792]);
  const f = doc.getForm().createTextField('Name');
  f.setMaxLength(10);
  f.addToPage(page, { x: 50, y: 700, width: 300, height: 24 });
  const bytes = await doc.save();
  const info = await pdf.inspect(PDFLib, bytes);
  assert.equal(info.fields[0].maxLength, 10);
  const res = await pdf.fill(PDFLib, bytes, { Name: 'Alex Sample Very Long Name' });
  assert.deepEqual(res.truncated, ['Name']);
  assert.equal((await PDFLib.PDFDocument.load(res.bytes)).getForm().getTextField('Name').getText(), 'Alex Sampl');
  const ok = await pdf.fill(PDFLib, bytes, { Name: 'Alex' });
  assert.deepEqual(ok.truncated, []);
});

// Regression: names in Vietnamese, Chinese and other scripts disappeared from PDFs without a warning.
test('PDF text keeps the plain letter for accented names and reports what it changes or drops', () => {
  assert.equal(pdf.winAnsi('Nguyễn Thị Đặng'), 'Nguyen Thi Dang');
  assert.equal(pdf.winAnsi('Łukasz Šimek €5'), 'Lukasz Šimek €5', 'WinAnsi letters such as Š and € are kept');
  assert.equal(pdf.winAnsi('José'), 'José', 'combining accents are joined first');
  const t = pdf.textIssues('Nguyễn 王 😀 café');
  assert.deepEqual(t.changed, ['ễ']);
  assert.deepEqual(t.dropped, ['王', '😀']);
  assert.equal(t.any, true);
  assert.equal(pdf.textIssues('María García — "ok"').any, false, 'Spanish accents and dashes print fine');
});

test('wrap handles a very long unbroken string quickly', async () => {
  const doc = await PDFLib.PDFDocument.create();
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  const t0 = Date.now();
  const lines = pdf.wrap('A'.repeat(50000), font, 10, 300);
  assert.ok(Date.now() - t0 < 3000, 'took ' + (Date.now() - t0) + ' ms');
  assert.equal(lines.join(''), 'A'.repeat(50000));
  for (const l of lines) assert.ok(font.widthOfTextAtSize(l, 10) <= 300.5);
});
