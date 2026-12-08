# External CGM support reference: py-agata 0.0.8

Executed 2026-12-04. This is a bounded computational comparison on invented inputs. It does not measure clinical accuracy or establish equivalence of entire packages.

## Primary source, version and license

The [official repository](https://github.com/gcappon/py_agata/tree/d3da90ae8f1fd362598c6e8d4ea7d2f580d1fffd) and [PyPI release 0.0.8](https://pypi.org/project/py-agata/0.0.8/) were inspected on 2026-12-04. The repository's COPYING.md and package metadata declare GPL-3.0. The wheel SHA-256 is `eca2d82f964f5ce12f59f188770cb0d9a778b8636b9a2672654115f3b649ffb0`. Its bytes were downloaded and verified before comparison.

Inspected the repository and installed-release implementations of mean, SD/CV, explicit-range TIR, missing percentage and homogeneous-time-grid validation. The release's module hashes and full installed environment are recorded in the result; the repository commit is a review pointer, not an assertion that every master file equals the wheel. The package ran in a separate temporary Python environment. No GPL source, wheel, model or runtime dependency was added to the web application.

## Common estimand and explicit adapter

Symphony uses bounded left-hold support and a weighted population SD. The reference package expects a regular grid, omits NaN glucose from observed-only summaries and uses sample SD. Comparing default outputs directly would mix definitions.

Eight synthetic cases exercise threshold values, systematic sample loss, irregular gaps at declared cadences 1/5/15/30 minutes, constant glucose and one observation. All boundaries align to whole minutes. A separate Python adapter queries the latest reading at each grid minute and places NaN wherever its age reaches the declared cadence. It does not call Symphony's weights. With these aligned inputs, one grid point represents exactly one minute of support; this is an exact finite-grid comparison for these cases, not an approximate treatment of sub-minute data. The final interval is included exactly as declared in Symphony's policy.

Glucose and thresholds are converted with the same explicit factor, 18.0182 mg/dL per mmol/L. The package's explicit-range API is called with inclusive [3.9,10.0] mmol/L equivalent limits. Its unmodified default target result remains in the output, so the boundary disagreement is visible. For n observed grid points, raw sample CV is multiplied by sqrt((n−1)/n) to compare with population CV. Both raw and adjusted values are retained. At n=1, sample CV is undefined (JSON null); Symphony's population CV is zero, and no adjusted-CV equality is asserted.

Grid replication supplies numerical duration weights. It does not create independent biological observations, increase effective sample size or justify confidence intervals. No missing glucose is imputed.

## Results reproduced locally

[Machine-readable reference results](../validation/cgm-pyagata-reference-2026-12-04.json) contain all input readings, Symphony outputs, actual package outputs, absolute errors, package hashes and environment versions. All **31 harmonized metric checks** and **16 support-duration checks** passed across eight cases at an absolute tolerance of 1e-9. The largest metric difference was approximately 3.94e-14. These are 8 curated cases, not 47 independent subjects or clinical studies.

The reference package's rejection of an irregular timestamp grid was also reproduced. In the boundary fixture, default-package TIR is 16.67%, while the harmonized inclusive-range TIR and Symphony result are 33.33%. This difference is preserved rather than treated as an algorithm error. The single-observation undefined sample CV is likewise retained. The eight frozen package-output cases now run as Node regression tests without installing Python dependencies in CI; expected metrics come from package results, not the stored Symphony outputs.

## Reproduction

From the repository root, with npm dependencies installed:

```sh
python3 -m venv /tmp/symphony-cgm-reference
/tmp/symphony-cgm-reference/bin/python -m pip install -r scripts/benchmarks/requirements-cgm-reference.txt
/tmp/symphony-cgm-reference/bin/python -m pip download --no-deps --only-binary=:all: --dest /tmp/symphony-cgm-wheel py-agata==0.0.8
/tmp/symphony-cgm-reference/bin/python scripts/benchmarks/compare_cgm_agata.py --wheel /tmp/symphony-cgm-wheel/py_agata-0.0.8-py3-none-any.whl --output /tmp/symphony-cgm-comparison.json
```

The comparison itself makes no network requests and rejects an unexpected wheel checksum or package version. Core numerical dependencies are pinned; the full observed transitive environment is recorded, but cross-platform bit-for-bit reproduction and future transitive resolution have not been established. `npx tsx scripts/benchmarks/cgm-reference-cases.ts` emits Symphony's actual results for the same synthetic cases.

Remaining: calendar/time-zone and sub-minute cross-package comparisons, additional independent packages such as iglu, and clinical validation require separate work. Mobile review was subsequently completed on [2026-12-06](cgm-mobile-review-v1.md), and [prepared JSON inspection/copy](cgm-prepared-export-v1.md) was verified on 2026-12-07. Normal file completion still needs manual verification before merging PR #12; clipboard validation does not establish a successful file save. HF model cards and bioRxiv searches were screened separately; no weights, paid service or private health/genome data were used.
