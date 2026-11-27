/* Benefit Notice: fictional sample data so the app is useful in 60 seconds.
 * Every name, address and phone number here is made up (555-01xx numbers are
 * reserved for fiction). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dates.js'));
  else (root.BN = root.BN || {}).samples = factory(root.BN.dates);
})(typeof self !== 'undefined' ? self : this, function (dates) {
  'use strict';

  /** A caregiver helping a parent with an SSDI overpayment from part-time work. */
  function letterState(today) {
    const t = dates.isValid(today) ? today : dates.todayISO();
    return {
      profile: { name: 'Alex Sample', beneficiary: 'Jordan Sample', address1: '123 Sample Street', address2: 'Springfield, ST 00000', phone: '555-0142' },
      letter: {
        noticeDate: dates.addDays(t, -12),
        receivedDate: dates.addDays(t, -4),
        amount: 4870,
        periodFrom: 'March 2025',
        periodTo: 'October 2025',
        words: ['t2_name', 'work_terms'],
        payday: 'wednesday',
        claimSuffix: 'yes',
        programOverride: '',
        reducesPayment: 'no',
        cause: 'work',
        agree: 'amount',
        reported: 'yes_proof',
        reportedWhen: 'April 2025, by phone, then pay stubs dropped off at the field office',
        knew: 'no',
        ssaError: true,
        limitations: false,
        fraud: false,
        stillReceiving: 'yes',
        monthlyBenefit: 1420,
        otherIncome: 0,
        stated: 'half',
        statedAmount: '',
        assistance: false,
        canAfford: 'no',
        equity: [],
      },
      budget: {
        householdSize: 1,
        area: 'contiguous',
        income: { ss: 1420, wages: 300 },
        expenses: { housing: 950, utilities: 140, food: 320, household: 40, clothing: 25, transportation: 110, medical: 85, phone: 60, other: 30 },
        oneTimeYearly: 0,
        resources: { checking: 640, savings: 900 },
      },
      drafts: {},
    };
  }

  function cdrState(today) {
    const t = dates.isValid(today) ? today : dates.todayISO();
    return {
      version: 1,
      person: { name: 'Jordan Sample', lastDecision: '2023-05-10', reviewDue: dates.addDays(t, 30) },
      contact: { name: 'Alex Sample', relationship: 'Adult child', phone: '555-0142' },
      conditions: [
        { name: 'Degenerative disc disease, lower back', since: '2019-02-01', change: 'Worse', notes: 'Cannot sit more than 20 minutes or lift more than 10 pounds. Numbness down the left leg.' },
        { name: 'Major depressive disorder', since: '2020-06-01', change: 'Same', notes: 'Trouble concentrating, misses appointments without reminders.' },
      ],
      providers: [
        { name: 'Dr. A. Rivera (primary care)', kind: 'Doctor', phone: '555-0100', address: '45 Clinic Way, Springfield', firstVisit: '2018-09-12', lastVisit: dates.addDays(t, -21), nextVisit: dates.addDays(t, 40), reason: 'Back pain and medicine management every 3 months.' },
        { name: 'Springfield Spine Center', kind: 'Specialist', phone: '555-0111', address: '9 Medical Plaza, Springfield', firstVisit: '2024-11-04', lastVisit: dates.addDays(t, -70), nextVisit: '', reason: 'Injections in lower back, 3 so far.' },
        { name: 'Lakeside Counseling', kind: 'Therapist or counselor', phone: '555-0123', address: '', firstVisit: '2021-01-15', lastVisit: dates.addDays(t, -9), nextVisit: dates.addDays(t, 5), reason: 'Therapy every 2 weeks.' },
      ],
      medications: [
        { name: 'Gabapentin', dose: '300 mg, 3 times a day', prescriber: 'Dr. A. Rivera', reason: 'Nerve pain', sideEffects: 'Drowsy, dizzy' },
        { name: 'Sertraline', dose: '100 mg daily', prescriber: 'Dr. A. Rivera', reason: 'Depression', sideEffects: '' },
        { name: 'Ibuprofen (over the counter)', dose: 'As needed', prescriber: '', reason: '', sideEffects: 'Stomach upset' },
      ],
      tests: [
        { name: 'MRI, lower spine', date: '2025-08-14', orderedBy: 'Springfield Spine Center', where: 'Springfield Imaging' },
        { name: 'Blood work', date: dates.addDays(t, -21), orderedBy: 'Dr. A. Rivera', where: 'Clinic lab' },
      ],
      services: [
        { agency: 'State vocational rehabilitation office', details: 'Job counseling, 4 meetings', start: '2024-01-10', end: '2024-06-30' },
      ],
      work: [
        { employer: 'Corner Grocery', start: '2025-03-03', end: '2025-10-17', hoursPerWeek: '12', grossMonthly: '600', duties: 'Cashier. Allowed a stool and extra breaks. Left early on bad days; stopped when pain got worse.' },
      ],
      education: [],
      activities: 'Needs help with grocery shopping and laundry. Showers with a shower chair. Drives only short distances. Stopped attending church because sitting is too painful.',
      remarks: 'Tried part-time work in 2025 and had to stop. Reported the job to SSA in April 2025.',
    };
  }

  return { letterState, cdrState };
});
