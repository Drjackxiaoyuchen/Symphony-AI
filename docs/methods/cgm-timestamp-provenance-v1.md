# CGM timestamp provenance v1

2026-12-14 additive extension: new imports may capture `localTimeInterpretation` for a declared source zone/policy while retaining the actual `deviceTimeZone`. See [source-clock method and compatibility limits](cgm-source-zone-v1.md). The historical implementation/validation below describes the original device-only release.

Implemented and checked 2026-12-09 from main `475539a42fbf13541f7792c15b5b748a317b97f0`. This extends the [timestamp validity gates](timestamp-validation-v1.md) with local import receipts and a reproducible report audit. It does not change the glucose estimator or resolve the pending PR #12 browser handoff.

## Recorded inputs and interpretation

New CSV imports record the timestamp text seen by the parser, its one-based parsed-table record position, and the effective offset applied to produce each retained normalized instant. The import-time device time-zone name is captured separately from the report-time analysis zone. It is an assumption used for offset-free values, not authenticated source geography. Explicit-offset inputs do not use that assumption to determine their instants.

The optional `CgmStored.timestampProvenance` uses method `symphony-cgm-timestamp-provenance-v1`. Its `retained` object contains three columns aligned one-to-one with the canonical, chronologically sorted `readings` array:

- `timestampTexts`: parser-level timestamp strings, retaining offset syntax and fractional text.
- `sourceRecords`: positions in the nonempty parsed table, including the header/preamble; these are not physical CSV line numbers or original spreadsheet row numbers.
- `effectiveOffsetsMilliseconds`: timestamp wall fields minus the normalized UTC instant, positive east of UTC. Milliseconds preserve historical non-minute offsets. The applied zero for a Z or negative-zero input does not assert a known local/source zone.

CSV cells have already been unquoted, unescaped and trimmed by the existing table reader. Spreadsheet timestamps are the first worksheet's formatted CSV projection and are explicitly marked `worksheet-projection`; they are not presented as original Excel cell bytes, timezone metadata or serial values. The representation tag for direct text imports is `delimited-text`. Existing analysis precision remains milliseconds; longer fractional text is preserved but is not used as new sub-millisecond precision.

Counts partition post-header input records into timestamp-invalid, glucose-invalid and eligible records, in that priority order. A record invalid in both ways is counted once as timestamp-invalid. Eligible timestamp-form counts distinguish Z, numeric offsets, negative-zero offsets and device-local inputs before deduplication. Eligible = retained + duplicate records. The existing last-value-wins rule also keeps the last eligible timestamp receipt for an equal normalized instant. Rejected and replaced record contents are not retained; keep the original source file.

## Persistence, report output and validity gates

The upload flow now uses shared `cgmImportData` construction so receipts survive the existing reviewed JSON save. Report v2 adds `cgm.timestampAudit`; its other outputs remain compatible. The audit checks metadata shape/version, safe integer counts, conservation identities, column lengths, sorted unique normalized observations, source-record positions and timestamp/offset reproduction. It does not reinterpret naive text in the current device zone, so a New York import remains auditable when a report is generated in Shanghai.

Audit states are `unrecorded`, `inconsistent` and `internally-consistent`. Older imports are explicitly unrecorded; no current zone or original timestamp is invented. Inconsistent metadata is withheld from the report's validated provenance field and accompanied by issue text. The underlying store is not rewritten. Internally consistent metadata is not proof of source authenticity: coordinated edits can be self-consistent, glucose values are not authenticated, and neither file hashes, source-zone rules nor device clock accuracy are verified. The recorded device-zone label is a claim, not a signature. Repeated local times still retain the earlier legacy-Date interpretation.

The aligned column format avoids duplicating normalized timestamps and long field names per reading. A 30-day five-minute reference (8,640 readings) serialized to **630,338 UTF-8 bytes**, versus **337,194** without timestamp metadata. These are measured JSON sizes, not browser quota estimates. Metadata increases storage use; the existing save-error handling remains in place, and browser quota failure was not newly exercised during the pending handoff.

## Primary references inspected

1. [RFC 3339 sections 4.2–4.4](https://www.rfc-editor.org/rfc/rfc3339#section-4.2), July 2002, and its [RFC 9557 section 2 update](https://www.rfc-editor.org/rfc/rfc9557.html#section-2), April 2024, accessed 2026-12-09. Numeric-offset arithmetic informed the captured effective offset; the updated Z interpretation informed keeping lexical forms without inferring a preferred source/local zone. Negative zero remains distinguishable as input text. RFC 9557 identifies IETF Trust legal provisions and Revised BSD terms for extracted code; no specification text or code components were copied. This parser does not implement IXDTF suffixes or claim full RFC conformance.
2. [Open mHealth header 1.2](https://github.com/openmhealth/schemas/blob/df386000a93a35c1d7f33a023f759e41202a7d3d/schema/omh/header-1.2.json) and date-time 1.0, commit `df386000a93a35c1d7f33a023f759e41202a7d3d`, accessed 2026-12-09; root Apache-2.0 LICENSE inspected. Acquisition provenance and distinct source/storage creation times informed separating uploadedAt, source text and normalization context. The inspected schemas are explicitly deprecated in June 2026 in favor of IEEE 1752.1; their superseding URL was inaccessible in this run. This is a historical design reference, not current IEEE conformance. No schema, library, terminology or source code was installed/copied. Symphony does not adopt the old schema's assumption of UTC for an absent zone.

Screening: the [amazon/chronos-2 HF card](https://huggingface.co/amazon/chronos-2), Apache-2.0, was inspected for timestamp-column inputs, model/training description and reported forecasting benchmarks. Forecasting does not reconstruct timestamp provenance. No weights, model code, remote service or reported model accuracy was used or reproduced. An arXiv/bioRxiv search surfaced synchronization and CGM candidates, but the relevant LSL preprint full text was inaccessible; no synchronization or clinical-study method/performance was adopted. No private health/genome data, paid service or gated dependency was introduced.

## Actual validation and reproduction

Fifteen new tests bring the main-based suite to **186 passing tests**. They replay the prior 29 independent Python/ZoneInfo timestamp cases through the new import/audit path (22 retained and seven held), verify mixed syntax/count conservation and duplicate winners, carry data through JSON storage and reporting in another zone, exercise 13 metadata/reading perturbations, preserve legacy unrecorded state and label Excel projection. A historical Paris case preserves the 561,000 ms offset; Python 3.13.7/ZoneInfo independently returned the same instant. These are input/provenance cases, not biological observations or clinical validation.

The [30-day reference](../validation/cgm-timestamp-provenance-reference-2026-12-09.json) records exact counts, CSV recipe/hash, unchanged glucose summary, serialized size and one descriptive local parse/audit timing. It is not a performance guarantee. The [synthetic report example](../validation/cgm-timestamp-provenance-example-2026-12-09.json) shows the actual additive report field. [Validation scope](../validation/cgm-timestamp-provenance-2026-12-09.json) records limits. Typecheck and production build pass. Import data construction changed, but rendered JSX/styles did not; no browser actions were performed while manual takeover remains pending.

```sh
TZ=UTC npx tsx scripts/benchmarks/cgm-timestamp-provenance.ts
npm test
npm run typecheck
npm run build
```

The reference script overwrites only its two committed synthetic artifacts; timing may differ. Next: explicitly reviewed source/analysis zones and repeated-time policy, finer rejected-row diagnostics, and integration of this shared constructor/audit into PR #12's pasted/view-local export paths after its manual gate is resolved. The current receipts do not recover already-lost timestamp text from old imports or reproduce original upload bytes.
