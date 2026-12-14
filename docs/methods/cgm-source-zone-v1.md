# Declared CGM source clock v1

Research/access and implementation date: **2026-12-14**. The existing copper/ivory interface remains a proposal for the user's visual acceptance.

Import now accepts an optional named source timezone and an explicit repeated-time policy. A pasted-CSV preview continues the input workflow prepared in draft PR #12, using current main's shared import constructor so all timestamp and exclusion receipts survive. The original draft checkout is unchanged. This does not clear its separate native file-save/open gate.

## Target and assumptions

The target is the UTC instant corresponding to each supported offset-free source wall time, **conditional on the user's declared zone, chosen policy and the current runtime's zone rules**. This is deterministic interpretation, not an estimate of the true source clock, a probabilistic uncertainty interval, clock calibration or clinical validation.

- With no declaration, existing device-zone behavior is retained, including its earlier occurrence for a repeated time. This fallback is visible in the form. Existing stored readings are never migrated or reinterpreted automatically.
- With a declaration, calendar/clock fields are validated independently of the importing device. A wall time with no inverse candidate is excluded. One candidate is accepted. Two candidates default to exclusion (`reject`); `earlier`/`later` choose the first/last UTC candidate only when the user has supporting source evidence. A selection records an assumption, not verified evidence.
- Explicit `Z` and numeric-offset inputs keep their supplied instants. The optional declaration does not override an offset, including one inconsistent with named-zone rules. Bracketed IXDTF annotations are not accepted by this parser. Numeric-only zone declarations are rejected; use a supported named zone or put the offset in each timestamp.
- One declaration applies to the entire import. Travel, mixed source zones, per-row zone changes, device drift and source-specific clock corrections are unsupported. Keep the original export.
- Date-only CGM records remain invalid. Existing calendar, clock, numeric, unit and glucose-bound gates apply. Fractions retain the existing millisecond precision. Last eligible duplicate wins **after** interpretation; original duplicate contents are not reconstructed.

Candidate enumeration reuses the existing endpoint-offset resolver, moved without a numerical change to `wall-time.ts`. It tests offsets at nominal wall-as-UTC ±24 hours, verifies inverse offsets, and assumes no hidden excursion between equal endpoint offsets. It uses host `Intl`, not a bundled/pinned time-zone database. The selected references cover 15 zones, historical second offsets, 30-minute and large political shifts, and year boundaries; they are not exhaustive engine conformance.

The existing duration-weighted summary recipe is unchanged. Rejection may change retained support, endpoints, inferred cadence and outputs. Coverage still uses the retained first/last observation window; it does not recover excluded endpoint duration or correct selection bias. Inspect rejection counts and retain the original source before interpreting summaries. Earlier/later sensitivity is calculated over **retained** readings only: readings rejected at import can be reconsidered only by previewing the original source again with another policy.

## Receipts and compatibility

New declared imports add optional `timestampProvenance.localTimeInterpretation = {origin: "user-declared", timeZone, repeatedTimePolicy}`. `deviceTimeZone` continues to record the actual import device; report display zone remains separate. The local-time audit and sensitivity analysis use the declared zone when present, otherwise the captured device zone. Even a declared earlier/later choice leaves repeated readings flagged for source review.

The existing `eligibleModes.device-local` and `counts.deviceLocalReadings` JSON keys remain for compatibility. In this schema they count **offset-free input/retained text**, including declared-zone imports; the new interpretation block identifies which zone was used. They must not be read as proof that the import device zone was applied.

Rejected repeats receive `timestamp-local-repeated`, with full counts and the existing first-200 example/omission rules. Timestamp rejection keeps priority over a simultaneous glucose error. Old diagnostic metadata missing only this new count is read as zero without mutation; missing existing fields remain inconsistent. Legacy timestamp metadata remains unrecorded. The v1 receipts and v2 report have additive fields, with no existing field removed. Older software's strict diagnostic reader may not understand the new reason key; use the current reader.

Timestamp auditing checks shape, counts and captured text/offset arithmetic. It does not authenticate the declared zone/policy or independently certify that the captured policy was applied. Malformed interpretation metadata is withheld. Unsupported current-runtime zone rules produce an unassessed local audit. Import-time tzdb version is still not captured, so a future runtime may classify candidates differently.

## Interface and local workflow

**Import Data → Review the source clock → Paste a CGM CSV export → Preview pasted CGM → Save reviewed data.** CSV/TSV and the first Excel worksheet share the same unit and clock options. The source-zone field, repeated-time selector and preview receipt use the established typography, cards and palette. Labels and help describe the fallback and assumptions. Source-zone edits reset the policy to exclusion. Zone, policy, glucose-unit and pasted-text edits clear a pending CGM preview; other pending import types are preserved when only CGM settings change. Controls are disabled during an asynchronous file read.

Pasted input has the same 30 MiB UTF-8 limit as file input and is labelled `pasted-cgm.csv`; this label is not an original-file identity or hash. Parsing is local. Reports shows the captured declared zone and policy alongside the report display zone, exclusions, candidate instants and retained-reading sensitivity. Choosing a policy does not write to saved data until **Save reviewed data**.

## Primary references and adoption decisions

1. **[`js-temporal/temporal-polyfill` v0.5.1](https://github.com/js-temporal/temporal-polyfill/blob/f3c07e503632ddf7ff918066f2eb30a9dcfa06ff/lib/ecmascript.ts)**, commit `f3c07e503632ddf7ff918066f2eb30a9dcfa06ff`; methods `GetNamedTimeZoneEpochNanoseconds` and disambiguation logic; [ISC license](https://github.com/js-temporal/temporal-polyfill/blob/f3c07e503632ddf7ff918066f2eb30a9dcfa06ff/LICENSE) inspected. The before/after-offset strategy and explicit reject/earlier/later choices inform candidate interpretation. The existing adapted millisecond resolver is reused, not a new polyfill dependency; the [ISC notice](../licenses/temporal-polyfill-ISC.txt) is preserved. Our skipped-time gate always excludes rather than shifting a clock time through a gap.
2. **[RFC 9557](https://www.rfc-editor.org/rfc/rfc9557.html)**, April 2024, especially §§2 and 3.4, accessed 2026-12-14. A UTC offset and named-zone information have different semantics and may be inconsistent. This informed separate declaration/offset receipts and visible assumptions. This application does not implement the RFC's suffix syntax or claim full conformance. IETF Trust/BCP 78 notice inspected; no RFC text or code component copied.
3. **[Chronos-Bolt Small model card](https://huggingface.co/amazon/chronos-bolt-small)**, revision [`772f3d25d38aec6d914c8949dab4462e2d46f5d8`](https://huggingface.co/amazon/chronos-bolt-small/commit/772f3d25d38aec6d914c8949dab4462e2d46f5d8), Apache-2.0, and the original **[Chronos paper, arXiv:2403.07815v2](https://arxiv.org/html/2403.07815v2)** (subsequently TMLR 2024, as cited by the card). Screened patch/quantile forecasting, WQL/MASE evaluation and the original paper's missing-value tokens and qualitative limitations. General forecasting benchmarks do not identify the true occurrence of a repeated source clock. No model, dataset or weights were installed/run, no clinical performance was reproduced, and forecasts are not used to repair source timestamps. This decision keeps future predictive evaluation separate from deterministic source interpretation.

A focused bioRxiv search did not yield a directly applicable, verified source-clock method for this bounded change. Search snippets were not treated as inspected methods, and no preprint result from them was adopted. No private records were read or uploaded; no paid/gated service or dependency was introduced.

## Reproduction and actual validation

```bash
npm test
npm run typecheck
npm run build
python3 scripts/benchmarks/cgm-source-zone-reference.py
TZ=Asia/Shanghai node --import tsx scripts/benchmarks/cgm-source-zone.ts
npm run start -- --hostname 127.0.0.1 --port 3133
```

- **264 tests pass**: 254 prior tests plus 10 new tests, including 210 policy outcomes pinned to prior independent Python candidate sets; explicit offsets, invalid settings, timestamp-rejection priority, duplicate handling, cross-device storage/reporting, old metadata, malformed declarations and Excel projection are covered. Typecheck and production build pass.
- **Fresh independent Python `datetime/ZoneInfo` reference:** 35 wall-time cases × three policies × two import-device zones = **210/210**, across 15 source zones. Expected candidate instants were regenerated by Python round trips, not taken from TypeScript output. Each device accepted 69 and held 36 cases. Runtime versions, TZif fingerprints and full outcomes are [recorded](../validation/cgm-source-zone-reference-2026-12-14.json).
- **Descriptive 30-day fixture:** 8,640 five-minute wall-time records, constant 6 mmol/L, New York source on a Shanghai device. Reject holds 12 repeats (8,628 retained); earlier/later retain 8,640. All timestamp/row audits remain internally consistent, recorded instants match zone candidates, report generation does not mutate stored data, and summaries equal the existing recipe. Parsing took about 103–185 ms and reporting 266–356 ms in one local Node run; these are not browser latency/quota guarantees. See [run record](../validation/cgm-source-zone-performance-2026-12-14.json) and [small reproducible report](../validation/cgm-source-zone-example-2026-12-14.json).
- **Production browser, isolated loopback origin 3133:** real pasted input → preview → reviewed save → Reports → reload was verified using three invented rows. Declared New York/later retained `06:30Z` and `06:35Z`, excluded the skipped spring row, and preserved the zone/policy, counts and mean 7.00 mmol/L. Default rejection and invalid-zone errors were observed. Pending-preview invalidation was exercised. Native disclosures exposed the skipped row, two candidate pairs and all three retained-reading scenarios. Desktop and 390/320 px layouts were inspected; no page overflow was measured, with the narrow preview table scrolling within its container.

These checks do not establish source evidence, clinical validity, full screen-reader/print coverage, browser file-chooser import or native export saving/opening. PR #12's download gate remains unverified. Screenshots contain invented data and remain proposals:

- [Desktop import](../screenshots/symphony-source-clock-desktop-2026-12-14.jpg)
- [390 px source controls](../screenshots/symphony-source-clock-mobile-2026-12-14.jpg)
- [Desktop saved report](../screenshots/symphony-source-clock-report-desktop-2026-12-14.jpg)
- [320 px expanded report](../screenshots/symphony-source-clock-report-320-2026-12-14.jpg)

Next: a separate, explicit analysis/display-zone choice and user feedback within the same visual scheme. Before resuming PR #12, reconcile its prepared pasted-input code with this shared constructor/clock flow, retain all four audits/sensitivity outputs, and complete the native file-save/open plus combined validation gates.
