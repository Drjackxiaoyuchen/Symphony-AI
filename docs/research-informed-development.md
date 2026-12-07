# Symphony AI: research-informed development

Library updated: **2026-12-07**. Individual source review dates are retained below.

This pass reviews all 18 original sections. It adopts interface and data-quality patterns while keeping unimplemented integrations and clinical interpretation explicitly separate from imported observations. The catalog behind the app and this document is `src/data/research.ts`; regenerate this document with `npm run docs:research`.

## Implemented in this pass

- Symphony AI branding in navigation, metadata, package identity, documentation and reports; the repository URL and existing browser-storage keys retain compatibility.
- A section-wide source/method panel, a searchable public Research Library, responsive navigation and working Import/Reports entry points.
- Review-before-save imports; declared glucose units; stricter dates, duplicate handling and disclosed exclusions; a locally bundled Excel reader.
- Personal CGM views computed from the full upload, with date selection, missing-data coverage, duration-weighted ranges, CV and exploratory hourly percentiles. GMI availability is gated on duration and estimated coverage.
- Blood-work CSV import, source intervals, separate marker/unit/lab trends, searchable results and dated history.
- A visible imported-genotype call table, separate from the illustrative genomics explorer; AncestryDNA two-column alleles and no-call exclusion.
- A versioned personal JSON report, source and method notes, CSV exports and printable summary. Demo values never fill missing personal results.

- Working supplement, meal and training ledgers with validated persistence, editing, removal/undo, reviewed backup restoration and CSV outputs. Ingredient totals preserve label basis and unsupported units; planned meals/sessions stay out of completed totals.
- A personal dashboard replaces fixed health scores. Personal meals appear on CGM traces with explicit baseline, coverage and overlapping-meal gates. Report v2 includes entered ledgers and derived summaries.
- 2026-11-19: shared visual refinements within one proposed copper/ivory theme, pending user acceptance; interactive day/hour observation audit, missing-duration TIR bounds and hourly CSV/JSON provenance. See [design baseline](design-system.md) and [versioned CGM method](methods/cgm-quality-v1.md).

- 2026-11-20: Medical Records is a working local source register with reviewed single-report FHIR projection, patient/reference consistency gates, exact quantities/absence, provenance, backups and exports. See [method and subset limits](methods/medical-records-v1.md).

- 2026-11-21: Genome Tracker now has a personal condition-specific germline SNV evidence register, version-aware field comparisons, source/saved discrepancy flags, bounded histories and reproducible CSV/JSON/report outputs. See [method, sources and validation scope](methods/genome-evidence-v1.md). Source transcriptions are not independently verified ClinVar records or personal risk results.

- 2026-11-22: Medicine Checker replaces illustrative prescribing/interaction advice with a local source plan, explicit daily/PRN/unresolved schedules, date eligibility, dimensional ingredient arithmetic, source-level contributions, repeated-label inspection and portable reports. See [method and validation scope](methods/medication-plan-v1.md). No clinical interaction or PGx capability is claimed.

- 2026-11-23: Family Hub now has person-owned source histories, typed and validated parent/caregiver references, explicit presence/denial/unknown assertions, mixed-source review flags, stale-form/owner guards, selected-person outputs and reviewed backups. Existing personal imports stay unassigned; family identities/histories are excluded from the main personal report. See [method and scope](methods/family-history-v1.md).

- 2026-11-24: Medical Records now has explicit source-to-person attribution previews, source/person fingerprint compatibility gates, reviewed attribution backups and scoped person exports. Any attributed source is withheld from the default personal report, including stale links. See [method and validation scope](methods/record-ownership-v1.md).

- 2026-11-25: Completed Medical Records attribution browser review; added local pasted-JSON backup previews with explicit replacement, attribution-domain validation before preview, stale-preview clearing and compact mobile counters. The existing visual scheme remains a proposal for user review. See [validation evidence](validation/record-ownership-2026-11-25.json).

- 2026-11-26: Added namespace-aware offline FHIR reference resolution, strict in-Bundle Patient/Observation targets, a preserved reference audit, local pasted-Bundle previews and legacy audit-absent labeling. See [method and compatibility boundary](methods/fhir-references-v1.md).

- 2026-11-28: Added separate person medical notebooks with reviewed owner snapshots, absolute Patient/audit gates, per-owner FHIR sources, exact-byte stale-view checks, raw recovery and owner-bound backup restoration. Legacy registers are preserved; no automatic migration or patient matching. See [method, sources and validation scope](methods/person-medical-v1.md).

- 2026-11-29: Added explicitly reviewed copies from the source register into person notebooks, gated on current selected-person attribution. Original stores are unchanged; v2 receipts preserve review/source context and survive removal/undo. V1 backups remain readable, and restore previews disclose copy-history replacement. See [method and validation scope](methods/record-copy-v1.md).

- 2026-12-01: Completed the unfinished cross-import Patient namespace audit: inspect held and compatible source previews, distinguish reused IDs across service bases from different local IDs and opaque identities, export a method-tagged identity audit with an independently checked input fingerprint, and retain existing write/ownership gates. See [method and validation scope](methods/patient-namespaces-v1.md).

- 2026-12-02 draft: Added reviewed view-local CGM cadence, explicit support provenance in summaries/hourly CSV, cadence sensitivity scenarios and normalized-input JSON exports. Existing inferred defaults stay compatible. Initial desktop flows and mobile layout were inspected; interrupted browser interaction checks and final mobile recapture must be completed before merge. See [method and validation scope](methods/cgm-cadence-v1.md).

- 2026-12-03 draft: Added a local pasted-CGM CSV preview through the same parser and review flow; text/unit edits invalidate the pending CGM preview. The original upload path is retained. Browser connection/upload capabilities were unavailable during the resumed check, so PR #12 remains a draft and no new UI checks are counted as passed.

- 2026-12-04 draft: Added reproducible py-agata 0.0.8 comparison and eight frozen external-output regression cases. 31 harmonized metric checks and 16 duration checks passed with explicit threshold/SD adjustments. Fifteen desktop browser checks now cover pasted input, cadence/reset, cross-tab source replacement and default-report separation; a new desktop capture is published. Stale browser attachments still block final mobile resizing, and Chrome download completion was not captured. See [reference method](methods/cgm-reference-pyagata-v1.md).

- 2026-12-06 draft: Completed mobile pasted-input, acknowledgement, custom cadence, draft separation, reset/reload and keyboard-table checks. Glucose section links now reserve room for both mobile sticky bars; final narrow-width previews are published in the existing scheme. Chrome download-completion capture still times out, so PR #12 remains a draft. See [mobile review and sources](methods/cgm-mobile-review-v1.md).

- 2026-12-07 draft: Added deliberate preparation of the applied analysis, source/cadence/count/file-size metadata, a native download link, read-only JSON inspection and a verified clipboard output. Prepared files clear on applied cadence/source changes, reset, discard and reload. Chrome tools explicitly report unsupported Blob downloads; normal file completion remains a manual pre-merge check. See [prepared export method and evidence](methods/cgm-prepared-export-v1.md).

## Evidence and implementation boundaries

No third-party application source code, exercise media, model weights or genomic databases were copied. Public references inform our own implementation. Source/data licenses and model terms need separate review before a future integration. wger is AGPL-3.0-or-later; PhenoTips' open repository is unmaintained and is retained only as a historical interface/model reference.

MedGemma 1.5 is a model-evaluation candidate, not an installed capability. Its model card calls for use-case validation, and extracted fields would still require review. No model inference or paid service was run.

Function's company announcement reports a $298 million Series B and describes unifying personal health sources. It supports a product-pattern comparison only: its proprietary analysis pipeline was not available for inspection. Funding is company-reported and is not evidence of clinical performance or a comparison benchmark.

The CGM implementation uses a median short-interval cadence estimate and capped left-hold durations, rather than iglu's interpolation. An inferred cadence cannot identify every missing-sampling pattern. Coverage refers to the elapsed upload window, not a mandatory full-day denominator. Hourly bands use unweighted sample percentiles in the current device time zone, with sample/day counts; uneven sampling can affect them. No clinical equivalence to an AGP report is claimed.

Lab values retain their original units and laboratory intervals. Missing intervals are unclassified. Genotype matching is not build/strand harmonization, PRS calculation, pharmacogene star-allele calling or disease-risk interpretation. Family Hub uses manually entered source profiles; remaining offspring/comparison demonstrations still use fictional data and stay separate from personal imports.

Ingredient totals are derived from entered label amounts and planned servings, not actual intake or treatment needs. Vitamin D uses the specific NIH conversion of 40 IU to 1 mcg; unsupported IU and DFE/RAE stay separate. Nutrient totals scale per-100g values by entered portions. Completed external-load volume is reps times normalized kg; bodyweight mass is never inferred.

Meal-context summaries use our own exploratory quality gates: two pre-meal readings spanning five minutes, latest within 15 minutes; four post-meal readings starting within 15 minutes and reaching 105 minutes; 80% observed coverage over two hours; and no overlapping logged eaten meal in the baseline/post-meal window. The output is observed peak minus pre-meal sample mean, without a causal food-effect or predictive claim. The 2025 paper informs the importance of timing and within-person variability, not validation of these gates.

## Section-by-section work

### Dashboard

Route: `/dashboard`.

**Inputs:** Dated observations from each connected domain

**Method:** Identify the source → Separate measured and illustrative metrics → Summarize available signals

**Output:** Domain summaries with data dates and completeness

**Current:** Personal overview of imported measurements and saved meals, products and completed sessions. Missing records stay missing; there is no composite health score.

**Next:** Add explicit daily observations and device-specific adapters, retaining coverage and timestamps.

**References:** [Open mHealth schemas](https://github.com/openmhealth/schemas), [Function Medical Intelligence announcement](https://www.functionhealth.com/article/function-announcement).

### Genomics

Route: `/genomics`.

**Inputs:** 23andMe-style or AncestryDNA raw text

**Method:** Validate allele calls → Match a small rsID panel → Show calls separately from interpretation

**Output:** Imported rsID/gene/genotype table; original demo explorer below

**Current:** Imported matches are visible. Build, strand, phasing and clinical significance are not resolved.

**Next:** Add build/strand metadata and versioned ClinVar accession-level annotations.

**References:** [apriha/snps](https://github.com/apriha/snps), [ClinVar documentation](https://www.ncbi.nlm.nih.gov/clinvar/docs/).

### Glucose & Diet

Route: `/glucose`.

**Inputs:** Timestamped CGM CSV / Excel with declared units

**Method:** Validate and normalize readings → Measure coverage and duration-weighted ranges → Audit hourly support, missing-time bounds and daily traces

**Output:** Date-selectable trace, interactive hourly coverage audit, missing-duration TIR bounds, exploratory hourly profile and CSV/JSON reports

**Current:** Draft cadence review includes duration-weighted metrics and calendar audit with a reviewed, view-local sensor cadence. A sensitivity comparison and normalized-input JSON retain exact assumptions; source readings and default personal reports remain unchanged. Personal meal summaries retain existing observation gates.

**Next:** Prepared analysis now has source-bound JSON inspection and copy output. Complete the normal file-download check manually before merging PR #12: connected Chrome tools report that Blob downloads are unsupported. Then extend timestamp/time-zone review and external-package comparisons to calendars, sub-minute data and iglu. Cadence review is view-local and must be renewed after reload or dataset replacement. Remaining clinical interpretations stay unimplemented.

**References:** [py-agata 0.0.8: explicit CGM metric conventions](https://github.com/gcappon/py_agata/tree/d3da90ae8f1fd362598c6e8d4ea7d2f580d1fffd), [iglu grid frequency and explicit interpolation policy](https://github.com/irinagain/iglu/blob/68fcc626c85101e181b74d975fef8616048d40ae/R/utils.R), [Nightscout](https://github.com/nightscout/cgm-remote-monitor), [iglu AGP documentation](https://irinagain.github.io/iglu/reference/agp.html), [International Consensus on Time in Range (2019)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6973648/), [Yu et al. — TIR with incompletely observed trajectories (arXiv v1)](https://arxiv.org/abs/2410.03091v1), [iglu day-by-time plots](https://irinagain.github.io/iglu/articles/lasagna_plots.html), [Predicting Postprandial Glycemic Responses With Limited Data (2025)](https://pmc.ncbi.nlm.nih.gov/articles/PMC11883769/).

### Supplements

Route: `/supplements`.

**Inputs:** Ingredient, product, dose, schedule and medication context

**Method:** Normalize ingredient names → Link an evidence source → Review interactions and duplication

**Output:** Ingredient ledger with evidence and review status

**Current:** Persistent product and ingredient ledger with label sources, pause/resume, compatible-unit totals, overlap review, undo removal and reviewed JSON restore.

**Next:** Add versioned label lookups and ingredient-form resolution; medication interactions require a separately validated source.

**References:** [NIH dietary supplement fact sheets](https://ods.od.nih.gov/factsheets/list-all/), [NIH Dietary Supplement Label Database API](https://dsldapi.od.nih.gov/), [NIH Vitamin D fact sheet](https://ods.od.nih.gov/factsheets/VitaminD-HealthProfessional/).

### Diet & Nutrition

Route: `/diet`.

**Inputs:** Food identity, portion mass and nutrient source

**Method:** Resolve a food record → Scale nutrients to the portion → Aggregate recorded meals by day

**Output:** Dated meal diary with serving-based macro totals

**Current:** Persistent portion-based meal diary with nutrient sources, planned/eaten separation, dated totals, CSV/JSON outputs and quality-gated observed CGM context.

**Next:** Add reviewed food-database lookups and reusable food templates; evaluate extraction against field-level reference values.

**References:** [Open Food Facts](https://github.com/openfoodfacts/openfoodfacts-server), [wger workout manager](https://github.com/wger-project/wger), [USDA FoodData Central API guide](https://fdc.nal.usda.gov/api-guide/), [Predicting Postprandial Glycemic Responses With Limited Data (2025)](https://pmc.ncbi.nlm.nih.gov/articles/PMC11883769/).

### Fitness

Route: `/fitness`.

**Inputs:** Exercise definitions and completed sessions

**Method:** Separate plan and completion → Record sets, reps and load → Summarize comparable sessions

**Output:** Session history, volume trend and exercise details

**Current:** Persistent planned/completed sessions, editable exercise sets, kg/lb normalization, bodyweight separation, dated activity summaries and portable exports.

**Next:** Add exercise identifiers and activity-file import, preserving sensor provenance and recorded-versus-estimated measures.

**References:** [Open mHealth schemas](https://github.com/openmhealth/schemas), [wger workout manager](https://github.com/wger-project/wger).

### Medical Records

Route: `/records`.

**Inputs:** Manual source metadata or a local single-report FHIR R4 JSON Bundle

**Method:** Validate references and subject consistency → Review source fields, units and statuses → Save a traceable local report projection

**Output:** Searchable timeline, linked observations, source hash, metadata CSV and reviewed JSON backups

**Current:** Reviewed source register and separate notebooks with copy receipts, plus an inspectable cross-import Patient namespace audit and reproducible identity-only JSON. Held source previews show differing service bases/IDs without accepting an alias. Existing source values, receipt formats and default-report exclusion are preserved.

**Next:** Next define source-specific evidence, revocation and independent validation for accepted aliases. Namespace review currently explains compatibility and holds; multiple Patient identities remain blocked. Copies require current attribution and remain frozen snapshots.

**References:** [FHIR R4 logical IDs, complete references and Patient links](https://hl7.org/fhir/R4/resource.html#id), [HAPI FHIR IdType: full identity versus base-ignoring equality](https://github.com/hapifhir/org.hl7.fhir.core/blob/b1f0beaafb35bb2fc8d65e85d1a95553fed40823/org.hl7.fhir.r4/src/main/java/org/hl7/fhir/r4/model/IdType.java), [EHR2Trace: source-linked artifacts and temporal validation](https://arxiv.org/html/2609.38193v1), [EHR2Trace patient trace and persisted-output fault tests](https://github.com/Yangxinyee/ehr2trace/tree/ee75fb244b27906da00c0dba2748ea69dfaf2d1b), [FHIR R4 patient-associated resource compartments](https://hl7.org/fhir/R4/compartmentdefinition.html), [Medplum explicit repository scopes](https://github.com/medplum/medplum/blob/1f2c185cb97e93b4f1decbf19a19ea41ab39e8d0/packages/server/src/fhir/accesspolicy.ts), [FHIR R4 Bundle reference resolution](https://hl7.org/fhir/R4/bundle.html#references), [Synthea source-linked synthetic FHIR output](https://github.com/synthetichealth/synthea/tree/0857400eacbbecc5a67c7d05740efa227d22db39), [FHIR R4 Provenance: source and attribution boundaries](https://hl7.org/fhir/R4/provenance.html), [Medplum Patient $match: ambiguity and disclosure gates](https://www.medplum.com/docs/api/fhir/operations/patient-match), [Language models for patient record linkage: evaluation limits](https://arxiv.org/abs/2504.15261v1), [HL7 FHIR R4 DiagnosticReport and Observation](https://hl7.org/fhir/R4/diagnosticreport.html).

### Genome Tracker

Route: `/annotations`.

**Inputs:** Manually reviewed germline SNV identity, one MedGen condition and versioned ClinVar RCV source fields

**Method:** Gate explicit assembly and forward SNV alleles → Save condition-specific source versions → Compare source fields without clinical inference

**Output:** Local evidence register, version transitions, source/conflict flags, CSV and reviewed JSON backups

**Current:** Working personal evidence ledger with numeric version ordering, same-version discrepancy checks, exact-context comparisons and report provenance. Manual source transcriptions are not independently verified, matched to uploaded genotypes or refreshed online.

**Next:** Validate a pinned ClinVar release adapter against independently checked reference records, including merged accessions, condition aliases and reference-allele checks. Medicine Checker now has a source plan register; external annotation remains unimplemented.

**References:** [NCBI ClinVar public prototypes](https://github.com/ncbi/clinvar), [DNABERT-2 model, implementation and ICLR 2024 paper](https://huggingface.co/zhihan1996/DNABERT-2-117M), [ClinVar documentation](https://www.ncbi.nlm.nih.gov/clinvar/docs/).

### Medicine Checker

Route: `/medicine`.

**Inputs:** Reviewed product/ingredient strengths, route, explicit fixed-daily or PRN source instructions, status and calendar dates

**Method:** Preserve source quantity and schedule → Gate date, route, ingredient label and unit dimension → Review scheduled subtotals, optional PRN ceilings and repeated labels

**Output:** Editable source plan, dated ingredient review, inclusion/exclusion reasons, arithmetic provenance, CSV/JSON and personal report

**Current:** Working local medication source register and deterministic plan arithmetic. Unknown quantities and complex schedules stay unresolved; source-listed PRN ceilings are not safe limits. No interaction, contraindication or personal PGx assessment is installed.

**Next:** Validate a pinned external medication/PharmCAT report adapter with person/identity, guideline version and coverage checks before any gene–drug or drug–drug claim. Family Hub now has separate history profiles; existing personal imports remain unassigned.

**References:** [Medplum medication order boundary and validation](https://github.com/medplum/medplum/blob/88af41c092baed5ad35dfa603df17353d3e33e48/packages/react-hooks/src/useMedicationOrder/useMedicationOrder.ts), [HL7 FHIR R4 MedicationStatement and Dosage](https://hl7.org/fhir/R4/medicationstatement.html), [MedExtractor extraction model and medication-regimen research screening](https://huggingface.co/lion-ai/medextractor-nano).

### Blood Work

Route: `/bloodwork`.

**Inputs:** Lab CSV with values, units, collection dates and optional reference intervals

**Method:** Review parsed observations → Preserve laboratory units and ranges → Group comparable results by marker, unit and lab

**Output:** Searchable longitudinal biomarker table, dated history and CSV/JSON report

**Current:** Personal lab imports replace demo biomarker cards; missing reference ranges stay unclassified.

**Next:** Add explicit, reviewed analyte mapping and unit conversions, retaining the original measurement.

**References:** [Medplum results and review](https://www.medplum.com/docs/labs-imaging/results-and-review), [Function Medical Intelligence announcement](https://www.functionhealth.com/article/function-announcement).

### Family Hub

Route: `/family`.

**Inputs:** Separate source-backed person profiles, typed parent/caregiver links and explicit history assertions

**Method:** Validate identities, references and directed relationships → Keep source assertions within their owning profile → Review record coverage and export one person explicitly

**Output:** Person-specific history, entered connection inspector, mixed-assertion flags, selected-person CSV/JSON and reviewed full-workspace backups

**Current:** Working local Family Hub with profile/history CRUD, source chronology, reference/cycle gates and separate exports. Existing personal imports remain unassigned; no genetics, inheritance or disease-risk prediction is performed.

**Next:** Medical Records now has explicit attribution previews, reviewed file/paste backups and separate person exports. Evaluate multi-person source-store isolation before extending profile scope; Offspring Risk remains a demo until verified parental haplotypes and a validated clinical endpoint are available.

**References:** [pedigreejs relationship validation](https://github.com/CCGE-BOADICEA/pedigreejs/tree/daa9faa61634b4f57279c7478cc918ee3fe0274c), [Family-history extraction: deep learning and heuristics (JMIR 2020)](https://medinform.jmir.org/2020/12/e22898), [FHIR FamilyMemberHistory](https://hl7.org/fhir/R4/familymemberhistory-definitions.html).

### Offspring Risk

Route: `/offspring`.

**Inputs:** Confirmed parental genotypes and an explicit inheritance model

**Method:** Verify parental calls → State Mendelian assumptions → Show genotype transmission probabilities

**Output:** Illustrative inheritance table, not disease penetrance

**Current:** Punnett-square results use demo genotypes and do not estimate a child's disease probability.

**Next:** Require validated parental calls, linkage/phase context and appropriate counseling before personalized interpretation.

**References:** [ClinVar documentation](https://www.ncbi.nlm.nih.gov/clinvar/docs/), [PhenoTips pedigree and phenotype model](https://github.com/phenotips/phenotips).

### Pathway Enrichment

Route: `/enrichment`.

**Inputs:** Defined query genes and a defensible tested background

**Method:** Resolve gene identifiers → Use a stated background → Correct for multiple tests

**Output:** Term overlap table with adjusted p-values and database version

**Current:** Pathway plots and p-values are illustrative, not an analysis of your genome.

**Next:** Expose the background, query size, overlaps and correction method before enabling real results.

**References:** [g:Profiler 2023 methods update](https://academic.oup.com/nar/article/51/W1/W207/7152869).

### GWAS & Disease

Route: `/gwas`.

**Inputs:** Study-level associations, effect alleles and ancestry metadata

**Method:** Harmonize allele and build → Retain study population → Show reported effects with uncertainty

**Output:** Study-linked association browser

**Current:** Disease associations are a fixed demonstration; no personal disease risk is calculated.

**Next:** Ingest versioned GWAS Catalog records with effect-allele and population context.

**References:** [GWAS Catalog data format](https://www.ebi.ac.uk/gwas/docs/summary-statistics-format/).

### Family Comparison

Route: `/comparison`.

**Inputs:** Two distinct profiles with harmonized, quality-controlled calls

**Method:** Keep profiles separate → Match build and allele orientation → Count callable concordant sites

**Output:** Variant comparison with missing and unresolved calls

**Current:** The self/partner comparison uses fictional profiles.

**Next:** Add separate profile imports and a denominator of jointly callable variants.

**References:** [apriha/snps](https://github.com/apriha/snps), [FHIR FamilyMemberHistory](https://hl7.org/fhir/R4/familymemberhistory-definitions.html).

### Polygenic Risk

Route: `/prs`.

**Inputs:** A versioned PGS scoring file, harmonized genotypes and reference cohort

**Method:** Match effect alleles and weights → Report matching QC → Normalize against an appropriate reference

**Output:** Score, match coverage and ancestry/reference-specific distribution

**Current:** PRS percentiles and disease estimates are illustrative; no validated personal PRS has been computed.

**Next:** Integrate a reproducible scoring pipeline with score ID, build, matching QC and calibration evidence.

**References:** [GWAS Catalog data format](https://www.ebi.ac.uk/gwas/docs/summary-statistics-format/), [PGS Catalog Calculator](https://github.com/PGScatalog/pgsc_calc).

### Pharmacogenomics

Route: `/pharmacogenomics`.

**Inputs:** Validated pharmacogene calls including required structural-variant context

**Method:** Resolve haplotypes and diplotypes → Translate to a supported phenotype → Attach gene–drug guideline evidence

**Output:** Gene-level report with no-call/coverage and guideline versions

**Current:** Metabolizer profiles are demo examples. Imported consumer SNPs do not generate PGx phenotypes.

**Next:** Consume a versioned PharmCAT report and preserve ambiguous diplotypes and untested genes.

**References:** [PharmCAT](https://github.com/PharmGKB/PharmCAT), [CPIC guidelines](https://cpicpgx.org/guidelines/).

### Import Data

Route: `/import`.

**Inputs:** CGM, raw genotype and laboratory CSV/text/Excel files

**Method:** Parse on this device → Preview values and quality notes → Save locally after review

**Output:** Reviewed local datasets with source filename and import date

**Current:** CGM, small-panel genome matching and blood-work CSV imports run locally.

**Next:** Add explicit provider adapters and format fixtures; evaluate document extraction independently.

**References:** [Open mHealth schemas](https://github.com/openmhealth/schemas), [apriha/snps](https://github.com/apriha/snps), [Medplum results and review](https://www.medplum.com/docs/labs-imaging/results-and-review), [MedGemma 1.5 4B model card](https://huggingface.co/google/medgemma-1.5-4b-it).

## Source register

### FileSaver.js: user-initiated local file outputs

[Repository](https://github.com/eligrey/FileSaver.js/blob/9806041b0e800979dddabbaa1b5f6ce6952d7cd7/src/FileSaver.js) · reviewed 2026-12-07.

Pattern: Keep a prepared local file available for deliberate download, disclose its scope, and release its URL when it is no longer needed.

Boundary: Pinned source, package 2.0.5 and MIT LICENSE.md inspected. Informs our own native download link and prepared-file lifecycle; no library or source copied. Clipboard/inspection paths are locally checked; connected Chrome tools explicitly cannot retrieve Blob downloads, so normal file completion remains a manual pre-merge check.

### Chrome guidance: reserve space beneath sticky headers

[Repository](https://github.com/GoogleChrome/modern-web-guidance/blob/4dd968349e54ca45a05dd5c818fb035c9054b022/skills/modern-web-guidance/guides/ui-atoms/state-aware-sticky-headers.md) · reviewed 2026-12-06.

Pattern: Allow scrolling content to clear the full sticky-header height, including the extra mobile navigation bar.

Boundary: Pinned guide and Apache-2.0 LICENSE inspected. Informs our own breakpoint-specific anchor margins; no source copied, scroll-state query, polyfill or dependency installed. Local narrow-width checks are not a full WCAG or cross-browser audit.

### py-agata 0.0.8: explicit CGM metric conventions

[Repository](https://github.com/gcappon/py_agata/tree/d3da90ae8f1fd362598c6e8d4ea7d2f580d1fffd) · reviewed 2026-12-04.

Pattern: Compare matched estimands explicitly: inclusive thresholds, homogeneous-grid support, sample versus population SD, and undefined single-point sample CV.

Boundary: GPL-3.0 repository/license and installed 0.0.8 methods inspected. Verified PyPI wheel ran only in a separate synthetic validation environment. Eight cases passed 31 harmonized metrics and 16 duration checks; raw default differences remain visible. No package/source is added to the app; clinical or whole-package equivalence is not established.

### iglu grid frequency and explicit interpolation policy

[Repository](https://github.com/irinagain/iglu/blob/68fcc626c85101e181b74d975fef8616048d40ae/R/utils.R) · reviewed 2026-12-03.

Pattern: Make cadence and missing-gap assumptions explicit, including whether frequency was declared or inferred.

Boundary: Version 4.5.4, pinned CGMS2DayByDay, dt0 inference/adjustment, interpolation and DESCRIPTION GPL >=2 inspected. No source copied or package installed. Symphony retains bounded left-hold support and does not reproduce iglu's interpolated grid or clinical metrics. Independent CGM-package execution remains pending.

### FHIR R4 logical IDs, complete references and Patient links

[Documentation](https://hl7.org/fhir/R4/resource.html#id) · reviewed 2026-12-01.

Pattern: Keep the complete source URI and service base: a logical ID is scoped to its resource type/server and does not identify a person across imports.

Boundary: R4 4.0.1 resource identity, references and Patient.link definitions inspected; CC0 specification, terminology terms separate. Our offline comparison does not normalize URIs, traverse Patient.link, fetch identities or authenticate patients.

### HAPI FHIR IdType: full identity versus base-ignoring equality

[Repository](https://github.com/hapifhir/org.hl7.fhir.core/blob/b1f0beaafb35bb2fc8d65e85d1a95553fed40823/org.hl7.fhir.r4/src/main/java/org/hl7/fhir/r4/model/IdType.java) · reviewed 2026-12-01.

Pattern: Separate full URI equality from comparisons that intentionally ignore the base; show base and logical ID independently during review.

Boundary: Pinned equals, equalsIgnoreBase, getBaseUrl/getIdPart and Apache-2.0 LICENSE.txt inspected. No HAPI code copied, library installed or cross-package execution performed. We reuse Symphony's existing strict offline URI gate and treat differing bases as unresolved.

### EHR2Trace: source-linked artifacts and temporal validation

[Paper](https://arxiv.org/html/2609.38193v1) · reviewed 2026-11-29.

Pattern: Preserve source links and distinguish clinical event time from processing time; validate saved outputs against source evidence and targeted corruptions.

Boundary: Preprint v1, 2026-09-18, CC BY 4.0; methods, saved-output validation, fault evaluation and limitations inspected. No hospital data, converters or predictive experiment reproduced. Our deterministic copy/receipt tests are not its reported fault catalogue or clinical performance.

### EHR2Trace patient trace and persisted-output fault tests

[Repository](https://github.com/Yangxinyee/ehr2trace/tree/ee75fb244b27906da00c0dba2748ea69dfaf2d1b) · reviewed 2026-11-29.

Pattern: Expose per-source lineage and test persisted artifacts rather than trust schema validity or aggregate counts alone.

Boundary: Pinned trace.py, integration/test_fault_detection.py and Apache-2.0 LICENSE inspected. The repository snapshot is not asserted to be the paper's exact experiment commit. No code/data copied, package installed or benchmark run; Symphony uses its own local copy receipts and reference cases.

### FHIR R4 patient-associated resource compartments

[Documentation](https://hl7.org/fhir/R4/compartmentdefinition.html) · reviewed 2026-11-28.

Pattern: Make the selected patient-associated scope explicit before source reads, validation and export.

Boundary: R4 4.0.1 scope and membership inspected; CC0 specification, terminology terms separate. Our local notebooks do not implement FHIR compartments, Patient.link or access control. No specification text or terminology copied.

### Medplum explicit repository scopes

[Repository](https://github.com/medplum/medplum/blob/1f2c185cb97e93b4f1decbf19a19ea41ab39e8d0/packages/server/src/fhir/accesspolicy.ts) · reviewed 2026-11-28.

Pattern: Pass an explicit scope to data operations rather than assume that a global repository is scoped.

Boundary: Pinned getRepoForProject/getRepoForProjects/buildAccessPolicy and Apache-2.0 LICENSE.txt inspected. No Medplum code/service copied, run or benchmarked. Owner-keyed localStorage separates datasets but does not reproduce server authorization.

### FHIR R4 Bundle reference resolution

[Documentation](https://hl7.org/fhir/R4/bundle.html#references) · reviewed 2026-11-26.

Pattern: Resolve relative type/id references against the referring resource's RESTful fullUrl base; require exact in-Bundle targets and consistent declared types.

Boundary: R4 4.0.1, CC0 specification; references.html and Bundle resolution rules reviewed. Our offline subset rejects unsupported references and never fetches external URLs. A resolved link does not authenticate patient identity or provide general FHIR conformance.

### Synthea source-linked synthetic FHIR output

[Repository](https://github.com/synthetichealth/synthea/tree/0857400eacbbecc5a67c7d05740efa227d22db39) · reviewed 2026-11-26.

Pattern: Keep synthetic fixtures distinct from patient evidence and link generated resources through explicit fullUrl references.

Boundary: Pinned README, Apache-2.0 LICENSE and FhirR4.java reference construction reviewed. No code, generated patient corpus or model was copied or run. Our small fixtures and reference-case results are local contract validation, not a reproduction of Synthea or clinical realism.

### FHIR R4 Provenance: source and attribution boundaries

[Documentation](https://hl7.org/fhir/R4/provenance.html) · reviewed 2026-11-29.

Pattern: Keep the original subject/source separate from the activity and basis that attribute a record to a local person.

Boundary: R4 4.0.1 documentation (CC0), accessed 2026-11-24 and rechecked 2026-11-25/29; import/transform and entity roles revisited for copy receipts. Our versioned local attribution is not a conformant FHIR Provenance resource, authenticated identity, consent or an immutable audit log. No specification text or code copied.

### Medplum Patient $match: ambiguity and disclosure gates

[Documentation](https://www.medplum.com/docs/api/fhir/operations/patient-match) · reviewed 2026-11-25.

Pattern: Candidate ranking and permission to disclose are different decisions; ambiguous identity must not silently become an accepted link.

Boundary: Live documentation accessed 2026-11-24 and rechecked 2026-11-25 references a draft matching guide. Repository/license inspected at 1f2c185cb97e93b4f1decbf19a19ea41ab39e8d0, Apache-2.0; documentation not pinned to that commit. No matching service/code integrated. Symphony uses explicit review, not matching scores or access control.

### Language models for patient record linkage: evaluation limits

[Paper](https://arxiv.org/abs/2504.15261v1) · reviewed 2026-12-01.

Pattern: Evaluate identity errors and candidate-retrieval loss separately on domain-specific labeled records before adopting automation.

Boundary: Preprint v1, 2025-04-21, paper CC BY-NC-ND 4.0; methods, evaluation and discussion rechecked from the versioned PDF (HTML unavailable). Cancer-registry labels used probabilistic linkage plus manual review; blocking and matching were separate experiments. Data are private PHI. No model/data copied, inference run or published accuracy reproduced locally.

### pedigreejs relationship validation

[Repository](https://github.com/CCGE-BOADICEA/pedigreejs/tree/daa9faa61634b4f57279c7478cc918ee3fe0274c) · reviewed 2026-11-23.

Pattern: Validate entered person identities and relationship structure before rendering or using a pedigree.

Boundary: GPL-3.0 source reviewed as a design/method reference; no code copied. Symphony uses its own typed graph validation and does not implement standard pedigree notation, parentage testing or a CanRisk model.

### Family-history extraction: deep learning and heuristics (JMIR 2020)

[Paper](https://medinform.jmir.org/2020/12/e22898) · reviewed 2026-11-23.

Pattern: Correct family-member attribution, negation and observation relations are distinct from recognizing a disease term.

Boundary: Published n2c2 entity/relation extraction study. Our manual entry and synthetic graph/source validation do not reproduce its extraction benchmark or establish clinical validity; no corpus/model installed.

### Medplum medication order boundary and validation

[Repository](https://github.com/medplum/medplum/blob/88af41c092baed5ad35dfa603df17353d3e33e48/packages/react-hooks/src/useMedicationOrder/useMedicationOrder.ts) · reviewed 2026-11-22.

Pattern: Keep source records, typed validation and prescribing/provider operations as distinct boundaries, with explicit failures for unexpected data contracts.

Boundary: Apache-2.0 source inspected at 88af41c092baed5ad35dfa603df17353d3e33e48. Design reference only; no code copied, EHR connected, medication ordered or vendor service installed.

### HL7 FHIR R4 MedicationStatement and Dosage

[Documentation](https://hl7.org/fhir/R4/medicationstatement.html) · reviewed 2026-11-22.

Pattern: Keep reported medication information separate from administration, retaining original dosage instructions, as-needed status, dates and source.

Boundary: Design/data semantics only; Symphony is not a FHIR medication importer, prescribing system or clinical interaction checker.

### MedExtractor extraction model and medication-regimen research screening

[Model card](https://huggingface.co/lion-ai/medextractor-nano) · reviewed 2026-11-22.

Pattern: Field extraction performance and source uncertainty must be evaluated separately from quantity arithmetic or medication safety.

Boundary: Revision 502b731aeafe44ae802f87134c7b969d0d7acb9f identifies itself as MedExtractor Liquid. Model card restricts use to non-commercial/research and reports synthetic clinical validation only. Deferred: no weights/code executed or terms accepted; arXiv:1912.04961v3 was separately screened, not reproduced.

### NCBI ClinVar public prototypes

[Repository](https://github.com/ncbi/clinvar) · reviewed 2026-11-21.

Pattern: Keep functional evidence, germline classification and somatic assertions separate; prototypes are not a production data contract.

Boundary: Reviewed at 2935a3a4e7fa359be4f69863d78f616a7136e37c. No root license was located; no code or data copied. Production identifier/review semantics follow NCBI documentation instead.

### DNABERT-2 model, implementation and ICLR 2024 paper

[Model card](https://huggingface.co/zhihan1996/DNABERT-2-117M) · reviewed 2026-11-21.

Pattern: Separate sequence embeddings and GUE task benchmarks from condition-specific clinical evidence; require endpoint-matched evaluation before integrating a genome model.

Boundary: Apache-2.0 model/code; paper arXiv:2306.15006v2, accepted ICLR 2024. Card and methods/evaluations reviewed; weights not downloaded, benchmark not reproduced, model not installed. GUE results do not validate personal pathogenicity or clinical risk.

### HL7 FHIR R4 DiagnosticReport and Observation

[Documentation](https://hl7.org/fhir/R4/diagnosticreport.html) · reviewed 2026-11-20.

Pattern: Keep report context, referenced observations, statuses, exact units, date precision and subject identity separate.

Boundary: Symphony implements a narrow validated projection, not a general FHIR validator, clinical decision system or EHR connector.

### Open mHealth schemas

[Repository](https://github.com/openmhealth/schemas) · reviewed 2026-11-16.

Pattern: Keep timestamps, units and acquisition metadata with every observation.

Boundary: The repository directs sleep/activity schemas to IEEE 1752.1; no device connector is installed.

### Nightscout

[Repository](https://github.com/nightscout/cgm-remote-monitor) · reviewed 2026-11-16.

Pattern: Keep glucose traces, events and data age visible together.

Boundary: Symphony imports files; it does not connect to Nightscout or deliver live alarms.

### iglu AGP documentation

[Documentation](https://irinagain.github.io/iglu/reference/agp.html) · reviewed 2026-11-16.

Pattern: Pair time-of-day profiles with variability and data availability.

Boundary: Our hourly percentiles are exploratory, without iglu interpolation or clinical equivalence.

### International Consensus on Time in Range (2019)

[Paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC6973648/) · reviewed 2026-11-16.

Pattern: Display collection duration, active coverage, variability and explicit glucose ranges.

Boundary: The 3.9–10.0 mmol/L range is a diabetes reporting convention; individual goals depend on clinical context.

### Yu et al. — TIR with incompletely observed trajectories (arXiv v1)

[Paper](https://arxiv.org/abs/2410.03091v1) · reviewed 2026-12-03.

Pattern: Define the full time window and show the effect of missingness before interpreting observed-only TIR.

Boundary: Preprint v1, CC BY 4.0, methods and MAR/positivity conditions rechecked 2026-12-03. Population-level inpatient inference differs from our deterministic individual-record support scenarios and algebraic bounds. No IPW estimator, population confidence interval or reported result reproduced.

### iglu day-by-time plots

[Documentation](https://irinagain.github.io/iglu/articles/lasagna_plots.html) · reviewed 2026-11-19.

Pattern: Use calendar-day rows and time-of-day columns to reveal missing intervals and sampling structure.

Boundary: Design reference only; no GPL source copied. Our tiles show duration-based hourly coverage or summaries without iglu's interpolation.

### apriha/snps

[Repository](https://github.com/apriha/snps) · reviewed 2026-11-16.

Pattern: Treat vendor parsing, genome build and allele orientation as explicit stages.

Boundary: Our raw-file matching is not a build/strand-harmonized clinical annotation pipeline.

### ClinVar documentation

[Documentation](https://www.ncbi.nlm.nih.gov/clinvar/docs/) · reviewed 2026-11-21.

Pattern: Keep accession, review status, condition and conflicting submissions with an interpretation.

Boundary: Demo variant interpretations have not been refreshed from ClinVar.

### NIH dietary supplement fact sheets

[Documentation](https://ods.od.nih.gov/factsheets/list-all/) · reviewed 2026-11-16.

Pattern: Tie ingredient evidence and interaction context to a named reference.

Boundary: A SNP alone does not establish a supplement need or dose.

### Open Food Facts

[Repository](https://github.com/openfoodfacts/openfoodfacts-server) · reviewed 2026-11-16.

Pattern: Preserve serving size, per-100g values, product identity and source.

Boundary: Nutrition entries do not predict a person's post-meal glucose; data licensing is separate from server licensing.

### wger workout manager

[Repository](https://github.com/wger-project/wger) · reviewed 2026-11-16.

Pattern: Separate exercise definitions, planned sessions and actual set/rep/weight logs.

Boundary: AGPL-3.0-or-later project; design reference only, no code or exercise media copied.

### Medplum results and review

[Documentation](https://www.medplum.com/docs/labs-imaging/results-and-review) · reviewed 2026-11-20.

Pattern: Model reports as linked observations with collection time, units and reference intervals.

Boundary: Our local CSV schema is not a validated FHIR export or EHR connection.

### FHIR FamilyMemberHistory

[Documentation](https://hl7.org/fhir/R4/familymemberhistory-definitions.html) · reviewed 2026-11-23.

Pattern: Record family relationship, condition, age context and provenance per relative.

Boundary: One person's upload never supplies evidence about a relative.

### PhenoTips pedigree and phenotype model

[Repository](https://github.com/phenotips/phenotips) · reviewed 2026-11-16.

Pattern: Keep pedigree relationships and phenotype observations distinct from genetic interpretation.

Boundary: The open XWiki repository is no longer maintained; historical design reference, not an integration candidate.

### g:Profiler 2023 methods update

[Paper](https://academic.oup.com/nar/article/51/W1/W207/7152869) · reviewed 2026-11-16.

Pattern: Report the tested background, database release and multiple-testing method alongside overlaps.

Boundary: A curated SNP panel cannot establish unbiased genome-wide pathway enrichment.

### GWAS Catalog data format

[Documentation](https://www.ebi.ac.uk/gwas/docs/summary-statistics-format/) · reviewed 2026-11-16.

Pattern: Retain study ID, effect allele, effect size, genome build and study population.

Boundary: Association effects are population estimates, not personal disease probabilities.

### PGS Catalog Calculator

[Repository](https://github.com/PGScatalog/pgsc_calc) · reviewed 2026-11-16.

Pattern: Match alleles and weights, expose matching QC, then use an appropriate ancestry reference for normalization.

Boundary: No personal PRS is computed here; demo distributions lack validated scoring files and a reference cohort.

### PharmCAT

[Repository](https://github.com/PharmGKB/PharmCAT) · reviewed 2026-11-16.

Pattern: Keep variant calls, haplotypes/diplotypes, phenotypes and guideline evidence as separate stages.

Boundary: A single consumer SNP cannot establish a complete star-allele or metabolizer profile.

### CPIC guidelines

[Documentation](https://cpicpgx.org/guidelines/) · reviewed 2026-11-16.

Pattern: Attach a specific gene–drug guideline and evidence version to any PGx statement.

Boundary: Drug and dosing decisions require an appropriate clinical assessment.

### MedGemma 1.5 4B model card

[Model card](https://huggingface.co/google/medgemma-1.5-4b-it) · reviewed 2026-11-20.

Pattern: Evaluate document extraction against reviewed values before considering a local model.

Boundary: Not installed or run. The model card requires use-case validation; a model answer is not a verified observation.

### Function Medical Intelligence announcement

[Company](https://www.functionhealth.com/article/function-announcement) · reviewed 2026-11-16.

Pattern: Use a longitudinal record with source context across labs, records and wearables.

Boundary: Public product positioning and company-reported funding; proprietary analysis methods were not disclosed.

### NIH Dietary Supplement Label Database API

[Documentation](https://dsldapi.od.nih.gov/) · reviewed 2026-11-16.

Pattern: Separate product label identity, servings and ingredient amounts from efficacy claims.

Boundary: Label data is a source for recorded contents; no live label lookup or efficacy scoring is installed.

### NIH Vitamin D fact sheet

[Documentation](https://ods.od.nih.gov/factsheets/VitaminD-HealthProfessional/) · reviewed 2026-11-16.

Pattern: Vitamin D has a specific conversion of 40 IU to 1 mcg; IU is not a generic mass unit.

Boundary: The app uses this conversion only for active vitamin D label amounts, without assigning a recommended dose.

### USDA FoodData Central API guide

[Documentation](https://fdc.nal.usda.gov/api-guide/) · reviewed 2026-11-16.

Pattern: Keep food identity, nutrient units and a reference record with the portion calculation.

Boundary: Users enter reviewed per-100g values; there is no automatic database lookup or assumed volume-to-mass conversion.

### Predicting Postprandial Glycemic Responses With Limited Data (2025)

[Paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC11883769/) · reviewed 2026-11-16.

Pattern: Keep meal timing, personal observations and within-person variability visible in glucose analysis.

Boundary: Our fixed-window observed summaries and quality gates are an exploratory implementation, not a reproduction of the paper's predictive model.

## Next development sequence

1. Collect user feedback on the proposed UI baseline and refine the same theme; visual acceptance remains pending.
2. Versioned cross-import namespace comparison and held-source review are implemented. Next define source-specific identity evidence, revocation and independent validation before accepting aliases or multiple Patient identities in one notebook. Exact URI comparison is not patient verification. Copies remain frozen historical snapshots.
3. Resume PR #12: 15 desktop checks and a first external-package comparison are complete. Repair stale browser attachments and finish mobile/download verification before merge. Then add explicit analysis time zone/timestamp interpretation and extend cross-package comparisons to calendar/sub-minute cases and iglu. Default reports retain automatic cadence; reviewed analyte mappings and unit conversions must preserve original values.
4. Evaluate explicit person-scoped source-document review and extraction on de-identified field-level references before sharing or family analyses. Offspring Risk/Family Comparison require verified input identity, genotype/haplotype coverage and a validated endpoint before conversion.
5. Validate a pinned ClinVar release adapter with merged accession, condition-alias and reference-allele checks; then evaluate external pipeline reports with explicit build, allele and cohort context.

A normal app session does not perform background research or refresh external evidence. These are documented next steps, not completed capabilities.
