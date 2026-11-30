# Period verification

Run `pnpm period:verify` for the five-profile comparison, repeatability and Tier C contracts. This separate Vitest project exercises 450 real engine/composer/projection combinations. Run it under both `TZ=UTC` and `TZ=America/Los_Angeles`. Each comparison uses the same viewer city, language, calendar date and period for the two people. The approval overlay is synthetic and exists only during composition in the test process.

The comparison deduplicates the source signals attached to displayed lines and counts equal English reading texts across ten profile pairs per date and period. The metric uses the ordered text of the projected lines, excluding identifiers, diagnostic evidence and standalone dates. Testing a profile switch repeats the original inputs on the same engine instances. Dev exercises unknown time and Asha exercises the other Moon-chart precision, ±1 hour.

From the repository root, activate the project Python environment and run `python tests/golden/verify_period.py`. Python computes the reference with pyswisseph/Moshier. A separate Node process emits engine observations. Comparisons include complete contact lists and both edges of slow passes, including clipping at the viewer's civil month. The tolerances are one minute for crossings and two minutes for horizon events.

## KB additions under review

| Proposed default | Approval |
| --- | --- |
| The 30 synthetic verification dates in dates.json. Reproduce the calendar with `python tests/period/scan_dates.py`. | draft |
| Identical complete reading texts should occur only for identical evidence. Report the observed pair count as an internal metric. | draft |
