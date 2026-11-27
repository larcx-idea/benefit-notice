/* Benefit Notice: browser UI. Wires the pure modules (decoder, chooser, budget,
 * formspec, pdf, cdr) to the page. No network calls, no tracking. */
(function () {
  'use strict';

  const BN = window.BN;
  const RULES = window.BN_RULES;
  const PDFLib = window.PDFLib;
  const D = BN.dates;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

  function h(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function money(n) {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  function today() { return D.todayISO(); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // ---------------- State ----------------
  function defaultState() {
    return {
      profile: { name: '', beneficiary: '', address1: '', address2: '', phone: '' },
      letter: {
        noticeDate: '', receivedDate: '', amount: '', periodFrom: '', periodTo: '', words: [], payday: '', claimSuffix: '',
        programOverride: '', reducesPayment: '', cause: '', agree: '', reported: '', reportedWhen: '', knew: '',
        ssaError: false, limitations: false, fraud: false, stillReceiving: '', monthlyBenefit: '', otherIncome: '',
        stated: '', statedAmount: '', assistance: false, canAfford: '', equity: [],
      },
      budget: { householdSize: 1, area: 'contiguous', income: {}, expenses: {}, oneTimeYearly: '', resources: {} },
      drafts: { reasons: '', fault: '', hardship: '' },
    };
  }

  function isPlainObject(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

  /** Copy saved answers over the defaults, keeping each field's shape (a list stays a list). */
  function mergeState(base, saved) {
    const out = clone(base);
    if (!isPlainObject(saved)) return out;
    for (const k of Object.keys(out)) {
      if (!isPlainObject(saved[k])) continue;
      for (const f of Object.keys(saved[k])) {
        if (f === '__proto__' || f === 'constructor' || f === 'prototype') continue;
        const def = out[k][f];
        const v = saved[k][f];
        if (Array.isArray(def)) { if (Array.isArray(v)) out[k][f] = v.filter((x) => typeof x === 'string'); }
        else if (isPlainObject(def)) { if (isPlainObject(v)) out[k][f] = Object.assign({}, v); }
        else if (v === null || typeof v !== 'object') out[k][f] = v;
      }
    }
    return out;
  }

  let state = mergeState(defaultState(), BN.store.load('state', null));
  const cdrLoadReport = {};
  let cdr = BN.cdr.normalize(BN.store.load('cdr', null), cdrLoadReport);
  const prefs = Object.assign({ size: 'normal', tab: 'letter' }, BN.store.load('prefs', {}));
  let derived = null;
  let packetTouched = false;

  let saveTimer = null;
  function saveNow() {
    const ok = BN.store.save('state', state) & BN.store.save('cdr', cdr);
    // Say so when nothing is being kept, so nobody loses a long log on reload.
    const warn = $('#save-warning');
    if (warn) warn.hidden = !!ok;
  }
  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 250);
  }
  function savePrefs() { BN.store.save('prefs', prefs); }

  // ---------------- Generic binding ----------------
  function getPath(obj, path) { return path.split('.').reduce((o, k) => (o === null || o === undefined ? undefined : o[k]), obj); }
  function setPath(obj, path, v) {
    const ks = path.split('.');
    let o = obj;
    for (let i = 0; i < ks.length - 1; i++) {
      if (typeof o[ks[i]] !== 'object' || o[ks[i]] === null) o[ks[i]] = {};
      o = o[ks[i]];
    }
    o[ks[ks.length - 1]] = v;
  }

  function readValue(el) {
    if (el.type === 'checkbox') return el.checked;
    if (el.dataset.type === 'number') return el.value.trim() === '' ? '' : BN.budget.num(el.value);
    return el.value;
  }

  function writeValue(el, v) {
    if (el.type === 'checkbox') el.checked = !!v;
    else if (el.type === 'radio') el.checked = (v === el.value);
    else if (el.type !== 'file') el.value = v === undefined || v === null ? '' : String(v);
  }

  function fillBound(root) {
    $$('[data-bind]', root).forEach((el) => writeValue(el, getPath(state, el.dataset.bind)));
    $$('[data-bind-array]', root).forEach((el) => {
      const arr = getPath(state, el.dataset.bindArray) || [];
      el.checked = arr.indexOf(el.value) !== -1;
    });
  }

  function onBoundInput(e) {
    const el = e.target;
    if (el.dataset.bind) {
      if (el.type === 'radio' && !el.checked) return;
      setPath(state, el.dataset.bind, readValue(el));
    } else if (el.dataset.bindArray) {
      const arr = (getPath(state, el.dataset.bindArray) || []).filter((x) => x !== el.value);
      if (el.checked) arr.push(el.value);
      setPath(state, el.dataset.bindArray, arr);
    } else return;
    saveSoon();
    renderAll();
  }

  // ---------------- Build dynamic controls ----------------
  function buildControls() {
    $('#clue-checks').innerHTML = BN.decoder.CLUES.map((c) =>
      '<label class="check"><input type="checkbox" data-bind-array="letter.words" value="' + h(c.key) + '"> ' + h(c.label) + '</label>').join('');
    $('#payday-radios').innerHTML = Object.entries(BN.decoder.PAYDAYS).map(([k, v]) =>
      '<label class="check"><input type="radio" name="payday" data-bind="letter.payday" value="' + h(k) + '"> ' + h(v.label) + '</label>').join('');
    $('#suffix-radios').innerHTML = Object.entries(BN.decoder.SUFFIX).map(([k, v]) =>
      '<label class="check"><input type="radio" name="claimSuffix" data-bind="letter.claimSuffix" value="' + h(k) + '"> ' + h(v.label) + '</label>').join('');
    $('#cause-select').innerHTML = '<option value="">Choose one</option>' + Object.entries(RULES.causes).map(([k, v]) =>
      '<option value="' + h(k) + '">' + h(v.label) + '</option>').join('');
    $('#equity-checks').innerHTML = Object.entries(BN.chooser.EQUITY_FLAGS).map(([k, v]) =>
      '<label class="check"><input type="checkbox" data-bind-array="letter.equity" value="' + h(k) + '"> ' + h(v) + '</label>').join('');

    const table = (lines, group) => lines.map((ln) =>
      '<label class="money-row"><span>' + h(ln.label) + '</span><span class="money"><input type="text" inputmode="decimal" autocomplete="off" data-type="number" data-bind="budget.' + group + '.' + ln.key + '"></span></label>').join('');
    $('#income-lines').innerHTML = table(BN.budget.INCOME_LINES, 'income');
    $('#expense-lines').innerHTML = table(BN.budget.EXPENSE_LINES, 'expenses');
    $('#resource-lines').innerHTML = table(BN.budget.RESOURCE_LINES, 'resources');

    $('#official-links').innerHTML = ['SSA-561', 'SSA-632', 'SSA-634'].map((f) =>
      '<a href="' + h(RULES.forms[f].official_url) + '" target="_blank" rel="noopener">' + h(f) + '</a>').join(', ');
  }

  function citeLinks(ids) {
    const uniq = Array.from(new Set(ids || [])).filter((id) => RULES.citations[id]);
    if (!uniq.length) return '';
    return '<p class="cites">Source: ' + uniq.map((id) => {
      const c = RULES.citations[id];
      return '<a href="' + h(c.url) + '" target="_blank" rel="noopener" title="' + h(c.title) + '">' + h(c.label) + '</a>';
    }).join(', ') + '</p>';
  }

  // ---------------- Derive ----------------
  function derive() {
    const L = state.letter;
    const cls = BN.decoder.classifyProgram(L);
    const program = cls.program;
    const amount = BN.budget.num(L.amount);
    const deadlines = BN.decoder.computeDeadlines({
      program, noticeDate: L.noticeDate, receivedDate: L.receivedDate,
      reducesPayment: L.reducesPayment || 'unsure', amount,
    }, RULES, today());
    const budget = BN.budget.compute(state.budget, RULES);
    const withholding = BN.decoder.estimateWithholding({
      program: program === 'ssi' ? 'ssi' : 'title2', noticeDate: L.noticeDate, amount,
      monthlyBenefit: L.monthlyBenefit, otherIncome: L.otherIncome, stated: L.stated, statedAmount: L.statedAmount,
    }, RULES);
    // The earliest key date still ahead, so the Campos note can point at it.
    const next = deadlines.items.find((it) => it.kind === 'action' && it.daysLeft >= 0);
    // Guarded: if js/campos.js did not load, the dates and options still render.
    const campos = BN.campos ? BN.campos.check({ program, periodFrom: L.periodFrom, periodTo: L.periodTo, noticeDate: L.noticeDate, nextDate: next ? next.target : '' }, RULES) : null;
    const answers = Object.assign({}, L, { program, amount, campos });
    const rec = BN.chooser.recommend(answers, RULES, budget, withholding);
    return { cls, program, amount, deadlines, budget, withholding, campos, rec };
  }

  // ---------------- Render: letter ----------------
  function programBlurb(program) {
    const t2Days = RULES.title2.protect_window_days.value;
    const ssiRate = Math.round(RULES.ssi.default_withholding.rate * 100);
    const ssiDays = RULES.ssi.continuation_days.value;
    return {
      title2: 'Title II pays retirement, survivors and disability insurance (SSDI) benefits. The ' + t2Days + '-day date below is the one that keeps withholding from starting while SSA decides.',
      ssi: 'SSI is the needs-based program. Its withholding is usually limited to ' + ssiRate + '% of your total income, and there is a short ' + ssiDays + '-day window if the letter also cuts your monthly payment.',
      both: 'Your answers point to both programs. People who get both often receive separate letters. The dates below use the earlier deadline of the two.',
      unclear: 'Tick the words in part B, or choose the program if you know it. Until then the dates use the stricter rules.',
    }[program] || '';
  }

  function countdown(it) {
    const n = it.daysLeft;
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n > 1) return 'In ' + n + ' days';
    if (n === -1) return 'Yesterday';
    return Math.abs(n) + ' days ago';
  }

  /** "Date under the rules" line for an action date. */
  function legalText(it) {
    const mail = RULES.timing.mailing_presumption_days.value;
    let t = 'Date under the rules: ' + D.formatShort(it.legal);
    if (D.diffDays(it.target, it.legal) > 3) t += ', counting the ' + mail + ' days SSA allows for mail';
    if (!D.isBusinessDay(it.legal)) t += ' (a weekend or federal holiday, so the rules allow the next business day, ' + D.formatShort(D.onOrAfterBusinessDay(it.legal)) + ')';
    return t + '. We show the earlier date to be safe.';
  }

  function renderLetter(d) {
    const cls = d.cls;
    const conf = { high: 'Strong match', medium: 'Likely', low: 'Not enough clues yet', stated: 'You chose this' }[cls.confidence];
    $('#out-program').innerHTML =
      '<p class="eyebrow">This letter is about</p>' +
      '<h2 class="program-name program-' + h(cls.program) + '">' + h(BN.decoder.PROGRAM_NAMES[cls.program]) + '</h2>' +
      '<p class="confidence"><span class="pill">' + h(conf) + '</span></p>' +
      (cls.clues.length ? '<ul class="clues">' + cls.clues.map((c) => '<li>' + h(c.text) + '</li>').join('') + '</ul>' : '') +
      '<p class="muted">' + h(programBlurb(cls.program)) + '</p>';

    const dl = d.deadlines;
    $('#out-warnings').innerHTML = dl.warnings.map((w) =>
      '<div class="alert ' + (w.id === 'no_date' ? 'alert-info' : 'alert-warn') + '">' + h(w.text) + (w.cite ? citeLinks(w.cite) : '') + '</div>').join('');
    $('#out-dates').innerHTML = dl.items.map((it) => {
      const legalDiff = it.kind === 'action' && it.legal && it.legal !== it.target;
      return '<li class="tl-item tl-' + h(it.status) + ' kind-' + h(it.kind) + '">' +
        '<div class="tl-when"><span class="tl-date">' + h(D.formatLong(it.target)) + '</span>' +
        '<span class="badge">' + h(countdown(it)) + '</span></div>' +
        '<div class="tl-body"><h3>' + h(it.title) + '</h3>' +
        (legalDiff ? '<p class="legal">' + h(legalText(it)) + '</p>' : '') +
        '<details><summary>Why this date</summary><p>' + h(it.detail) + '</p>' + citeLinks(it.cite) + '</details>' +
        '</div></li>';
    }).join('');
    $('#out-notes').innerHTML = dl.items.length ? dl.notes.map((n) => '<li>' + h(n.text) + citeLinks(n.cite) + '</li>').join('') : '';
    const upcoming = upcomingItems(d).length;
    $('#btn-ics').disabled = !upcoming;
    $('#btn-ics').title = dl.items.length && !upcoming ? 'All of these dates have passed.' : '';

    // Withholding
    const w = d.withholding;
    let wh = '<h2>What withholding could look like</h2>';
    if (!(BN.budget.num(state.letter.monthlyBenefit) > 0) && !(state.letter.stated === 'amount' && BN.budget.num(state.letter.statedAmount) > 0)) {
      wh += '<p class="muted">Enter your monthly payment in part D to estimate how much SSA would hold back.</p>';
    } else {
      if (w.exceedsBenefit) wh += '<div class="alert alert-warn">The amount you typed for each month is more than your monthly payment. SSA cannot hold back more than the payment, so this uses the whole payment. Check the monthly amount on your letter (not the total overpayment).</div>';
      wh += '<p class="big-number">' + money(w.monthly) + ' <span>a month</span></p>' +
        '<p>Based on ' + h(w.label) + '.' + (w.months ? ' At that rate the overpayment is repaid in about <strong>' + w.months + ' months</strong>.' : '') +
        (w.leftEachMonth !== null ? ' You would get about <strong>' + money(w.leftEachMonth) + '</strong> of your payment each month.' : '') + '</p>';
      if (w.source === 'default') {
        const dw = BN.decoder.defaultWithholding(d.program === 'ssi' ? 'ssi' : 'title2', state.letter.noticeDate, RULES);
        wh += citeLinks(dw.cite);
      }
    }
    wh += '<p class="muted small">You can ask for a lower amount at any time. See "Repay at a lower monthly amount" below.</p>';
    $('#out-withholding').innerHTML = wh;

    renderCampos(d.campos);

    // Options
    const rec = d.rec;
    $('#out-summary').textContent = state.letter.noticeDate || state.letter.agree || d.amount > 0 ? rec.summary : 'Answer the questions on the left to see which response fits.';
    const cause = RULES.causes[state.letter.cause];
    $('#out-cautions').innerHTML = rec.cautions.map((c) => '<div class="alert alert-warn">' + h(c) + '</div>').join('') +
      (cause ? '<div class="alert alert-info"><strong>What to check (' + h(cause.label) + '):</strong> ' + h(cause.tip) + citeLinks(cause.cite) + '</div>' : '');
    const FIT = { strong: 'Good fit', possible: 'Worth considering', unlikely: 'Probably not' };
    $('#out-options').innerHTML = rec.options.map((o, i) =>
      '<article class="option fit-' + h(o.fit) + '">' +
      '<header><span class="fit-badge">' + h(FIT[o.fit]) + '</span>' +
      '<h3>' + h(o.title) + '</h3>' + (o.form ? '<span class="form-tag">' + h(o.form) + '</span>' : '') + '</header>' +
      '<details' + (i < 2 && o.fit !== 'unlikely' ? ' open' : '') + '><summary>Why, and how to do it</summary>' +
      '<h4>Why</h4><ul>' + o.why.map((x) => '<li>' + h(x) + '</li>').join('') + '</ul>' +
      '<h4>How</h4><ul>' + o.how.map((x) => '<li>' + h(x) + '</li>').join('') + '</ul>' +
      citeLinks(o.cite) + '</details></article>').join('');
  }

  /** Campos v. Kijakazi note, shown above the ranked options. It says the
   * settlement may apply and what to do; it never says the person is covered. */
  let camposHTML = '';
  function renderCampos(c) {
    const box = $('#out-campos');
    let html = '';
    if (c && c.kind !== 'none') {
      const paras = (arr) => arr.map((p) => '<p>' + h(p) + '</p>').join('');
      const cls = !c.callout ? 'alert-info' : /^check_/.test(c.kind) ? 'alert-campos is-check' : 'alert-campos';
      html = '<section class="alert ' + cls + '" data-campos="' + h(c.kind) + '" aria-labelledby="campos-title">' +
        '<h3 id="campos-title">' + h(c.title) + '</h3>' + paras(c.lead) + paras(c.points) +
        (c.actions.length ? '<h4>What you can do</h4><ul>' + c.actions.map((x) => '<li>' + h(x) + '</li>').join('') + '</ul>' : '') +
        '<p class="small"><strong>Not legal advice.</strong> This is general information from SSA\'s published instructions and the class lawyers\' guidance. Details can change, so check SSA\'s Campos page or ask a legal aid office.</p>' +
        citeLinks(c.cite) + '</section>';
    }
    // Only touch the live region when the note really changes, so screen readers
    // do not re-announce it on every keystroke elsewhere in the form.
    if (html === camposHTML) return;
    camposHTML = html;
    box.innerHTML = html;
    box.hidden = !html;
  }

  // ---------------- Render: budget ----------------
  function test(pass, title, body, markText) {
    const cls = pass === null ? 'na' : pass ? 'pass' : 'fail';
    const mark = markText || (pass === null ? 'Not checked' : pass ? 'Meets it' : 'Does not meet it');
    return '<li class="test test-' + cls + '"><span class="test-mark">' + mark + '</span><div><strong>' + h(title) + '</strong><p>' + body + '</p></div></li>';
  }

  function renderBudget(d) {
    const b = d.budget;
    const W = RULES.waiver;
    let out = '<h2>What SSA\'s tests show</h2>';
    if (!b.complete) {
      out += '<p class="muted">Enter your household income and expenses to check the waiver and lower-rate tests.</p>';
    } else {
      out += '<dl class="totals">' +
        '<div><dt>Income</dt><dd>' + money(b.income) + '</dd></div>' +
        '<div><dt>Expenses</dt><dd>' + money(b.expenses) + '</dd></div>' +
        '<div><dt>Left over</dt><dd class="' + (b.surplus < 0 ? 'neg' : '') + '">' + money(b.surplus) + '</dd></div>' +
        '<div><dt>Resources</dt><dd>' + money(b.resources) + '</dd></div></dl>';
    }
    if (b.householdCapped) out += '<div class="alert alert-warn">The household size looks too large. The tests below use ' + BN.budget.MAX_HOUSEHOLD + ' people. Check the number.</div>';
    out += '<ul class="tests">';
    out += test(state.letter.assistance ? true : null, 'Needs-based benefit in the household',
      h(state.letter.assistance ? 'Yes. ' + W.deemed_assistance.text : 'If you or anyone in your household gets SSI, SNAP, TANF, a needs-based VA pension or Extra Help, tick that box in step D of the letter tab. Your own SSI counts.'),
      state.letter.assistance ? null : 'Not ticked');
    if (b.complete) {
      const pct = Math.round(W.deemed_fpl_percent.value * 100);
      const noIncome = 'Enter your household income above to check this test.';
      out += test(b.incomeEntered ? b.deemedFPL : null, 'Income at or under ' + pct + '% of the poverty guideline',
        b.incomeEntered ? 'Your household income is about ' + money(b.annualIncome) + ' a year. The ' + b.fplYear + ' limit for ' + b.householdSize + (b.householdSize === 1 ? ' person' : ' people') + ' is ' + money(b.fpl150) + ', and resources must be under ' + money(b.resourceLimit) + '.' : noIncome);
      out += test(b.incomeEntered ? b.dtpMet : null, 'You need your income for living expenses',
        b.incomeEntered ? 'SSA asks whether your income is more than ' + money(W.dtp_margin.value) + ' a month above your expenses. Yours is ' + money(b.surplus) + '. Resources ' + money(b.resources) + ' against a limit of ' + money(b.resourceLimit) + '.' : noIncome);
      const plan = d.rec.plan;
      out += test(null, 'Lower monthly amount (SSA-634)', h(plan.text), 'Your plan');
    }
    out += '</ul>';
    out += '<p class="muted small">These tests only count once SSA finds you were not at fault. ' + h(W.standard.text) + '</p>';
    out += citeLinks(['gn_02250_110', 'gn_02250_100', 'gn_02210_030', 'hhs_fpl']);
    $('#out-budget').innerHTML = out;
  }

  // ---------------- Drafts and packet ----------------
  function suggestedDrafts(d) {
    const st = Object.assign({}, state, { program: d.program });
    return {
      reasons: BN.formspec.draftReasons(st),
      fault: BN.formspec.draftFault(st),
      hardship: BN.formspec.draftHardship(st, d.budget),
    };
  }

  function fillEmptyDrafts(force) {
    const s = suggestedDrafts(derived || derive());
    let changed = false;
    for (const k of Object.keys(s)) {
      if (force || !state.drafts[k]) { state.drafts[k] = s[k]; changed = true; }
    }
    if (changed) { fillBound($('#panel-forms')); saveSoon(); }
  }

  function presetPacket(d) {
    if (packetTouched) return;
    const fits = {};
    for (const o of d.rec.options) fits[o.id] = o.fit;
    const tolerance = d.amount > 0 && d.amount <= RULES.waiver.tolerance.value;
    const want = {
      letter: true,
      'SSA-561': fits.recon === 'strong' || (d.rec.top === 'both'),
      'SSA-632': !tolerance && (d.rec.top === 'waiver' || d.rec.top === 'both'),
      'SSA-634': fits.rate === 'strong',
    };
    $$('#packet-choices input').forEach((el) => { el.checked = !!want[el.value]; });
  }

  function packetParts() {
    const d = derived || derive();
    const chosen = $$('#packet-choices input').filter((el) => el.checked).map((el) => el.value);
    const st = Object.assign({}, state, { program: d.program });
    const waiverOpt = d.rec.options.find((o) => o.id === 'waiver');
    const tolerance = d.amount > 0 && d.amount <= RULES.waiver.tolerance.value;
    const choices = {
      recon: chosen.indexOf('SSA-561') !== -1,
      waiver: chosen.indexOf('SSA-632') !== -1 || (tolerance && waiverOpt && waiverOpt.fit !== 'unlikely'),
      rate: chosen.indexOf('SSA-634') !== -1,
    };
    const parts = [];
    if (chosen.indexOf('letter') !== -1) parts.push({ type: 'letter', letter: BN.formspec.coverLetter(st, RULES, choices, today()) });
    for (const f of ['SSA-561', 'SSA-632', 'SSA-634']) {
      if (chosen.indexOf(f) !== -1) parts.push({ type: 'sheet', sheet: BN.formspec.answerSheet(f, st, RULES) });
    }
    return parts;
  }

  function sheetHTML(sheet) {
    let s = '<article class="sheet"><h3>' + h(sheet.title) + '</h3>' + (sheet.intro ? '<p class="muted small">' + h(sheet.intro) + '</p>' : '');
    for (const sec of sheet.sections) {
      s += '<h4>' + h(sec.heading) + '</h4>';
      if (sec.rows && sec.rows.length) s += '<table class="sheet-table"><tbody>' + sec.rows.map((r) => '<tr><th scope="row">' + h(r[0]) + '</th><td>' + (r[1] ? h(r[1]) : '<span class="blank"></span>') + '</td></tr>').join('') + '</tbody></table>';
      for (const p of sec.paragraphs || []) s += '<p>' + h(p) + '</p>';
    }
    return s + '</article>';
  }

  function letterHTML(letter) {
    return '<article class="sheet letter">' + letter.paragraphs.map((p) => '<p>' + h(p).replace(/\n/g, '<br>') + '</p>').join('') + '</article>';
  }

  function download(bytesOrText, filename, mime) {
    try {
      const blob = new Blob([bytesOrText], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return true;
    } catch (e) {
      return false;
    }
  }

  /** Warning text when some characters cannot go into a PDF as typed, or ''. */
  function pdfCharNote(text, fallback) {
    const t = BN.pdf.textIssues(text);
    if (!t.any) return '';
    const show = (arr) => arr.slice(0, 8).join(' ');
    let msg = ' Warning: the PDF font only has English and Western European letters.';
    if (t.changed.length) msg += ' These letters lost their accent marks: ' + show(t.changed) + '.';
    if (t.dropped.length) msg += ' These characters were left out: ' + show(t.dropped) + '.';
    return msg + ' Check every name and reason in the PDF before you send it, ' + (fallback || 'or use "Show preview" and print from the browser, which keeps them') + '.';
  }

  function setStatus(id, text, kind) {
    const el = document.getElementById(id);
    el.textContent = text;
    el.className = 'status' + (kind ? ' status-' + kind : '');
  }

  async function onPacket() {
    const parts = packetParts();
    if (!parts.length) { setStatus('packet-status', 'Choose at least one item.', 'warn'); return; }
    if (!PDFLib) { setStatus('packet-status', 'The PDF tool did not load. Use "Show preview" and print instead.', 'warn'); return; }
    setStatus('packet-status', 'Building your PDF...');
    try {
      const bytes = await BN.pdf.buildPacket(PDFLib, parts, { large: prefs.size === 'large', title: 'Overpayment paperwork', footer: 'Prepared with Benefit Notice on ' + D.formatShort(today()) });
      window.__lastPacketBytes = bytes.length;
      const ok = download(bytes, 'overpayment-paperwork-' + today() + '.pdf', 'application/pdf');
      const note = pdfCharNote(JSON.stringify(parts));
      setStatus('packet-status', (ok ? 'Downloaded (' + parts.length + ' part' + (parts.length > 1 ? 's' : '') + '). Check it, sign the official forms by hand, and keep copies.' : 'Your browser blocked the download. Use "Show preview" and print instead.') + note, ok && !note ? 'ok' : 'warn');
    } catch (e) {
      setStatus('packet-status', 'Could not build the PDF: ' + e.message, 'warn');
    }
  }

  function onPreview() {
    const box = $('#packet-preview');
    if (!box.hidden) { box.hidden = true; $('#btn-preview').textContent = 'Show preview'; return; }
    box.innerHTML = packetParts().map((p) => (p.type === 'letter' ? letterHTML(p.letter) : sheetHTML(p.sheet))).join('') +
      '<p class="no-print"><button type="button" class="btn btn-small btn-quiet" data-print="packet">Print this preview</button></p>';
    box.hidden = false;
    $('#btn-preview').textContent = 'Hide preview';
  }

  // ---------------- Official PDF filling ----------------
  let fillBytes = null, fillName = '', fillFields = [];
  let fillEdits = {}; // row index -> what the person typed or picked, kept when the form choice changes

  function readFile(file) {
    if (file.arrayBuffer) return file.arrayBuffer();
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsArrayBuffer(file);
    });
  }

  function guessForm(name) {
    const m = /ssa[-_ ]?(561|632|634)/i.exec(name || '');
    return m ? 'SSA-' + m[1] : '';
  }

  async function onPdfPicked(e) {
    const file = e.target.files && e.target.files[0];
    $('#fill-fields').innerHTML = '';
    if (!file) return;
    if (!PDFLib) { setStatus('fill-status', 'The PDF tool did not load.', 'warn'); return; }
    setStatus('fill-status', 'Reading ' + file.name + '...');
    try {
      fillBytes = new Uint8Array(await readFile(file));
      fillName = file.name.replace(/\.pdf$/i, '');
      const info = await BN.pdf.inspect(PDFLib, fillBytes);
      if (!info.ok) { setStatus('fill-status', info.message, 'warn'); return; }
      fillFields = info.fields.filter((f) => ['text', 'checkbox', 'radio', 'dropdown'].indexOf(f.type) !== -1);
      fillEdits = {};
      renderFillTable(guessForm(file.name));
      setStatus('fill-status', 'Found ' + fillFields.length + ' fillable fields' + (info.xfa ? ' (the XFA layer will be removed so standard viewers show your answers)' : '') + '. Check the suggestions below.', 'ok');
    } catch (err) {
      setStatus('fill-status', 'Could not read that PDF: ' + err.message, 'warn');
    }
  }

  /** Under a box with a character limit: how much fits, and a warning if the answer is longer. */
  function maxNote(max, len) {
    const over = len > max;
    return '<span class="fill-note' + (over ? ' warn' : '') + '" data-max-note="' + max + '">' +
      (over ? 'This box fits ' + max + ' characters. Your answer has ' + len + ', so only the first ' + max + ' will be printed. Shorten it, or write "see attached" and attach the answer sheet.'
        : 'This box fits ' + max + ' characters.') + '</span>';
  }

  function renderFillTable(formGuess) {
    const d = derived || derive();
    const kind = $('#fill-kind') ? $('#fill-kind').value : formGuess;
    const reasons = kind === 'SSA-632' ? state.drafts.fault || BN.formspec.draftFault(state)
      : kind === 'SSA-634' ? state.drafts.hardship || BN.formspec.draftHardship(state, d.budget)
        : state.drafts.reasons || BN.formspec.draftReasons(state);
    const sugg = BN.pdf.suggest(fillFields, { profile: state.profile, reasons, budget: state.budget });
    const opts = ['', 'SSA-561', 'SSA-632', 'SSA-634'].map((f) => '<option value="' + f + '"' + (f === kind ? ' selected' : '') + '>' + (f || 'Other form') + '</option>').join('');
    const rows = fillFields.map((f, i) => {
      const label = f.tooltip || BN.pdf.words(f.name) || f.name;
      const id = 'ff-' + i;
      const edited = Object.prototype.hasOwnProperty.call(fillEdits, i);
      if (BN.pdf.isNeverField(f)) {
        // No input box at all: this tool never writes an SSN, claim number or signature.
        return '<tr class="by-hand"><th scope="row">' + h(label) + '</th><td><span class="hint">Write this by hand on the printed form. This tool never fills it in.</span></td></tr>';
      }
      let control;
      if (f.type === 'checkbox') {
        const on = edited ? !!fillEdits[i] : !!f.value;
        control = '<input type="checkbox" id="' + id + '" data-field="' + i + '"' + (on ? ' checked' : '') + '>';
      } else if (f.type === 'radio' || f.type === 'dropdown') {
        const pick = edited ? fillEdits[i] : '';
        control = '<select id="' + id + '" data-field="' + i + '"><option value="">(leave)</option>' + (f.options || []).map((o) => '<option' + (String(o) === pick ? ' selected' : '') + '>' + h(o) + '</option>').join('') + '</select>';
      } else {
        const v = edited ? fillEdits[i] : sugg[f.name] !== undefined ? sugg[f.name] : (f.value || '');
        control = String(v).length > 60 || /reason|explain|remark/i.test(f.name + ' ' + f.tooltip)
          ? '<textarea id="' + id + '" rows="4" data-field="' + i + '">' + h(v) + '</textarea>'
          : '<input type="text" id="' + id + '" data-field="' + i + '" value="' + h(v) + '">';
        if (f.maxLength) control += maxNote(f.maxLength, String(v).length);
      }
      return '<tr' + (!edited && sugg[f.name] ? ' class="suggested"' : '') + '><th scope="row"><label for="' + id + '">' + h(label) + '</label></th><td>' + control + '</td></tr>';
    }).join('');
    $('#fill-fields').innerHTML =
      '<label class="field"><span class="label">Which form is this?</span><select id="fill-kind">' + opts + '</select></label>' +
      '<p class="hint">Rows we filled from your answers are highlighted. Edit anything. Blank rows are left as they are. Social Security numbers, claim numbers and signatures are never filled in: write those by hand.</p>' +
      '<div class="table-scroll"><table class="fill-table"><tbody>' + rows + '</tbody></table></div>' +
      '<div class="btn-row"><button type="button" class="btn" id="btn-fill">Download filled form</button></div>';
  }

  async function onFill() {
    const values = {};
    $$('#fill-fields [data-field]').forEach((el) => {
      const f = fillFields[+el.dataset.field];
      if (!f || BN.pdf.isNeverField(f)) return;
      if (el.type === 'checkbox') values[f.name] = el.checked;
      else if (el.value) values[f.name] = el.value;
    });
    try {
      const res = await BN.pdf.fill(PDFLib, fillBytes, values);
      const ok = download(res.bytes, fillName + '-filled.pdf', 'application/pdf');
      const labelOf = (name) => { const f = fillFields.find((x) => x.name === name); return (f && (f.tooltip || BN.pdf.words(f.name))) || name; };
      const cut = res.truncated || [];
      const note = pdfCharNote(Object.values(values).filter((v) => typeof v === 'string').join(' '), 'and write those by hand');
      setStatus('fill-status', (ok ? 'Downloaded. ' : 'Download blocked by the browser. ') + 'Filled ' + res.filled + ' field' + (res.filled === 1 ? '' : 's') +
        (res.errors.length ? '; ' + res.errors.length + ' could not be filled (fill those by hand)' : '') +
        (res.skipped && res.skipped.length ? '; left ' + res.skipped.length + ' ID-number or signature field' + (res.skipped.length > 1 ? 's' : '') + ' blank for you to write by hand' : '') +
        '. Print it, sign by hand, keep a copy.' +
        (cut.length ? ' Cut short to fit the box: ' + cut.map(labelOf).join('; ') + '. Check those on the printout and finish them by hand or on an attached sheet.' : '') +
        note, ok && !cut.length && !note ? 'ok' : 'warn');
    } catch (e) {
      setStatus('fill-status', 'Filling failed: ' + e.message + '. Use the answer sheet instead.', 'warn');
    }
  }

  // ---------------- CDR organizer ----------------
  const SINGULAR = { conditions: 'condition', providers: 'provider', medications: 'medicine', tests: 'test', services: 'service', work: 'job', education: 'school or training' };

  function cdrControl(listKey, i, col, val) {
    const name = listKey + '.' + i + '.' + col.key;
    const id = 'cdr-' + listKey + '-' + i + '-' + col.key;
    let control;
    const max = BN.cdr.maxFor(name);
    if (col.type === 'select') control = '<select id="' + id + '" data-row="' + h(name) + '">' + col.options.map((o) => '<option value="' + h(o) + '"' + (o === val ? ' selected' : '') + '>' + h(o || 'Choose') + '</option>').join('') + '</select>';
    else if (col.type === 'textarea') control = '<textarea id="' + id + '" rows="2" maxlength="' + max + '" data-row="' + h(name) + '">' + h(val) + '</textarea><span class="char-count" aria-live="polite" hidden></span>';
    else if (col.type === 'date') control = '<input id="' + id + '" type="date" min="1900-01-01" max="2199-12-31" data-row="' + h(name) + '" value="' + h(val) + '" autocomplete="off">';
    else control = '<input id="' + id + '" type="text" maxlength="' + max + '" data-row="' + h(name) + '" value="' + h(val) + '" autocomplete="off">';
    return '<label class="field' + (col.type === 'textarea' ? ' span-2' : '') + '" for="' + id + '"><span class="label">' + h(col.label) + '</span>' + control + '</label>';
  }

  function renderCdrList(listKey) {
    const def = BN.cdr.LISTS[listKey];
    const rows = cdr[listKey];
    const box = $('[data-list="' + listKey + '"]');
    box.innerHTML = '<legend>' + h(def.title) + ' <span class="count">' + rows.length + '</span></legend>' +
      '<p class="hint">' + h(def.hint) + '</p>' +
      rows.map((r, i) => '<div class="row-card"><div class="grid-2">' + def.columns.map((c) => cdrControl(listKey, i, c, r[c.key] || '')).join('') +
        '</div><button type="button" class="btn btn-small btn-quiet danger" data-remove="' + listKey + '" data-index="' + i + '">Remove</button></div>').join('') +
      (rows.length >= BN.cdr.LIMITS.items
        ? '<p class="hint">This list holds up to ' + BN.cdr.LIMITS.items + ' entries. Remove old ones you no longer need, or keep a second log in a backup file.</p>'
        : '<button type="button" class="btn btn-small" data-add="' + listKey + '">Add ' + h(SINGULAR[listKey]) + '</button>');
  }

  /** Show "N of MAX characters" once a box is near its limit; the browser stops typing at the limit. */
  function updateCount(el) {
    const box = el && el.parentNode && el.parentNode.querySelector('.char-count');
    if (!box || !el.maxLength || el.maxLength < 0) return;
    const n = el.value.length, max = el.maxLength;
    box.hidden = n < max * 0.8;
    if (!box.hidden) box.textContent = n.toLocaleString('en-US') + ' of ' + max.toLocaleString('en-US') + ' characters. The box stops at ' + max.toLocaleString('en-US') + '; start a new entry or use Remarks for more.';
  }

  function renderCdrAll() {
    $('#cdr-lists').innerHTML = Object.keys(BN.cdr.LISTS).map((k) => '<fieldset class="card" data-list="' + k + '"></fieldset>').join('');
    for (const k of Object.keys(BN.cdr.LISTS)) renderCdrList(k);
    $$('[data-cdr]').forEach((el) => {
      if (el.type !== 'date') {
        el.maxLength = BN.cdr.maxFor(el.dataset.cdr);
        if (el.tagName === 'TEXTAREA' && !(el.nextElementSibling && el.nextElementSibling.classList.contains('char-count'))) {
          el.insertAdjacentHTML('afterend', '<span class="char-count" aria-live="polite" hidden></span>');
        }
      }
      writeValue(el, getPath(cdr, el.dataset.cdr));
    });
    $$('#cdr-editor textarea').forEach(updateCount);
    renderCdrSide();
  }

  function renderCdrSide() {
    const gaps = BN.cdr.gaps(cdr);
    $('#cdr-gaps').innerHTML = '<h2>Still missing</h2>' + (gaps.length
      ? '<ul class="gaps">' + gaps.map((g) => '<li>' + h(g) + '</li>').join('') + '</ul>'
      : '<p class="ok-text">Nothing obvious is missing. Print it and keep it with your papers.</p>');
    const ev = BN.cdr.timeline(cdr);
    const t = today();
    $('#cdr-timeline').innerHTML = ev.length ? ev.map((e) => '<li class="ev-' + h(e.type) + (e.date > t ? ' future' : '') + '"><span class="ev-date">' + h(D.formatShort(e.date)) + '</span> ' + h(e.text) + '</li>').join('')
      : '<li class="muted">Dates you add appear here in order.</li>';
  }

  function onCdrInput(e) {
    const el = e.target;
    if (el.tagName === 'TEXTAREA') updateCount(el);
    if (el.dataset.cdr) setPath(cdr, el.dataset.cdr, el.value);
    else if (el.dataset.row) {
      const [list, idx, key] = el.dataset.row.split('.');
      if (cdr[list] && cdr[list][+idx]) cdr[list][+idx][key] = el.value;
      if (e.type === 'change' || key === 'name') {
        const legend = $('[data-list="' + list + '"] .count');
        if (legend) legend.textContent = cdr[list].length;
      }
    } else return;
    saveSoon();
    renderCdrSide();
  }

  function onCdrClick(e) {
    const add = e.target.closest('[data-add]');
    const rem = e.target.closest('[data-remove]');
    if (add) {
      const k = add.dataset.add;
      if (cdr[k].length >= BN.cdr.LIMITS.items) { renderCdrList(k); return; }
      const row = {};
      for (const c of BN.cdr.LISTS[k].columns) row[c.key] = '';
      cdr[k].push(row);
      renderCdrList(k);
      const inputs = $$('[data-list="' + k + '"] .row-card');
      const last = inputs[inputs.length - 1];
      const first = last && last.querySelector('input, select, textarea');
      if (first) first.focus();
      saveSoon(); renderCdrSide();
    } else if (rem) {
      const k = rem.dataset.remove;
      cdr[k].splice(+rem.dataset.index, 1);
      renderCdrList(k);
      saveSoon(); renderCdrSide();
    }
  }

  function cdrSheet() {
    return BN.pdf.cdrSheet(BN.cdr.sections(cdr), { today: D.formatShort(today()) });
  }

  async function onCdrPdf() {
    if (!PDFLib) { setStatus('cdr-status', 'The PDF tool did not load. Use Print instead.', 'warn'); return; }
    try {
      const sheet = cdrSheet();
      const bytes = await BN.pdf.buildPacket(PDFLib, [{ type: 'sheet', sheet }], { large: prefs.size === 'large', title: 'Disability review worksheet', footer: 'Prepared with Benefit Notice on ' + D.formatShort(today()) });
      window.__lastCdrBytes = bytes.length;
      const ok = download(bytes, 'disability-review-worksheet-' + today() + '.pdf', 'application/pdf');
      const note = pdfCharNote(JSON.stringify(sheet), 'or use the Print button, which prints from the browser and keeps them');
      setStatus('cdr-status', (ok ? 'Worksheet downloaded.' : 'Your browser blocked the download. Use Print instead.') + note, ok && !note ? 'ok' : 'warn');
    } catch (e) {
      setStatus('cdr-status', 'Could not build the PDF: ' + e.message, 'warn');
    }
  }

  function onCdrExport() {
    const ok = download(BN.cdr.exportJSON(cdr, today()), 'disability-review-log-' + today() + '.json', 'application/json');
    setStatus('cdr-status', ok ? 'Backup saved. Keep it somewhere safe; it contains health information.' : 'Your browser blocked the download.', ok ? 'ok' : 'warn');
  }

  async function onCdrImport(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = file.text ? await file.text() : await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => reject(r.error);
        r.readAsText(file);
      });
      const report = {};
      cdr = BN.cdr.importJSON(text, report);
      renderCdrAll(); saveSoon();
      const cutNote = trimNote(report);
      setStatus('cdr-status', 'Backup opened.' + cutNote, cutNote ? 'warn' : 'ok');
    } catch (err) {
      setStatus('cdr-status', err.message, 'warn');
    }
    e.target.value = '';
  }

  /** Text for a normalize() report, or '' when nothing was cut. */
  function trimNote(report) {
    const parts = [];
    if (report.truncated) parts.push(report.truncated + ' box' + (report.truncated > 1 ? 'es were' : ' was') + ' longer than this page keeps (' +
      BN.cdr.LIMITS.textarea.toLocaleString('en-US') + ' characters for most text boxes, ' + BN.cdr.LIMITS.long.toLocaleString('en-US') + ' for daily activities and remarks) and ' + (report.truncated > 1 ? 'were' : 'was') + ' cut');
    if (report.droppedRows) parts.push(report.droppedRows + ' entr' + (report.droppedRows > 1 ? 'ies' : 'y') + ' past the ' + BN.cdr.LIMITS.items + '-entry limit of a list ' + (report.droppedRows > 1 ? 'were' : 'was') + ' left out');
    return parts.length ? ' Warning: ' + parts.join('; ') + '. Keep the original file.' : '';
  }

  /** Two-click confirm without native dialogs. */
  function armed(btn, label, action) {
    if (btn.dataset.armed === '1') {
      btn.dataset.armed = '0'; btn.textContent = btn.dataset.label; action();
      return;
    }
    btn.dataset.label = btn.textContent;
    btn.dataset.armed = '1';
    btn.textContent = label;
    setTimeout(() => { if (btn.dataset.armed === '1') { btn.dataset.armed = '0'; btn.textContent = btn.dataset.label; } }, 5000);
  }

  /** Hide everything on screen that came from the old answers (preview, fill table, messages). */
  function clearScreens(alsoCdrStatus) {
    const box = $('#packet-preview');
    box.hidden = true; box.innerHTML = '';
    $('#btn-preview').textContent = 'Show preview';
    $('#fill-fields').innerHTML = '';
    fillBytes = null; fillName = ''; fillFields = []; fillEdits = {};
    try { $('#pdf-file').value = ''; } catch (e) { /* some browsers refuse; harmless */ }
    setStatus('packet-status', ''); setStatus('fill-status', '');
    if (alsoCdrStatus) setStatus('cdr-status', '');
    const area = $('#print-area');
    if (area) area.innerHTML = '';
  }

  // ---------------- Print ----------------
  function doPrint(what) {
    let area = $('#print-area');
    if (!area) { area = document.createElement('div'); area.id = 'print-area'; document.body.appendChild(area); }
    if (what === 'review') area.innerHTML = sheetHTML(cdrSheet());
    else if (what === 'packet') area.innerHTML = $('#packet-preview').innerHTML;
    else area.innerHTML = '';
    document.body.dataset.print = what;
    const done = () => { delete document.body.dataset.print; area.innerHTML = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    try { window.print(); } catch (e) { /* ignore */ }
    setTimeout(done, 1000);
  }

  // ---------------- Calendar ----------------
  /** Dates worth putting in a calendar: not the assumed arrival date, and not dates already past. */
  function upcomingItems(d) {
    return d && d.deadlines ? d.deadlines.items.filter((i) => i.id !== 'received' && i.daysLeft >= 0) : [];
  }

  function onIcs() {
    const d = derived || derive();
    const events = upcomingItems(d).map((i) => ({
      date: i.target,
      title: 'SSA overpayment: ' + i.title,
      description: i.detail + ' Not legal advice. Your letter controls.',
    }));
    const now = new Date();
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    download(BN.ics.build(events, stamp), 'overpayment-dates.ics', 'text/calendar');
  }

  // ---------------- Tabs and prefs ----------------
  function selectTab(name, focus) {
    if (['letter', 'forms', 'review'].indexOf(name) === -1) name = 'letter';
    $$('[role="tab"]').forEach((t) => {
      const on = t.dataset.tab === name;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    $$('[role="tabpanel"]').forEach((p) => { p.hidden = p.id !== 'panel-' + name; });
    prefs.tab = name; savePrefs();
    try { history.replaceState(null, '', '#' + name); } catch (e) { /* file:// or sandbox */ }
    if (name === 'forms') {
      try { fillEmptyDrafts(false); presetPacket(derived || derive()); } catch (e) { showRenderError('letter', e); }
    }
  }

  function applySize() {
    document.documentElement.dataset.size = prefs.size;
    const btn = $('#btn-size');
    btn.setAttribute('aria-pressed', prefs.size === 'large' ? 'true' : 'false');
    btn.textContent = prefs.size === 'large' ? 'Normal text' : 'Larger text';
  }

  function renderSources() {
    $('#rules-meta').textContent = 'Rules version ' + RULES.version + ', last checked ' + RULES.last_reviewed + '. ' +
      (RULES.reviewed_by.length ? 'Reviewed by: ' + RULES.reviewed_by.join(', ') + '.' : 'Not yet reviewed by a lawyer or legal aid advocate.');
    $('#cite-list').innerHTML = Object.values(RULES.citations).map((c) =>
      '<li><a href="' + h(c.url) + '" target="_blank" rel="noopener">' + h(c.label) + '</a>: ' + h(c.title) +
      ' <span class="muted small">' + (c.checked ? '(checked ' + h(c.checked) + ')' : '(not re-checked in this version)') + '</span>' +
      (c.note ? '<br><span class="muted small">' + h(c.note) + '</span>' : '') + '</li>').join('');
  }

  /** Shown instead of results if something in the saved or typed answers cannot be worked out.
   * The buttons keep working, so "Erase everything" and the samples are always a way out. */
  function showRenderError(where, e) {
    const box = $(where === 'review' ? '#cdr-gaps' : '#out-warnings');
    if (!box) return;
    box.innerHTML = '<div class="alert alert-warn">Something in your answers could not be worked out (' + h(e && e.message || e) +
      '). Check the dates you typed. If this keeps happening, use "Erase everything on this device" at the bottom of the page.</div>';
  }

  function renderAll() {
    try {
      derived = derive();
      renderLetter(derived);
      renderBudget(derived);
    } catch (e) {
      derived = null;
      showRenderError('letter', e);
    }
  }

  function safeRenderCdr() {
    try { renderCdrAll(); } catch (e) { showRenderError('review', e); }
  }

  // ---------------- Init ----------------
  function init() {
    buildControls();
    fillBound(document);
    applySize();
    renderSources();

    document.addEventListener('input', onBoundInput);
    document.addEventListener('change', onBoundInput);
    $('#cdr-editor').addEventListener('input', onCdrInput);
    $('#cdr-editor').addEventListener('change', onCdrInput);
    $('#cdr-editor').addEventListener('click', onCdrClick);

    $$('[role="tab"]').forEach((t) => t.addEventListener('click', () => selectTab(t.dataset.tab)));
    $('.tabs').addEventListener('keydown', (e) => {
      const tabs = $$('[role="tab"]');
      const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
      if (e.key === 'ArrowRight') { selectTab(tabs[(i + 1) % tabs.length].dataset.tab, true); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { selectTab(tabs[(i + tabs.length - 1) % tabs.length].dataset.tab, true); e.preventDefault(); }
    });
    document.addEventListener('click', (e) => {
      const go = e.target.closest('[data-goto]');
      if (go) { selectTab(go.dataset.goto); window.scrollTo(0, 0); }
      const pr = e.target.closest('[data-print]');
      if (pr) doPrint(pr.dataset.print);
      if (e.target.id === 'btn-fill') onFill();
    });
    document.addEventListener('change', (e) => { if (e.target.id === 'fill-kind') renderFillTable(e.target.value); });
    const onFillEdit = (e) => {
      const el = e.target;
      if (!el || !el.dataset || el.dataset.field === undefined || !el.closest('#fill-fields')) return;
      fillEdits[+el.dataset.field] = el.type === 'checkbox' ? el.checked : el.value;
      const noteEl = el.parentNode && el.parentNode.querySelector('[data-max-note]');
      if (noteEl) noteEl.outerHTML = maxNote(+noteEl.dataset.maxNote, el.value.length);
    };
    document.addEventListener('input', onFillEdit);
    document.addEventListener('change', onFillEdit);

    $('#btn-size').addEventListener('click', () => { prefs.size = prefs.size === 'large' ? 'normal' : 'large'; applySize(); savePrefs(); });
    $('#btn-sample-letter').addEventListener('click', () => {
      state = mergeState(defaultState(), BN.samples.letterState(today()));
      packetTouched = false;
      fillBound(document); renderAll(); saveSoon();
      const r = $('#results');
      if (window.matchMedia && window.matchMedia('(max-width: 999px)').matches && r.scrollIntoView) r.scrollIntoView({ behavior: 'smooth' });
    });
    $('#btn-reset-letter').addEventListener('click', (e) => armed(e.currentTarget, 'Click again to clear', () => {
      const keepCdr = cdr;
      state = defaultState(); cdr = keepCdr; packetTouched = false;
      clearScreens(false);
      fillBound(document); renderAll(); saveSoon();
    }));
    $('#btn-ics').addEventListener('click', onIcs);
    $('#btn-redraft').addEventListener('click', () => fillEmptyDrafts(true));
    $('#packet-choices').addEventListener('change', () => { packetTouched = true; });
    $('#btn-packet').addEventListener('click', onPacket);
    $('#btn-preview').addEventListener('click', onPreview);
    $('#pdf-file').addEventListener('change', onPdfPicked);

    $('#btn-sample-cdr').addEventListener('click', () => { cdr = BN.cdr.normalize(BN.samples.cdrState(today())); renderCdrAll(); saveSoon(); setStatus('cdr-status', 'Sample loaded. Everything here is made up.', 'ok'); });
    $('#btn-cdr-pdf').addEventListener('click', onCdrPdf);
    $('#btn-cdr-export').addEventListener('click', onCdrExport);
    $('#cdr-import').addEventListener('change', onCdrImport);
    $('#btn-cdr-clear').addEventListener('click', (e) => armed(e.currentTarget, 'Click again to clear the log', () => { cdr = BN.cdr.empty(); renderCdrAll(); saveSoon(); setStatus('cdr-status', 'Log cleared.'); }));
    $('#btn-clear-all').addEventListener('click', (e) => armed(e.currentTarget, 'Click again to erase everything', () => {
      clearTimeout(saveTimer);
      BN.store.clearAll();
      state = defaultState(); cdr = BN.cdr.empty(); packetTouched = false;
      clearScreens(true);
      fillBound(document); renderCdrAll(); renderAll();
      setStatus('cdr-status', 'Everything saved on this device was erased.', 'ok');
    }));

    window.addEventListener('beforeprint', () => { $$('#results details').forEach((el) => { el.open = true; }); });

    // Render only after every listener is attached, so bad saved data can never
    // leave the page without working buttons.
    safeRenderCdr();
    const loadNote = trimNote(cdrLoadReport);
    if (loadNote) setStatus('cdr-status', 'Your saved log was opened.' + loadNote.replace(' Keep the original file.', ' If you have a backup file, open it to check.'), 'warn');
    renderAll();
    const fromHash = (location.hash || '').replace('#', '');
    selectTab(['letter', 'forms', 'review'].indexOf(fromHash) !== -1 ? fromHash : prefs.tab);
    document.documentElement.classList.add('ready');
  }

  if (!BN || !RULES) {
    document.body.insertAdjacentHTML('afterbegin', '<p class="alert alert-warn">Some files did not load. Reload the page.</p>');
    return;
  }
  init();
})();
