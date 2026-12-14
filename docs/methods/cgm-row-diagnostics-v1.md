# CGM rejected-record diagnostics v1

2026-12-14 additive extension: `timestamp-local-repeated` records exclusions under a declared zone's default reject policy. Old metadata missing only this newly introduced count reads as zero without modifying storage. See [source-clock method](cgm-source-zone-v1.md); historical validation below describes the original release.

Access/research date: 2026-12-10. Method: `symphony-cgm-row-diagnostics-v1`.

New CGM imports explain excluded records in personal report JSON. The CSV/TSV parser, Excel projection, shared reviewed-import constructor, local storage object and `createReport` all carry the same diagnostic data. The existing Import interface still shows its aggregate warning/error; this revision does not introduce a row-inspection GUI. It does not rewrite existing stored data.

## Estimand and selection

The descriptive endpoint here is **the number of parsed input records excluded by each primary input-validation gate**, before timestamp deduplication. It is not the number of missing sensor observations, a missing-time denominator or a physiological/clinical endpoint. One primary reason is recorded per rejected record: timestamp validation takes priority, then glucose validation. When both fields are bad, secondary faults are not counted. Date-only text is held for missing clock information before calendar inspection.

Accepted timestamps, unit conversion (`mg/dL / 18.0182`), inclusive application input bounds of 1–40 mmol/L, last-eligible-record duplicate resolution and glucose estimators retain their existing behavior. The shared timestamp parser now exposes a structured inspection result while preserving its `Date | null` wrapper for labs and other callers. Offset-bound errors previously rejected by the runtime receive an explicit reason. Offset-free skipped wall times remain held; repeated local times retain the earlier runtime-compatible instant.

| Code | Meaning |
| --- | --- |
| `timestamp-missing` | Empty or absent timestamp field |
| `timestamp-clock-required` | Date-only text lacks an observation clock time |
| `timestamp-format-invalid` | Unsupported input grammar |
| `timestamp-calendar-invalid` | Existing UTC calendar round-trip guard fails |
| `timestamp-clock-invalid` | Unsupported hour/minute/second bounds |
| `timestamp-offset-invalid` | Numeric offset hour/minute bounds fail |
| `timestamp-unparseable` | Fallback for a non-finite runtime date; not newly observed in the reference cases |
| `timestamp-local-gap` | Import device local field round-trip fails for a skipped wall time |
| `glucose-missing` | Empty or absent glucose field |
| `glucose-not-numeric` | Existing numeric parser does not produce a finite number |
| `glucose-out-of-bounds` | Normalized value falls outside application input bounds, not a diagnosis of physiological impossibility |

## Bounded evidence and reproducibility

Every rejection contributes to full `reasonCounts` and `rejectedRecords`. Only the **first 200 rejected parsed records in source order** retain excerpts; `omittedRecords` explicitly counts the rest. This deterministic convenience sample is not random and cannot characterize later rejection text. Timestamp excerpts retain at most 80 Unicode code points; glucose excerpts at most 32. Each has its own truncation flag. Missing columns are `null`; present empty cells are `""`. The cap bounds new diagnostic excerpts, not the whole parser, imported file, valid timestamp receipts or browser memory.

`sourceRecord` and `headerRecord` are one-based, nonempty **parsed-table record positions**. Preambles count; blank records are removed; quoted embedded newlines do not create new records. They are not physical CSV line or original worksheet row numbers. Text has been unescaped and trimmed. Excel diagnostics explicitly identify the first sheet's formatted CSV projection, including all-invalid failures. Keep the original file to inspect omitted/replaced records or original cell bytes. Excerpts may contain personal data; truncation is not anonymization. Public validation artifacts contain invented inputs only.

`cgmImportData` persists the diagnostics with reviewed valid readings. All-invalid parse failures expose diagnostics to callers but cannot become successful imports; the current GUI retains its generic failure message. Header, unit and CSV-syntax failures have no fabricated row diagnostics.

Personal report v2 adds `cgm.rowDiagnostics` with `status`, `scope`, reason definitions, excerpt limits, `diagnostics` and `issues`. Legacy metadata is `unrecorded`; no rejected text/reason is reconstructed from counts. Runtime validation checks the method/schema, safe counts, cap/omission conservation, sample bounds/order/unique positions, no overlap with retained source records, category count partitions and alignment with internally consistent timestamp provenance, units and representation. Invalid metadata is flagged `inconsistent` and withheld from the validated `diagnostics` field; original storage is not changed.

The audit checks **internal consistency**, not the original-file contents or correctness of every reason. Self-consistent coordinated edits can pass; an explicit test demonstrates this. Local-gap reasons are import-time claims and are not reinterpreted in the report device's zone. The adjacent timestamp audit retains that import's device-zone context. The method does not authenticate source zones, rule versions, device clocks or file identity.

Rejected values remain excluded. Diagnostics do not impute values, locate all sensor gaps, establish a missing-at-random mechanism or correct selection bias in TIR. Summaries describe retained observations under the existing support model.

## References and implementation decisions

1. **Frictionless Python**, commit [`a89290dd78145a6b30c41da03994c8d4a00d1370`](https://github.com/frictionlessdata/frictionless-py/tree/a89290dd78145a6b30c41da03994c8d4a00d1370), especially [`errors/cell.py`](https://github.com/frictionlessdata/frictionless-py/blob/a89290dd78145a6b30c41da03994c8d4a00d1370/frictionless/errors/cell.py) and the [report guide](https://framework.frictionlessdata.io/docs/framework/report.html). Inspected typed errors, field/row positions and report structure. This informed stable reason codes and addressable parsed-record evidence. Symphony defines its own record coordinates and primary-error policy; it is not a Frictionless validator or compatible report. MIT license inspected; no code/dependency copied or installed.
2. **Great Expectations**, [result format documentation](https://docs.greatexpectations.io/docs/core/trigger_actions_based_on_results/choose_a_result_format/), plus [`expectation.py` at `a59334170ab671daf0c092e57b781634b3ec646b`](https://github.com/fivetran/great_expectations/blob/a59334170ab671daf0c092e57b781634b3ec646b/great_expectations/expectations/expectation.py). Inspected total unexpected counts versus partial results and bounded row evidence. This informed separate full counts, bounded excerpts and explicit omissions. The 200-record cap is an application choice; no claim of reproducing GX validation. Repository redirects to `fivetran/great_expectations`; Apache-2.0 license inspected. No library/code installed or copied.
3. **Yu, Umpierrez and Peng**, [arXiv:2410.03091v1](https://arxiv.org/html/2410.03091v1), 2024-10-04, CC BY 4.0. Inspected methods §2.2, estimand and missingness assumptions M1/M2: the preprint estimates population mean TIR with inverse-probability weighting under specified assumptions. Its distinction between observed-data summaries and incompletely observed trajectories informed the explicit **no bias-correction claim** here. No estimator, simulation or clinical result from that preprint was reproduced in this run, and its cohort method was not inserted into this personal record workflow.

Also screened the [Hugging Face Chronos-2 model card](https://huggingface.co/amazon/chronos-2) (Apache-2.0; access 2026-12-10). Its forecasting architecture, training-data links and benchmark claims do not establish rejected-row validity or a CGM missingness mechanism. No weights, model inference, private upload, cloud endpoint or paid service was used; model performance was not evaluated locally. A bioRxiv search found [a microneedle sensor preprint](https://www.biorxiv.org/content/10.64898/2026.10.12.758503v1.full); full text was inaccessible through the research tool, and no method/result was adopted from it.

## Local validation and reproduction

```bash
npm test
npm run typecheck
npm run build
TZ=UTC npx tsx scripts/benchmarks/cgm-row-diagnostics.ts
```

The suite has 202 passing tests (186 prior + 16 new). It replays the existing 29 frozen Python/ZoneInfo expected outcomes across seven zones (22 accepted instants, seven skipped local times held); those are independent timestamp reference values, not a new external validation of this diagnostic format. New tests cover reason precedence, declared-unit boundary behavior, duplicate retention, exact caps/omissions, Unicode, parser coordinates, missing columns, all-invalid and Excel failures, cross-zone JSON storage, legacy state and 17 malformed/contradictory metadata perturbations. A counterexample documents the authentication limit.

The [synthetic stress artifact](../validation/cgm-row-diagnostics-reference-2026-12-10.json) records actual local execution on 10,002 records: 10,000 rejected, 200 examples retained, 9,800 omitted and two exactly retained valid readings. Mean 7 mmol/L, 10 observed minutes, coverage 100% and observed TIR 100% match the explicit two-reading reference; this is not a clinical benchmark. Diagnostics add 34,713 UTF-8 serialized bytes in this case (35,629 total versus 916 without diagnostics). Timings are descriptive, and no browser storage quota is established. The [example report](../validation/cgm-row-diagnostics-example-2026-12-10.json) is actual report output after JSON serialization of invented input.

No rendered markup/styles changed and no browser actions were performed. PR #12's earlier manual browser handoff and native file-save/open gate remain pending; this backend change does not record visual acceptance or download success.
