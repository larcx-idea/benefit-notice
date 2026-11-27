# Benefit Notice

**Decode a Social Security overpayment letter.** Benefit Notice works out whether the letter is about Title II (retirement, survivors or SSDI) or SSI, calculates your real deadlines, helps you choose between disputing it, asking for a waiver or asking for lower withholding, and prepares the paperwork. A second tab is an organizer that gets the long disability review form (SSA-454) ready ahead of time.

It is a free, static web page. Everything runs in your browser. There is no account, no server and no tracking.

> **Not legal advice.** Benefit Notice explains SSA's published rules and helps you get organized. Your letter and SSA's decision control. For help, contact SSA, a legal aid office ([lawhelp.org](https://www.lawhelp.org/)) or your state's protection and advocacy organization.

## Who it is for

- People on retirement, SSDI, survivor or SSI benefits who get a letter saying they were paid too much.
- Adult children and caregivers who handle a parent's mail.
- People with disabilities who need to get ready for a Continuing Disability Review.
- Legal aid advocates who want a checkable, cited decision tree to point clients to.

## The problem

An overpayment letter starts several clocks at once, and they are easy to mix up. A Title II letter has a 30-day window that keeps withholding from starting while SSA decides. An SSI letter that also cuts the monthly payment has a 10-day window that keeps the old payment going. Both have a 60-day appeal deadline, counted from 5 days after the date on the letter. Choosing the wrong response costs money: reconsideration disputes the amount, a waiver forgives it, and a lower recovery rate only spreads it out. You can file more than one.

What exists today:

- SSA's overpayment page lists the forms and gives a general explanation. It does not read your situation or work out your dates: <https://www.ssa.gov/manage-benefits/overpayments>
- Legal aid guides are written explainers. For example, Illinois Legal Aid Online's guide has no deadline calculator or guided interview: <https://www.illinoislegalaid.org/legal-information/social-security-overpayments>
- The open-source Social Security tools on GitHub are about claiming age and benefit estimates. None of the tools we checked covers overpayments, waivers or disability reviews: <https://github.com/topics/social-security>
- The rules keep moving. SSA's own manual now lets it waive overpayments of **$2,000 or less** through a simplified process without Form SSA-632 (our own first research said $1,000): <https://secure.ssa.gov/poms.nsf/lnx/0202250350>. That is why every number here lives in one dated, cited file.

## Quickstart (60 seconds)

**Online:** open the GitHub Pages site (it appears in the repository's About box once Pages is enabled) and click **Try a sample letter**.

**On your computer:**

```bash
git clone https://github.com/larcx-idea/benefit-notice.git
cd benefit-notice
python3 -m http.server 8000      # or: npx serve .
# open http://localhost:8000 and click "Try a sample letter"
```

You can also double-click `index.html`. The page works from `file://` with no server, because it loads no modules and makes no network requests.

**Run the tests** (Node 20 or later):

```bash
npm ci
npm test
```

## What it does

### 1. Overpayment letter: decoder and chooser

You answer short questions about the letter's wording and your situation. You never enter a Social Security number or claim number.

- **Which program:** it uses word clues ("Supplemental Security Income", "Notice of Planned Action", "trial work period", "Medicare premium"), the day payments arrive, and whether the claim number ends in a letter.
- **Key dates, with a countdown:** it shows the date SSA assumes the letter reached you, the date that keeps withholding from starting, SSI's 10-day window to keep your payment unchanged, the 60-day appeal deadline, and when withholding could begin. Each target date is the conservative one. It ignores the 5-day mailing allowance and moves to the business day before if it lands on a weekend or federal holiday. The date under the rules is shown next to it, and if that date is a weekend or federal holiday the page also names the next business day, which the rules allow (20 CFR 404.3). Every date links to its regulation or POMS section, and you can download the dates that have not passed yet as a calendar file (`.ics`).
- **Withholding estimate:** it uses the amount the letter states, or the default for that program and notice date, to show how much SSA would hold back each month and for how many months. If you type a monthly amount larger than the payment itself, it says so and uses the whole payment.
- **Ranked options:** dispute (SSA-561), waiver (SSA-632), both together, a lower monthly amount or installment plan (SSA-634), and asking SSA to explain the overpayment. Each comes with a plain explanation of why it fits, how to do it, and its sources. It flags the simplified waiver for $2,000 or less (and the household rule that can cancel it), benefits that are "deemed" to defeat the purpose (SSI, SNAP, TANF, needs-based VA pension, Extra Help, including your own SSI), and fraud language, where it says to get a lawyer.
- **Campos settlement check (SSI, COVID-19 months):** if you type the months the overpayment covers, the page compares them with the *Campos v. Kijakazi* settlement, which covers SSI overpayments for any month from March 2020 through April 2023. For an SSI letter that includes March to September 2020, a note above the options says those months may be waived without any request from you (SSA calls this a Campos waiver), names the exclusions in SSA's instructions (an automatic interface rather than a manual action, fraud, similar fault or misuse by a representative payee, an earlier waiver), and lists what to check with SSA. Its first step is always "do not let any date in your key dates pass", naming the earliest one still ahead. It never says you are covered, and every date and option stays on the page. It also explains that SSA's instructions tell staff to consider COVID-19 circumstances when deciding fault on a waiver, and mentions the streamlined waiver process for March to September 2020. For a letter dated after summer 2025 that still asks for those months, it says SSA may have decided they do not qualify. A Title II letter for months in that period gets only a short information note, because the settlement covers SSI only (the COVID-19 instruction covers both programs); a Title II letter with no months typed gets no Campos note. For an SSI letter, or one whose program is not clear yet, with no months typed, it says to check the months. The months box reads forms like "March 2020", "03/2020", "2020-03", "March-September 2020" or "09/2020-04/2023" and does not guess two-digit years like "3/20".
- **A question you skip is not an answer.** Until you say whether you agree with the amount, nothing is ruled out and the page does not name a "best fit". It reminds you that reconsideration is the only option with a firm deadline. "Best fit" is used only for an option that fits well; a weaker top option is shown as "worth considering".

### 2. Budget and forms

- **Budget worksheet** for household income, expenses and assets. It checks SSA's waiver tests: income at or under 150% of the poverty guideline, income no more than $250 a month above expenses, and the $6,000 / $10,000 resource limits. It also checks the repayment-rate rules: 12 months with no paperwork, 60 months, longer only with SSA-634, and never below $10 a month.
- **Your words:** first drafts of "My reasons are" and "why it was not my fault", built from your answers, for you to edit.
- **Paperwork PDF:** a cover letter plus answer sheets for SSA-561, SSA-632 and SSA-634, laid out under each form's topics. You copy them onto the official form or attach them. It is built with [pdf-lib](https://pdf-lib.js.org/), which is included in the repository, so it works offline. The PDF uses the standard PDF font, which only has English and Western European letters. Accented letters outside it are printed without the accent (Nguyễn becomes Nguyen), and other scripts and emoji are left out. When that happens the page lists the affected characters, and **Show preview** then printing from the browser keeps them.
- **Fill the official PDF:** download the form from SSA, choose it in the page, check the suggested answers field by field, and download the filled copy. The file never leaves your browser. Social Security numbers, claim numbers, BNC and Medicare numbers and signatures are never filled in. Those rows have no input box, and the filler skips those fields even if a value reaches it. You write them by hand on the printout. The check goes by field names and tooltips (it knows spellings such as "SSN", "S.S.N.", "SSA Claim #" and "Medicare Beneficiary Identifier"), so a field with a meaningless name (like `Text12`) and no tooltip cannot be recognized. Look over the printout before you sign. If a form's box has a character limit, the page shows it, and after filling it lists any answer that was cut short to fit. An XFA form with no standard fields gets its own message and you use the answer sheet; for a form with both, the XFA layer is removed from your copy so standard viewers show your answers.

### 3. Disability review organizer

A running log of conditions, doctors and clinics, medications, tests, vocational rehabilitation, work activity, education, daily activities and remarks. It shows what is **still missing** (a provider without a phone number, a medicine without a prescriber), a **timeline**, and exports a worksheet PDF or a printout in the same order as the topics on Form SSA-454. You can save the log as a backup JSON file and open it on another device.

Nothing you type is cut later. Text boxes in the lists hold up to 20,000 characters each (about 3,500 words), Daily activities and Remarks hold 50,000, one-line boxes hold 2,000, and each list holds 500 entries. The browser stops typing at the limit and shows a count when you get close, so the reload, the backup file, the PDF and the printout all keep the full text. If a backup file from somewhere else goes over these limits, the page says what it cut. If this browser cannot save (for example storage is blocked), a warning at the top says your answers will not be kept, so you can save a backup file first.

Every tab has a **Larger text** mode, works in light and dark themes, and prints cleanly.

### Example: the built-in sample

The sample is a made-up caregiver helping a parent with an SSDI overpayment of $4,870 from part-time work. The letter is dated Nov 15, 2026. With today set to Nov 27, 2026, the decoder shows:

| Target date | What it is | Date under the rules | Source |
|---|---|---|---|
| Nov 20, 2026 | SSA assumes the letter reached you | | 20 CFR 404.901 |
| **Dec 15, 2026** | Ask for reconsideration or waiver by this date so nothing is withheld while SSA decides | | 20 CFR 404.502a, 404.506; POMS GN 02201.011, GN 02250.002 |
| **Jan 14, 2027** | Last day to appeal without explaining why you are late | Jan 19, 2027 | 20 CFR 404.909; POMS GN 02201.025 |
| Feb 13, 2027 | Withholding could start around here if you do nothing | | POMS GN 02201.011 |

The recommendation is to **do both**: dispute the amount (SSA-561) and ask for a waiver (SSA-632). SSA decides the reconsideration first. The parent reported the job and SSA did not act, and household income is under 150% of the poverty guideline, so the waiver fits well. At 50% withholding SSA would take $710 a month for about 7 months.

A second example is an SSI letter for $1,800 dated Nov 2, 2026 that also lowers the monthly payment. The decoder shows: appeal by **Nov 12** to keep the payment unchanged, respond by **Dec 2** so withholding does not start, and the appeal deadline on **Dec 31** (pulled back from the Jan 1 holiday; the date under the rules is Jan 6). If you answer that the amount looks right, the best fit is the **simplified waiver for $2,000 or less**, which does not need Form SSA-632, with a reminder to check that no one else in the household has an overpayment over $2,000.

## Where the rules live

All rules, numbers and citations are in [`rules/ssa-rules.json`](rules/ssa-rules.json), which is versioned and dated. The sentences the page builds read their numbers (days, dollars, months, percentages) from this file, so a correction there changes the wording too. Answer choices that describe what a letter might say, such as "Half (50%)" or "10%", are fixed labels in the page. Each entry links its source: the regulation (Cornell LII copy of 20 CFR) or the SSA manual (POMS). The page reads a generated copy, `rules/ssa-rules.js`, so it works from `file://`. Run `npm run build:rules` after editing the JSON. CI fails if the two differ. See [CONTRIBUTING.md](CONTRIBUTING.md) if you are an advocate and want to correct something.

## Limitations

- **No lawyer or legal aid advocate has reviewed this yet.** The rules were drafted by an AI agent from the regulations and the POMS pages fetched on 2026-11-27. The citations marked "not re-checked" in the rules file were written from the regulation text without fetching it again.
- **Default Title II withholding is uncertain.** SSA announced in April 2025 a 50% default for new Title II overpayments. The POMS page we fetched (GN 02210.010) still said 10%. The app always uses the rate printed on your letter when you give it, and labels the default as a default. For letters dated March 27 to April 24, 2025, when SSA briefly announced a 100% default, the app shows 10% with a note.
- **The Campos check rests on SSA's staff instructions, not SSA's public page.** ssa.gov/campos refused automated access, so the windows and exclusions come from SSA's Emergency Message EM-24005 REV 3 (effective July 9, 2025, read on 2026-11-27), the archived EM-24061 (for the summer 2025 timeline) and Justice in Aging, one of the groups that brought the case. Whether SSA actually finished the waivers by summer 2025 is not confirmed. EM-24005 REV 3 listed a retention date of October 8, 2026 and was still posted when we read it, so SSA may replace it. The app cannot tell whether an overpayment came from an automatic interface or whether SSA already applied a Campos waiver. Only SSA can.
- **ssa.gov blocked automated access during the build.** So we could not check the official form PDFs or the form pages we link to. The official-PDF filler works on any fillable (AcroForm) PDF and guesses fields from their names. If SSA's PDF is encrypted or XFA-only, the app says so and you use the answer sheet instead. The SSA-454 topic order comes from the form as we know it. Check headings against your copy.
- **It does not cover** hearings before a judge or later appeals, representative payee misuse, Treasury offset or wage garnishment, Medicare premium questions, conditional SSI payments, or estates beyond a short note. In those cases, get help.
- **The program check and the fault assessment are rough guides.** SSA decides fault, and SSA has to point to evidence of fault.
- **PDFs only print English and Western European letters.** Other letters lose their accents and other scripts are left out, with a warning (see "Paperwork PDF" above). Printing from the browser keeps every character.
- **Absurd numbers are capped:** amounts above $1,000,000,000 count as that amount, and household sizes above 50 count as 50, with a note to check the number.
- **Dates must fall between 1900 and 2199.** Anything else (for example the year "0202" while you are still typing "2026") is treated as not entered yet.
- **Federal holidays are calculated.** One-off closures (for example a day off by executive order) are not included, which is one reason the app's target dates are early.
- **There is no telemetry, by design,** so we cannot count how many people use it. Tell us in an issue.

## Privacy

There are no accounts, cookies, analytics or network requests. Your answers are saved in this browser's local storage so you can come back to them. **Erase everything on this device** in the footer removes them, and also clears the paperwork preview and the official-PDF table from the screen. PDFs are built and filled in the browser. The backup file for the disability review contains health information, so keep it somewhere safe.

## Feedback wanted

If you use this, or you advise people who get these letters, please [open an issue](https://github.com/larcx-idea/benefit-notice/issues) and describe your use case: who you are helping, which letter or form, and what the tool got right or wrong. We especially want to hear from legal aid and disability rights advocates. Comments on the rules file are the most useful feedback of all.

## Development

```
index.html          page markup (three tabs)
css/app.css         styles, light/dark, larger text, print
js/dates.js         date math in UTC, federal holidays, business days
js/decoder.js       program classifier, deadlines, withholding estimate
js/campos.js        Campos v. Kijakazi settlement check from the months on the letter
js/chooser.js       fault and hardship assessment, ranked options
js/budget.js        waiver and rate-change worksheet math
js/formspec.js      answer-sheet and cover-letter content
js/pdf.js           pdf-lib packet builder, official-PDF inspector and filler
js/cdr.js           disability review log model, gaps, timeline, backup
js/ics.js           calendar (.ics) file for the key dates
js/samples.js       the made-up sample letter and disability review log
js/store.js         local storage on this device, every access wrapped
js/app.js           UI wiring (no network calls)
rules/              ssa-rules.json (source) and ssa-rules.js (generated)
test/               node:test unit tests and a jsdom headless test of the real page
```

The browser scripts are plain UMD files: there is no bundler, and the same files run under Node for the tests.

The Pages workflow (`.github/workflows/pages.yml`) deploys the repository root. It needs **Settings > Pages > Source** set to **GitHub Actions**. Until then the deploy job fails.

---

Built with AI agents (Claude Code) as part of the larcx-idea open-source factory. Reviewed by an independent agent before release; please report anything wrong.

License: [MIT](LICENSE), copyright larcx-idea contributors. Includes pdf-lib (MIT).
