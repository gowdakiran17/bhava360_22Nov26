# Period verification

Run `pnpm period:verify` for the five-profile comparison, repeatability and Tier C contracts. This separate Vitest project exercises 450 real engine/composer/projection combinations. Run it under both `TZ=UTC` and `TZ=America/Los_Angeles`. Each comparison uses the same viewer city, language, calendar date and period for the two people. The approval overlay is synthetic and exists only during composition in the test process.

The comparison deduplicates the source signals attached to displayed lines and counts equal English reading texts across ten profile pairs per date and period. The metric uses the ordered text of the projected lines, excluding identifiers, diagnostic evidence and standalone dates. Testing a profile switch repeats the original inputs on the same engine instances. Dev exercises unknown time and Asha exercises the other Moon-chart precision, ±1 hour.

From the repository root, activate the project Python environment and run `python tests/golden/verify_period.py`. Python computes the reference with pyswisseph/Moshier. A separate Node process emits engine observations. Comparisons include complete contact lists and both edges of slow passes, including clipping at the viewer's civil month. The tolerances are one minute for crossings and two minutes for horizon events.

## KB additions under review

| Proposed default | Approval |
| --- | --- |
| The 30 synthetic verification dates in dates.json. Reproduce the calendar with `python tests/period/scan_dates.py`. | draft |
| Identical complete reading texts should occur only for identical evidence. Report the observed pair count as an internal metric. | draft |

## Copy lint and Jyoti review

Run `pnpm period:lint` to check source copy and composed consumer lines in English, Kannada and Hindi. Findings include the key, locale, text and reason. A finding exits with status 1. `pnpm period:verify` includes this gate. The advice check looks for unqualified instructions sentence by sentence. Native reviewers still assess idiom and tone.

Run `pnpm period:pack` to generate separate Markdown and CSV files for each language in the ignored `review-pack/` directory. Each file contains 45 views. The seven daily readings carry each fixture's copy history through the first complete Monday–Sunday week of the fixture calendar. The weekly and monthly views cover that same week and month. The pack uses a synthetic approval overlay. Numbered evidence chains are internal review material.

| KB additions for Jyoti's review | Approval |
| --- | --- |
| Default lint vocabulary and advice patterns in the three required locales | draft |
| Seven rubric columns and review bar printed by the pack generator | draft |
| Revise the opening instruction in `numerology.pythagorean.personal-day-1` (writing an opening line) and `personal-day-4` (putting a tool away) in EN, KN and HI. Each opening sentence needs its own optional wording. | draft |
