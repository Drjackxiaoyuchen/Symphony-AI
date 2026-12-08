# Symphony AI remaining-feature queue

Updated 2026-12-08. Keep the copper/ivory visual scheme; UI acceptance remains with the user. Research/method records describe their actual validation scope.

1. **CGM cadence/export proposal — PR #12:** preserve `codex/cgm-cadence-review`. Its normal JSON file save/open check remains manual because the connected Chrome tool cannot retrieve Blob downloads. Clipboard inspection is verified but is not a file-save pass. The earlier browser handoff is still pending; this timestamp work does not clear that gate or claim visual acceptance.
2. **Timestamp input gates — this revision:** clock-bearing CGM observations and skipped-local-time rejection are implemented independently from main. See [method, reference cases and limits](methods/timestamp-validation-v1.md). Existing stored records, estimator definitions and UI components are preserved.
3. **Next analysis feature:** explicit source/analysis time-zone review, original timestamp provenance and a reviewed repeated-time policy. Offset-free repeated times currently retain the earlier runtime instant; explicit offsets distinguish them. Do not present the current round-trip check as a complete ambiguity detector.
4. **Broader validation:** after cadence work lands, extend independent CGM references to calendar/sub-minute cases and iglu, preserving differences in interpolation, thresholds, denominators and uncertainty assumptions.

Medical Records, Genome Tracker, Medicine Checker and Family Hub have local source workflows. Remaining clinical, genetic-risk and prescribing interpretations require separately validated inputs/endpoints; do not promote illustrative outputs to personal findings.
