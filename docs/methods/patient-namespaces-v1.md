# Patient namespace compatibility v1

Method: `symphony-patient-namespace-v1`. Export: `symphony-patient-namespace-audit-v1`. Completed 2026-12-01 from the unfinished namespace-audit branch. Existing notebook v1/v2 formats, source projections and copy receipts are unchanged. UI remains a copper/ivory proposal pending explicit user acceptance.

## Estimand and interpretation

This deterministic audit describes the literal relationship between one incoming source's declared FHIR Patient URI and the Patient URIs in one selected notebook. It reports exact source-record counts, declared URI forms, service bases and logical IDs. Counts are saved projections, not unique clinical events or medical-history completeness. There is no patient-match probability, clinical classifier or population inference; uncertainty intervals do not apply to these deterministic comparisons. A compatible URI is not evidence that a source belongs to the selected person.

## Versioned comparison policy

- Individually validate source projections and unique source IDs; inspect at most 5,000 saved sources. Group only `FHIR R4 subset` subjects. Manual source metadata does not supply a structured Patient identity or invented observations.
- Reuse the existing offline resolver's URI/type gate. Relative/unqualified identities, malformed URIs, query/fragment/history references, credentials, path navigation and contradictory RESTful resource types are unsupported. This is a deliberately narrow subset, not general FHIR validation.
- For a supported, lowercase-scheme RESTful `.../Patient/id` shape, retain the exact prefix ending in `/` as the declared service base and the exact case-sensitive logical ID. URNs and other supported opaque HTTP(S) URIs have no inferred service base or logical Patient ID. No UUID suffix, URL hostname or business identifier is used as a patient alias.
- A first structured identity or identical complete URI passes the namespace gate. Different complete URIs are held. Distinguish reused logical IDs across declared bases, different IDs within one base, different bases and IDs, and distinct opaque identities. More than one saved structured identity or unsupported saved identity also holds structured additions.
- Do not lowercase, decode, canonicalize, strip ports, change schemes or follow `Patient.link`. Spelling variants remain unresolved even if a web client might normalize them. The audit describes declarations; it does not conclude that two server addresses or people are distinct in reality.

The notebook append function applies this guard to new FHIR sources and reviewed legacy copies. Full source-set, duplicate, capacity, audit-presence, attribution, owner and stale-snapshot validation remains in force. Compatibility alone cannot authorize a write. No alias-acceptance mechanism or multi-Patient notebook storage is added.

## Review, held states and outputs

After a supported Bundle is parsed, its source values and identity comparison remain inspectable even when append validation holds it. The preview shows the reason, disables acknowledgement/save and preserves existing data. Duplicate-report or capacity failures are separately displayed even when the namespace gate passes. Editing source text or switching/refreshing the notebook clears the preview. Legacy-copy namespace failures expose the same identity panel while keeping the copy blocked; other copy failures retain their existing gates.

The FHIR preview can download a local identity-only JSON audit. It includes the method, source IDs, exact declared identities, structured/manual source counts, incoming source filename and as-stored source SHA-256, decision and explanation. For pasted FHIR, the source SHA-256 covers the pasted UTF-8 text. It excludes observation values, source notes, family histories and other notebooks. A canonical JSON SHA-256 covers the comparison input; generation time is separate. The comparison hash is not a signature, original-file hash, anonymization or clinical validation. This export is not accepted as an import or alias authorization.

Before downloading, recheck the notebook bytes and selected profile projection after hashing, and cancel if the preview/owner changed. Imports still revalidate at save. Browser storage is unencrypted and guards are not atomic cross-tab transactions. URIs, IDs and filenames can contain sensitive identifiers: keep exported audits private. The audit performs no network requests or third-party uploads.

Grouping uses a map, with deterministic URI/source-ID ordering for export. Runtime scales with parsed source fields and sorting; no pairwise patient comparisons or model inference are performed. The 5,000-source reference is a local bounded preservation case, not a patient-linkage benchmark.

## References and actual use

1. [FHIR R4 resource identity](https://hl7.org/fhir/R4/resource.html#id), [literal references](https://hl7.org/fhir/R4/references.html) and [Patient.link](https://hl7.org/fhir/R4/patient-definitions.html#Patient.link), 4.0.1, accessed 2026-11-30 and rechecked 2026-12-01. [CC0 specification](https://hl7.org/fhir/R4/license.html), terminology terms separate. Informed preserving the complete URI, respecting server-scoped/case-sensitive logical IDs and separating links from identifier equality. No specification text or code copied; our audit neither traverses links nor claims FHIR conformance.
2. [HAPI FHIR R4 IdType.java](https://github.com/hapifhir/org.hl7.fhir.core/blob/b1f0beaafb35bb2fc8d65e85d1a95553fed40823/org.hl7.fhir.r4/src/main/java/org/hl7/fhir/r4/model/IdType.java), pinned `b1f0beaafb35bb2fc8d65e85d1a95553fed40823`, accessed 2026-12-01; `equals`, `equalsIgnoreBase`, `getBaseUrl`/`getIdPart` and Apache-2.0 LICENSE.txt inspected. Informed displaying base and ID separately and avoiding base-ignoring equality as a cross-import acceptance rule. No HAPI code copied, library installed or implementation equivalence measured.
3. [Beheshti et al., arXiv:2504.15261v1](https://arxiv.org/pdf/2504.15261v1), 2025-04-21 preprint version, paper CC BY-NC-ND 4.0; versioned PDF methods, separate blocking/matching evaluations, discussion and PHI data-availability limits rechecked 2026-12-01. Informed keeping namespace compatibility separate from patient matching and deferring linkage until domain-specific identity evidence/evaluation exists. No models, private datasets or reported performance were reproduced; the unavailable HTML version was not treated as inspected.

Screened, not adopted: [Hugging Face synthetic document benchmark card](https://huggingface.co/datasets/morzel85/synthetic-medical-document-recognition-benchmark/blob/906494e/README.md), v1.4.1 / `906494e`, rechecked 2026-12-01, declared CC BY 4.0. Its patient-level Bundle is a companion to multiple renditions, not independent per-document identity ground truth. No corpus downloaded or model evaluated. A bioRxiv patient-linkage search yielded no directly verified implementation reference for this narrow URI audit, so no bioRxiv result was adopted. No paid or gated integration was introduced.

## Local validation and remaining work

`tests/patient-namespaces.test.ts` adds 13 hand-specified cases: URI descriptors, unsupported identities, first/exact identities, the RESTful comparison matrix, spelling variants, opaque/URN cases, invalid saved scopes, manual sources, deterministic ordering/nonmutation, independent Node SHA-256 and generation-time separation, notebook integration and bounded 5,000-source accounting. Existing record/receipt, ownership, quantity/absence and snapshot tests continue to run. These are deterministic contract/reference checks, not clinical identity accuracy.

See [browser and automated evidence](../validation/patient-namespaces-2026-12-01.json) and published synthetic screenshots. Desktop/mobile coverage is representative of one browser; independent clinical identity labels, cross-browser interoperability, normalization equivalence and simultaneous writer transactions have not been established.

Next: source-specific evidence, explicit revocation and independent error evaluation before accepting aliases. Continue user-confirmed CGM cadence/time-zone and independent numerical reference comparisons while unsupported identity links remain held.
