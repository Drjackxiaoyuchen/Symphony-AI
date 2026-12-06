# CGM mobile navigation review

Reviewed 2026-12-06 on the existing `codex/cgm-cadence-review` branch and [draft PR #12](https://github.com/Drjackxiaoyuchen/Symphony-AI/pull/12). This continuation completes mobile review of the current feature rather than adding another analysis method.

## Observed problem and bounded change

Following Sampling support at 390 px placed its heading behind the sticky mobile navigation and page header. The original 7 rem scroll margin was smaller than their combined observed bottom edge, approximately 186 px. Title/action stacking itself worked; it did not solve the anchor offset.

All six glucose section targets now use 14 rem of scroll margin below 768 px and retain 7 rem at larger widths. The final sampling heading begins at approximately 249 px in both tested mobile widths, below the 186 px sticky boundary. Desktop keeps the previous margin, with the heading at approximately 137 px below its 79 px sticky boundary. These are measured local geometry values, not universal screen-size guarantees. The existing copper/ivory palette, typography, cards and controls are retained.

## References inspected and implementation decisions

1. [GoogleChrome modern-web-guidance: state-aware sticky headers](https://github.com/GoogleChrome/modern-web-guidance/blob/4dd968349e54ca45a05dd5c818fb035c9054b022/skills/modern-web-guidance/guides/ui-atoms/state-aware-sticky-headers.md), commit `4dd968349e54ca45a05dd5c818fb035c9054b022`, accessed 2026-12-06. The guide and root Apache-2.0 LICENSE were inspected. Its clearance guidance informed breakpoint-specific space for the complete sticky region. Symphony uses its own target margins, rather than adopting the guide's scroll-state queries, JavaScript fallback or source code. No dependency was installed.
2. [W3C WCAG 2.2 technique C43](https://www.w3.org/WAI/WCAG22/Techniques/css/C43), page updated 2025-09-25, accessed 2026-12-06; its footer identifies W3C permissive-license rules. The description, CSS example and test procedure informed checking visible clearance rather than trusting a nominal offset. It illustrates scroll-padding for focused controls; our target-margin correction is related geometry, not a reproduction of that example or proof of WCAG conformance. No specification text or example code was copied.

Scientific context was rechecked against [Yu, Umpierrez and Peng, arXiv:2410.03091v1](https://arxiv.org/html/2410.03091v1), the existing CC BY 4.0 preprint reference. It does not validate a navigation change. Its missingness assumptions and population-estimation results remain separate from Symphony's deterministic individual-record bounds; no estimator, uncertainty calculation or reported study performance was reproduced today. Prior actual [py-agata results](cgm-reference-pyagata-v1.md) remain the bounded numerical reference.

The [anonymous-4FAD/Gluformer card](https://huggingface.co/anonymous-4FAD/Gluformer/blob/main/README.md) was screened again on 2026-12-06: the inspected card still has no explicit license and loads a different repository identifier. No remote code, weights or reported accuracy was adopted. A bioRxiv-restricted CGM/missingness search returned broad directory results, without a directly verified implementation candidate. This is a limited search outcome, not evidence that no relevant preprints exist.

## Actual validation and remaining gate

[Machine-readable evidence](../validation/cgm-cadence-2026-12-06.json) records 16 checks with their phase: ten before this anchor-only correction and six after the production rebuild. Mobile controls cover pasted-source review, deliberate save, acknowledgement, 5/7-minute declarations, draft/applied separation, reset/reload and keyboard scrolling. Final geometry checks cover sampling at 390/320 px, daily trace at 320 px and the default 1728 px desktop width. New screenshots contain only the committed invented three-reading CSV.

All 176 existing tests, typecheck and the production build passed, including cadence/oracle and frozen external-output cases. No analytical policy, original readings, export format or dependencies changed; the external Python comparison was not rerun today. Earlier desktop source-replacement/default-report evidence remains dated 2026-12-04. The captured console messages today contain four warnings from a Chrome extension URL and no captured error entries; this is not a clean-console claim for every browser.

Chrome's documented download-event capture timed out after seven seconds. Successful completion and browser-produced JSON content remain unverified; no permission change, blocked protocol workaround or alternate downloads-filesystem inspection was attempted. PR #12 remains a draft and main is unchanged. Complete that gate before merge, then continue explicit timestamp/time-zone review and broader calendar/sub-minute/iglu comparisons. User visual acceptance is still pending.
