# Reports source-review interface v1

2026-12-14 follow-up: [declared source-clock import](cgm-source-zone-v1.md) adds captured source zone/policy context to this panel. The real production pasted-input preview/save/report/reload flow has now been inspected with synthetic data. Native file-chooser/download checks and visual acceptance remain pending; historical checks below describe the 2026-12-13 release.

Research/access date: 2026-12-13. Visual proposal within Symphony AI's existing copper/ivory scheme; user acceptance is **not recorded**.

Reports now places **Glucose source review** before the summary cards. Previously, exclusion reasons, local-time candidates and hypothetical comparisons appeared only in JSON. The panel displays the recorded source file/import zone, report display zone, retained/excluded counts, repeated-time count and blocked-comparison count. Native disclosures reveal five exclusion examples, five clock examples and the three existing assignment policies. A link returns to the import workspace.

## Interpretation and safeguards

The presentation consumes the existing `createReport` audits. No parser, estimator, candidate resolver, storage schema or export format is changed. The top status prioritizes inconsistent metadata, missing/unassessed checks, clock review, excluded records and duplicate replacements before a narrowly worded no-conflicts state. Seven new tests exercise those interpretation gates on real report outputs. Missing checks display **Not recorded / Not assessed**, not zero. Duplicate replacements cannot receive a no-conflicts label.

Critical status/counts and the source-zone caveat stay visible outside disclosures. Source zones remain recorded assumptions, not authenticated clocks. Excerpts are private data when used with personal records; React renders them as text. Truncation and parsed-record coordinates are preserved. The panel shows only five examples while naming full counts and the underlying JSON sample caps. It does not reconstruct rejected/replaced contents or alter the dataset.

The comparison table displays rounded mean/TIR, cadence, observed minutes and each row's window minutes. Its visible explanation states that cadence/windows are recomputed and uniform earlier/later assignments are not exhaustive uncertainty bounds. Collision-blocked scenarios show an explanation instead of metric values. Full precision, CV, coverage, deltas and complete audit details remain in JSON. No apply/accept-policy control or source-timezone selector is introduced.

## Interface references

1. **GOV.UK Design System [Details guidance](https://design-system.service.gov.uk/components/details/)** and [`govuk-frontend` details template](https://github.com/alphagov/govuk-frontend/blob/007e7a0fad55f388fd531978bf6f417c2595b456/packages/govuk-frontend/src/govuk/components/details/template.njk), commit `007e7a0fad55f388fd531978bf6f417c2595b456`. Inspected native disclosure structure, descriptive summaries and the instruction not to hide essential information. This informed visible status/counts plus optional evidence sections. The existing Symphony palette/type/spacing is retained; GOV.UK assets/styles/code are not installed or copied. MIT license inspected.
2. **W3C WAI [Tables Tutorial](https://www.w3.org/WAI/tutorials/tables/)** (updated 2023-02-16; accessed 2026-12-13). Caption, column headers and scoped row headers informed the comparison table. A labelled focusable scroll region keeps horizontal overflow within the table on narrow screens; the denominator explanation stays outside that scroller. This is an implementation of selected semantic practices, not an accessibility certification or a screen-reader test. WAI's permissive-material notice was inspected; no material copied.
3. **Yu, Umpierrez and Peng, [arXiv:2410.03091v1](https://arxiv.org/html/2410.03091v1)**, 2024-10-04, CC BY 4.0. Reviewed the distinction between observed proportions and population TIR under missingness assumptions (§2.2). This informed the visible warning that source checks and hypothetical assignments do not correct missing data. No new estimator/model or preprint result was reproduced in this UI run; existing numerical references continue to run in the test suite.

Also screened the [MOMENT-1-large model card](https://huggingface.co/AutonLab/MOMENT-1-large) (MIT), training-data link and evaluation/task claims. A time-series model does not supply evidence for source-clock identity or a UI quality status, so no model was installed or evaluated. A bioRxiv search returned sensor/hardware and wearable-reliability preprints without an applicable verified UI method; no numerical claim or method was adopted from those search results. No paid/gated service, personal upload to a third party or new dependency was added.

## Validation and preview scope

All **254 tests** (247 prior + seven source-status tests), typecheck and production build pass. Scientific pipelines are unchanged; the existing Python candidate/scenario references remain regression checks. There are no new clinical/model-performance claims.

Browser inspection used two isolated local origins:

- **Production app, `127.0.0.1:3131`:** verified the Reports empty state, absence of demo readings and navigation to Import. The file-chooser event timed out; a subsequent visible upload-control attempt did not produce a usable chooser. No end-to-end file import/save pass or file-download pass is claimed. No extension/security permissions were changed.
- **Synthetic component preview, `127.0.0.1:3132`:** the actual component is server-rendered with the production CSS and invented `createReport` inputs. This is a visual fixture harness, not a populated full-app session. It includes repeated/collision, legacy, inconsistent, clear and empty routes. Inspected repeated/collision evidence, three exclusion reasons, UTC candidates, null blocked metrics, legacy/inconsistent states, native disclosure keyboard activation and scoped table headers. The helper binds only loopback and has no production route or access to browser storage.

Desktop and 390/320 px previews were inspected. Observed page widths stayed within each viewport; the comparison table had its own 680 px scrollable width (301 px visible at the 390 px viewport). Arrow-key input focused/scrolled the table, and Enter opened a native disclosure. The initially clipped table explanation was moved above the horizontal scroller and the final mobile layouts were recaptured. Full-assistive-technology, print and populated production-app import tests were not performed. Later browser inspection calls intermittently timed out; viewport override had already been reset and no user settings were changed.

Reproduce after installing existing dependencies:

```bash
npm test
npm run typecheck
npm run build
npm run start -- --hostname 127.0.0.1 --port 3131
# Separate terminal; only invented fixture data:
npx tsx scripts/preview-cgm-source-review.tsx
```

Previews for user review (all invented data):

- [Desktop comparison](../screenshots/symphony-source-review-desktop-2026-12-13.jpg)
- [390 px mobile](../screenshots/symphony-source-review-mobile-2026-12-13.jpg)
- [320 px mobile](../screenshots/symphony-source-review-320-2026-12-13.jpg)

PR #12 remains a separate draft at `c032dcc`; its native file-save/open gate is not satisfied by these component previews, CI or earlier clipboard inspection. The refreshed browser connection allowed independent UI testing on this run without changing that checkout. Next: user feedback on this proposal, a reviewed source/analysis-zone flow, and the pending export check with combined PR #12 validation.
