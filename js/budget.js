/* Benefit Notice: household budget worksheet math for the waiver (SSA-632) and
 * lower-rate (SSA-634) requests. Pure functions, no DOM. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.BN = root.BN || {}).budget = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const INCOME_LINES = [
    { key: 'ss', label: 'Social Security benefits (everyone in the household)' },
    { key: 'ssi', label: 'SSI and state supplement' },
    { key: 'wages', label: 'Wages or self-employment (gross)' },
    { key: 'pension', label: 'Pensions, annuities, VA, workers\' comp' },
    { key: 'support', label: 'Help from others, child support, alimony' },
    { key: 'other', label: 'Other income (interest, rent you receive)' },
  ];

  const EXPENSE_LINES = [
    { key: 'housing', label: 'Rent or mortgage (with property tax and home insurance)' },
    { key: 'utilities', label: 'Utilities (electric, gas, water, heating fuel)' },
    { key: 'food', label: 'Food and groceries' },
    { key: 'household', label: 'Household and personal care supplies' },
    { key: 'clothing', label: 'Clothing' },
    { key: 'transportation', label: 'Transportation (car payment, gas, insurance, bus fare)' },
    { key: 'insurance', label: 'Health and life insurance premiums' },
    { key: 'medical', label: 'Out-of-pocket medical and dental, prescriptions' },
    { key: 'phone', label: 'Phone, internet, cable' },
    { key: 'support', label: 'Support for others you are responsible for, court-ordered payments' },
    { key: 'debts', label: 'Credit card and loan payments' },
    { key: 'other', label: 'Other regular expenses' },
  ];

  const RESOURCE_LINES = [
    { key: 'cash', label: 'Cash on hand' },
    { key: 'checking', label: 'Checking accounts' },
    { key: 'savings', label: 'Savings, CDs, money market' },
    { key: 'investments', label: 'Stocks, bonds, retirement accounts you can cash out' },
    { key: 'vehicles', label: 'Value of vehicles other than the one you use most' },
    { key: 'property', label: 'Real estate other than your home' },
    { key: 'other', label: 'Other things of value you could sell' },
  ];

  /** Largest dollar amount the math accepts. Anything bigger is a typo, and
   * capping it keeps sums finite (no "$Infinity" on the page). */
  const MAX_AMOUNT = 1e9;
  /** Household sizes above this are treated as a typo and capped (see householdCapped). */
  const MAX_HOUSEHOLD = 50;

  function num(v) {
    const n = typeof v === 'number' ? v : parseFloat(String(v === undefined || v === null ? '' : v).replace(/[$,\s]/g, ''));
    return isFinite(n) && n > 0 ? Math.min(n, MAX_AMOUNT) : 0;
  }

  function sum(obj, lines) {
    let s = 0;
    for (const l of lines) s += num(obj && obj[l.key]);
    return Math.round(s * 100) / 100;
  }

  function clampSize(size) {
    return Math.min(MAX_HOUSEHOLD, Math.max(1, Math.floor(size) || 1));
  }

  function fplAnnual(size, area, rules) {
    const f = rules.fpl.areas[area] || rules.fpl.areas.contiguous;
    const n = clampSize(size);
    return f.base + f.each_additional * (n - 1);
  }

  function resourceLimit(size, rules) {
    const r = rules.waiver.dtp_resources;
    const n = clampSize(size);
    if (n === 1) return r.single;
    return r.two + r.each_additional * (n - 2);
  }

  /**
   * b: { householdSize, area, income:{}, expenses:{}, oneTimeYearly, resources:{} }
   */
  function compute(b, rules) {
    b = b || {};
    const rawSize = Math.floor(num(b.householdSize));
    const size = clampSize(rawSize);
    const income = sum(b.income, INCOME_LINES);
    const oneTimeMonthly = Math.round(num(b.oneTimeYearly) / 12 * 100) / 100;
    const expenses = Math.round((sum(b.expenses, EXPENSE_LINES) + oneTimeMonthly) * 100) / 100;
    const resources = sum(b.resources, RESOURCE_LINES);
    const surplus = Math.round((income - expenses) * 100) / 100;
    const limit = resourceLimit(size, rules);
    const resourcesOk = resources <= limit;
    const margin = rules.waiver.dtp_margin.value;
    const fpl = fplAnnual(size, b.area, rules);
    const fpl150 = Math.round(fpl * rules.waiver.deemed_fpl_percent.value);
    const annualIncome = Math.round(income * 12);
    const complete = income > 0 || expenses > 0;
    const min = rules.rate_change.min_monthly.value;
    return {
      complete,
      householdSize: size,
      householdCapped: rawSize > MAX_HOUSEHOLD,
      area: rules.fpl.areas[b.area] ? b.area : 'contiguous',
      income, expenses, oneTimeMonthly, surplus, resources,
      resourceLimit: limit, resourcesOk,
      // Both waiver tests need the household's income. With expenses only, the
      // worksheet is started but the tests are not checked yet.
      incomeEntered: income > 0,
      dtpMet: income > 0 && surplus <= margin && resourcesOk,
      fplYear: rules.fpl.year, fplAnnual: fpl, fpl150, annualIncome,
      deemedFPL: income > 0 && annualIncome <= fpl150 && resourcesOk,
      suggestedPayment: surplus > min ? Math.floor(surplus) : min,
      title2Beyond60Ok: resources < rules.rate_change.title2_beyond_60_guide.resources_below && surplus <= 0,
    };
  }

  return { INCOME_LINES, EXPENSE_LINES, RESOURCE_LINES, MAX_AMOUNT, MAX_HOUSEHOLD, num, fplAnnual, resourceLimit, compute };
});
