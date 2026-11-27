/* Benefit Notice: content for the answer sheets and cover letter. Builds plain
 * data (headings, label/value rows, paragraphs) that pdf.js and the print view
 * both render. Pure functions, no DOM, no PDF library. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dates.js'), require('./budget.js'), require('./chooser.js'));
  else (root.BN = root.BN || {}).formspec = factory(root.BN.dates, root.BN.budget, root.BN.chooser);
})(typeof self !== 'undefined' ? self : this, function (dates, budgetLib, chooserLib) {
  'use strict';

  const BY_HAND = '(write by hand on the form)';

  function money(n) {
    const v = Number(n) || 0;
    const a = Math.abs(v);
    return (v < 0 ? '-$' : '$') + a.toLocaleString('en-US', { minimumFractionDigits: a % 1 ? 2 : 0, maximumFractionDigits: 2 });
  }

  function dateText(iso) { return dates.isValid(iso) ? dates.formatShort(iso) : ''; }

  function who(state) {
    const p = state.profile || {};
    return p.beneficiary || p.name || '';
  }

  function letterRef(state) {
    const l = state.letter || {};
    const parts = [];
    if (dates.isValid(l.noticeDate)) parts.push('notice dated ' + dateText(l.noticeDate));
    if (Number(l.amount) > 0) parts.push('for ' + money(l.amount));
    if (l.periodFrom || l.periodTo) parts.push('covering ' + [l.periodFrom, l.periodTo].filter(Boolean).join(' to '));
    return parts.length ? 'the overpayment ' + parts.join(', ') : 'the overpayment notice';
  }

  /** First draft of "My reasons are" for SSA-561, from the decoder answers. */
  function draftReasons(state) {
    const l = state.letter || {};
    const out = [];
    if (l.agree === 'not_overpaid') out.push('I do not agree that I was overpaid in ' + letterRef(state) + '.');
    else if (l.agree === 'amount') out.push('I do not agree with the amount or the months of ' + letterRef(state) + '.');
    else out.push('I ask for reconsideration of ' + letterRef(state) + '.');
    if (l.reported === 'yes_proof' || l.reported === 'yes_noproof') {
      out.push('I reported the change to SSA' + (l.reportedWhen ? ' on or about ' + l.reportedWhen : '') + (l.reported === 'yes_proof' ? ', and I am enclosing proof.' : '.'));
    }
    if (l.ssaError) out.push('SSA made a mistake or did not act on information I gave.');
    out.push('Please send me a month-by-month explanation of how the overpayment was figured.');
    return out.join(' ');
  }

  /** First draft of the "why I was not at fault" answer for SSA-632. */
  function draftFault(state) {
    const l = state.letter || {};
    const out = [];
    if (l.reported === 'yes_proof' || l.reported === 'yes_noproof') out.push('I told SSA about the change' + (l.reportedWhen ? ' on or about ' + l.reportedWhen : '') + '.');
    else if (l.reported === 'na') out.push('There was nothing for me to report.');
    else if (l.reported === 'no') out.push('I did not know I needed to report this change.');
    if (l.knew === 'no') out.push('I did not know I was being paid too much. I thought the payments were correct.');
    if (l.ssaError) out.push('SSA made the mistake or did not act on what I reported.');
    if (l.limitations) out.push('My health, age, memory or language made it hard to understand or keep up with SSA\'s rules.');
    const flags = (l.equity || []).map((k) => chooserLib.EQUITY_FLAGS[k]).filter(Boolean);
    for (const f of flags) out.push(f + '.');
    if (!out.length) out.push('I was not at fault in causing this overpayment.');
    return out.join(' ');
  }

  function draftHardship(state, b) {
    const l = state.letter || {};
    const out = [];
    if (l.assistance) out.push('I or someone in my household get a needs-based benefit (for example SSI, SNAP, TANF, a needs-based VA pension or Extra Help). Proof is enclosed.');
    if (b && b.complete) {
      out.push('My household income is about ' + money(b.income) + ' a month and our necessary expenses are about ' + money(b.expenses) + ' a month.');
      if (b.surplus <= 0) out.push('We do not have money left over after basic expenses.');
      else out.push('That leaves about ' + money(b.surplus) + ' a month.');
    }
    out.push('I need my income to pay for food, housing, utilities and medical care. Repaying would cause me hardship.');
    return out.join(' ');
  }

  function rowsFor(lines, obj) {
    return lines.map((ln) => [ln.label, Number(budgetLib.num(obj && obj[ln.key])) ? money(budgetLib.num(obj[ln.key])) : '$0']);
  }

  function header(state) {
    const p = state.profile || {};
    return {
      heading: 'About the overpaid person',
      rows: [
        ['Name', who(state)],
        ['Social Security number', BY_HAND],
        ['Claim number (from the letter)', BY_HAND],
        ['Filled in by (if a helper)', p.beneficiary && p.name && p.name !== p.beneficiary ? p.name : ''],
        ['Mailing address', [p.address1, p.address2].filter(Boolean).join(', ')],
        ['Phone', p.phone || ''],
        ['Letter', letterRef(state)],
      ],
    };
  }

  function financeSections(state, b) {
    const bud = state.budget || {};
    return [
      { heading: 'Household', rows: [
        ['People in your household', String(b.householdSize)],
        ['You or anyone in your household gets SSI, SNAP, TANF, needs-based VA pension or Extra Help?', state.letter && state.letter.assistance ? 'Yes (attach proof)' : ''],
      ] },
      { heading: 'Assets (what you have now)', rows: rowsFor(budgetLib.RESOURCE_LINES, bud.resources).concat([['Total', money(b.resources)]]) },
      { heading: 'Monthly household income', rows: rowsFor(budgetLib.INCOME_LINES, bud.income).concat([['Total', money(b.income)]]) },
      { heading: 'Monthly household expenses', rows: rowsFor(budgetLib.EXPENSE_LINES, bud.expenses).concat([
        ['One-time or yearly costs, spread over 12 months', money(b.oneTimeMonthly)],
        ['Total', money(b.expenses)],
      ]) },
      { heading: 'Income minus expenses', rows: [['Each month', money(b.surplus)]] },
    ];
  }

  /** Answer sheet content for a form id ('SSA-561' | 'SSA-632' | 'SSA-634'). */
  function answerSheet(formId, state, rules) {
    const b = budgetLib.compute(state.budget || {}, rules);
    const drafts = state.drafts || {};
    const l = state.letter || {};
    const form = rules.forms[formId];
    const sheet = {
      formId,
      title: 'Answer sheet for Form ' + formId + ': ' + form.title,
      intro: 'This is not an SSA form. Copy these answers onto the official ' + formId +
        ', or attach this sheet and write "see attached answer sheet" in the boxes. Sign and date the official form by hand. Keep a copy of everything you send.',
      sections: [header(state)],
    };
    if (formId === 'SSA-561') {
      sheet.sections.push({ heading: 'I do not agree with the determination and request reconsideration. My reasons are:', paragraphs: [drafts.reasons || draftReasons(state)] });
      if (state.program === 'ssi' || state.program === 'both') {
        sheet.sections.push({ heading: 'SSI only: how you want the reconsideration (check one box on the form)', rows: [
          ['Case review', 'SSA reviews the file and anything you send'],
          ['Informal conference', 'You talk to the decision maker and can bring witnesses'],
          ['Formal conference', 'Adds subpoenas and questioning of witnesses'],
        ] });
      }
      sheet.sections.push({ heading: 'Enclosures to list', paragraphs: ['Copy of the overpayment notice; proof you reported the change; pay stubs or bank statements for the months in question; any SSA letters or receipts.'] });
    } else if (formId === 'SSA-632') {
      sheet.sections.push({ heading: 'Why you should not have to repay (not at fault)', paragraphs: [drafts.fault || draftFault(state)] });
      sheet.sections.push({ heading: 'Questions about reporting', rows: [
        ['Did you report the change to SSA?', { yes_proof: 'Yes (proof enclosed)', yes_noproof: 'Yes', no: 'No', na: 'Nothing to report', unsure: 'Not sure' }[l.reported] || ''],
        ['When and how did you report it?', l.reportedWhen || ''],
        ['Did you know the payments were too high?', { yes: 'Yes', no: 'No', unsure: 'Not sure' }[l.knew] || ''],
      ] });
      sheet.sections.push({ heading: 'Why repaying would be a hardship or unfair', paragraphs: [drafts.hardship || draftHardship(state, b)] });
      sheet.sections.push.apply(sheet.sections, financeSections(state, b));
    } else if (formId === 'SSA-634') {
      const plan = chooserLib.repayPlan(Number(l.amount) || 0, b.complete ? b.suggestedPayment : null, rules, state.program);
      sheet.sections.push({ heading: 'Amount you can pay each month', rows: [
        ['I can pay', b.complete ? money(b.suggestedPayment) + ' a month' : '$______ a month'],
        ['To repay in ' + plan.n12 + ' months', money(plan.m12) + ' a month'],
        ['To repay in ' + plan.n60 + ' months', money(plan.m60) + ' a month'],
      ] });
      sheet.sections.push.apply(sheet.sections, financeSections(state, b));
      if (b.complete && b.surplus < 0) {
        sheet.sections.push({ heading: 'Your expenses are more than your income. Explain how you pay your bills:', paragraphs: [drafts.hardship || 'Explain here, for example: family helps with groceries, bills paid late, borrowing.'] });
      }
    }
    sheet.sections.push({ heading: 'Signature', rows: [['Sign and date the official form by hand', '']] });
    return sheet;
  }

  /** Cover letter text, one entry per paragraph. */
  function coverLetter(state, rules, choices, today) {
    const p = state.profile || {};
    const l = state.letter || {};
    const c = choices || {};
    const paras = [];
    paras.push(dates.isValid(today) ? dates.formatLong(today) : '');
    paras.push('Social Security Administration\n(Use the return address on your letter, or your local office.)');
    paras.push('Re: ' + letterRef(state) + '\nBeneficiary: ' + (who(state) || '__________') + '\nClaim number: ____________ (write by hand)');
    paras.push('To whom it may concern:');
    const asks = [];
    if (c.recon) asks.push('I request reconsideration of this overpayment (Form SSA-561 enclosed).');
    if (c.waiver) {
      const small = Number(l.amount) > 0 && Number(l.amount) <= rules.waiver.tolerance.value;
      asks.push(small
        ? 'I request a waiver of recovery. The original overpayment is ' + money(rules.waiver.tolerance.value) + ' or less, so I understand Form SSA-632 is not required.'
        : 'I request a waiver of recovery (Form SSA-632 enclosed).');
    }
    if (c.rate) asks.push('If any amount remains to be repaid, I request a lower monthly recovery amount (Form SSA-634 enclosed).');
    if (!asks.length) asks.push('Please send me a month-by-month explanation of how this overpayment was figured.');
    paras.push(asks.join(' '));
    if (c.recon || c.waiver) paras.push('Please do not withhold or reduce my benefits while my request is pending.');
    paras.push('Please send me written confirmation that you received this letter and the enclosed forms.');
    const signer = p.beneficiary || p.name || '';
    const helper = p.name && p.beneficiary && p.name !== p.beneficiary ? '\nPrepared with help from ' + p.name : '';
    paras.push('Sincerely,\n\n\n(signature)\n' + signer + (p.address1 ? '\n' + p.address1 : '') + (p.address2 ? '\n' + p.address2 : '') + (p.phone ? '\n' + p.phone : '') + helper);
    return { title: 'Cover letter', paragraphs: paras };
  }

  return { BY_HAND, draftReasons, draftFault, draftHardship, answerSheet, coverLetter, letterRef, money };
});
