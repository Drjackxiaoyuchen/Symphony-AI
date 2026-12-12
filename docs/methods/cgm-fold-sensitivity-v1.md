# CGM repeated-time sensitivity v1

Research/access date: 2026-12-12. Method: `symphony-cgm-fold-sensitivity-v1`.

Personal report v2 adds `cgm.foldSensitivity`: hypothetical recorded/all-earlier/all-later assignments for **retained** readings with repeated local clock times. It quantifies changes in observed duration-weighted summaries without modifying the primary summary, imports or stored metadata. This is a report-JSON feature; no rendered UI or automatic clock correction is added.

## Estimand, gates and scenarios

The target is the change in retained-data summary metrics under two specified timestamp assignments, conditional on the recorded import-zone assumption and current host rules. It is not a recovered true timeline, population glycemic endpoint, probability model or clinical interpretation.

The existing [local-time audit](cgm-local-time-audit-v1.md) checks candidate instants. Sensitivity is `unavailable` unless timestamp provenance is internally consistent, all retained local timestamps are assessed and no recorded-instant mismatch/skipped time exists. It is `not-needed` when no retained repeated local timestamps exist. Missing provenance, unsupported zones and rule mismatches do not become zero sensitivity.

When eligible, three rows are reported:

| Policy | Assignment |
| --- | --- |
| `recorded` | Existing normalized instants |
| `all-earlier` | Every retained repeated local timestamp uses its earlier candidate |
| `all-later` | Every retained repeated local timestamp uses its later candidate |

All other instants, including explicit offsets, remain fixed. Values and record identities are preserved. Scenario rows are sorted by assigned instant, with source-record position used only to order ties for diagnostic display. `changedReadings` counts changed timestamps; `reorderedReadings` counts changed positions relative to the retained recorded timeline. These do not establish original acquisition order.

**All repeated readings are assigned**, including those omitted from the local audit's 100 public examples. An internal collector receives candidates during the same audit pass. Capped examples are never used as the assignment list.

Each scenario checks for collisions before invoking summary calculation. Any duplicate assigned instant yields `blocked-collision`, null metrics and null deltas, even if the colliding values agree. No measurement is silently overwritten, averaged or discarded. Full collision-group and involved-reading counts continue beyond the 20-group example cap. Each example includes an assigned instant and up to 10 parsed source-record positions with explicit omissions. Positions describe parsed nonempty records, not physical CSV/worksheet lines; they can identify private measurements in an exported report.

The parent status `compared` means scenario results are available for inspection; it does not imply every scenario is computable. Consumers must inspect each row's status. Import-time exclusions and duplicate replacements are not reversed. `duplicateReplacedInputRecords` discloses the original replacement count; the analysis is conditional on retained data and cannot bound the effect of lost records.

## Support model and outputs

Computable scenarios use the existing `symphony-cgm-v1` summary recipe. For sorted distinct instants `t_i` and normalized glucose `v_i`:

- Cadence `c` is the upper median of positive adjacent intervals no longer than 20 minutes; fallback is 5 minutes when none exist.
- Each nonfinal observation has weight `w_i = min(c, t_(i+1) − t_i)`; the final observation has weight `c`. There is no interpolation across gaps.
- Observed duration is `O = Σw_i`. Each scenario's window is `W = t_last − t_first + c`; coverage is `100 O/W`.
- Mean is `Σw_i v_i/O`; population CV uses the corresponding weighted population variance. Observed TIR is `100 Σw_i I(3.9 ≤ v_i ≤ 10)/O`.

Cadence and window are **recomputed per scenario**. Changes therefore include induced differences in observation weights and denominators, rather than a fixed-window comparison. Reported metrics name their units: mean mmol/L, TIR/CV/coverage percentages, cadence/observed/window minutes, count and UTC endpoints. Deltas from recorded use percentage points for TIR, CV and coverage. Calendar-day counts, hourly profiles and GMI are deliberately absent from these scenario rows. The primary report retains its existing outputs and report-device zone.

The two uniform policies are **not exhaustive mixed assignments, extrema or confidence intervals**. A reproduced four-record counterexample gives TIR 20% under all-earlier and 26.470588% under all-later, while a mixed later/earlier assignment gives 10%. Their numeric range cannot be presented as an uncertainty bound. No missingness or selection-bias correction is applied.

Source zones remain unverified; host zone rules may differ from import-time rules. The candidate resolver's endpoint-offset assumption and unsupported-runtime limitations remain those of the preceding audit. Hypothetical policy consistency does not authenticate a source clock or prove a preferred assignment. The existing baseline estimate is not promoted to clinical validity by this comparison.

## Primary references and decisions

1. **[TC39 Temporal time-zone/disambiguation guide](https://tc39.es/proposal-temporal/docs/timezone.html)**, accessed 2026-12-12. Earlier/later disambiguation semantics informed the two explicit assignment policies. They remain hypotheses, not a new accepted source policy. The native candidate resolver and its pinned polyfill/ISC attribution are documented in the prior method; no new library is installed here.
2. **GlucoseDAO `cgm_format`**, commit [`bdedf36400be0279f3feb44c34079b7639374f81`](https://github.com/GlucoseDAO/cgm_format/tree/bdedf36400be0279f3feb44c34079b7639374f81), [`FormatProcessor.mark_time_duplicates`](https://github.com/GlucoseDAO/cgm_format/blob/bdedf36400be0279f3feb44c34079b7639374f81/src/cgm_format/format_processor.py#L100). Inspected its separate duplicate quality flag and preservation of source rows/metadata in the processing API. This informed explicit collision diagnostics. Symphony blocks colliding sensitivity metrics instead of adopting the package's keep-first quality policy, synchronization or interpolation. MIT license inspected. No code, dataset or dependency copied/installed, and its tests were not reproduced locally.
3. **Yu, Umpierrez and Peng, [arXiv:2410.03091v1](https://arxiv.org/html/2410.03091v1)**, 2024-10-04, CC BY 4.0. Methods §2.2 distinguish population mean TIR with incompletely observed trajectories from observed-data proportions and specify missingness assumptions for their estimator. This informed the explicit limit that timestamp reassignment is not missingness correction. No inverse-probability estimator, simulation or clinical result from the preprint was reproduced or integrated.

Also screened the [MOMENT-1-large Hugging Face card](https://huggingface.co/AutonLab/MOMENT-1-large) (MIT; access 2026-12-12), including its Timeseries-PILE/training-paper links and broad task/evaluation claims. Those do not provide source-clock evidence or probabilities for repeated times. No model, imputation or forecasting service was installed/evaluated, and no private data was uploaded. A bioRxiv-channel search identified a recent [dawn-phenomenon study preprint](https://www.medrxiv.org/content/10.64898/2026.11.30.26369250v1.full); opening full text was inaccessible, so methods/numerical claims were not treated as verified or adopted.

## Local validation and reproduction

```bash
python3 scripts/benchmarks/cgm-fold-reference.py --output /tmp/cgm-fold-reference.json
TZ=UTC npx tsx scripts/benchmarks/cgm-fold-sensitivity.ts
npm test
npm run typecheck
npm run build
```

The [independent reference](../validation/cgm-fold-reference-2026-12-12.json) uses Python standard-library ZoneInfo candidates and separately implemented duration arithmetic. It tests seven invented datasets / 21 scenarios: 20 computed and one blocked collision. All 355 checks pass; these include normalized inputs, statuses, positions/collisions and metric values, rather than 355 independent clinical endpoints. Maximum numeric difference was 0 with a declared tolerance of `1e-9`. Cases cover irregular New York timing, one-point fallback, Lord Howe's half-hour fold, Kwajalein's 23-hour fold, Paris's sub-minute historical shift, collisions and the mixed-assignment counterexample. Expected values come from Python, not stored Node results. Database hashes/runtime versions are retained. This independently reproduces Symphony's stated recipe; it is not a reproduction of a published clinical estimator or all-zone conformance test.

All 247 tests pass (229 prior + 18 new), including frozen Python expectations, full assignment past the 100-example cap, complete collision counts past the 20-group cap, same-valued collisions, later-recorded claims, unavailable/not-needed gates, cross-report-zone invariance, source/primary-summary preservation and disclosure of prior duplicate replacements. Existing 35 candidate-set and 29 parser-time reference cases continue to pass. Typechecking and production build pass.

The [8,640-reading performance recipe](../validation/cgm-fold-performance-2026-12-12.json) repeats 3/6/12 mmol/L values across a New York backward transition. All 12 ambiguous readings are reassigned by the later policy; each computable scenario preserves 8,640 values, mean 7 mmol/L, 43,200 observed minutes, 43,260 window minutes, coverage 99.861304% and observed TIR 33.333333%. Exact input JSON and primary statistics remain unchanged. A local run measured about 172 ms for audit plus sensitivity and 264 ms for the whole report; these are descriptive timings, not browser latency/memory/quota guarantees. The added sensitivity JSON measured 2,795 UTF-8 bytes. Equal metrics for this regular recipe do not imply folds are harmless in irregular traces.

The [example report](../validation/cgm-fold-example-2026-12-12.json) is actual output after JSON storage of invented readings. No screenshots are added because rendered markup/styles were not changed and no browser actions were performed. PR #12's manual file-save/open handoff is still pending; this work does not record visual acceptance or download success. Later integration must preserve the shared import constructor/audits and keep declared-cadence analysis separate from this current per-scenario inferred-cadence recipe until combined validation is complete.
