# Symphony AI remaining-feature queue

Updated 2026-12-09. Keep the copper/ivory visual scheme; UI acceptance remains with the user. Research/method records describe their actual validation scope.

1. **CGM cadence/export proposal — PR #12:** preserve `codex/cgm-cadence-review`. Its normal JSON file save/open check remains manual because the connected Chrome tool cannot retrieve Blob downloads. Clipboard inspection is verified but is not a file-save pass. The earlier browser handoff is still pending; this timestamp work does not clear that gate or claim visual acceptance.
2. **Timestamp input gates and provenance:** input gates landed in PR #13. This revision records compact timestamp text/record/offset columns for new imports and adds internally checked report provenance. See [input method](methods/timestamp-validation-v1.md) and [provenance method](methods/cgm-timestamp-provenance-v1.md). Legacy provenance remains unrecorded. When integrating current main into PR #12, preserve `cgmImportData` in both file and pasted preview construction and include the timestamp audit in view-local outputs; rerun combined checks before merge.
3. **Next analysis feature:** explicit source/analysis time-zone review, a reviewed repeated-time policy and finer rejected-row diagnostics. Offset-free repeated times currently retain the earlier runtime instant; explicit offsets distinguish them. Neither the round-trip guard nor internally consistent receipts authenticate source zones or detect every ambiguity.
4. **Broader validation:** after cadence work lands, extend independent CGM references to calendar/sub-minute cases and iglu, preserving differences in interpolation, thresholds, denominators and uncertainty assumptions.

Medical Records, Genome Tracker, Medicine Checker and Family Hub have local source workflows. Remaining clinical, genetic-risk and prescribing interpretations require separately validated inputs/endpoints; do not promote illustrative outputs to personal findings.
