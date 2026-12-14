# CGM local-time candidate audit v1

2026-12-14 extension: the audit uses a captured user-declared source zone when present, otherwise the captured import-device zone. The candidate resolver is shared with declared-zone import; see [source-clock method](cgm-source-zone-v1.md). Historical device-only validation below remains scoped to its original release.

Research/access date: 2026-12-11. Method: `symphony-cgm-local-time-audit-v1`.

Personal report v2 now adds `cgm.localTimeAudit`. It identifies retained offset-free readings whose wall-clock text maps to two possible instants in the **recorded import device zone**, or whose stored instant does not match that zone's current rules. The source zone remains an unverified assumption. No stored readings, import choices, estimators or rendered interface are changed. This is a timestamp-quality audit; it does not resolve folds or introduce an analysis-zone selector.

## Target and assumptions

For each retained offset-free timestamp text `w` and recorded zone `z`, the target is the set of UTC millisecond instants that map to `w` under the current report runtime's named-zone rules. Zero candidates indicates a skipped wall time; one indicates an ordinary time; two indicate a repeated time. The stored instant is separately compared with this set. Repeated readings require source review even when the recorded earlier/later instant belongs to the set. Explicit `Z`, numeric-offset and negative-zero-offset text already locates an instant and is not reinterpreted through the recorded zone; none of those forms authenticates a source zone.

The audit first requires internally consistent timestamp provenance. Legacy or inconsistent provenance yields `unassessed`, null counts and `needs-source-review`; it cannot be upgraded to zero ambiguity. Missing/unsupported recorded zones leave known local counts unassessed. There is no fallback to the current device zone. Zone aliases retain the recorded name and report the resolver's `resolvedRuleZone` separately.

### Candidate construction

The resolver adapts the before/after-offset strategy inspected in the pinned Temporal polyfill. It uses native `Intl.DateTimeFormat`, ISO calendar/Latin digits, `longOffset` and millisecond arithmetic. It does not install the polyfill or a timezone database.

1. Validate the supported offset-free date-time grammar and derive nominal wall milliseconds by treating its fields as UTC. Fractional seconds retain the existing parser's millisecond truncation.
2. Read named-zone offsets at nominal wall time minus and plus 24 hours. Preserve offset seconds, including historical non-minute offsets.
3. Subtract each distinct offset from nominal wall time. Retain a candidate only if its actual zone offset maps it back to exactly the original wall milliseconds. Return unique candidates in instant order.

This relies on the same endpoint assumption described in the reference strategy: equal offsets at the two probes imply no hidden offset excursion within the interval. It is not an exhaustive transition-table enumeration or formal Temporal implementation. Supported offsets must have magnitude below 24 hours; unsupported formatter output is unassessed, never guessed. Selected large transitions and historical offsets are independently checked below. Per-audit offset caching avoids repeated formatter calls without sharing mutable source results between reports.

The host runtime supplies current zone rules. Import-time tzdb versions were not captured in existing receipts. A mismatch may reflect an incorrect zone/offset claim **or** changed host rules; it is not proof of file tampering. Rule agreement also cannot authenticate a coordinated fabricated zone/offset claim, source device clock, sensor time or person identity. A test explicitly demonstrates that limit.

## Output and review states

`counts` partitions retained readings into explicit-offset and device-local readings. Local readings partition into ordinary, repeated, skipped and unassessed. `recordedInstantMismatches` overlaps those local classes and counts assessed records whose stored instant is absent from the candidate set. No mismatch is invented for an unassessed record.

`status` describes assessment completion (`assessed`, `partially-assessed` or `unassessed`), not source validity. `review` is `needs-source-review` when repeated times, mismatches or unassessed local readings exist; otherwise it is `no-local-ambiguity-detected` under the stated assumptions. This latter state is not a verified clock or confirmed source zone.

Up to 100 issue examples appear in **retained chronological order**, with parsed source-record positions, an 80-code-point timestamp excerpt/truncation flag, recorded instant, classification, candidate instants and recorded candidate (`only`, `earlier`, `later`, `neither` or null when unassessed). Full counts continue beyond that cap; `omittedExamples` is exact. Positions are nonempty parsed-table record positions, not physical CSV/worksheet lines. Excerpts may contain private data; truncation is not anonymization. Unsupported/missing provenance has unknown omitted examples, expressed as null.

Only retained receipts are assessed. Rejected and duplicate-replaced text cannot be reconstructed. Candidate alternatives are not independent measurements, probabilities, confidence intervals or a missingness correction. Current summaries still describe the existing normalized instants/support model; they are not recomputed over alternative assignments, and the JSON audit flag is not yet shown as a dedicated GUI warning. Source/analysis-zone review and an explicit repeated-time policy remain unfinished.

## Primary references

1. **TC39 Temporal [time-zone/disambiguation guide](https://tc39.es/proposal-temporal/docs/timezone.html)** and [PlainDateTime conversion options](https://tc39.es/proposal-temporal/docs/plaindatetime.html), accessed 2026-12-11. The distinction between wall time and exact instants, and earlier/later/reject handling, informed candidate sets and the unresolved-source review state. Repository BSD license inspected. No specification conformance or automatic source disambiguation is claimed.
2. **`js-temporal/temporal-polyfill` v0.5.1**, commit [`f3c07e503632ddf7ff918066f2eb30a9dcfa06ff`](https://github.com/js-temporal/temporal-polyfill/tree/f3c07e503632ddf7ff918066f2eb30a9dcfa06ff), [`GetNamedTimeZoneEpochNanoseconds` in `lib/ecmascript.ts`](https://github.com/js-temporal/temporal-polyfill/blob/f3c07e503632ddf7ff918066f2eb30a9dcfa06ff/lib/ecmascript.ts#L2693). Inspected endpoint-offset candidate construction, round-trip verification and its equal-endpoint assumption. The resolver is a limited millisecond/native-Intl adaptation; the library was not installed. Both pinned `package.json` and `LICENSE` specify **ISC**, with [notice retained](../licenses/temporal-polyfill-ISC.txt). No new dependency or paid/gated service was added.
3. **Python [ZoneInfo](https://docs.python.org/3/library/zoneinfo.html)**, PSF license, accessed 2026-12-11. `fold=0/1` plus UTC round trips provided independently computed expected candidate sets. Expectations come from Python/system TZif, not the implementation under test. Python 3.13.7/system tzdata `2026f-rearguard` were compared with Node 24.7.0/ICU 77.1/tz `2025a`; database hashes and runtime versions are recorded in the artifact. Selected agreements do not establish equivalence of those database releases.

Also screened the [Chronos-2 Hugging Face card](https://huggingface.co/amazon/chronos-2) (Apache-2.0), its training/evaluation links and the [Chronos arXiv abstract](https://arxiv.org/abs/2403.07815v3). Forecasting claims do not establish timestamp candidate validity; no model was installed, evaluated or used to infer missing readings. A bioRxiv search returned the [Lab Streaming Layer preprint](https://www.biorxiv.org/content/10.1101/2024.02.13.580071v1.full), but full-text opening was inaccessible. Search excerpts were not treated as verified methods, and no clock-synchronization method or numerical claim was adopted. Public performance/preprint findings are distinct from local reference results.

## Validation and reproduction

```bash
python3 scripts/benchmarks/cgm-local-time-reference.py --output /tmp/cgm-local-time-reference.json
TZ=UTC npx tsx scripts/benchmarks/cgm-local-time-audit.ts
npm test
npm run typecheck
npm run build
```

All **229 tests** pass (202 prior + 27 new), including 35 frozen Python candidate-set cases across 15 zones: 17 ordinary, nine repeated and nine skipped times. Cases include 30-minute and 23-hour backward shifts, a skipped date, fractional seconds with millisecond truncation, historical offsets with seconds and supported year edges. The [independent reference artifact](../validation/cgm-local-time-zoneinfo-2026-12-11.json) retains expected/actual candidates and database provenance. Candidate-set comparisons are stronger than checking only the default earlier instant; they remain a selected reference suite, not all-zone conformance or clinical validation.

Integration tests cover a real synthetic New York parser import serialized then reported in Shanghai, explicit offsets, later fold claims, internally consistent wrong-zone/skipped-time claims, missing/unsupported zones, legacy/inconsistent metadata, capped examples, long fractions and a coordinated-fabrication counterexample. Existing 29 parser timestamp outcomes and prior diagnostic tests continue to pass.

The [8,640-reading local benchmark](../validation/cgm-local-time-reference-2026-12-11.json) crosses the New York backward change: all 12 repeated-hour readings are flagged, with zero mismatched recorded instants. Exact source JSON is unchanged before/after audit and report creation. Hand-checkable constant-glucose expectations remain mean 6 mmol/L, 43,200 observed minutes, 43,260 elapsed minutes, coverage 99.86130374479889% and observed TIR 100%. A local audit took about 75 ms and full report about 169 ms; these are one-run descriptive measurements, not browser latency/memory guarantees. The local-time audit adds 4,448 UTF-8 JSON bytes to that report and does not add stored import metadata.

The [example JSON](../validation/cgm-local-time-example-2026-12-11.json) is actual report output from invented imported readings, not a mock clinical result. Typechecking and production build pass. No rendered interface changes or browser actions were performed; the existing PR #12 manual file-save/open handoff remains pending, and visual acceptance is not recorded.
