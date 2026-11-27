# Contributing

Thank you for helping. The most valuable contribution is a **correction to the rules**, from someone who works with Social Security overpayments or disability reviews.

## For advocates: reviewing the rules

Every date, dollar amount and threshold the app uses is in [`rules/ssa-rules.json`](rules/ssa-rules.json). Each entry has:

- `value`: the number the app uses (days, dollars, a percentage).
- `text`: the plain-language sentence shown to users.
- `cite`: ids that point to the `citations` list at the top of the file. Each citation has a `url` and a `checked` date. `checked: null` means the citation was written from the regulation text without being fetched again.

To report a problem without touching code, [open an issue](https://github.com/larcx-idea/benefit-notice/issues) that quotes the entry and gives the correct rule and its source (a CFR section, a POMS section, or an SSA notice). If you are comfortable with GitHub, edit the JSON in the web editor and open a pull request. A maintainer will regenerate the browser copy.

If you have reviewed the rule set, you are welcome to add your name or organization to `reviewed_by` in a pull request. The app shows that list in its footer.

Questions we would most like an advocate to check:

1. The Title II "safe" date: 30 days from the date on the notice (20 CFR 404.502a(h)), even though current POMS (GN 02201.011) says recovery does not begin until 90 days after notice.
2. The default Title II withholding rate for notices dated on or after 2025-04-25 (50%).
3. Whether SSI's 10-day continuation window (20 CFR 416.1336) should be shown for overpayment notices that do not reduce the ongoing payment.
4. The plain-language fault factors in `js/chooser.js` (`assessFault`).

## For developers

```bash
npm ci
npm test              # checks rules/ssa-rules.js is in sync, then runs node:test
npm run build:rules   # after editing rules/ssa-rules.json
python3 -m http.server 8000
```

Ground rules:

- No network requests, analytics or third-party scripts at runtime. pdf-lib is included in `vendor/`.
- Never collect a Social Security number, claim number or signature.
- Keep logic in the pure modules (`js/decoder.js`, `js/chooser.js`, `js/budget.js`, `js/cdr.js`, `js/formspec.js`, `js/pdf.js`) with tests. Keep `js/app.js` to DOM wiring.
- Any new number goes in the rules file with a citation, not in code.
- Write for someone reading a stressful letter: short sentences and plain words. Say "not legal advice" where it matters.
