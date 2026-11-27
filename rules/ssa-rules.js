/* GENERATED from rules/ssa-rules.json by scripts/build-rules.js. Edit the JSON, then run `npm run build:rules`. */
(function (root) {
  var RULES = {
    "schema": 1,
    "version": "2026.11.27.3",
    "last_reviewed": "2026-11-27",
    "reviewed_by": [],
    "status_note": "Drafted by an AI agent from 20 CFR and the SSA POMS pages listed below. Not yet reviewed by a lawyer or legal aid advocate. Every number the app uses comes from this file, so a correction here fixes the app. Citations with checked=null were written from the regulation text as known to the author and were not re-fetched during this build.",
    "disclaimer": "This is general information, not legal advice. Your letter and SSA's own decision control. If a date here differs from your letter, follow your letter.",
    "citations": {
      "cfr_404_3": {
        "label": "20 CFR 404.3(b)",
        "title": "Periods ending on nonwork days",
        "url": "https://www.law.cornell.edu/cfr/text/20/404.3",
        "checked": "2026-11-27"
      },
      "cfr_404_502a": {
        "label": "20 CFR 404.502a",
        "title": "Notice of right to waiver consideration (Title II)",
        "url": "https://www.law.cornell.edu/cfr/text/20/404.502a",
        "checked": "2026-11-27"
      },
      "cfr_404_506": {
        "label": "20 CFR 404.506",
        "title": "When waiver may be applied (Title II)",
        "url": "https://www.law.cornell.edu/cfr/text/20/404.506",
        "checked": "2026-11-27"
      },
      "cfr_404_507": {
        "label": "20 CFR 404.507",
        "title": "Fault (Title II)",
        "url": "https://www.law.cornell.edu/cfr/text/20/404.507",
        "checked": null
      },
      "cfr_404_901": {
        "label": "20 CFR 404.901",
        "title": "Definitions: date you receive notice",
        "url": "https://www.law.cornell.edu/cfr/text/20/404.901",
        "checked": null
      },
      "cfr_404_909": {
        "label": "20 CFR 404.909",
        "title": "How to request reconsideration (Title II)",
        "url": "https://www.law.cornell.edu/cfr/text/20/404.909",
        "checked": "2026-11-27"
      },
      "cfr_404_911": {
        "label": "20 CFR 404.911",
        "title": "Good cause for missing the deadline",
        "url": "https://www.law.cornell.edu/cfr/text/20/404.911",
        "checked": null
      },
      "cfr_416_557": {
        "label": "20 CFR 416.557",
        "title": "Personal conference (SSI waiver)",
        "url": "https://www.law.cornell.edu/cfr/text/20/416.557",
        "checked": "2026-11-27"
      },
      "cfr_416_571": {
        "label": "20 CFR 416.571",
        "title": "10-percent limit on SSI recovery",
        "url": "https://www.law.cornell.edu/cfr/text/20/416.571",
        "checked": "2026-11-27"
      },
      "cfr_416_1336": {
        "label": "20 CFR 416.1336",
        "title": "Continued SSI payments during appeal (10-day rule)",
        "url": "https://www.law.cornell.edu/cfr/text/20/416.1336",
        "checked": "2026-11-27"
      },
      "cfr_416_1409": {
        "label": "20 CFR 416.1409",
        "title": "How to request reconsideration (SSI)",
        "url": "https://www.law.cornell.edu/cfr/text/20/416.1409",
        "checked": null
      },
      "cfr_416_1411": {
        "label": "20 CFR 416.1411",
        "title": "Good cause for missing the deadline (SSI)",
        "url": "https://www.law.cornell.edu/cfr/text/20/416.1411",
        "checked": null
      },
      "cfr_416_1413": {
        "label": "20 CFR 416.1413",
        "title": "SSI reconsideration: case review, informal or formal conference",
        "url": "https://www.law.cornell.edu/cfr/text/20/416.1413",
        "checked": "2026-11-27"
      },
      "gn_02201_011": {
        "label": "POMS GN 02201.011",
        "title": "Overpayment Pre-Recovery Review",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202201011",
        "checked": "2026-11-27"
      },
      "gn_02201_017": {
        "label": "POMS GN 02201.017",
        "title": "Explanation of Overpayment",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202201017",
        "checked": null
      },
      "gn_02201_025": {
        "label": "POMS GN 02201.025",
        "title": "Title II Overpayment Reconsideration Request",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202201025",
        "checked": "2026-11-27"
      },
      "gn_02210_010": {
        "label": "POMS GN 02210.010",
        "title": "Proposed Rate of Overpayment Adjustment",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202210010",
        "checked": "2026-11-27"
      },
      "gn_02210_030": {
        "label": "POMS GN 02210.030",
        "title": "Request for Change in Overpayment Recovery Rate, Form SSA-634",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202210030",
        "checked": "2026-11-27"
      },
      "gn_02210_180": {
        "label": "POMS GN 02210.180",
        "title": "Collection of Title II Overpayments by Installments",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202210180",
        "checked": null
      },
      "gn_02250_001": {
        "label": "POMS GN 02250.001",
        "title": "Waiver Basics - Title II and Title XVI",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202250001",
        "checked": "2026-11-27"
      },
      "gn_02250_002": {
        "label": "POMS GN 02250.002",
        "title": "Processing a Waiver Request - Title II and Title XVI",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202250002",
        "checked": "2026-11-27"
      },
      "gn_02250_005": {
        "label": "POMS GN 02250.005",
        "title": "Fault Determinations for Overpayment Waiver Requests",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202250005",
        "checked": "2026-11-27"
      },
      "gn_02250_016": {
        "label": "POMS GN 02250.016",
        "title": "Fault presumptions for certain overpayments, including computation errors (see also GN 02250.023 and .025)",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202250016",
        "checked": null
      },
      "gn_02250_090": {
        "label": "POMS GN 02250.090",
        "title": "Title XVI resources over the limit by $50 or less",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202250090",
        "checked": null
      },
      "gn_02250_100": {
        "label": "POMS GN 02250.100",
        "title": "Defeat the Purpose (Ability to Repay)",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202250100",
        "checked": "2026-11-27"
      },
      "gn_02250_110": {
        "label": "POMS GN 02250.110",
        "title": "Deemed to Defeat the Purpose",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202250110",
        "checked": "2026-11-27"
      },
      "gn_02250_150": {
        "label": "POMS GN 02250.150",
        "title": "Against Equity and Good Conscience",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202250150",
        "checked": "2026-11-27"
      },
      "gn_02250_350": {
        "label": "POMS GN 02250.350",
        "title": "Administrative Waiver Tolerance for Overpayments $2,000 or Less",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0202250350",
        "checked": "2026-11-27"
      },
      "gn_03101_020": {
        "label": "POMS GN 03101.020",
        "title": "Good Cause for Extending the Time Limit to File an Appeal",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0203101020",
        "checked": null
      },
      "si_02220_001": {
        "label": "POMS SI 02220.001",
        "title": "Recovery Procedures for SSI Overpayments - General",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0502220001",
        "checked": "2026-11-27"
      },
      "si_02220_016": {
        "label": "POMS SI 02220.016",
        "title": "SSI Overpayment - The Ten Percent Rate of Adjustment",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0502220016",
        "checked": "2026-11-27"
      },
      "si_02220_017": {
        "label": "POMS SI 02220.017",
        "title": "SSI Overpayment Reconsideration",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0502220017",
        "checked": "2026-11-27"
      },
      "si_02220_026": {
        "label": "POMS SI 02220.026",
        "title": "SSA-634 Request for a Change in Recovery Rate - SSI",
        "url": "https://secure.ssa.gov/poms.nsf/lnx/0502220026",
        "checked": "2026-11-27"
      },
      "hhs_fpl": {
        "label": "HHS Poverty Guidelines",
        "title": "HHS poverty guidelines (ASPE)",
        "url": "https://aspe.hhs.gov/topics/poverty-economic-mobility/poverty-guidelines",
        "checked": "2026-11-27"
      },
      "ssa_em_24005": {
        "label": "SSA EM-24005 REV 3",
        "title": "COVID-19 Circumstances in Overpayment Waiver Determinations & Handling Campos Settlement Notice Inquiries (SSA instructions to staff, effective July 9, 2025)",
        "url": "https://secure.ssa.gov/apps10/reference.nsf/links/07092025093437AM",
        "checked": "2026-11-27",
        "note": "Still posted when fetched on 2026-11-27, although the page lists a retention date of 10/08/2026, so SSA may replace or archive it."
      },
      "ssa_campos": {
        "label": "SSA Campos page",
        "title": "What is the Campos Settlement? (ssa.gov/campos, SSA's page for the public)",
        "url": "https://www.ssa.gov/campos/",
        "checked": null,
        "note": "ssa.gov refused automated access during this build, so this page was not read. SSA's own instructions (EM-24005 REV 3) send people to it."
      },
      "jia_campos": {
        "label": "Justice in Aging: Campos webinar",
        "title": "Campos et al. v. Kijakazi Settlement Agreement: What SSI Advocates Need to Know (class counsel webinar, March 11, 2025)",
        "url": "https://justiceinaging.org/campos-et-al-v-kijakazi-settlement-agreement-what-ssi-advocates-need-to-know/",
        "checked": "2026-11-27"
      },
      "jia_campos_advocates": {
        "label": "Justice in Aging: Campos information for advocates",
        "title": "Campos v. Kijakazi settlement information for advocates (class counsel summary, November 2023)",
        "url": "https://justiceinaging.org/campos-v-kijakazi-settlement-information-for-advocates/",
        "checked": "2026-11-27"
      },
      "ssa_em_24061": {
        "label": "SSA EM-24061 (archived)",
        "title": "Handling Campos Litigation Inquiries (SSA instructions to staff, effective December 9, 2024; archived July 2025 and folded into EM-24005 REV 3)",
        "url": "https://secure.ssa.gov/apps10/referencearchive.nsf/links/12092024024321PM",
        "checked": "2026-11-27"
      },
      "ssa_withholding_2025": {
        "label": "SSA announcement, April 2025",
        "title": "SSA set default Title II overpayment withholding to 50% for new overpayments (announced April 2025)",
        "url": "https://www.ssa.gov/manage-benefits/overpayments",
        "checked": null,
        "note": "Not confirmed in POMS during this build: GN 02210.010 still showed a 10% proposed rate when fetched on 2026-11-27. The app always prefers the rate printed on your letter."
      }
    },
    "timing": {
      "mailing_presumption_days": {
        "value": 5,
        "cite": [
          "cfr_404_901",
          "cfr_416_1336"
        ],
        "text": "SSA assumes you received a notice 5 days after the date printed on it, unless you show it arrived later."
      },
      "nonwork_day_extension": {
        "value": true,
        "cite": [
          "cfr_404_3"
        ],
        "text": "If the last day of a period falls on a weekend or federal holiday, the action counts as on time if done the next business day. This app never relies on that extension."
      }
    },
    "title2": {
      "label": "Title II (retirement, survivors or disability insurance, SSDI)",
      "reconsideration_days": {
        "value": 60,
        "cite": [
          "cfr_404_909",
          "gn_02201_025"
        ],
        "text": "Ask for reconsideration within 60 days after you receive the notice."
      },
      "protect_window_days": {
        "value": 30,
        "cite": [
          "cfr_404_502a",
          "cfr_404_506"
        ],
        "text": "If you ask for waiver or reconsideration within 30 days of the date of the notice, recovery does not begin until SSA decides. This is the regulation's date and the safest target."
      },
      "recovery_start_days": {
        "value": 90,
        "cite": [
          "gn_02201_011"
        ],
        "text": "SSA's current manual says it does not start recovery until 90 days after it notifies you."
      },
      "stop_on_request": {
        "cite": [
          "gn_02201_011",
          "gn_02250_002",
          "cfr_404_506"
        ],
        "text": "Asking for reconsideration or waiver, or asking SSA to explain the overpayment, stops recovery from the month you ask. A waiver request made after 30 days still stops recovery until SSA's first waiver decision, and amounts taken in the month you asked and later should be refunded."
      },
      "after_denial": {
        "cite": [
          "gn_02201_025",
          "cfr_404_506"
        ],
        "text": "If reconsideration is denied, recovery begins or resumes in 60 days even if you request a hearing, unless a waiver request is still pending. If waiver is denied after the personal conference, recovery begins even if you appeal."
      },
      "default_withholding": {
        "cite": [
          "ssa_withholding_2025",
          "gn_02210_010"
        ],
        "text": "Default withholding from Title II benefits for a new overpayment. Your letter states the actual proposed amount.",
        "periods": [
          {
            "from": null,
            "to": "2024-03-24",
            "rate": 1,
            "label": "100% of the monthly benefit"
          },
          {
            "from": "2024-03-25",
            "to": "2025-04-24",
            "rate": 0.1,
            "label": "10% of the monthly benefit (100% was announced for some notices from late March 2025)"
          },
          {
            "from": "2025-04-25",
            "to": null,
            "rate": 0.5,
            "label": "50% of the monthly benefit"
          }
        ]
      }
    },
    "ssi": {
      "label": "Title XVI (Supplemental Security Income, SSI)",
      "reconsideration_days": {
        "value": 60,
        "cite": [
          "cfr_416_1409",
          "si_02220_017"
        ],
        "text": "Ask for reconsideration within 60 days after you receive the notice."
      },
      "continuation_days": {
        "value": 10,
        "cite": [
          "cfr_416_1336"
        ],
        "text": "If the notice also lowers or stops your monthly SSI and you appeal within 10 days after receiving it, your payment continues at the old amount until the reconsideration decision. You can choose to waive this to avoid a bigger overpayment if you lose."
      },
      "respond_days": {
        "value": 30,
        "cite": [
          "si_02220_001"
        ],
        "text": "If you do not respond within 30 days, automatic withholding starts 60 days after the date of the notice."
      },
      "recovery_start_days": {
        "value": 60,
        "cite": [
          "si_02220_001"
        ],
        "text": "Automatic withholding from SSI starts 60 days after the notice date if you have not responded, repaid, or asked for reconsideration or waiver."
      },
      "stop_on_request": {
        "cite": [
          "si_02220_001",
          "si_02220_017"
        ],
        "text": "Withholding stops in the month you ask for reconsideration or waiver, or ask for a different rate. A reconsideration filed within 60 days of the notice stops recovery, and amounts withheld in the month you asked and later are refunded."
      },
      "after_denial": {
        "cite": [
          "cfr_416_557",
          "si_02220_017"
        ],
        "text": "If waiver is denied after the personal conference, recovery begins even if you appeal. SSA does not stop recovery for appeals beyond reconsideration."
      },
      "default_withholding": {
        "rate": 0.1,
        "cite": [
          "cfr_416_571",
          "si_02220_016"
        ],
        "text": "SSI withholding is limited to the lower of your SSI payment or 10% of your total monthly income (countable income plus SSI), unless SSA found fraud, willful misrepresentation or concealment."
      },
      "reconsideration_methods": {
        "cite": [
          "cfr_416_1413"
        ],
        "options": [
          "Case review",
          "Informal conference",
          "Formal conference"
        ],
        "text": "For SSI you can choose how the reconsideration happens: a case review (paper), an informal conference (you can bring witnesses), or a formal conference (adds subpoenas and cross-examination)."
      }
    },
    "waiver": {
      "any_time": {
        "cite": [
          "gn_02250_001",
          "gn_02201_011"
        ],
        "text": "You can ask for a waiver at any time, even after recovery starts or ends, and again after a prior denial."
      },
      "standard": {
        "cite": [
          "gn_02250_001",
          "cfr_404_506"
        ],
        "text": "SSA waives recovery only if you were not at fault AND recovery would defeat the purpose of the Act (you need your income for ordinary living expenses), or would be against equity and good conscience, or the amount is small enough for the administrative tolerance."
      },
      "fault_burden": {
        "cite": [
          "gn_02250_005"
        ],
        "text": "SSA must point to evidence of fault. You are at fault only if you made a statement you knew or should have known was wrong, failed to report something you knew or should have known mattered, or accepted payments you knew or should have known were wrong. SSA must consider age, health, education, memory, disability and language."
      },
      "partial_period": {
        "cite": [
          "gn_02250_005"
        ],
        "text": "If you reported a change and SSA kept paying the old amount, payments after your report are presumed not to be your fault."
      },
      "ssa_error_not_enough": {
        "cite": [
          "cfr_404_507"
        ],
        "text": "SSA's own mistake does not by itself make you 'not at fault', but relying on wrong information from SSA is a recognized reason recovery can be against equity and good conscience."
      },
      "tolerance": {
        "value": 2000,
        "cite": [
          "gn_02250_350",
          "gn_02250_002"
        ],
        "text": "If the ORIGINAL overpayment was $2,000 or less, SSA presumes you are not at fault (unless there is fraud, similar fault or a duplicate check), does not require Form SSA-632, and can take the request by phone or in writing. Each overpayment is judged separately."
      },
      "tolerance_household": {
        "cite": [
          "gn_02250_350"
        ],
        "text": "Check one thing before you count on the simplified waiver for $2,000 or less: it is lost for everyone if another overpaid person in the household has an original overpayment over $2,000 (Title II: any household member; SSI: either spouse). It also does not apply if the overpayment was over $2,000 and has only been paid down to $2,000 or less."
      },
      "recon_presumed_waiver": {
        "value": 2000,
        "cite": [
          "gn_02250_350",
          "gn_02201_025",
          "si_02220_017"
        ],
        "text": "For an overpayment of $2,000 or less, a reconsideration request is treated as also asking for waiver. SSA decides the reconsideration first."
      },
      "recon_first": {
        "cite": [
          "gn_02250_002"
        ],
        "text": "If you file both, SSA decides reconsideration first, then waiver for whatever is left."
      },
      "deemed_assistance": {
        "cite": [
          "gn_02250_110"
        ],
        "programs": [
          "SSI",
          "TANF",
          "needs-based VA pension",
          "SNAP (food stamps)",
          "Medicare Part D Extra Help"
        ],
        "text": "If you or anyone in your household currently gets SSI, TANF, a needs-based VA pension, SNAP or Medicare Part D Extra Help, SSA deems recovery to defeat the purpose without reviewing your budget (once you are found not at fault)."
      },
      "deemed_fpl_percent": {
        "value": 1.5,
        "cite": [
          "gn_02250_110",
          "hhs_fpl"
        ],
        "text": "Household income at or below 150% of the federal poverty guideline, with resources inside the limits below, is also deemed to defeat the purpose. SSA does not look at expenses for this test."
      },
      "dtp_margin": {
        "value": 250,
        "cite": [
          "gn_02250_100"
        ],
        "text": "You need substantially all your income if it does not exceed your ordinary and necessary monthly expenses by more than $250."
      },
      "dtp_resources": {
        "single": 6000,
        "two": 10000,
        "each_additional": 1200,
        "cite": [
          "gn_02250_100"
        ],
        "text": "Resource limits for the waiver test: $6,000 for one person, $10,000 for two, plus $1,200 for each additional household family member."
      },
      "equity_examples": {
        "cite": [
          "gn_02250_150"
        ],
        "items": [
          "You relied on wrong information from SSA or another official source",
          "You changed your position for the worse because of the payments (for example signed a costlier lease, took on debt, or cut work hours)",
          "You gave up a valuable right (for example turned down other help or left a job) because of the payments",
          "You reasonably believed SSA counted net pay rather than gross, or excluded earnings from before entitlement",
          "The overpayment came from a beneficiary's death or the family maximum",
          "You were overpaid as a child while you had a representative payee"
        ],
        "text": "No income or resource limit applies to 'against equity and good conscience'."
      },
      "fraud_dismissed": {
        "cite": [
          "gn_02250_001"
        ],
        "text": "Waiver requests on overpayments caused by fraud or similar fault are dismissed. If your letter mentions fraud, get legal help before you respond."
      },
      "ssi_resources_50": {
        "value": 50,
        "cite": [
          "gn_02250_350",
          "gn_02250_090"
        ],
        "text": "SSI only: if the overpayment happened because countable resources were over the limit by $50 or less, SSA must find you not at fault and waive it unless there is clear evidence you knowingly failed to report."
      }
    },
    "rate_change": {
      "min_monthly": {
        "value": 10,
        "cite": [
          "gn_02210_030",
          "si_02220_026"
        ],
        "text": "SSA will not set a rate below $10 a month."
      },
      "months_no_financials": {
        "value": 12,
        "cite": [
          "gn_02210_030",
          "si_02220_026"
        ],
        "text": "SSA tries first to agree on a rate that repays everything within 12 months. No income or expense information is needed for that."
      },
      "months_with_financials": {
        "value": 60,
        "cite": [
          "gn_02210_030",
          "si_02220_026"
        ],
        "text": "If 12 months is not possible, SSA tries for 60 months and records your resources, income and expenses."
      },
      "beyond_60_form": {
        "cite": [
          "gn_02210_030",
          "si_02220_026"
        ],
        "text": "If your rate would take longer than 60 months, you complete Form SSA-634 so SSA can review your living expenses."
      },
      "title2_beyond_60_guide": {
        "resources_below": 3000,
        "cite": [
          "gn_02210_030"
        ],
        "text": "Title II: a rate taking longer than 60 months may be approved if resources are below $3,000 and income does not exceed your adjusted expenses."
      },
      "not_receiving": {
        "cite": [
          "gn_02210_180",
          "si_02220_016"
        ],
        "text": "If you no longer get benefits, ask for an installment agreement. Title II debts may otherwise go to tax refund offset."
      },
      "fraud": {
        "cite": [
          "gn_02210_030",
          "si_02220_026"
        ],
        "text": "Lower rates are generally not approved when SSA found fraud or similar fault."
      }
    },
    "campos": {
      "note": "Campos v. Kijakazi, No. 21-cv-05143 (E.D.N.Y.). SSA's instructions date the settlement January 20, 2024 (final); Justice in Aging says the court approved it in November 2023. SSI (Title XVI) only. Months are 'YYYY-MM' and inclusive.",
      "class_window": {
        "from": "2020-03",
        "to": "2023-04",
        "cite": [
          "ssa_em_24005",
          "ssa_campos"
        ],
        "text": "SSA's instructions say a Campos class member is someone who had an SSI overpayment for any month from March 2020 through April 2023."
      },
      "waiver_window": {
        "from": "2020-03",
        "to": "2020-09",
        "cite": [
          "ssa_em_24005",
          "jia_campos"
        ],
        "text": "Under SSA's instructions, an SSI overpayment for months from March through September 2020 can get a Campos waiver without you doing anything. Money already collected on it is returned under SSA's normal underpayment rules, which the class lawyers say can include using it to pay another overpayment you owe."
      },
      "waiver_exclusions": {
        "cite": [
          "ssa_em_24005"
        ],
        "text": "Not every overpayment from those months qualifies. SSA's instructions leave out overpayments that came from an automatic interface (the instructions name Veterans Affairs and Social Security) rather than a manual action, overpayments involving fraud, similar fault or misuse by a representative payee, and overpayments already waived."
      },
      "notices": {
        "cite": [
          "ssa_em_24005"
        ],
        "text": "SSA began mailing Campos settlement notices to class members in February 2025 and expected to finish in June 2025."
      },
      "notices_content": {
        "cite": [
          "jia_campos_advocates"
        ],
        "text": "The class lawyers said the notices would explain how to ask for a waiver."
      },
      "late_letter": {
        "after": "2025-10-01",
        "cite": [
          "ssa_em_24061",
          "jia_campos"
        ],
        "text": "SSA said it expected to apply Campos waivers by summer 2025."
      },
      "rights_kept": {
        "cite": [
          "jia_campos_advocates",
          "jia_campos"
        ],
        "text": "The settlement does not stop you from asking for reconsideration, asking for a waiver, or appealing."
      },
      "argue_campos": {
        "cite": [
          "jia_campos_advocates"
        ],
        "text": "If SSA has not applied a Campos waiver and you think you should have received one, you can ask for a waiver or appeal and say so."
      },
      "title2_excluded": {
        "cite": [
          "ssa_em_24005"
        ],
        "text": "The Campos settlement covers only SSI. SSA's instructions say Title II overpayments from March through September 2020 are not eligible for a Campos waiver."
      },
      "streamlined_2020": {
        "cite": [
          "ssa_em_24005"
        ],
        "text": "SSA's instructions also tell staff to keep using a streamlined waiver process for qualifying overpayments from March through September 2020 that do not get a Campos waiver. Ask SSA whether it applies to you."
      },
      "covid_fault": {
        "from": "2020-03",
        "cite": [
          "ssa_em_24005"
        ],
        "text": "For Title II and SSI overpayments in any month since March 2020, SSA's instructions tell staff deciding a waiver to consider and write down COVID-19 circumstances you describe that kept you from contacting SSA. The examples include: you tried to contact SSA but could not visit, mail, call or travel because of the pandemic; travel restrictions; child or family care changes from stay-at-home or school-at-home orders; your own COVID-19 illness or a related serious illness; or your representative payee or an immediate family member dying or becoming seriously ill from COVID-19 or a related illness. The list is not complete."
      }
    },
    "good_cause": {
      "cite": [
        "cfr_404_911",
        "cfr_416_1411",
        "gn_03101_020"
      ],
      "text": "Missed the 60-day appeal deadline? Ask anyway and explain why in writing (illness, a late or misread notice, wrong information from SSA, and similar reasons can count as good cause)."
    },
    "fpl": {
      "year": 2026,
      "cite": [
        "hhs_fpl"
      ],
      "areas": {
        "contiguous": {
          "label": "48 states and DC",
          "base": 15960,
          "each_additional": 5680
        },
        "alaska": {
          "label": "Alaska",
          "base": 19950,
          "each_additional": 7100
        },
        "hawaii": {
          "label": "Hawaii",
          "base": 18360,
          "each_additional": 6530
        }
      }
    },
    "forms": {
      "SSA-561": {
        "title": "Request for Reconsideration",
        "official_url": "https://www.ssa.gov/forms/ssa-561.html",
        "use": "You disagree that you were overpaid, or with the amount or months."
      },
      "SSA-632": {
        "title": "Request for Waiver of Overpayment Recovery",
        "official_url": "https://www.ssa.gov/forms/ssa-632.html",
        "use": "You agree (or might lose the dispute) but it was not your fault and repaying would leave you unable to cover basic living costs, or would be unfair."
      },
      "SSA-634": {
        "title": "Request for Change in Overpayment Recovery Rate",
        "official_url": "https://www.ssa.gov/forms/ssa-634.html",
        "use": "You will repay but cannot afford the amount SSA plans to withhold."
      },
      "SSA-454": {
        "title": "Continuing Disability Review Report",
        "official_url": "https://www.ssa.gov/forms/ssa-454.html",
        "use": "SSA's long form for a disability review. The organizer gets your answers ready."
      }
    },
    "causes": {
      "work": {
        "label": "Work or earnings while on disability (SSDI)",
        "program": "title2",
        "tip": "Ask for the month-by-month list SSA used. Check that trial work months, the extended period of eligibility, and work expenses or subsidies were counted, and that SSA used the right months. Pay stubs and your reports to SSA are your best evidence.",
        "cite": [
          "gn_02201_017",
          "gn_02250_150"
        ]
      },
      "earnings_test": {
        "label": "Earnings above the limit before full retirement age",
        "program": "title2",
        "tip": "Compare the earnings SSA used with your W-2 or tax return for that year. If SSA used an estimate, send the actual figures.",
        "cite": [
          "gn_02201_017"
        ]
      },
      "ssi_income": {
        "label": "Income other than work (SSI)",
        "program": "ssi",
        "tip": "Check which months SSA counted the income in, and whether the right exclusions were applied.",
        "cite": [
          "gn_02201_017"
        ]
      },
      "ssi_resources": {
        "label": "Savings or resources over the SSI limit",
        "program": "ssi",
        "tip": "If the excess was $50 or less, SSA must waive it unless there is clear evidence you knowingly failed to report. Check the account balances SSA used for each month.",
        "cite": [
          "gn_02250_090",
          "gn_02250_350"
        ]
      },
      "living": {
        "label": "Living arrangement, household or help with rent or food (SSI)",
        "program": "ssi",
        "tip": "Write down who lived with you and who paid what, month by month. Rent you paid your share of may change the result.",
        "cite": [
          "gn_02201_017"
        ]
      },
      "marital": {
        "label": "Marriage, divorce or a household member's income",
        "program": "any",
        "tip": "Check the dates SSA used for the change.",
        "cite": [
          "gn_02201_017"
        ]
      },
      "facility": {
        "label": "Stay in a hospital, nursing facility or jail",
        "program": "any",
        "tip": "Check the admission and discharge dates SSA used.",
        "cite": [
          "gn_02201_017"
        ]
      },
      "other_benefit": {
        "label": "Another benefit or pension (workers' comp, public pension, VA)",
        "program": "any",
        "tip": "Check the start date and monthly amount SSA used for the other benefit.",
        "cite": [
          "gn_02201_017"
        ]
      },
      "computation": {
        "label": "SSA calculated the benefit wrong",
        "program": "any",
        "tip": "Overpayments caused by SSA's own computation are often found not to be your fault. Say so plainly in your waiver request.",
        "cite": [
          "gn_02250_016"
        ]
      },
      "death": {
        "label": "Payment after a beneficiary died",
        "program": "any",
        "tip": "The estate or a family member who received the money can ask for waiver. An overpayment caused by a death can be against equity and good conscience.",
        "cite": [
          "gn_02250_150",
          "gn_02250_001"
        ]
      },
      "unknown": {
        "label": "The letter does not say or I cannot tell",
        "program": "any",
        "tip": "Ask SSA in writing to explain how and when the overpayment happened. For Title II, asking for an explanation also pauses recovery.",
        "cite": [
          "gn_02201_017",
          "gn_02201_011"
        ]
      }
    }
  };
  if (typeof module === 'object' && module.exports) module.exports = RULES;
  else root.BN_RULES = RULES;
})(typeof self !== 'undefined' ? self : this);
