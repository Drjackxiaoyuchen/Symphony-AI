# Glucose × food: response atlas, phases and meal-time sensitivity

Implemented and sources reviewed **2026-12-23**. Method extension `symphony-meal-insights-v1`; the existing `symphony-meal-response-v1` estimands and gates remain unchanged. UI is proposed for user review in the same copper/ivory scheme.

## Working workflow

Open **Glucose & Diet → Food overview**. The food/response atlas plots one eligible occasion, with recorded carbohydrate/protein/fat grams against positive two-hour iAUC or peak rise. Select a point, a recipe card or a row in the accessible data table to update the linked curve, nutrition, phase results and timing cases. No fitted regression, food health score or causal ranking is generated. Equal overlapping points are also selectable in the table. Recipe cards report the eligible median area with n, using the existing strict declared-recipe identity. A single response is an observation, not a stable pattern.

My records and the in-memory invented example stay separate. Held/planned results are not plotted as zero; the existing date/search/status scope applies to the atlas, cards and reports. The complete Meal responses workflow, repeated-occasion comparison and Daily glucose remain available. The food diary links directly back to analysis. The Public study browser also shows phases and timing for its selected participant, without inferring nutrients or recipe identity.

## Estimands and assumptions

**Hourly partitions.** For an eligible recorded response, integrate `max(G(t) − B, 0)` separately over 0–60 and 60–120 min, with the *same original pre-meal median B*. Insert the supported value at minute 60 and split all baseline crossings exactly. First-hour + second-hour positive area equals the unchanged two-hour area. Signed areas are retained in JSON. Second-hour share is `100 × late / total`, undefined when total positive area is zero. The supported minute-60 concentration and baseline change are also retained. These fixed descriptive partitions do not establish digestion speed, insulin sensitivity, recovery or metabolic health. All phase outputs remain null for held/planned responses, even if part of the curve is supported.

**Meal-time sensitivity.** Independently consider offsets **−15, −5, 0, +5, +15 elapsed minutes** from the recorded start, negative meaning earlier. Only the selected meal moves. CGM instants, values, other intake times, source provenance and nutrients remain unchanged. Each case recomputes the baseline, complete 0–120 min support, endpoint interpolation, intake separation and response metrics using the existing method. A valid shifted case never replaces the recorded result; area differences from recorded are null when either result is held. Cases can change eligibility. Planned meals stay planned. Conflicting duplicate values anywhere in the full source withhold all cases, including conflicts outside the local window.

The offsets are an explicitly chosen **discrete stress test**. They are not a fitted meal-time error distribution, confidence interval, continuous minimum/maximum bound, estimated true meal onset or correction for interstitial sensor lag. Baseline, missingness and intake gates are engineering assumptions, not validated clinical thresholds. Existing confounding/sensor limits still apply. Source timestamps are never edited.

For efficiency the selected calculation retains normalized readings in [−75,+165] min and intake in ±300 min of the original onset. At ±15-min shifts, every possible required baseline/bracketing point is inside [−60,+150] min; any other intake that can trigger the ±120-min / supported-endpoint gate is inside the retained neighborhood. Independent full-source comparisons verify this reduction. It does not bypass the full-source duplicate-conflict audit.

## Outputs and reproducibility

The existing full-input analysis JSON adds `selectedInsights` with a versioned method, selected phases and all five timing outcomes, offsets, exact hypothetical instants, baselines/counts, support, overlaps, reasons and metrics. Inputs are still frozen before asynchronous hashing. Replay from `source.readings` and `inputMeals`, then call `mealTimingSensitivity(analysis, selectedId)` and `mealPhaseSummary(selectedEvent)`. Source SHA-256 binds the captured input projection, not source truth.

Meal CSV adds first-hour/second-hour areas, late share and minute-60 concentration for each scoped record. **Timing cases CSV** exports one row per selected scenario including held reasons, null areas, source hash, origin, clock, method and preparation timestamp. Standalone HTML and native report preview show selected phases and the five-case table. User text is escaped. No uploads, model calls, new dependencies or paid services are introduced.

The public-study JSON has the same versioned extension plus its existing source clock convention. A `Z` suffix is an arithmetic anchor only, not an authenticated UTC offset. The new 120-case check begins from the existing attributed participant-016 normalized projection; it is **not another raw-source extraction**. Other participants can run the method, but their new shifted results have not received that independent 120-case evaluation.

## Research that informed this increment

Accessed 2026-12-23. Published findings are distinguished from our numerical checks.

1. **Brouns et al. (2005)**, [Glycaemic index methodology](https://doi.org/10.1079/NRR2005100), [primary PDF](https://www.cambridge.org/core/services/aop-cambridge-core/content/view/4AEE3FFEBBA327530129C2381907D4F2/S0954422405000119a.pdf/glycaemic-index-methodology.pdf), pp.160–163. Positive area and its distinction from signed net area informed exact additive partitions. The laboratory GI protocol/reference challenge is not implemented; no GI claim is made. Author-copyrighted text/figures are not copied. Existing published-table arithmetic validation remains separately documented.
2. **iglu 4.5.5**, pinned [`f4151a786cbd2ad67e06bee21e7177301a87dc11`](https://github.com/irinagain/iglu/tree/f4151a786cbd2ad67e06bee21e7177301a87dc11), `R/AUC.R` and `DESCRIPTION` inspected again. Its explicit hourly/daily denominators support keeping interval definitions visible. Our two-hour positive event area and 15-minute support cap differ from its hourly average AUC. GPL ≥2; no implementation code copied, package installed or equivalence claimed.
3. **Hutchins et al. (2025)**, [randomized crossover CGM/capillary study](https://doi.org/10.1016/j.ajcnut.2025.02.024), [primary full text](https://pmc.ncbi.nlm.nih.gov/articles/PMC12107490/), methods and limitations. Its 15-person design and method-dependent sensor disagreement informed the absence of food health scoring, GI inference or automatic lag/bias correction. CC BY 4.0. No trial data/results or correction performance reproduced. It does not validate the five chosen offsets.

Existing public data: Cho et al., [BIG IDEAs v1.1.3](https://physionet.org/content/big-ideas-glycemic-wearable/1.1.3/), DOI 10.13026/aw6y-fc44, [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/). Attribution and original source hashes remain in [the extract notice](../../src/data/public-meal-cohort/NOTICE.md). No new human dataset/model added.

## Validation

Independent [Python/Fractions reference](../../scripts/benchmarks/meal-insights-reference.py) uses exact rational knots, inserted zero crossings and a separately implemented eligibility recipe; it never invokes TypeScript to generate expectations.

- [21 synthetic datasets × five offsets](../validation/meal-insights-reference-2026-12-23.json): **105 outcomes**, including flat/negative/irregular/crossing/late-peak traces, intake boundaries, truncated support, long gaps and sparse baselines. Compare status, support, baseline, overlap, area and eligible phase outputs. Zero total area keeps its share undefined.
- [24 public participant-016 occasions × five offsets](../validation/meal-insights-public-016-2026-12-23.json): **120 outcomes**, preserving absent results and one-person clock/source context. Recorded eligible phase areas also agree. This is arithmetic validation on a licensed source projection, not population/clinical validation.
- Every invented example and shift also agrees with a full-source recomputation; inputs remain unchanged. Regression cases cover remote conflicts, planned/held outcomes, frozen report replay, rectangular CSVs, missing numeric cells, HTML escaping and public export context.

See [release validation and browser evidence](../validation/glucose-food-workspace-2026-12-23.json) and screenshots. Original PR #12 remains separate; controlled browser export checks do not clear its ordinary native OS save/open gate. Next: refine the interface from user review, add explicitly recorded meal/activity context and broaden cross-sensor/reference validation before predictive claims.
