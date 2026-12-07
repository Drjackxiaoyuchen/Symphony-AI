# Prepared CGM analysis output

Reviewed 2026-12-07. JSON format remains `symphony-cgm-cadence-review-v1`; the support estimator remains `symphony-cgm-support-v2`. This change concerns local output preparation, inspection and delivery, not a new clinical analysis.

## User-visible behavior and scope

Select **Prepare applied analysis** to create a snapshot of the current source and applied cadence. The review shows the source filename, normalized reading count, cadence/provenance, device time zone, preparation time and exact UTF-8 Blob byte count. **Download analysis JSON** is a native link to that local prepared file. **Copy analysis JSON** and the read-only **Inspect analysis JSON** disclosure expose the same serialized snapshot. Copy reports success only after the browser clipboard call resolves; if it fails, the visible text remains available for manual selection.

Draft cadence edits preserve the existing applied snapshot. Applying a different cadence, resetting, replacing the source, discarding the preparation or leaving/reloading the view removes the prepared output. Source identity and cadence are checked during render, before effect cleanup, so an old link is not rendered for a new analysis. File URLs are released on replacement/discard/unmount. No preparation is persisted. The normal file link makes no claim that the operating system has finished saving the file.

`generatedAt` now identifies preparation time. The normalized input, declarations, assumptions, summary, calendar audit and sensitivity results retain their previous definitions. These outputs contain personal readings and source identifiers; they are not anonymized or signed. The workflow uses local Blob/clipboard APIs and adds no server upload or third-party analysis.

## References inspected

1. [FileSaver.js source](https://github.com/eligrey/FileSaver.js/blob/9806041b0e800979dddabbaa1b5f6ce6952d7cd7/src/FileSaver.js), commit `9806041b0e800979dddabbaa1b5f6ce6952d7cd7`, package metadata 2.0.5, accessed 2026-12-07. Source, native download-attribute branch, object-URL handling and MIT LICENSE.md were inspected. Informed explicit user initiation and local-file lifecycle. Symphony does not install FileSaver.js, copy its implementation, use its network/fallback branches or claim its browser coverage.
2. [MDN Blob URL lifecycle](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Schemes/blob), accessed 2026-12-07. The memory-management guidance informed keeping the URL alive while the link is usable, then releasing it. This is a documentation reference; no text or code was copied.
3. [React useEffect reference](https://react.dev/reference/react/useEffect), accessed 2026-12-07, current documentation header v19.3. Dependency cleanup and unmount behavior informed releasing prepared URLs. The application retains React 18.3 and uses its existing effect/state APIs; no React 19 API or upgrade was introduced. Render-time source/cadence guards enforce visibility separately from asynchronous cleanup.

The existing [Yu et al. arXiv preprint](https://arxiv.org/html/2410.03091v1), CC BY 4.0, remains scientific context for the distinction between observed-duration and full-window estimands. This output change does not reproduce its population estimator or validate its assumptions. Prior actual [py-agata 0.0.8 reference results](cgm-reference-pyagata-v1.md) remain dated 2026-12-04; no external Python experiment was rerun today.

The [HF Gluformer card](https://huggingface.co/anonymous-4FAD/Gluformer/blob/main/README.md) was screened again; no explicitly licensed, independently evaluated model was adopted. The inspected card retains a different loading identifier and no explicit license. A bioRxiv-restricted CGM missingness search supplied no directly verified implementation candidate. No remote code, weights, paid service or private health/genome upload was used.

## Validation and unresolved file check

[Current validation](../validation/cgm-prepared-export-2026-12-07.json) separates development checks, the initially failed production width assertion and the corrected production checks. Actual clipboard JSON and read-only inspection text match exactly. The synthetic 6/12/6 mmol/L input at ten-minute spacing gives 15 supported minutes over a 25-minute window at declared cadence five, mean 8, observed TIR 66.67%, 60% coverage and 40–80% missing-time bounds. Actual saved clipboard bytes are published as a [synthetic output artifact](../validation/cgm-prepared-clipboard-synthetic-2026-12-07.json), explicitly not as an operating-system download.

An initial production resize exposed an invisible Recharts tooltip retaining its old absolute coordinate and widening the page. The three glucose chart containers now clip horizontal overflow; final narrow-width inspection is recorded separately. No analytical policy or source readings changed. The 176-test suite, including frozen external-output cases, typecheck and production build pass.

Both the original synthesized-button download and the native-link download event timed out. The documented visible-link retrieval API then explicitly returned **Blob downloads are not supported by this browser**. This establishes a connected-tool limitation, not proof that a normal browser download fails. No permissions or browser security settings were changed, and no blocked downloads-page/filesystem workaround was used.

PR #12 remains a draft. The remaining action is to click the native download link in a normal browser, confirm that `symphony-cgm-cadence-review.json` saves and opens, and inspect the prepared snapshot. This manual check does not require visual acceptance or approval of the analytical implementation. After it passes and CI is green, merge the PR; next work is explicit timestamp/time-zone review and independent calendar/sub-minute/iglu comparisons. UI proposals remain subject to the user's final visual acceptance.
