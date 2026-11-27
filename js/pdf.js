/* Benefit Notice: PDF output with pdf-lib, entirely in the browser.
 * 1) Builds printable answer sheets / cover letters / CDR sheets from scratch.
 * 2) Reads an official fillable PDF the user picked, lists its fields, suggests
 *    values, and fills it. Nothing is uploaded anywhere. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.BN = root.BN || {}).pdf = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PAGE = { w: 612, h: 792, margin: 54 };

  /* Standard PDF fonts (Helvetica) only cover the WinAnsi character set:
   * English and Western European letters plus a few symbols. */
  const WIN_ANSI_OK = /[\n\x20-\x7E\u00A1-\u00FF\u20AC\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2020\u2021\u2030\u2039\u203A\u2122]/;
  const IGNORABLE = /[\r\u0000-\u0009\u000B-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/;

  function premap(text) {
    let s = String(text === undefined || text === null ? '' : text);
    if (s.normalize) s = s.normalize('NFC');
    return s
      .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
      .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
      .replace(/[\u2013\u2014\u2212]/g, '-')
      .replace(/\u2026/g, '...')
      .replace(/[\u00A0\u2007\u202F]/g, ' ')
      .replace(/\u2022/g, '*')
      .replace(/\t/g, '    ');
  }

  /** One character as the PDF font can draw it: itself, its plain letter
   * without accents (\u1EC5 -> e, \u0142 stays unknown), or '' if impossible. */
  // Latin letters that have no accent to strip but a clear plain-letter twin.
  const PLAIN = { '\u0141': 'L', '\u0142': 'l', '\u0110': 'D', '\u0111': 'd', '\u0131': 'i', '\u0126': 'H', '\u0127': 'h', '\u0166': 'T', '\u0167': 't', '\u014A': 'N', '\u014B': 'n' };

  function mapChar(ch) {
    if (WIN_ANSI_OK.test(ch)) return ch;
    if (IGNORABLE.test(ch)) return '';
    if (PLAIN[ch]) return PLAIN[ch];
    const base = ch.normalize ? ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : '';
    return base && Array.from(base).every((c) => WIN_ANSI_OK.test(c)) ? base : '';
  }

  /** Text as the standard PDF fonts can draw it. Accented letters outside the
   * font lose the accent; other characters are left out (see textIssues). */
  function winAnsi(text) {
    return Array.from(premap(text)).map(mapChar).join('');
  }

  /**
   * Characters that will not print as typed: `changed` lose an accent
   * (Vietnamese, Polish, Czech...), `dropped` are left out (Chinese, emoji...).
   * The page uses this to warn before anyone mails a PDF with a name missing.
   */
  function textIssues(text) {
    const changed = [], dropped = [];
    for (const ch of new Set(Array.from(premap(text)))) {
      if (WIN_ANSI_OK.test(ch) || IGNORABLE.test(ch)) continue;
      if (mapChar(ch)) changed.push(ch); else dropped.push(ch);
    }
    return { changed, dropped, any: changed.length + dropped.length > 0 };
  }

  function wrap(text, font, size, maxWidth) {
    const lines = [];
    for (const para of winAnsi(text).split('\n')) {
      const words = para.split(/ +/);
      let line = '';
      for (const word of words) {
        const trial = line ? line + ' ' + word : word;
        if (font.widthOfTextAtSize(trial, size) <= maxWidth) { line = trial; continue; }
        if (line) lines.push(line);
        if (font.widthOfTextAtSize(word, size) <= maxWidth) { line = word; continue; }
        // Break a word wider than the line, one character at a time. Measuring
        // only the current chunk keeps this linear, so a pasted 50,000-character
        // string cannot freeze the page.
        let chunk = '';
        for (const ch of word) {
          if (chunk && font.widthOfTextAtSize(chunk + ch, size) > maxWidth) { lines.push(chunk); chunk = ch; }
          else chunk += ch;
        }
        line = chunk;
      }
      lines.push(line);
    }
    return lines;
  }

  /** A small layout engine: writes flowing blocks and adds pages as needed. */
  function Writer(PDFLib, doc, fonts, opts) {
    this.P = PDFLib; this.doc = doc; this.f = fonts; this.o = opts || {};
    this.scale = this.o.large ? 1.25 : 1;
    this.page = null; this.y = 0;
    this.newPage();
  }
  Writer.prototype.newPage = function () {
    this.page = this.doc.addPage([PAGE.w, PAGE.h]);
    this.y = PAGE.h - PAGE.margin;
  };
  Writer.prototype.ensure = function (h) {
    if (this.y - h < PAGE.margin + 24) this.newPage();
  };
  Writer.prototype.text = function (str, o) {
    o = o || {};
    const size = (o.size || 10.5) * this.scale;
    const font = o.bold ? this.f.bold : this.f.regular;
    const indent = o.indent || 0;
    const width = PAGE.w - PAGE.margin * 2 - indent;
    const lh = size * 1.32;
    const color = o.gray ? this.P.rgb(0.35, 0.35, 0.35) : this.P.rgb(0.08, 0.08, 0.1);
    for (const line of wrap(str, font, size, width)) {
      this.ensure(lh);
      this.page.drawText(line, { x: PAGE.margin + indent, y: this.y - size, size, font, color });
      this.y -= lh;
    }
    this.y -= (o.after === undefined ? 4 : o.after);
  };
  Writer.prototype.rule = function () {
    this.ensure(10);
    this.page.drawLine({ start: { x: PAGE.margin, y: this.y - 3 }, end: { x: PAGE.w - PAGE.margin, y: this.y - 3 }, thickness: 0.6, color: this.P.rgb(0.7, 0.7, 0.72) });
    this.y -= 10;
  };
  Writer.prototype.row = function (label, value) {
    const size = 10 * this.scale;
    const labelW = (PAGE.w - PAGE.margin * 2) * 0.46;
    const valueW = (PAGE.w - PAGE.margin * 2) - labelW - 10;
    const L = wrap(label, this.f.regular, size, labelW);
    const V = wrap(value === '' || value === undefined || value === null ? '______________________' : String(value), this.f.bold, size, valueW);
    const lh = size * 1.32;
    const n = Math.max(L.length, V.length);
    this.ensure(n * lh + 4);
    for (let i = 0; i < n; i++) {
      if (L[i]) this.page.drawText(L[i], { x: PAGE.margin, y: this.y - size, size, font: this.f.regular, color: this.P.rgb(0.25, 0.25, 0.28) });
      if (V[i]) this.page.drawText(V[i], { x: PAGE.margin + labelW + 10, y: this.y - size, size, font: this.f.bold, color: this.P.rgb(0.05, 0.05, 0.08) });
      this.y -= lh;
    }
    this.page.drawLine({ start: { x: PAGE.margin, y: this.y + 1 }, end: { x: PAGE.w - PAGE.margin, y: this.y + 1 }, thickness: 0.3, color: this.P.rgb(0.85, 0.85, 0.87) });
    this.y -= 3;
  };

  async function newDoc(PDFLib, title) {
    const doc = await PDFLib.PDFDocument.create();
    doc.setTitle(winAnsi(title || 'Benefit Notice'));
    doc.setProducer('Benefit Notice (open source, runs in your browser)');
    doc.setCreator('Benefit Notice');
    const fonts = {
      regular: await doc.embedFont(PDFLib.StandardFonts.Helvetica),
      bold: await doc.embedFont(PDFLib.StandardFonts.HelveticaBold),
    };
    return { doc, fonts };
  }

  function footer(PDFLib, doc, fonts, label) {
    const pages = doc.getPages();
    pages.forEach((pg, i) => {
      const t = winAnsi(label + '  |  Page ' + (i + 1) + ' of ' + pages.length + '  |  Not legal advice. Not an SSA form.');
      pg.drawText(t, { x: PAGE.margin, y: 28, size: 8, font: fonts.regular, color: PDFLib.rgb(0.45, 0.45, 0.48) });
    });
  }

  function writeSheet(w, sheet) {
    w.text(sheet.title, { size: 15, bold: true, after: 6 });
    if (sheet.intro) w.text(sheet.intro, { size: 9.5, gray: true, after: 8 });
    for (const sec of sheet.sections || []) {
      w.ensure(40);
      w.text(sec.heading, { size: 11.5, bold: true, after: 3 });
      w.rule();
      for (const r of sec.rows || []) w.row(r[0], r[1]);
      for (const p of sec.paragraphs || []) w.text(p, { size: 10.5, after: 6 });
      if (sec.kind === 'table') {
        if (!sec.rows || !sec.rows.length) w.text('(none listed)', { gray: true });
      }
      w.y -= 6;
    }
  }

  function writeLetter(w, letter) {
    for (const p of letter.paragraphs) w.text(p, { size: 11, after: 10 });
  }

  /**
   * Build a packet PDF. parts: [{type:'letter', letter}|{type:'sheet', sheet}], each starting on a new page.
   */
  async function buildPacket(PDFLib, parts, opts) {
    opts = opts || {};
    const { doc, fonts } = await newDoc(PDFLib, opts.title);
    let w = null;
    for (const part of parts) {
      if (!w) w = new Writer(PDFLib, doc, fonts, opts); else w.newPage();
      if (part.type === 'letter') writeLetter(w, part.letter);
      else writeSheet(w, part.sheet);
    }
    if (!w) w = new Writer(PDFLib, doc, fonts, opts);
    footer(PDFLib, doc, fonts, opts.footer || 'Prepared with Benefit Notice');
    return doc.save();
  }

  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(v) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
    return m && +m[2] >= 1 && +m[2] <= 12 ? MON[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1] : v;
  }

  /** CDR sections (from BN.cdr.sections) as a sheet. */
  function cdrSheet(sections, meta) {
    const out = { title: 'Disability review worksheet (organized like Form SSA-454)', intro: 'Copy these answers onto Form SSA-454, or attach this sheet. ' + (meta && meta.today ? 'Prepared ' + meta.today + '. ' : '') + 'Bring it to any phone or office interview.', sections: [] };
    for (const s of sections) {
      if (s.kind === 'pairs') out.sections.push({ heading: s.title, rows: s.pairs.map((p) => [p[0], fmtDate(p[1])]) });
      else if (s.kind === 'text') out.sections.push({ heading: s.title, paragraphs: [s.text || '(nothing written yet)'] });
      else {
        const paras = s.rows.map((r, i) => (i + 1) + '. ' + s.columns.filter((c) => r[c.key]).map((c) => c.label + ': ' + fmtDate(r[c.key])).join('; '));
        out.sections.push({ heading: s.title, paragraphs: paras.length ? paras : ['(none listed)'] });
      }
    }
    return out;
  }

  // ---------- Official fillable PDFs ----------

  function decodeTooltip(PDFLib, field) {
    try {
      const tu = field.acroField.dict.lookup(PDFLib.PDFName.of('TU'));
      if (tu && typeof tu.decodeText === 'function') return tu.decodeText();
    } catch (e) { /* ignore */ }
    return '';
  }

  function fieldType(PDFLib, f) {
    if (f instanceof PDFLib.PDFTextField) return 'text';
    if (f instanceof PDFLib.PDFCheckBox) return 'checkbox';
    if (f instanceof PDFLib.PDFRadioGroup) return 'radio';
    if (f instanceof PDFLib.PDFDropdown) return 'dropdown';
    if (f instanceof PDFLib.PDFOptionList) return 'list';
    if (f instanceof PDFLib.PDFSignature) return 'signature';
    if (f instanceof PDFLib.PDFButton) return 'button';
    return 'other';
  }

  /** True if the PDF had an XFA layer. Removes it from this in-memory copy so
   * standard viewers show the AcroForm answers (the original file is untouched). */
  function stripXFA(PDFLib, doc) {
    try {
      const acro = doc.catalog.lookupMaybe(PDFLib.PDFName.of('AcroForm'), PDFLib.PDFDict);
      if (acro && acro.has(PDFLib.PDFName.of('XFA'))) { acro.delete(PDFLib.PDFName.of('XFA')); return true; }
    } catch (e) { /* ignore */ }
    return false;
  }

  /** Inspect a PDF the user picked. Never throws; returns { ok, reason, fields, xfa }. */
  async function inspect(PDFLib, bytes) {
    let doc;
    try {
      doc = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
    } catch (e) {
      const enc = /encrypt/i.test(String(e && e.message));
      return { ok: false, reason: enc ? 'encrypted' : 'unreadable', message: enc
        ? 'This PDF is encrypted, so it cannot be filled in the browser. Use the answer sheet instead.'
        : 'This file could not be read as a PDF.', fields: [] };
    }
    // pdf-lib's getForm() deletes an XFA layer (and logs a warning) before we
    // could ask about it, so look at the AcroForm dictionary first.
    const xfa = stripXFA(PDFLib, doc);
    const form = doc.getForm();
    const fields = form.getFields().map((f) => {
      const type = fieldType(PDFLib, f);
      const info = { name: f.getName(), type, tooltip: decodeTooltip(PDFLib, f) };
      try {
        if (type === 'radio' || type === 'dropdown' || type === 'list') info.options = f.getOptions();
        if (type === 'text') { info.value = f.getText() || ''; info.maxLength = f.getMaxLength() || null; }
        if (type === 'checkbox') info.value = f.isChecked();
      } catch (e) { /* ignore */ }
      return info;
    });
    if (!fields.length) {
      return { ok: false, reason: 'no_fields', xfa, message: xfa
        ? 'This PDF is an XFA form with no standard fields the browser can fill. Use the answer sheet instead.'
        : 'This PDF has no fillable fields. Use the answer sheet instead.', fields };
    }
    return { ok: true, xfa, fields, pages: doc.getPageCount() };
  }

  function words(s) {
    return String(s || '')
      .replace(/\[\d+\]/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .replace(/([A-Za-z])(\d)/g, '$1 $2')
      .replace(/(\d)([A-Za-z])/g, '$1 $2')
      .replace(/[^A-Za-z0-9]+/g, ' ')
      .toLowerCase().trim();
  }

  /**
   * Fields we never fill, whatever the person types: Social Security numbers,
   * claim numbers, BNC and Medicare numbers, signatures and witnesses. The page
   * shows these rows without an input box, and fill() skips them as well.
   * "Social Security" alone (for example "Social Security benefits received")
   * is an income line, not the number, so it is not on this list.
   */
  const NEVER = /\b(ssn|ssns|ssan|s s n|s s a n|ss (no|num|number|nbr|#)|soc sec|social security (number|no|num|nbr|card)|ssa (number|no|num|nbr|claim)|claim (number|no|num|nbr|id)|bnc|beneficiary notice control|medicare (number|no|num|id|claim|card|beneficiary)|beneficiary (id|identifier|identification)|mbi|hicn|signature|signatures|sig|sign|signed|signer|witness|witnesses)\b/;

  /** True for a field the person must write by hand. f: { name, tooltip }. */
  function isNeverField(f) {
    const name = words(f && f.name);
    const tip = words(f && f.tooltip);
    if (NEVER.test(name) || NEVER.test(tip)) return true;
    // A field whose whole label is "Social Security" or "Claim", or that ends
    // in "claim" ("SSA Claim #", "Your claim #"), is the number.
    return [name, tip].some((p) => /^(social security|claim|ss)$/.test(p) || /\bclaim$/.test(p));
  }

  /** Keyword rules, most specific first. value(ctx) returns text or undefined. */
  const SUGGEST = [
    // Fields about other people or places: leave for the person to fill.
    { re: /\b(wage earner|number holder|self employed|representative|attorney|employer|doctor|hospital|clinic|school|agency|spouse|child|witness)\b/, skip: true },
    // Before the address rules, so "Please state your reasons" is not read as a state.
    { re: /\b(reason|reasons|explain|explanation|remarks)\b/, v: (c) => c.reasons },
    { re: /\b(telephone|phone|daytime)\b/, v: (c) => c.profile.phone },
    { re: /\b(zip|zip code|postal code|city)\b|\bstate\b(?! (your|the|why|how|what|whether|all|any|each|in|if|when|below))/, v: (c) => c.profile.address2 },
    { re: /\b(street|mailing address|address)\b/, v: (c) => c.profile.address1 },
    { re: /\b(claimant|beneficiary|overpaid|your|full|print(ed)?)?\s*name\b/, v: (c) => c.profile.beneficiary || c.profile.name },
    { re: /\b(rent|mortgage)\b/, v: (c) => c.m('expenses', 'housing') },
    { re: /\butilit/, v: (c) => c.m('expenses', 'utilities') },
    { re: /\b(food|groceries)\b/, v: (c) => c.m('expenses', 'food') },
    { re: /\bclothing\b/, v: (c) => c.m('expenses', 'clothing') },
    { re: /\btransport/, v: (c) => c.m('expenses', 'transportation') },
    { re: /\b(medical|dental|prescription)\b/, v: (c) => c.m('expenses', 'medical') },
    { re: /\b(cash on hand|cash)\b/, v: (c) => c.m('resources', 'cash') },
    { re: /\bchecking\b/, v: (c) => c.m('resources', 'checking') },
    { re: /\bsavings\b/, v: (c) => c.m('resources', 'savings') },
    { re: /\b(wages|earnings|salary)\b/, v: (c) => c.m('income', 'wages') },
    { re: /\bpension\b/, v: (c) => c.m('income', 'pension') },
  ];

  /**
   * Suggest values for text fields from the user's saved answers.
   * ctx: { profile, reasons, budget } ; returns { fieldName: value }
   */
  function suggest(fields, ctx) {
    const c = {
      profile: (ctx && ctx.profile) || {},
      reasons: (ctx && ctx.reasons) || '',
      m: function (group, key) {
        const b = (ctx && ctx.budget) || {};
        const v = b[group] && b[group][key];
        const n = parseFloat(String(v === undefined ? '' : v).replace(/[$,\s]/g, ''));
        return isFinite(n) && n > 0 ? String(Math.round(n)) : undefined;
      },
    };
    const out = {};
    for (const f of fields) {
      if (f.type !== 'text') continue;
      if (isNeverField(f)) continue;
      const hay = (words(f.name) + ' ' + words(f.tooltip)).trim();
      for (const rule of SUGGEST) {
        if (!rule.re.test(hay)) continue;
        if (rule.skip) break;
        const v = rule.v(c);
        if (v) out[f.name] = String(v);
        break;
      }
    }
    return out;
  }

  /**
   * Fill a PDF. values: { fieldName: string | boolean }. Returns { bytes, filled, errors, skipped, truncated }.
   * `truncated` names the text fields whose value was cut to the field's maximum length.
   * Fields that match isNeverField (SSN, claim number, signature...) are never
   * written, even when a value is passed for them; their names are in `skipped`.
   */
  async function fill(PDFLib, bytes, values) {
    values = values || {};
    const doc = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
    stripXFA(PDFLib, doc);
    const form = doc.getForm();
    let filled = 0;
    const errors = [];
    const skipped = [];
    const truncated = [];
    for (const f of form.getFields()) {
      const name = f.getName();
      if (!Object.prototype.hasOwnProperty.call(values, name)) continue;
      if (isNeverField({ name, tooltip: decodeTooltip(PDFLib, f) })) { skipped.push(name); continue; }
      const v = values[name];
      try {
        const type = fieldType(PDFLib, f);
        if (type === 'text') {
          let s = winAnsi(v);
          const max = f.getMaxLength();
          if (max && s.length > max) { s = s.slice(0, max); truncated.push(name); }
          if (!s) continue;
          if (s.includes('\n') && !f.isMultiline()) s = s.replace(/\n+/g, ' ');
          f.setText(s); filled++;
        } else if (type === 'checkbox') {
          if (v === true) { f.check(); filled++; } else if (v === false) f.uncheck();
        } else if ((type === 'radio' || type === 'dropdown') && v) {
          f.select(String(v)); filled++;
        }
      } catch (e) {
        errors.push({ name, message: String(e && e.message || e) });
      }
    }
    const out = await doc.save({ updateFieldAppearances: true });
    return { bytes: out, filled, errors, skipped, truncated };
  }

  return { winAnsi, textIssues, wrap, buildPacket, cdrSheet, inspect, suggest, fill, words, fmtDate, isNeverField, NEVER };
});
