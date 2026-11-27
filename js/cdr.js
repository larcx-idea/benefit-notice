/* Benefit Notice: Continuing Disability Review (CDR) organizer model.
 * Keeps a local record of conditions, providers, medications, tests and work,
 * and lays it out in the order of the topics on Form SSA-454. Pure functions. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dates.js'));
  else (root.BN = root.BN || {}).cdr = factory(root.BN.dates);
})(typeof self !== 'undefined' ? self : this, function (dates) {
  'use strict';

  /* Size limits. They sit far above realistic use, and the page puts the same
   * numbers on every box as maxlength, so the browser stops typing at the limit
   * instead of anything being cut later. Only an edited or foreign backup file
   * can go over them, and then normalize() reports what it cut. */
  const LIMITS = {
    items: 500,      // rows per list
    text: 2000,      // one-line boxes (names, phones, addresses, dates)
    textarea: 20000, // row text boxes ("How it limits you", "Duties", ...)
    long: 50000,     // Daily activities and Remarks
  };

  const LISTS = {
    conditions: {
      title: 'Medical conditions',
      hint: 'Each physical or mental condition, and whether it is better, the same or worse since your last disability decision.',
      columns: [
        { key: 'name', label: 'Condition' },
        { key: 'since', label: 'Since', type: 'date' },
        { key: 'change', label: 'Since last decision', type: 'select', options: ['', 'Better', 'Same', 'Worse'] },
        { key: 'notes', label: 'How it limits you', type: 'textarea' },
      ],
    },
    providers: {
      title: 'Doctors, hospitals and clinics',
      hint: 'Everyone who treated you since your last decision: doctors, therapists, hospitals, clinics, counselors.',
      columns: [
        { key: 'name', label: 'Name' },
        { key: 'kind', label: 'Type', type: 'select', options: ['', 'Doctor', 'Specialist', 'Hospital', 'Clinic', 'Therapist or counselor', 'Other'] },
        { key: 'phone', label: 'Phone' },
        { key: 'address', label: 'Address' },
        { key: 'firstVisit', label: 'First visit', type: 'date' },
        { key: 'lastVisit', label: 'Last visit', type: 'date' },
        { key: 'nextVisit', label: 'Next visit', type: 'date' },
        { key: 'reason', label: 'Reason for visits and treatment', type: 'textarea' },
      ],
    },
    medications: {
      title: 'Medications',
      hint: 'Prescription and non-prescription medicines you take now.',
      columns: [
        { key: 'name', label: 'Medicine' },
        { key: 'dose', label: 'Dose and how often' },
        { key: 'prescriber', label: 'Prescribed by' },
        { key: 'reason', label: 'For' },
        { key: 'sideEffects', label: 'Side effects' },
      ],
    },
    tests: {
      title: 'Medical tests',
      hint: 'Tests since your last decision: blood work, X-rays, MRI, EKG, breathing, hearing, vision, psychological tests.',
      columns: [
        { key: 'name', label: 'Test' },
        { key: 'date', label: 'Date', type: 'date' },
        { key: 'orderedBy', label: 'Ordered by' },
        { key: 'where', label: 'Where done' },
      ],
    },
    services: {
      title: 'Vocational rehabilitation, employment and other support services',
      hint: 'State vocational rehabilitation, Ticket to Work, job coaching, school programs or other support you used.',
      columns: [
        { key: 'agency', label: 'Agency or program' },
        { key: 'details', label: 'Services received', type: 'textarea' },
        { key: 'start', label: 'Start', type: 'date' },
        { key: 'end', label: 'End', type: 'date' },
      ],
    },
    work: {
      title: 'Work activity since your last decision',
      hint: 'Any job or self-employment, even part-time or short. SSA asks for dates, hours and pay.',
      columns: [
        { key: 'employer', label: 'Employer or business' },
        { key: 'start', label: 'Start', type: 'date' },
        { key: 'end', label: 'End', type: 'date' },
        { key: 'hoursPerWeek', label: 'Hours a week' },
        { key: 'grossMonthly', label: 'Gross pay a month' },
        { key: 'duties', label: 'Duties, and any help or changes you needed', type: 'textarea' },
      ],
    },
    education: {
      title: 'Education and training',
      hint: 'School or training since your last decision.',
      columns: [
        { key: 'program', label: 'School or program' },
        { key: 'start', label: 'Start', type: 'date' },
        { key: 'end', label: 'End', type: 'date' },
        { key: 'completed', label: 'Completed?', type: 'select', options: ['', 'Yes', 'No', 'Still going'] },
      ],
    },
  };

  /** Topic order follows the sections of Form SSA-454 (Continuing Disability Review Report). */
  const SECTION_ORDER = [
    { key: 'person', title: 'Information about the disabled person' },
    { key: 'contact', title: 'Someone who knows about your conditions' },
    { key: 'conditions' },
    { key: 'providers' },
    { key: 'medications' },
    { key: 'tests' },
    { key: 'services' },
    { key: 'work' },
    { key: 'education' },
    { key: 'activities', title: 'Daily activities', hint: 'What you can and cannot do now compared with your last decision: self-care, chores, shopping, getting around, social life.' },
    { key: 'remarks', title: 'Remarks', hint: 'Anything else SSA should know.' },
  ];

  function str(v, max, report) {
    if (v === null || v === undefined) return '';
    const t = String(v).replace(/\u0000/g, '').trim();
    const lim = max || LIMITS.text;
    if (t.length > lim && report) report.truncated = (report.truncated || 0) + 1;
    return t.slice(0, lim);
  }

  /** The character limit for a field, by its path ('person.name', 'remarks', 'conditions.0.notes'). */
  function maxFor(path) {
    const parts = String(path || '').split('.');
    if (parts[0] === 'activities' || parts[0] === 'remarks') return LIMITS.long;
    const def = LISTS[parts[0]];
    if (def && parts.length === 3) {
      const col = def.columns.find((c) => c.key === parts[2]);
      return col && col.type === 'textarea' ? LIMITS.textarea : LIMITS.text;
    }
    return LIMITS.text;
  }

  function empty() {
    const d = { version: 1, person: { name: '', lastDecision: '', reviewDue: '' }, contact: { name: '', relationship: '', phone: '' }, activities: '', remarks: '' };
    for (const k of Object.keys(LISTS)) d[k] = [];
    return d;
  }

  /**
   * Accept untrusted input (imports, storage) and return a clean model.
   * report (optional object) gets `truncated` (fields cut to their limit) and
   * `droppedRows` (rows past the per-list limit), so the page can say so.
   */
  function normalize(input, report) {
    const out = empty();
    if (!input || typeof input !== 'object') return out;
    const src = input.data && input.kind === 'cdr' ? input.data : input;
    const p = src.person || {};
    out.person = { name: str(p.name, LIMITS.text, report), lastDecision: str(p.lastDecision, LIMITS.text, report), reviewDue: str(p.reviewDue, LIMITS.text, report) };
    const c = src.contact || {};
    out.contact = { name: str(c.name, LIMITS.text, report), relationship: str(c.relationship, LIMITS.text, report), phone: str(c.phone, LIMITS.text, report) };
    out.activities = str(src.activities, LIMITS.long, report);
    out.remarks = str(src.remarks, LIMITS.long, report);
    for (const [k, def] of Object.entries(LISTS)) {
      const all = Array.isArray(src[k]) ? src[k].filter((r) => r && typeof r === 'object') : [];
      const rows = all.map((r) => {
        const row = {};
        for (const col of def.columns) row[col.key] = str(r[col.key], col.type === 'textarea' ? LIMITS.textarea : LIMITS.text, report);
        return row;
      }).filter((row) => Object.values(row).some((v) => v));
      if (rows.length > LIMITS.items && report) report.droppedRows = (report.droppedRows || 0) + rows.length - LIMITS.items;
      out[k] = rows.slice(0, LIMITS.items);
    }
    return out;
  }

  function exportJSON(model, today) {
    return JSON.stringify({ app: 'benefit-notice', kind: 'cdr', version: 1, exported: today || null, data: normalize(model) }, null, 2);
  }

  function importJSON(text, report) {
    let parsed;
    try { parsed = JSON.parse(text); } catch (e) { throw new Error('That file is not valid JSON.'); }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('That file does not look like a Benefit Notice backup.');
    if (parsed.app && parsed.app !== 'benefit-notice') throw new Error('That file came from a different app.');
    return normalize(parsed, report);
  }

  function sections(model) {
    const m = normalize(model);
    return SECTION_ORDER.map((s) => {
      if (s.key === 'person') {
        return { key: 'person', title: s.title, kind: 'pairs', pairs: [
          ['Name', m.person.name],
          ['Social Security number', '(write by hand on the form)'],
          ['Date of last disability decision', m.person.lastDecision],
          ['Review form due', m.person.reviewDue],
        ] };
      }
      if (s.key === 'contact') {
        return { key: 'contact', title: s.title, kind: 'pairs', pairs: [
          ['Name', m.contact.name], ['Relationship', m.contact.relationship], ['Phone', m.contact.phone],
        ] };
      }
      if (s.key === 'activities' || s.key === 'remarks') {
        return { key: s.key, title: s.title, hint: s.hint, kind: 'text', text: m[s.key] };
      }
      const def = LISTS[s.key];
      return { key: s.key, title: def.title, hint: def.hint, kind: 'table', columns: def.columns, rows: m[s.key] };
    });
  }

  function timeline(model) {
    const m = normalize(model);
    const ev = [];
    // Only real calendar dates (no 2026-13-45, no half-typed years) go on the timeline.
    const add = (date, type, text) => { if (dates.isValid(date)) ev.push({ date, type, text }); };
    for (const c of m.conditions) add(c.since, 'condition', 'Condition began: ' + (c.name || 'unnamed'));
    for (const p of m.providers) {
      add(p.firstVisit, 'visit', 'First visit: ' + (p.name || 'provider'));
      add(p.lastVisit, 'visit', 'Last visit: ' + (p.name || 'provider'));
      add(p.nextVisit, 'upcoming', 'Next visit: ' + (p.name || 'provider'));
    }
    for (const t of m.tests) add(t.date, 'test', 'Test: ' + (t.name || 'test') + (t.where ? ' at ' + t.where : ''));
    for (const w of m.work) {
      add(w.start, 'work', 'Started work: ' + (w.employer || 'job'));
      add(w.end, 'work', 'Stopped work: ' + (w.employer || 'job'));
    }
    for (const s of m.services) add(s.start, 'service', 'Started services: ' + (s.agency || 'program'));
    for (const e of m.education) add(e.start, 'education', 'Started: ' + (e.program || 'school or training'));
    add(m.person.lastDecision, 'decision', 'Last disability decision');
    add(m.person.reviewDue, 'upcoming', 'Review form due');
    ev.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    return ev;
  }

  /** Things SSA will ask for that are still missing. */
  function gaps(model) {
    const m = normalize(model);
    const out = [];
    // A box that holds something other than a real date (for example from an
    // edited backup file) shows up empty in the browser, so count it as missing.
    const badDate = (v) => !!v && !dates.isValid(v);
    if (!m.person.lastDecision) out.push('Add the date of your last disability decision. The form asks about everything since then.');
    else if (badDate(m.person.lastDecision)) out.push('Check the date of your last disability decision. It does not look like a real date.');
    if (badDate(m.person.reviewDue)) out.push('Check the date your review form is due. It does not look like a real date.');
    if (!m.conditions.length) out.push('List at least one medical condition.');
    if (!m.providers.length) out.push('List the doctors, clinics or hospitals that treated you. SSA uses them to get your records.');
    m.providers.forEach((p, i) => {
      const missing = [];
      if (!p.phone) missing.push('phone');
      if (!p.address) missing.push('address');
      if (!dates.isValid(p.lastVisit)) missing.push(p.lastVisit ? 'a real last visit date (the one saved does not look right)' : 'last visit date');
      if (missing.length) out.push('Provider ' + (p.name || '#' + (i + 1)) + ': add ' + missing.join(', ') + '.');
    });
    m.medications.forEach((d, i) => {
      if (!d.reason || !d.prescriber) out.push('Medicine ' + (d.name || '#' + (i + 1)) + ': add who prescribed it and what it is for.');
    });
    m.work.forEach((w, i) => {
      if (!dates.isValid(w.start) || !w.grossMonthly) out.push('Work at ' + (w.employer || '#' + (i + 1)) + ': add start date and gross monthly pay.');
    });
    if (!m.contact.name) out.push('Optional: name someone who knows about your conditions (the form asks for one).');
    return out;
  }

  return { LISTS, LIMITS, SECTION_ORDER, empty, normalize, maxFor, exportJSON, importJSON, sections, timeline, gaps };
});
