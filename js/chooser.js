/* Benefit Notice: response chooser. Turns the answers about a letter (and the
 * optional budget worksheet) into ranked options: reconsideration (SSA-561),
 * waiver (SSA-632), both, a lower recovery rate (SSA-634), or asking SSA to explain.
 * Pure functions, no DOM. Every number comes from the rules file. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.BN = root.BN || {}).chooser = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FIT_ORDER = { strong: 0, possible: 1, unlikely: 2 };
  const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const EQUITY_FLAGS = {
    official_info: 'I relied on wrong information from SSA or another official source',
    worse_position: 'I made money decisions because of these payments and am now worse off (a costlier lease, new debt, fewer work hours)',
    gave_up_right: 'I gave up something of value because of these payments (other help, a job, a benefit)',
    net_gross: 'I believed SSA counted my take-home pay, not gross pay, or excluded earlier earnings',
    death_familymax: 'The overpayment came from a death in the family or the family maximum',
    child_payee: 'I was overpaid as a child while someone else managed my benefits',
  };

  function money(n) {
    const v = Math.round(Number(n) || 0);
    return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US');
  }

  function cites() {
    const out = [];
    for (const r of arguments) if (r && r.cite) for (const c of r.cite) if (!out.includes(c)) out.push(c);
    return out;
  }

  function assessFault(a, rules) {
    const reasons = [];
    const amount = Number(a.amount) || 0;
    if (a.fraud) {
      return { view: 'fraud', reasons: ['The letter mentions fraud, false statements or "similar fault". ' + rules.waiver.fraud_dismissed.text], cite: cites(rules.waiver.fraud_dismissed) };
    }
    if (amount > 0 && amount <= rules.waiver.tolerance.value) {
      reasons.push('The overpayment is ' + money(amount) + ', which is $' + rules.waiver.tolerance.value.toLocaleString('en-US') +
        ' or less, so SSA presumes you were not at fault unless there is fraud or a duplicate check.');
      return { view: 'presumed_not', reasons, cite: cites(rules.waiver.tolerance) };
    }
    let score = 0;
    switch (a.reported) {
      case 'yes_proof': score -= 3; reasons.push('You reported the change and have proof. ' + rules.waiver.partial_period.text); break;
      case 'yes_noproof': score -= 2; reasons.push('You reported the change. Write down when, how and to whom. ' + rules.waiver.partial_period.text); break;
      case 'no': score += 2; reasons.push('The change was not reported. That is the most common reason SSA finds fault, so explain why (for example, you did not know it mattered, or illness got in the way).'); break;
      case 'na': score -= 1; reasons.push('There was nothing for you to report.'); break;
      default: break;
    }
    if (a.knew === 'yes') { score += 3; reasons.push('You knew at the time the payments were too high. SSA can treat accepting them as fault.'); }
    else if (a.knew === 'no') { score -= 1; reasons.push('You did not know the payments were too high.'); }
    if (a.ssaError) { score -= 2; reasons.push('SSA made a mistake or did not act on what you told it. ' + rules.waiver.ssa_error_not_enough.text); }
    if (a.limitations) { score -= 1; reasons.push('SSA must consider age, health, memory, education, disability and language when it decides fault.'); }
    if (a.cause === 'computation') { score -= 2; reasons.push('Overpayments from SSA\'s own calculation are often found not to be your fault.'); }
    const view = score <= -2 ? 'likely_not' : score >= 2 ? 'risk' : 'unclear';
    reasons.push(rules.waiver.fault_burden.text);
    return { view, score, reasons, cite: cites(rules.waiver.fault_burden, rules.waiver.partial_period, rules.waiver.ssa_error_not_enough) };
  }

  /** Second half of the waiver test: would repaying defeat the purpose, or be unfair? */
  function assessNeed(a, rules, budget) {
    const reasons = [];
    const amount = Number(a.amount) || 0;
    const equity = (a.equity || []).filter((k) => EQUITY_FLAGS[k]);
    if (amount > 0 && amount <= rules.waiver.tolerance.value && !a.fraud) {
      return { status: 'met', basis: 'tolerance', reasons: ['Small overpayment: no budget review or Form SSA-632 is needed.'], cite: cites(rules.waiver.tolerance) };
    }
    if (a.assistance) {
      return { status: 'met', basis: 'deemed_assistance', reasons: [rules.waiver.deemed_assistance.text], cite: cites(rules.waiver.deemed_assistance) };
    }
    if (budget && budget.complete) {
      if (budget.deemedFPL) {
        return { status: 'met', basis: 'deemed_fpl', reasons: ['Your household income is at or under ' + Math.round(rules.waiver.deemed_fpl_percent.value * 100) + '% of the poverty guideline (' +
          money(budget.fpl150) + ' a year for ' + budget.householdSize + ') and your resources are under the limit. ' + rules.waiver.deemed_fpl_percent.text], cite: cites(rules.waiver.deemed_fpl_percent) };
      }
      if (budget.dtpMet) {
        return { status: 'met', basis: 'defeat_purpose', reasons: ['Your income is not more than ' + money(rules.waiver.dtp_margin.value) +
          ' above your expenses, and your resources are under the limit. ' + rules.waiver.dtp_margin.text], cite: cites(rules.waiver.dtp_margin, rules.waiver.dtp_resources) };
      }
    }
    if (equity.length) {
      for (const k of equity) reasons.push(EQUITY_FLAGS[k] + '.');
      reasons.push('These can make recovery "against equity and good conscience". ' + rules.waiver.equity_examples.text);
      return { status: 'met', basis: 'equity', reasons, cite: cites(rules.waiver.equity_examples) };
    }
    if (budget && budget.complete && budget.incomeEntered) {
      if (budget.surplus > rules.waiver.dtp_margin.value) reasons.push('Your income is ' + money(budget.surplus) + ' a month above your expenses, more than the ' + money(rules.waiver.dtp_margin.value) + ' SSA allows.');
      if (!budget.resourcesOk) reasons.push('Your resources (' + money(budget.resources) + ') are over the ' + money(budget.resourceLimit) + ' limit for the waiver test.');
      return { status: 'weak', basis: 'budget', reasons, cite: cites(rules.waiver.dtp_margin, rules.waiver.dtp_resources) };
    }
    if (a.program === 'ssi' && a.stillReceiving === 'yes') {
      reasons.push('You still get SSI. Your own SSI counts as a needs-based benefit, so if that is right, tick "Someone in my household (including me) gets SSI..." in part D. SSA then treats repaying as defeating the purpose without a budget review.');
    }
    reasons.push(budget && budget.complete
      ? 'Add your household income to the budget worksheet to check whether you need it for living expenses.'
      : 'Fill in the budget worksheet to check whether you need your income for living expenses.');
    return { status: 'unknown', basis: null, reasons, cite: cites(rules.waiver.dtp_margin, rules.waiver.deemed_assistance) };
  }

  function repayPlan(amount, affordable, rules, program) {
    const rc = rules.rate_change;
    const min = rc.min_monthly.value;
    const n12 = rc.months_no_financials.value, n60 = rc.months_with_financials.value;
    const m12 = Math.max(min, Math.ceil(amount / n12));
    const m60 = Math.max(min, Math.ceil(amount / n60));
    let tier = null, text = '';
    if (affordable !== null && affordable !== undefined && isFinite(affordable)) {
      const pay = Math.max(min, Math.floor(affordable));
      if (pay >= m12) { tier = 'within12'; text = 'At ' + money(pay) + ' a month you would repay within ' + n12 + ' months. ' + rc.months_no_financials.text; }
      else if (pay >= m60) { tier = 'within60'; text = 'At ' + money(pay) + ' a month you would repay within ' + n60 + ' months. ' + rc.months_with_financials.text; }
      else {
        tier = 'beyond60';
        text = 'At ' + money(pay) + ' a month it would take ' + Math.ceil(amount / pay) + ' months. ' + rc.beyond_60_form.text +
          (program === 'ssi' ? '' : ' ' + rc.title2_beyond_60_guide.text);
      }
      return { m12, m60, n12, n60, pay, tier, text, months: Math.ceil(amount / pay) };
    }
    return { m12, m60, n12, n60, pay: null, tier, text: 'Repaying in ' + n12 + ' months means about ' + money(m12) + ' a month; in ' + n60 + ' months, about ' + money(m60) + ' a month. ' + rc.min_monthly.text, months: null };
  }

  /**
   * a: answers (a.campos: output of BN.campos.check, optional).
   * budget: output of BN.budget.compute (optional).
   * withholding: output of decoder.estimateWithholding (optional).
   */
  function recommend(a, rules, budget, withholding) {
    a = a || {};
    const program = a.program === 'ssi' ? 'ssi' : a.program === 'title2' ? 'title2' : a.program || 'unclear';
    const amount = Number(a.amount) || 0;
    const fault = assessFault(a, rules);
    const need = assessNeed(a, rules, budget);
    const cautions = [];
    const tolerance = amount > 0 && amount <= rules.waiver.tolerance.value && !a.fraud;
    const formLabel = program === 'ssi' ? 'Withholding from SSI' : 'Withholding';
    const tolMoney = money(rules.waiver.tolerance.value);

    if (a.fraud) cautions.push('Your letter mentions fraud or similar fault. Contact a legal aid office or a lawyer before you respond. Look up legal aid at lawhelp.org.');
    if (program === 'unclear') cautions.push('We could not tell the program from your answers. The dates use the stricter rule. Call SSA or look at the top of the letter to confirm.');

    // Reconsideration
    const recon = { id: 'recon', form: 'SSA-561', title: 'Dispute it: ask for reconsideration', why: [], how: [],
      cite: cites(rules.title2.reconsideration_days, rules.waiver.recon_first) };
    const reconDays = program === 'ssi' ? rules.ssi.reconsideration_days.value : rules.title2.reconsideration_days.value;
    if (a.agree === 'amount' || a.agree === 'not_overpaid') {
      recon.fit = 'strong';
      recon.why.push(a.agree === 'amount' ? 'You think the amount or the months are wrong.' : 'You think you were not overpaid at all.');
    } else if (a.agree === 'unsure') {
      recon.fit = 'possible';
      recon.why.push('You are not sure the overpayment is right. Ask SSA to explain it first, and file reconsideration before the deadline if the answer does not add up.');
    } else if (a.agree === 'agree') {
      recon.fit = 'unlikely';
      recon.why.push('You said the amount looks right, so there is nothing to dispute.');
    } else {
      // Not answered yet: never rule out the only option with a firm deadline.
      recon.fit = 'possible';
      recon.why.push('You have not said yet whether you agree with the amount. If anything in the letter looks wrong, this is the option with a firm deadline (' + reconDays + ' days), so do not let it pass while you decide.');
    }
    if (tolerance) recon.why.push(rules.waiver.recon_presumed_waiver.text);
    recon.how.push('Use Form SSA-561. Under "My reasons are", say exactly what is wrong (the months, the amount, or that you reported on time) and list what you are attaching.');
    if (program === 'ssi' || program === 'both') {
      recon.how.push(rules.ssi.reconsideration_methods.text);
      recon.cite = cites({ cite: recon.cite }, rules.ssi.reconsideration_methods, rules.ssi.reconsideration_days);
    }
    recon.how.push('Attach copies, never originals: pay stubs, bank statements, letters from SSA, and notes of calls (date, time, who you spoke to).');

    // Waiver
    const waiver = { id: 'waiver', form: tolerance ? null : 'SSA-632', why: [], how: [],
      title: tolerance ? 'Ask SSA to forgive it (simplified waiver for ' + tolMoney + ' or less)' : 'Ask SSA to forgive it: request a waiver',
      cite: cites(rules.waiver.standard, rules.waiver.any_time).concat(fault.cite, need.cite).filter((c, i, arr) => arr.indexOf(c) === i) };
    if (fault.view === 'fraud') waiver.fit = 'unlikely';
    else if (need.status === 'weak') waiver.fit = (fault.view === 'risk') ? 'unlikely' : 'possible';
    else if (need.status === 'met' && (fault.view === 'presumed_not' || fault.view === 'likely_not')) waiver.fit = 'strong';
    else waiver.fit = 'possible';
    waiver.why.push.apply(waiver.why, fault.reasons);
    waiver.why.push.apply(waiver.why, need.reasons);
    if (tolerance) {
      waiver.how.push('Call SSA or write a short letter saying you ask for a waiver of the overpayment because you were not at fault. Form SSA-632 is not required for an original overpayment of ' + tolMoney + ' or less.');
    } else {
      waiver.how.push('Use Form SSA-632. Explain in your own words why it was not your fault, then fill in the household, income, expense and asset pages.');
      if (need.basis === 'deemed_assistance') waiver.how.push('Include proof of the needs-based benefit (an award letter or SNAP notice less than a year old).');
    }
    waiver.how.push(rules.waiver.any_time.text);
    waiver.how.push('If SSA cannot approve it from the paperwork, it must offer a file review and a personal conference (in person, by phone or video) before denying it.');

    // Campos v. Kijakazi settlement (output of BN.campos.check). It adds what to
    // check and say, and never changes the ranking: SSA decides who is covered.
    const cp = a.campos && rules.campos ? a.campos : null;
    if (cp && cp.kind === 'ssi_waiver') {
      waiver.how.push('Also ask SSA whether the Campos settlement already waived some of these months (see the Campos note above). Months that qualify are waived without any request from you. ' +
        rules.campos.argue_campos.text + ' Keep to the dates in your key dates while you ask.');
      waiver.cite = cites({ cite: waiver.cite }, rules.campos.waiver_window, rules.campos.waiver_exclusions, rules.campos.argue_campos);
    }
    if (cp && cp.covid) {
      const since = /^(\d{4})-(\d{2})$/.exec(rules.campos.covid_fault.from || '');
      const sinceText = since ? ' since ' + MONTH_NAMES[+since[2] - 1] + ' ' + since[1] : '';
      waiver.how.push('In "why it was not my fault", describe any COVID-19 circumstances that kept you from contacting SSA, such as offices being closed, your own COVID-19 illness, or caring for family under stay-at-home or school-at-home orders. SSA\'s instructions say staff must consider them for overpayments' + sinceText + '.');
      waiver.cite = cites({ cite: waiver.cite }, rules.campos.covid_fault);
    }

    // Rate change / installments
    const affordable = budget && budget.complete ? budget.suggestedPayment : null;
    const plan = repayPlan(amount || 0, affordable, rules, program);
    const notReceiving = a.stillReceiving === 'no';
    const rate = { id: 'rate', form: 'SSA-634', why: [], how: [], plan,
      title: notReceiving ? 'Repay slowly: ask for an installment plan' : 'Repay at a lower monthly amount',
      cite: cites(rules.rate_change.min_monthly, rules.rate_change.months_no_financials, rules.rate_change.months_with_financials, rules.rate_change.beyond_60_form) };
    if (a.fraud) { rate.fit = 'unlikely'; rate.why.push(rules.rate_change.fraud.text); }
    else if (a.canAfford === 'no') { rate.fit = 'strong'; rate.why.push('You said you cannot afford the planned withholding.'); }
    else if (a.canAfford === 'unsure') { rate.fit = 'possible'; rate.why.push('Check the budget worksheet to see what you can afford each month.'); }
    else if (a.canAfford === 'yes') { rate.fit = 'unlikely'; rate.why.push('You said you can afford the planned withholding.'); }
    else { rate.fit = 'possible'; rate.why.push('You have not said yet whether you can afford the planned withholding. If you cannot, this option lowers the monthly amount.'); }
    if (withholding && withholding.monthly > 0) {
      rate.why.push(formLabel + ' at ' + withholding.label + ' is about ' + money(withholding.monthly) + ' a month' +
        (withholding.months ? ', for about ' + withholding.months + ' months' : '') +
        (withholding.leftEachMonth !== null ? ', leaving about ' + money(withholding.leftEachMonth) + ' of your payment.' : '.'));
    }
    if (notReceiving) rate.why.push(rules.rate_change.not_receiving.text);
    rate.how.push(plan.text);
    rate.how.push('Ask by phone or in writing. You can ask for a lower rate at the same time as a waiver or reconsideration, as a back-up.');

    // Ask for an explanation: free, always available.
    const explain = { id: 'explain', form: null, title: 'Ask SSA to explain how it got this number', why: [], how: [],
      fit: (a.agree === 'unsure' || a.cause === 'unknown') ? 'strong' : 'possible',
      cite: cites(rules.causes.unknown, rules.title2.stop_on_request) };
    explain.why.push('You are entitled to know how and when the overpayment happened and how the amount was figured.');
    if (program === 'title2') explain.why.push('For Title II, asking for an explanation also pauses recovery until you decide what to do.');
    else if (program !== 'ssi') explain.why.push('If the letter is about Title II, asking for an explanation also pauses recovery. For SSI it does not, so do not count on it until you know the program.');
    explain.how.push('Call SSA or write: "Please send me a month-by-month explanation of the overpayment in your letter dated [date]." Keep a copy.');

    const options = [recon, waiver, rate, explain];

    // "File both": dispute the amount AND ask for waiver of whatever is left.
    // Only once the person has said they disagree or cannot tell, so its reasons are true.
    const disputes = a.agree === 'amount' || a.agree === 'not_overpaid';
    if ((disputes || a.agree === 'unsure') && recon.fit !== 'unlikely' && waiver.fit !== 'unlikely') {
      options.unshift({ id: 'both', form: tolerance ? 'SSA-561' : 'SSA-561 + SSA-632', title: 'Do both: dispute the amount and ask for a waiver',
        fit: recon.fit === 'strong' && waiver.fit !== 'unlikely' ? 'strong' : 'possible',
        why: [(disputes ? 'You disagree with the overpayment' : 'You are not sure the overpayment is right') +
          (waiver.fit === 'strong' ? ', and you also have a case that repaying would be a hardship or unfair.' : ', and you may also qualify for a waiver of whatever is left.'),
          rules.waiver.recon_first.text],
        how: tolerance
          ? ['Send Form SSA-561. For ' + tolMoney + ' or less SSA treats it as a waiver request too. Say both in the letter to be safe.']
          : ['Send Form SSA-561 and Form SSA-632 together, with a short cover letter that says you are asking for both.'],
        cite: cites(rules.waiver.recon_first, rules.waiver.recon_presumed_waiver) });
    }

    if (tolerance) cautions.push(rules.waiver.tolerance_household.text);

    options.sort((x, y) => FIT_ORDER[x.fit] - FIT_ORDER[y.fit]);
    const top = options[0];
    const topName = top.title.charAt(0).toLowerCase() + top.title.slice(1) + (top.form ? ' (' + top.form + ').' : '.');
    const agreeAnswered = ['agree', 'amount', 'not_overpaid', 'unsure'].indexOf(a.agree) !== -1;
    let summary;
    if (!agreeAnswered) {
      summary = 'Answer "Do you agree you were overpaid this amount?" in part C so the options can be ranked. Until then nothing is ruled out. ' +
        'Reconsideration (SSA-561) is the only option with a firm deadline: ' + reconDays + ' days, counted as shown in your key dates.';
    } else if (top.fit === 'unlikely') {
      summary = 'None of the usual options fits well from your answers. Asking SSA for an explanation costs nothing.';
    } else if (top.fit === 'strong') {
      summary = 'Best fit from your answers: ' + topName;
    } else {
      summary = 'Worth considering first: ' + topName + ' Answer more of the questions to sharpen this.';
    }
    return { program, fault, need, options, top: top.id, summary, cautions, plan, agreeAnswered };
  }

  return { EQUITY_FLAGS, assessFault, assessNeed, repayPlan, recommend };
});
