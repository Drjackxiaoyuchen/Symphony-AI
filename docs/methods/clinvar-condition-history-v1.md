# Genome Tracker: reviewed historical conditions and readable evidence reports

Delivered 2026-12-22; analysis format `symphony-clinvar-annotation-v2`. This extends the [bounded ClinVar source workbench](clinvar-annotation-v1.md); it does not complete the wider Genome milestone or expand its 175-SNV / 193-RCV allele footprint.

## What a user can now do

Paste a query with an old MedGen condition ID → inspect the exact allele/RCV-scoped official replacement proposal → explicitly use or restore the submitted condition → inspect the source classification → preview/save a readable report or export CSV/complete-source JSON. Batch filters separate pending reviews, matched rows and other unresolved rows. No replacement is applied merely by analyzing input.

For the public RAB18 query, GRCh38 **10:27538049 T>C**, submitted **MedGen:CN078925**, official history records **CN078925 → C3280203** on **2013-04-05**. The query is held pending review; choosing the recorded target yields **RCV000023174.7**, Warburg micro syndrome 3, source class **Pathogenic**. Original ID, explicit choice, effective ID, path, source review/evaluation dates and the action cutoff remain visible in the outputs. These are constructed public QA queries combining a current pinned allele with a historical condition ID, not historical patient findings or evidence of allele carriage. Source classification is not independent clinical validation. The examples also include PTPRO/PRDM5 and a deliberately discontinued condition.

## Estimand, algorithm and assumptions

The output remains a deterministic **source assertion for an exact primary genomic SNV and one explicit condition**, conditional on bounded source coverage. The addition is a conservative, user-reviewed identifier join, not a disease-name similarity model, clinical equivalence inference or new pathogenicity classifier.

1. Preserve all existing build/chromosome/position/forward REF/ALT and RCV/version gates. Condition history cannot rescue a wrong allele, unknown accession or wrong version. An exact submitted-condition source match takes priority.
2. Read only recorded phenotype-ID actions dated on/before **2026-11-29**, the pinned XML `ReleaseDate`. The history snapshot itself is later; this cutoff is a policy over recorded dates, not proof of a complete historical daily table. Unrecorded identifiers do not imply active/current status. Source completeness and future updates remain limitations.
3. Collapse only exact duplicate action triples. Follow a chain only when each node has a single distinct destination. Multiple destinations, including competing retirement/replacement, stay ambiguous regardless of recency. Retain all recorded dates for the selected edge. Discontinuation, cycles, future-only actions and a 32-hop limit withhold replacement. No latest-row-wins, fuzzy terms, ontology expansion or alternate assembly/allele substitution occurs.
4. Offer a review only if the unambiguous terminal ID appears in this exact allele/requested-RCV scope and all proposed contexts have a usable, single-condition germline classification. No source class is assigned before review. Other targets remain uncovered; nonspecific/multi-condition/unclassified sources remain held.
5. Optional CSV `reviewed_condition_id` records an explicit choice. It must equal the recorded terminal and cannot override an exact original-condition match. `condition_id` stays the original. Removing the choice restores pending review. This records a user's choice, not authenticated proof of who reviewed it or a clinical approval.

RCV/VCV replacement, merger/deletion reconciliation, arbitrary aliases, full/latest ClinVar, personal carriage, penetrance and prescribing interpretations remain outside this increment. In particular, a phenotype identifier merge must never be described as an RCV accession merge.

## References, versions and reuse

Accessed **2026-12-22 UTC**:

- **NCBI ClinVar [ConceptID_history.txt](https://ftp.ncbi.nlm.nih.gov/pub/clinvar/ConceptID_history.txt) and [official README](https://ftp.ncbi.nlm.nih.gov/pub/clinvar/README.txt)**: inspected full primary TSV and semantics. Adopted dated identifier replacements/retirement with conservative path resolution. Complete 1,538,910-byte snapshot pinned by SHA-256; [notice and reproduction](../../src/data/clinvar-condition-history.NOTICE.md). 50,191 rows / 49,798 distinct actions; 2,272 later actions are retained but excluded from resolution. Raw file downloaded through public FTP HTTPS; documentation web opens were unavailable/challenged, so the primary public README was read directly. No challenge was solved.
- **NCBI [ClinVar identifier documentation](https://www.ncbi.nlm.nih.gov/clinvar/docs/identifiers/)**: preserved the distinction between allele, VCV, RCV and external phenotype IDs. Indexed primary documentation was inspected; no ontology names or related diagnoses are substituted.
- **NCBI [data-sharing terms](https://www.ncbi.nlm.nih.gov/clinvar/docs/submission_get_started/)**: released data are freely reusable; attribution/source links retained. This increment needs no model, gated service, paper-derived clinical performance or proprietary code. The earlier workbench's XML/reference sources remain pinned unchanged.

## Validation and reproducible outputs

`clinvar-condition-reference.py` independently reads the original TSV, without importing the extractor or TypeScript. Every **40,229 recorded old identifier** outcome agrees by a canonical full-outcome digest: **35,208 replacement paths, 2,368 retired, 2,233 future-only, 420 ambiguous**. The latter three outcomes do not assign a replacement. Separately, **132** historical-condition queries built from the prior independent raw-XML reference contexts require review first, then reproduce the expected exact source class after the recorded target is selected. They cover multiple assemblies/alleles/conditions but are deterministic source cases, not independent patients, new allele coverage or clinical sensitivity/specificity.

Synthetic counterexamples exercise branch conflicts, duplicate edges, cycles, a multi-hop chain with a later excluded action, the inclusive date boundary, hop limit, wrong allele/accession/target, exact-ID priority and nonspecific contexts. Report tests check immutable input/source snapshots, replay using the exported source/history, blank unresolved CSV classification fields, original/choice/effective IDs, HTML escaping and withholding candidate classes. Existing 380 raw-XML cases remain intact. The original CN042980 negative case now reports future-only history because its actual recorded action is 2026-12-15, after the XML cutoff; it remains unassigned.

JSON includes copied input, results, complete bounded allele source and complete pinned condition history plus projection hashes. CSV keeps original/choice/effective IDs and dated path; unresolved classes are blank. Script-free readable HTML and the native in-app report preview include every input row, original/used conditions, source class/review/date, unresolved reasons, attribution and limits. The readable report is not a replacement for the complete-source JSON. See the public [query fixture](../examples/clinvar-historical-conditions-public.csv), [readable example](../examples/clinvar-historical-evidence-public.html), [result CSV](../validation/clinvar-historical-results-2026-12-22.csv) and [independent oracle](../validation/clinvar-condition-reference-2026-12-22.json).

Browser/release outcomes and current limitations are recorded in [validation evidence](../validation/clinvar-condition-workbench-2026-12-22.json). UI remains a proposal for user acceptance. Native file save/open and permission-blocked file selection remain unverified; serializer, report preview and clipboard are not counted as those gates. Original PR #12 and its checkout stay untouched.

**Next:** expand independently evaluated allele source coverage and obtain authoritative RCV/VCV accession replacement/deletion evidence before resolving old accessions. This phenotype-history capability supports that workflow but does not clear the separate accession gate.

The public report fixture uses a fixed preparation timestamp and normalized repository line endings/HTML line-end whitespace for reproduction; app preparation timestamps are live. Source access dates for this increment use UTC (2026-12-22).
