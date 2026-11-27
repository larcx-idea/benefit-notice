/* Benefit Notice: notice decoder. Works out which program a letter is about and
 * computes the key dates from the cited rules file. Pure functions, no DOM. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dates.js'));
  else (root.BN = root.BN || {}).decoder = factory(root.BN.dates);
})(typeof self !== 'undefined' ? self : this, function (dates) {
  'use strict';

  /** Wording clues. Points push toward Title II (t2) or SSI (ssi). */
  const CLUES = [
    { key: 'ssi_name', label: '"Supplemental Security Income" or "SSI"', t2: 0, ssi: 4 },
    { key: 't2_name', label: '"Social Security benefits", "retirement", "survivors" or "disability insurance benefits"', t2: 3, ssi: 0 },
    { key: 'resources', label: '"resources", "countable income" or "living arrangements"', t2: 0, ssi: 2 },
    { key: 'planned_action', label: '"Notice of Planned Action"', t2: 0, ssi: 1 },
    { key: 'medicare', label: 'A "Medicare premium" taken out of the payment', t2: 2, ssi: 0 },
    { key: 'work_terms', label: '"trial work period", "substantial gainful activity" or "annual earnings test"', t2: 2, ssi: 0 },
  ];

  const PAYDAYS = {
    first: { label: 'On the 1st of the month', t2: 0, ssi: 2 },
    wednesday: { label: 'On a Wednesday (2nd, 3rd or 4th of the month)', t2: 2, ssi: 0 },
    third: { label: 'On the 3rd of the month', t2: 1, ssi: 0 },
    two: { label: 'Two payments a month (the 1st and another day)', t2: 2, ssi: 2 },
    unknown: { label: 'Not sure', t2: 0, ssi: 0 },
  };

  const SUFFIX = {
    yes: { label: 'Yes, it ends in a letter (like A, B, D, HA or C1)', t2: 2, ssi: 0 },
    no: { label: 'No, just the nine digits', t2: 0, ssi: 1 },
    unknown: { label: 'Not sure or not shown', t2: 0, ssi: 0 },
  };

  const PROGRAM_NAMES = {
    title2: 'Title II (Social Security retirement, survivors or disability insurance)',
    ssi: 'SSI (Supplemental Security Income, Title XVI)',
    both: 'Both programs (Title II and SSI)',
    unclear: 'Not clear yet',
  };

  function classifyProgram(answers) {
    const a = answers || {};
    if (a.programOverride === 'title2' || a.programOverride === 'ssi') {
      return { program: a.programOverride, confidence: 'stated', t2: 0, ssi: 0,
        clues: [{ text: 'You told us the program.', toward: a.programOverride }] };
    }
    let t2 = 0, ssi = 0;
    const clues = [];
    const words = Array.isArray(a.words) ? a.words : [];
    for (const c of CLUES) {
      if (!words.includes(c.key)) continue;
      t2 += c.t2; ssi += c.ssi;
      clues.push({ text: 'The letter says ' + c.label + '.', toward: c.t2 > c.ssi ? 'title2' : 'ssi' });
    }
    const pd = PAYDAYS[a.payday];
    if (pd && (pd.t2 || pd.ssi)) {
      t2 += pd.t2; ssi += pd.ssi;
      clues.push({ text: 'Payments arrive: ' + pd.label.charAt(0).toLowerCase() + pd.label.slice(1) + '.', toward: pd.t2 && pd.ssi ? 'both' : (pd.t2 ? 'title2' : 'ssi') });
    }
    const sx = SUFFIX[a.claimSuffix];
    if (sx && (sx.t2 || sx.ssi)) {
      t2 += sx.t2; ssi += sx.ssi;
      clues.push({ text: a.claimSuffix === 'yes'
        ? 'The claim number ends in a letter, which Title II uses.'
        : 'The claim number has no letter at the end.', toward: sx.t2 ? 'title2' : 'ssi' });
    }

    let program, confidence;
    if (t2 >= 3 && ssi >= 3) { program = 'both'; confidence = 'medium'; }
    else if (t2 > ssi && t2 >= 2) { program = 'title2'; confidence = (t2 >= 4 && ssi <= 1) ? 'high' : 'medium'; }
    else if (ssi > t2 && ssi >= 2) { program = 'ssi'; confidence = (ssi >= 4 && t2 <= 1) ? 'high' : 'medium'; }
    else { program = 'unclear'; confidence = 'low'; }
    return { program, confidence, t2, ssi, clues };
  }

  function cites(rule) { return (rule && rule.cite) ? rule.cite.slice() : []; }

  function statusFor(daysLeft, kind) {
    if (kind === 'info') return 'info';
    if (daysLeft < 0) return 'passed';
    if (daysLeft <= 7) return 'urgent';
    if (daysLeft <= 21) return 'soon';
    return 'ok';
  }

  function programItems(program, input, rules) {
    const D = input.noticeDate;
    const mail = rules.timing.mailing_presumption_days.value;
    const R = program === 'ssi' ? rules.ssi : rules.title2;
    const items = [];
    const recon = R.reconsideration_days.value;

    if (program === 'ssi' && input.reducesPayment !== 'no') {
      const n = R.continuation_days.value;
      items.push({
        id: 'continue', kind: 'action', program,
        title: 'Appeal by this date to keep your monthly SSI at the old amount',
        target: D ? dates.onOrBeforeBusinessDay(dates.addDays(D, n)) : null,
        legal: dates.addDays(D, mail + n),
        detail: (input.reducesPayment === 'yes' ? '' : 'Only matters if this letter also lowers or stops your monthly SSI. ') + R.continuation_days.text,
        cite: cites(R.continuation_days),
      });
    }

    if (program === 'ssi') {
      items.push({
        id: 'protect', kind: 'action', program,
        title: 'Respond by this date so automatic withholding does not start',
        target: dates.onOrBeforeBusinessDay(dates.addDays(D, R.respond_days.value)),
        legal: dates.addDays(D, R.respond_days.value),
        detail: 'Ask for reconsideration or waiver, or ask for a lower rate. ' + R.respond_days.text + ' ' + R.stop_on_request.text,
        cite: cites(R.respond_days).concat(cites(R.stop_on_request)),
      });
    } else {
      items.push({
        id: 'protect', kind: 'action', program,
        title: 'Ask for reconsideration or waiver by this date so nothing is withheld while SSA decides',
        target: dates.onOrBeforeBusinessDay(dates.addDays(D, R.protect_window_days.value)),
        legal: dates.addDays(D, R.protect_window_days.value),
        detail: R.protect_window_days.text + ' ' + R.recovery_start_days.text + ' ' + R.stop_on_request.text,
        cite: cites(R.protect_window_days).concat(cites(R.recovery_start_days), cites(R.stop_on_request)),
      });
    }

    items.push({
      id: 'appeal', kind: 'action', program, days: recon,
      title: 'Last day to ask for reconsideration (appeal) without explaining why you are late',
      target: dates.onOrBeforeBusinessDay(dates.addDays(D, recon)),
      legal: dates.addDays(D, mail + recon),
      detail: R.reconsideration_days.text + ' SSA presumes the letter reached you ' + mail +
        ' days after its date, so the legal deadline is usually ' + dates.formatShort(dates.addDays(D, mail + recon)) +
        '. Aim for the earlier date.',
      cite: cites(R.reconsideration_days).concat(cites(rules.timing.mailing_presumption_days)),
    });

    const rs = R.recovery_start_days.value;
    items.push({
      id: 'recovery', kind: 'info', program,
      title: 'Withholding could start around here if you do nothing',
      target: dates.addDays(D, rs), legal: dates.addDays(D, rs),
      detail: R.recovery_start_days.text,
      cite: cites(R.recovery_start_days),
    });
    return items;
  }

  /**
   * Compute the key dates for a notice.
   * input: { program, noticeDate, receivedDate?, reducesPayment: 'yes'|'no'|'unsure', amount? }
   */
  function computeDeadlines(input, rules, today) {
    const out = { program: input && input.program, items: [], notes: [], warnings: [] };
    if (!input || !dates.isValid(input.noticeDate)) {
      const typed = input && typeof input.noticeDate === 'string' && input.noticeDate.trim() !== '';
      out.warnings.push(typed
        ? { id: 'no_date', text: 'That letter date does not look right. Check the year (it should have four digits, like ' + new Date().getFullYear() + ').' }
        : { id: 'no_date', text: 'Enter the date printed on the letter to see your deadlines.' });
      return out;
    }
    const D = input.noticeDate;
    const now = dates.isValid(today) ? today : dates.todayISO();
    const programs = input.program === 'title2' ? ['title2']
      : input.program === 'ssi' ? ['ssi'] : ['title2', 'ssi'];

    const byId = new Map();
    for (const p of programs) {
      for (const it of programItems(p, input, rules)) {
        const prev = byId.get(it.id);
        if (!prev) { byId.set(it.id, it); continue; }
        // Two programs: keep the earlier (safer) date, remember both.
        const keep = dates.diffDays(it.target, prev.target) > 0 ? it : prev;
        const other = keep === it ? prev : it;
        keep.cite = Array.from(new Set(keep.cite.concat(other.cite)));
        keep.alsoProgram = other.program;
        keep.detail += ' (We show the earlier of the Title II and SSI dates because the program is ' +
          (input.program === 'both' ? 'both' : 'not clear yet') + '.)';
        byId.set(it.id, keep);
      }
    }

    const mail = rules.timing.mailing_presumption_days;
    out.items.push({
      id: 'received', kind: 'info', program: input.program,
      title: 'SSA assumes the letter reached you on',
      target: dates.addDays(D, mail.value), legal: dates.addDays(D, mail.value),
      detail: mail.text, cite: cites(mail),
    });
    const order = ['continue', 'protect', 'appeal', 'recovery'];
    for (const id of order) if (byId.has(id)) out.items.push(byId.get(id));
    for (const it of out.items) {
      it.cite = Array.from(new Set(it.cite));
      it.daysLeft = dates.diffDays(now, it.target);
      it.status = statusFor(it.daysLeft, it.kind);
    }
    out.items.sort((a, b) => dates.diffDays(b.target, a.target));

    // Notes that do not have a date.
    out.notes.push({ id: 'waiver_any_time', text: rules.waiver.any_time.text, cite: cites(rules.waiver.any_time) });
    if (typeof input.amount === 'number' && input.amount > 0 && input.amount <= rules.waiver.tolerance.value) {
      out.notes.push({ id: 'tolerance', text: rules.waiver.tolerance.text, cite: cites(rules.waiver.tolerance) });
    }
    out.notes.push({ id: 'nonwork', text: rules.timing.nonwork_day_extension.text, cite: cites(rules.timing.nonwork_day_extension) });

    if (dates.diffDays(now, D) > 0) {
      out.warnings.push({ id: 'future', text: 'The letter date is after today. Check that you typed the date printed on the letter.' });
    }
    if (dates.isValid(input.receivedDate)) {
      const late = dates.diffDays(dates.addDays(D, mail.value), input.receivedDate);
      if (late > 0) {
        out.warnings.push({ id: 'arrived_late', cite: cites(mail),
          text: 'The letter arrived ' + late + ' day' + (late === 1 ? '' : 's') + ' later than SSA assumes. Keep the envelope and write down the date it came. You can tell SSA it arrived late, which can push the legal deadlines back, but the dates here do not count on that.' });
      }
    }
    const appeal = out.items.find((i) => i.id === 'appeal');
    if (appeal && dates.diffDays(appeal.legal, now) > 0) {
      out.warnings.push({ id: 'late', text: 'The normal ' + appeal.days + '-day appeal period has passed. ' + rules.good_cause.text + ' A waiver has no deadline.', cite: cites(rules.good_cause) });
    }
    return out;
  }

  function defaultWithholding(program, noticeDate, rules) {
    if (program === 'ssi') {
      const r = rules.ssi.default_withholding;
      return { rate: r.rate, label: Math.round(r.rate * 100) + '% of your total monthly income (or your whole SSI payment if that is less)', basis: 'ssi', cite: cites(r) };
    }
    const dw = rules.title2.default_withholding;
    const d = dates.isValid(noticeDate) ? noticeDate : null;
    let hit = dw.periods[dw.periods.length - 1];
    if (d) {
      for (const p of dw.periods) {
        const afterFrom = !p.from || dates.diffDays(p.from, d) >= 0;
        const beforeTo = !p.to || dates.diffDays(d, p.to) >= 0;
        if (afterFrom && beforeTo) { hit = p; break; }
      }
    }
    return { rate: hit.rate, label: hit.label, basis: 'title2', cite: cites(dw) };
  }

  /**
   * Estimate monthly withholding and months to repay.
   * opts: { program, noticeDate, amount, monthlyBenefit, otherIncome, stated: 'full'|'half'|'ten'|'amount'|'unsure', statedAmount }
   */
  /** A positive dollar amount, capped so a typo like 1e308 cannot reach Infinity. */
  function amt(v) {
    const n = Number(v);
    return isFinite(n) && n > 0 ? Math.min(n, 1e9) : 0;
  }

  function estimateWithholding(opts, rules) {
    const benefit = amt(opts.monthlyBenefit);
    const amount = amt(opts.amount);
    const program = opts.program === 'ssi' ? 'ssi' : 'title2';
    let monthly = 0, source = 'stated', label = '';
    let exceedsBenefit = false;
    const rates = { full: 1, half: 0.5, ten: 0.1 };
    if (opts.stated === 'amount' && amt(opts.statedAmount) > 0) {
      monthly = amt(opts.statedAmount); label = 'the amount on your letter';
      // SSA cannot hold back more than the payment itself. A bigger number is
      // almost always a typo (or the total overpayment), so cap it and say so.
      if (benefit > 0 && monthly > benefit) { exceedsBenefit = true; monthly = benefit; label = 'your whole monthly payment (the amount you typed is more than the payment)'; }
    } else if (rates[opts.stated] !== undefined) {
      const rate = rates[opts.stated];
      if (program === 'ssi' && rate === 0.1) {
        monthly = Math.min(benefit, 0.1 * (benefit + amt(opts.otherIncome)));
      } else monthly = rate * benefit;
      label = Math.round(rate * 100) + '% (from your letter)';
    } else {
      const dw = defaultWithholding(program, opts.noticeDate, rules);
      source = 'default';
      label = dw.label + ' (usual default; check your letter)';
      monthly = program === 'ssi'
        ? Math.min(benefit, dw.rate * (benefit + amt(opts.otherIncome)))
        : dw.rate * benefit;
    }
    monthly = Math.round(monthly * 100) / 100;
    const months = monthly > 0 && amount > 0 ? Math.ceil(amount / monthly) : null;
    const leftEachMonth = benefit > 0 ? Math.max(0, Math.round((benefit - monthly) * 100) / 100) : null;
    return { monthly, months, label, source, leftEachMonth, exceedsBenefit };
  }

  return { CLUES, PAYDAYS, SUFFIX, PROGRAM_NAMES, classifyProgram, computeDeadlines, defaultWithholding, estimateWithholding };
});
