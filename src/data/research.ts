// Reviewed public references. These are design/method references, not live integrations.
export const RESEARCH_DATE = "2026-12-24";
export type ResearchSource = {
  id: string;
  title: string;
  kind: "Repository" | "Paper" | "Documentation" | "Model card" | "Company";
  url: string;
  learning: string;
  boundary: string;
  reviewedAt?: string; // Original sources: 2026-11-16; newer reviews override this.
};
export const RESEARCH_SOURCES: ResearchSource[] = [
  {
    id: "meal-activity-study",
    title: "Reynolds et al. — meal-timed walking crossover trial (2016)",
    kind: "Paper",
    reviewedAt: "2026-12-24",
    url: "https://doi.org/10.1007/s00125-016-4085-2",
    learning:
      "Keep recorded activity timing visible beside meal-relative glucose rather than treating meal records as isolated exposures.",
    boundary:
      "Primary PubMed methods summary inspected: 41 adults with type 2 diabetes, randomized crossover advice, accelerometry and 3-hour post-meal CGM iAUC. Publisher full text unavailable during this run. No trial effects, efficacy, activity intensity or prescribed exercise reproduced. Symphony only joins recorded session intervals to its existing two-hour response; missing logging does not establish inactivity. No paper text, figures or data redistributed.",
  },
  {
    id: "meal-activity-intervals",
    title: "Open mHealth — activity episode and effective-time design",
    kind: "Repository",
    reviewedAt: "2026-12-24",
    url: "https://github.com/openmhealth/schemas/tree/df386000a93a35c1d7f33a023f759e41202a7d3d",
    learning:
      "Preserve effective start/duration separately from ledger update time; keep recorded labels distinct from absent intensity or sensor observations.",
    boundary:
      "Pinned physical-activity-1.2.json, README, design principles and Apache-2.0 license inspected. The schema is deprecated in favor of IEEE 1752.1; it is a historical design reference only. No schema/code/dependency copied, OMH/IEEE conformance or wearable activity detector claimed. Our interval unions are independently implemented and numerically checked.",
  },
  {
    id: "meal-cgm-bias",
    title:
      "Hutchins et al. — CGM / capillary meal-response disagreement (2025)",
    kind: "Paper",
    reviewedAt: "2026-12-23",
    url: "https://doi.org/10.1016/j.ajcnut.2025.02.024",
    learning:
      "Keep observed sensor responses distinct from food health scores and capillary-derived glycaemic index. Show baseline and timing sensitivity explicitly.",
    boundary:
      "Published 15-person randomized crossover study; methods and limitations inspected, CC BY 4.0. No trial result or bias correction reproduced. Symphony's fixed five meal-time shifts are declared sensitivity assumptions, not an estimated error distribution or sensor-lag adjustment. Independently validated numerical scenarios do not establish clinical validity.",
  },
  {
    id: "clinvar-condition-history",
    title: "NCBI ClinVar — official phenotype identifier history",
    kind: "Documentation",
    reviewedAt: "2026-12-22",
    url: "https://ftp.ncbi.nlm.nih.gov/pub/clinvar/ConceptID_history.txt",
    learning:
      "Offer explicit review of recorded MedGen replacements, retaining original IDs and dated paths. Hold discontinued, ambiguous or release-incompatible histories; do not infer equivalence from disease names.",
    boundary:
      "Full 1,538,910-byte official history snapshot pinned by SHA-256: 50,191 raw rows / 49,798 distinct actions. Resolution uses only actions through XML date 2026-11-29. Independent raw-TSV oracle agrees for 40,229 old IDs and 132 allele/condition query cases. This expands historical-condition input handling, not the 175-SNV source footprint, RCV/VCV accession reconciliation or clinical validity. NCBI reuse terms and attribution retained; no model or proprietary code integrated.",
  },
  {
    id: "clinvar-pinned-release",
    title: "NCBI ClinVar — December 2026 VCV release / RCV contexts",
    kind: "Documentation",
    reviewedAt: "2026-12-22",
    url: "https://ftp.ncbi.nlm.nih.gov/pub/clinvar/xml/ClinVarVCVRelease_2026-12.xml.gz",
    learning:
      "Match explicit primary-chromosome build/REF/ALT and RCV condition fields; retain review metadata, nonspecific contexts and unresolved matches.",
    boundary:
      "Pinned first 2 MiB of the official monthly gzip, not the full 6.09 GB archive: 1,040 complete records inspected; 175 SNVs / 193 RCVs retained. XML ReleaseDate is 2026-11-29. 380 raw-XML reference queries reproduced. ClinVar data-sharing terms permit reuse; attribution retained. No source clinical claim, patient genotype, risk estimate or full/latest ClinVar coverage is established.",
  },
  {
    id: "clinvar-rcv-projection",
    title: "Illumina Connected Annotations 3.25 — ClinVar XML mapping",
    kind: "Documentation",
    reviewedAt: "2026-12-22",
    url: "https://illumina.github.io/IlluminaConnectedAnnotationsDocumentation/3.25/data-sources/clinvar-preview/",
    learning:
      "Keep RCVClassifications/GermlineClassification separate from the VCV overall classification; preserve SequenceLocation VCF alleles, dates and explicit condition identity.",
    boundary:
      "Versioned field mapping inspected against actual official XML. No application code, proprietary database, package or model is copied or run. The deprecated MIT macarthur-lab/clinvar parser at 2dd39f98022b45adebdf767631251110a00a2ebc was screened and not reused; old output is not substituted for the new source schema.",
  },
  {
    id: "meal-public-big-ideas",
    title: "BIG IDEAs public CGM and food logs — v1.1.3",
    kind: "Documentation",
    reviewedAt: "2026-12-21",
    url: "https://physionet.org/content/big-ideas-glycemic-wearable/1.1.3/",
    learning:
      "Evaluate real sampled CGM around exact-start food-log groups, retain missing nutrition fields and inspect every eligibility outcome.",
    boundary:
      "ODC-By 1.0 attributed extract: all 16 records accounted for, 15 assessable and 003 headerless/unassessed; all 706 outcomes and 245 eligible results checked against independent Python/Fractions. Source wall-clock labels use a numerical anchor, not verified UTC. No nutrient imputation, recipe matching, diagnosis or source wearable-model claim. Numerical validation on one public dataset is not clinical or population validation; no curves/areas are pooled across people.",
  },
  {
    id: "meal-duplicate-variability",
    title: "Hengist et al. — variability of duplicate meals (2025 issue)",
    kind: "Paper",
    reviewedAt: "2026-12-18",
    url: "https://doi.org/10.1016/j.ajcnut.2024.10.007",
    learning:
      "Inspect individual repeated occasions and their own baselines before interpreting aggregate meal responses.",
    boundary:
      "Primary methods inspected. The paper's signed, time-averaged area, mixed-effects ICC and Bland–Altman analyses are not reproduced. Symphony reports positive and signed areas separately, descriptive pair differences only; no reliability, confidence interval or causal finding is inferred from two occasions. No paper text/data/code redistributed.",
  },
  {
    id: "meal-positive-area",
    title: "Brouns et al. — positive incremental area (2005)",
    kind: "Paper",
    reviewedAt: "2026-12-17",
    url: "https://doi.org/10.1079/NRR2005100",
    learning:
      "Split linearly reconstructed glucose curves at baseline crossings; distinguish positive area from net signed area.",
    boundary:
      "Printed Table 5 arithmetic independently reproduced as 85.91484 mmol·min/L (illustration approximately 86.0). This is mathematical validation, not a GI test or clinical validation. Copyrighted paper/figures are not redistributed; the small numerical reference is attributed.",
  },
  {
    id: "meal-iglu-profile",
    title: "iglu 4.5.5 — AUC and variability profiles",
    kind: "Repository",
    reviewedAt: "2026-12-21",
    url: "https://github.com/irinagain/iglu/tree/f4151a786cbd2ad67e06bee21e7177301a87dc11",
    learning:
      "Show event-aligned curves with repeat context; keep each subject separate when deriving or joining summaries, and declare interpolation/area denominators.",
    boundary:
      "AUC.R, plot_agp.R, all_metrics.R and DESCRIPTION/GPL >=2 inspected. No code copied or dependency installed. Our 2h positive meal area, 15-minute gap limit and unsmoothed event-aligned bands differ from iglu's hourly/daily AUC and modal-day profiles; no numerical equivalence is claimed.",
  },
  {
    id: "meal-baseline-sensitivity",
    title: "Tozzi — baseline variation across repeated meals (preprint v1)",
    kind: "Paper",
    reviewedAt: "2026-12-17",
    url: "https://arxiv.org/abs/2604.13141v1",
    learning:
      "Treat each meal's baseline separately and expose sensitivity to baseline choice before interpreting repeated responses.",
    boundary:
      "Methods inspected; median [-25,-5] min and preprint findings are not reproduced. Symphony uses observed [-30,0) min, compares median and mean baselines and uses exact positive crossing areas. No history model or inference about causal food effects is adopted.",
  },
  {
    id: "fhir-cross-import-identity",
    title: "FHIR R4 logical IDs, complete references and Patient links",
    kind: "Documentation",
    url: "https://hl7.org/fhir/R4/resource.html#id",
    reviewedAt: "2026-12-01",
    learning:
      "Keep the complete source URI and service base: a logical ID is scoped to its resource type/server and does not identify a person across imports.",
    boundary:
      "R4 4.0.1 resource identity, references and Patient.link definitions inspected; CC0 specification, terminology terms separate. Our offline comparison does not normalize URIs, traverse Patient.link, fetch identities or authenticate patients.",
  },
  {
    id: "hapi-idtype",
    title: "HAPI FHIR IdType: full identity versus base-ignoring equality",
    kind: "Repository",
    url: "https://github.com/hapifhir/org.hl7.fhir.core/blob/b1f0beaafb35bb2fc8d65e85d1a95553fed40823/org.hl7.fhir.r4/src/main/java/org/hl7/fhir/r4/model/IdType.java",
    reviewedAt: "2026-12-01",
    learning:
      "Separate full URI equality from comparisons that intentionally ignore the base; show base and logical ID independently during review.",
    boundary:
      "Pinned equals, equalsIgnoreBase, getBaseUrl/getIdPart and Apache-2.0 LICENSE.txt inspected. No HAPI code copied, library installed or cross-package execution performed. We reuse Symphony's existing strict offline URI gate and treat differing bases as unresolved.",
  },
  {
    id: "ehr2trace-paper",
    title: "EHR2Trace: source-linked artifacts and temporal validation",
    kind: "Paper",
    url: "https://arxiv.org/html/2609.38193v1",
    reviewedAt: "2026-11-29",
    learning:
      "Preserve source links and distinguish clinical event time from processing time; validate saved outputs against source evidence and targeted corruptions.",
    boundary:
      "Preprint v1, 2026-09-18, CC BY 4.0; methods, saved-output validation, fault evaluation and limitations inspected. No hospital data, converters or predictive experiment reproduced. Our deterministic copy/receipt tests are not its reported fault catalogue or clinical performance.",
  },
  {
    id: "ehr2trace-code",
    title: "EHR2Trace patient trace and persisted-output fault tests",
    kind: "Repository",
    url: "https://github.com/Yangxinyee/ehr2trace/tree/ee75fb244b27906da00c0dba2748ea69dfaf2d1b",
    reviewedAt: "2026-11-29",
    learning:
      "Expose per-source lineage and test persisted artifacts rather than trust schema validity or aggregate counts alone.",
    boundary:
      "Pinned trace.py, integration/test_fault_detection.py and Apache-2.0 LICENSE inspected. The repository snapshot is not asserted to be the paper's exact experiment commit. No code/data copied, package installed or benchmark run; Symphony uses its own local copy receipts and reference cases.",
  },
  {
    id: "fhir-patient-compartments",
    title: "FHIR R4 patient-associated resource compartments",
    kind: "Documentation",
    url: "https://hl7.org/fhir/R4/compartmentdefinition.html",
    reviewedAt: "2026-11-28",
    learning:
      "Make the selected patient-associated scope explicit before source reads, validation and export.",
    boundary:
      "R4 4.0.1 scope and membership inspected; CC0 specification, terminology terms separate. Our local notebooks do not implement FHIR compartments, Patient.link or access control. No specification text or terminology copied.",
  },
  {
    id: "medplum-scoped-repository",
    title: "Medplum explicit repository scopes",
    kind: "Repository",
    url: "https://github.com/medplum/medplum/blob/1f2c185cb97e93b4f1decbf19a19ea41ab39e8d0/packages/server/src/fhir/accesspolicy.ts",
    reviewedAt: "2026-11-28",
    learning:
      "Pass an explicit scope to data operations rather than assume that a global repository is scoped.",
    boundary:
      "Pinned getRepoForProject/getRepoForProjects/buildAccessPolicy and Apache-2.0 LICENSE.txt inspected. No Medplum code/service copied, run or benchmarked. Owner-keyed localStorage separates datasets but does not reproduce server authorization.",
  },
  {
    id: "fhir-reference-resolution",
    title: "FHIR R4 Bundle reference resolution",
    kind: "Documentation",
    url: "https://hl7.org/fhir/R4/bundle.html#references",
    reviewedAt: "2026-11-26",
    learning:
      "Resolve relative type/id references against the referring resource's RESTful fullUrl base; require exact in-Bundle targets and consistent declared types.",
    boundary:
      "R4 4.0.1, CC0 specification; references.html and Bundle resolution rules reviewed. Our offline subset rejects unsupported references and never fetches external URLs. A resolved link does not authenticate patient identity or provide general FHIR conformance.",
  },
  {
    id: "synthea-reference-output",
    title: "Synthea source-linked synthetic FHIR output",
    kind: "Repository",
    url: "https://github.com/synthetichealth/synthea/tree/0857400eacbbecc5a67c7d05740efa227d22db39",
    reviewedAt: "2026-11-26",
    learning:
      "Keep synthetic fixtures distinct from patient evidence and link generated resources through explicit fullUrl references.",
    boundary:
      "Pinned README, Apache-2.0 LICENSE and FhirR4.java reference construction reviewed. No code, generated patient corpus or model was copied or run. Our small fixtures and reference-case results are local contract validation, not a reproduction of Synthea or clinical realism.",
  },

  {
    id: "fhir-provenance",
    title: "FHIR R4 Provenance: source and attribution boundaries",
    kind: "Documentation",
    url: "https://hl7.org/fhir/R4/provenance.html",
    reviewedAt: "2026-11-29",
    learning:
      "Keep the original subject/source separate from the activity and basis that attribute a record to a local person.",
    boundary:
      "R4 4.0.1 documentation (CC0), accessed 2026-11-24 and rechecked 2026-11-25/29; import/transform and entity roles revisited for copy receipts. Our versioned local attribution is not a conformant FHIR Provenance resource, authenticated identity, consent or an immutable audit log. No specification text or code copied.",
  },
  {
    id: "medplum-match",
    title: "Medplum Patient $match: ambiguity and disclosure gates",
    kind: "Documentation",
    url: "https://www.medplum.com/docs/api/fhir/operations/patient-match",
    reviewedAt: "2026-11-25",
    learning:
      "Candidate ranking and permission to disclose are different decisions; ambiguous identity must not silently become an accepted link.",
    boundary:
      "Live documentation accessed 2026-11-24 and rechecked 2026-11-25 references a draft matching guide. Repository/license inspected at 1f2c185cb97e93b4f1decbf19a19ea41ab39e8d0, Apache-2.0; documentation not pinned to that commit. No matching service/code integrated. Symphony uses explicit review, not matching scores or access control.",
  },
  {
    id: "patient-linkage-preprint",
    title: "Language models for patient record linkage: evaluation limits",
    kind: "Paper",
    url: "https://arxiv.org/abs/2504.15261v1",
    reviewedAt: "2026-12-01",
    learning:
      "Evaluate identity errors and candidate-retrieval loss separately on domain-specific labeled records before adopting automation.",
    boundary:
      "Preprint v1, 2025-04-21, paper CC BY-NC-ND 4.0; methods, evaluation and discussion rechecked from the versioned PDF (HTML unavailable). Cancer-registry labels used probabilistic linkage plus manual review; blocking and matching were separate experiments. Data are private PHI. No model/data copied, inference run or published accuracy reproduced locally.",
  },

  {
    id: "pedigreejs",
    title: "pedigreejs relationship validation",
    kind: "Repository",
    url: "https://github.com/CCGE-BOADICEA/pedigreejs/tree/daa9faa61634b4f57279c7478cc918ee3fe0274c",
    reviewedAt: "2026-11-23",
    learning:
      "Validate entered person identities and relationship structure before rendering or using a pedigree.",
    boundary:
      "GPL-3.0 source reviewed as a design/method reference; no code copied. Symphony uses its own typed graph validation and does not implement standard pedigree notation, parentage testing or a CanRisk model.",
  },
  {
    id: "family-extraction",
    title:
      "Family-history extraction: deep learning and heuristics (JMIR 2020)",
    kind: "Paper",
    url: "https://medinform.jmir.org/2020/12/e22898",
    reviewedAt: "2026-11-23",
    learning:
      "Correct family-member attribution, negation and observation relations are distinct from recognizing a disease term.",
    boundary:
      "Published n2c2 entity/relation extraction study. Our manual entry and synthetic graph/source validation do not reproduce its extraction benchmark or establish clinical validity; no corpus/model installed.",
  },
  {
    id: "medplum-medications",
    title: "Medplum medication order boundary and validation",
    kind: "Repository",
    url: "https://github.com/medplum/medplum/blob/88af41c092baed5ad35dfa603df17353d3e33e48/packages/react-hooks/src/useMedicationOrder/useMedicationOrder.ts",
    reviewedAt: "2026-11-22",
    learning:
      "Keep source records, typed validation and prescribing/provider operations as distinct boundaries, with explicit failures for unexpected data contracts.",
    boundary:
      "Apache-2.0 source inspected at 88af41c092baed5ad35dfa603df17353d3e33e48. Design reference only; no code copied, EHR connected, medication ordered or vendor service installed.",
  },
  {
    id: "fhir-medication",
    title: "HL7 FHIR R4 MedicationStatement and Dosage",
    kind: "Documentation",
    url: "https://hl7.org/fhir/R4/medicationstatement.html",
    reviewedAt: "2026-11-22",
    learning:
      "Keep reported medication information separate from administration, retaining original dosage instructions, as-needed status, dates and source.",
    boundary:
      "Design/data semantics only; Symphony is not a FHIR medication importer, prescribing system or clinical interaction checker.",
  },
  {
    id: "medextractor-screen",
    title:
      "MedExtractor extraction model and medication-regimen research screening",
    kind: "Model card",
    url: "https://huggingface.co/lion-ai/medextractor-nano",
    reviewedAt: "2026-11-22",
    learning:
      "Field extraction performance and source uncertainty must be evaluated separately from quantity arithmetic or medication safety.",
    boundary:
      "Revision 502b731aeafe44ae802f87134c7b969d0d7acb9f identifies itself as MedExtractor Liquid. Model card restricts use to non-commercial/research and reports synthetic clinical validation only. Deferred: no weights/code executed or terms accepted; arXiv:1912.04961v3 was separately screened, not reproduced.",
  },
  {
    id: "clinvar-prototypes",
    title: "NCBI ClinVar public prototypes",
    kind: "Repository",
    url: "https://github.com/ncbi/clinvar",
    reviewedAt: "2026-11-21",
    learning:
      "Keep functional evidence, germline classification and somatic assertions separate; prototypes are not a production data contract.",
    boundary:
      "Reviewed at 2935a3a4e7fa359be4f69863d78f616a7136e37c. No root license was located; no code or data copied. Production identifier/review semantics follow NCBI documentation instead.",
  },
  {
    id: "dnabert2-screen",
    title: "DNABERT-2 model, implementation and ICLR 2024 paper",
    kind: "Model card",
    url: "https://huggingface.co/zhihan1996/DNABERT-2-117M",
    reviewedAt: "2026-11-21",
    learning:
      "Separate sequence embeddings and GUE task benchmarks from condition-specific clinical evidence; require endpoint-matched evaluation before integrating a genome model.",
    boundary:
      "Apache-2.0 model/code; paper arXiv:2306.15006v2, accepted ICLR 2024. Card and methods/evaluations reviewed; weights not downloaded, benchmark not reproduced, model not installed. GUE results do not validate personal pathogenicity or clinical risk.",
  },
  {
    id: "fhir-report",
    title: "HL7 FHIR R4 DiagnosticReport and Observation",
    kind: "Documentation",
    url: "https://hl7.org/fhir/R4/diagnosticreport.html",
    reviewedAt: "2026-11-20",
    learning:
      "Keep report context, referenced observations, statuses, exact units, date precision and subject identity separate.",
    boundary:
      "Symphony implements a narrow validated projection, not a general FHIR validator, clinical decision system or EHR connector.",
  },
  {
    id: "omh",
    title: "Open mHealth schemas",
    kind: "Repository",
    url: "https://github.com/openmhealth/schemas",
    learning:
      "Keep timestamps, units and acquisition metadata with every observation.",
    boundary:
      "The repository directs sleep/activity schemas to IEEE 1752.1; no device connector is installed.",
  },
  {
    id: "nightscout",
    title: "Nightscout",
    kind: "Repository",
    url: "https://github.com/nightscout/cgm-remote-monitor",
    learning: "Keep glucose traces, events and data age visible together.",
    boundary:
      "Symphony imports files; it does not connect to Nightscout or deliver live alarms.",
  },
  {
    id: "iglu",
    title: "iglu AGP documentation",
    kind: "Documentation",
    url: "https://irinagain.github.io/iglu/reference/agp.html",
    learning:
      "Pair time-of-day profiles with variability and data availability.",
    boundary:
      "Our hourly percentiles are exploratory, without iglu interpolation or clinical equivalence.",
  },
  {
    id: "cgm-consensus",
    title: "International Consensus on Time in Range (2019)",
    kind: "Paper",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6973648/",
    learning:
      "Display collection duration, active coverage, variability and explicit glucose ranges.",
    boundary:
      "The 3.9–10.0 mmol/L range is a diabetes reporting convention; individual goals depend on clinical context.",
  },
  {
    id: "cgm-missingness",
    reviewedAt: "2026-11-19",
    title: "Yu et al. — TIR with incompletely observed trajectories (arXiv v1)",
    kind: "Paper",
    url: "https://arxiv.org/abs/2410.03091v1",
    learning:
      "Define the full time window and show the effect of missingness before interpreting observed-only TIR.",
    boundary:
      "Preprint about population-level inpatient inference. Our individual-record missing-duration bounds are a separate algebraic sensitivity analysis; its IPW estimator is not implemented.",
  },
  {
    id: "iglu-lasagna",
    reviewedAt: "2026-11-19",
    title: "iglu day-by-time plots",
    kind: "Documentation",
    url: "https://irinagain.github.io/iglu/articles/lasagna_plots.html",
    learning:
      "Use calendar-day rows and time-of-day columns to reveal missing intervals and sampling structure.",
    boundary:
      "Design reference only; no GPL source copied. Our tiles show duration-based hourly coverage or summaries without iglu's interpolation.",
  },
  {
    id: "snps",
    title: "apriha/snps",
    kind: "Repository",
    url: "https://github.com/apriha/snps",
    learning:
      "Treat vendor parsing, genome build and allele orientation as explicit stages.",
    boundary:
      "Our raw-file matching is not a build/strand-harmonized clinical annotation pipeline.",
  },
  {
    id: "clinvar",
    reviewedAt: "2026-11-21",
    title: "ClinVar documentation",
    kind: "Documentation",
    url: "https://www.ncbi.nlm.nih.gov/clinvar/docs/",
    learning:
      "Keep accession, review status, condition and conflicting submissions with an interpretation.",
    boundary:
      "Demo variant interpretations have not been refreshed from ClinVar.",
  },
  {
    id: "ods",
    title: "NIH dietary supplement fact sheets",
    kind: "Documentation",
    url: "https://ods.od.nih.gov/factsheets/list-all/",
    learning:
      "Tie ingredient evidence and interaction context to a named reference.",
    boundary: "A SNP alone does not establish a supplement need or dose.",
  },
  {
    id: "off",
    title: "Open Food Facts",
    kind: "Repository",
    url: "https://github.com/openfoodfacts/openfoodfacts-server",
    learning:
      "Preserve serving size, per-100g values, product identity and source.",
    boundary:
      "Nutrition entries do not predict a person's post-meal glucose; data licensing is separate from server licensing.",
  },
  {
    id: "wger",
    title: "wger workout manager",
    kind: "Repository",
    url: "https://github.com/wger-project/wger",
    learning:
      "Separate exercise definitions, planned sessions and actual set/rep/weight logs.",
    boundary:
      "AGPL-3.0-or-later project; design reference only, no code or exercise media copied.",
  },
  {
    id: "medplum",
    reviewedAt: "2026-11-20",
    title: "Medplum results and review",
    kind: "Documentation",
    url: "https://www.medplum.com/docs/labs-imaging/results-and-review",
    learning:
      "Model reports as linked observations with collection time, units and reference intervals.",
    boundary:
      "Our local CSV schema is not a validated FHIR export or EHR connection.",
  },
  {
    id: "fhir-family",
    reviewedAt: "2026-11-23",
    title: "FHIR FamilyMemberHistory",
    kind: "Documentation",
    url: "https://hl7.org/fhir/R4/familymemberhistory-definitions.html",
    learning:
      "Record family relationship, condition, age context and provenance per relative.",
    boundary: "One person's upload never supplies evidence about a relative.",
  },
  {
    id: "phenotips",
    title: "PhenoTips pedigree and phenotype model",
    kind: "Repository",
    url: "https://github.com/phenotips/phenotips",
    learning:
      "Keep pedigree relationships and phenotype observations distinct from genetic interpretation.",
    boundary:
      "The open XWiki repository is no longer maintained; historical design reference, not an integration candidate.",
  },
  {
    id: "gprofiler",
    title: "g:Profiler 2023 methods update",
    kind: "Paper",
    url: "https://academic.oup.com/nar/article/51/W1/W207/7152869",
    learning:
      "Report the tested background, database release and multiple-testing method alongside overlaps.",
    boundary:
      "A curated SNP panel cannot establish unbiased genome-wide pathway enrichment.",
  },
  {
    id: "gwas",
    title: "GWAS Catalog data format",
    kind: "Documentation",
    url: "https://www.ebi.ac.uk/gwas/docs/summary-statistics-format/",
    learning:
      "Retain study ID, effect allele, effect size, genome build and study population.",
    boundary:
      "Association effects are population estimates, not personal disease probabilities.",
  },
  {
    id: "pgsc",
    title: "PGS Catalog Calculator",
    kind: "Repository",
    url: "https://github.com/PGScatalog/pgsc_calc",
    learning:
      "Match alleles and weights, expose matching QC, then use an appropriate ancestry reference for normalization.",
    boundary:
      "No personal PRS is computed here; demo distributions lack validated scoring files and a reference cohort.",
  },
  {
    id: "pharmcat",
    title: "PharmCAT",
    kind: "Repository",
    url: "https://github.com/PharmGKB/PharmCAT",
    learning:
      "Keep variant calls, haplotypes/diplotypes, phenotypes and guideline evidence as separate stages.",
    boundary:
      "A single consumer SNP cannot establish a complete star-allele or metabolizer profile.",
  },
  {
    id: "cpic",
    title: "CPIC guidelines",
    kind: "Documentation",
    url: "https://cpicpgx.org/guidelines/",
    learning:
      "Attach a specific gene–drug guideline and evidence version to any PGx statement.",
    boundary:
      "Drug and dosing decisions require an appropriate clinical assessment.",
  },
  {
    id: "medgemma",
    reviewedAt: "2026-11-20",
    title: "MedGemma 1.5 4B model card",
    kind: "Model card",
    url: "https://huggingface.co/google/medgemma-1.5-4b-it",
    learning:
      "Evaluate document extraction against reviewed values before considering a local model.",
    boundary:
      "Not installed or run. The model card requires use-case validation; a model answer is not a verified observation.",
  },
  {
    id: "function",
    title: "Function Medical Intelligence announcement",
    kind: "Company",
    url: "https://www.functionhealth.com/article/function-announcement",
    learning:
      "Use a longitudinal record with source context across labs, records and wearables.",
    boundary:
      "Public product positioning and company-reported funding; proprietary analysis methods were not disclosed.",
  },
  {
    id: "dsld",
    title: "NIH Dietary Supplement Label Database API",
    kind: "Documentation",
    url: "https://dsldapi.od.nih.gov/",
    learning:
      "Separate product label identity, servings and ingredient amounts from efficacy claims.",
    boundary:
      "Label data is a source for recorded contents; no live label lookup or efficacy scoring is installed.",
  },
  {
    id: "vitamin-d",
    title: "NIH Vitamin D fact sheet",
    kind: "Documentation",
    url: "https://ods.od.nih.gov/factsheets/VitaminD-HealthProfessional/",
    learning:
      "Vitamin D has a specific conversion of 40 IU to 1 mcg; IU is not a generic mass unit.",
    boundary:
      "The app uses this conversion only for active vitamin D label amounts, without assigning a recommended dose.",
  },
  {
    id: "usda-fdc",
    title: "USDA FoodData Central API guide",
    kind: "Documentation",
    url: "https://fdc.nal.usda.gov/api-guide/",
    learning:
      "Keep food identity, nutrient units and a reference record with the portion calculation.",
    boundary:
      "Users enter reviewed per-100g values; there is no automatic database lookup or assumed volume-to-mass conversion.",
  },
  {
    id: "meal-variability",
    title:
      "Predicting Postprandial Glycemic Responses With Limited Data (2025)",
    kind: "Paper",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC11883769/",
    learning:
      "Keep meal timing, personal observations and within-person variability visible in glucose analysis.",
    boundary:
      "Our fixed-window observed summaries and quality gates are an exploratory implementation, not a reproduction of the paper's predictive model.",
  },
];

export type SectionGuide = {
  path: string;
  title: string;
  group: "Overview" | "Daily health" | "Genetics" | "Clinical & family";
  mode:
    | "demo"
    | "cgm"
    | "genome"
    | "bloodwork"
    | "import"
    | "dashboard"
    | "supplements"
    | "meals"
    | "workouts"
    | "family"
    | "medications"
    | "evidence"
    | "records";
  // Medical records are a local register, independent from the illustrative clinical pages.
  inputs: string;
  pipeline: [string, string, string];
  output: string;
  current: string;
  next: string;
  sources: string[];
};
export const SECTION_GUIDES: SectionGuide[] = [
  {
    path: "/dashboard",
    title: "Dashboard",
    group: "Overview",
    mode: "dashboard",
    inputs: "Dated observations from each connected domain",
    pipeline: [
      "Identify the source",
      "Separate measured and illustrative metrics",
      "Summarize available signals",
    ],
    output: "Domain summaries with data dates and completeness",
    current:
      "Personal overview of imported measurements and saved meals, products and completed sessions. Missing records stay missing; there is no composite health score.",
    next: "Add explicit daily observations and device-specific adapters, retaining coverage and timestamps.",
    sources: ["omh", "function"],
  },
  {
    path: "/genomics",
    title: "Genomics",
    group: "Genetics",
    mode: "genome",
    inputs: "23andMe-style or AncestryDNA raw text",
    pipeline: [
      "Validate allele calls",
      "Match a small rsID panel",
      "Show calls separately from interpretation",
    ],
    output: "Imported rsID/gene/genotype table; original demo explorer below",
    current:
      "Imported matches are visible. Build, strand, phasing and clinical significance are not resolved.",
    next: "Add build/strand metadata and versioned ClinVar accession-level annotations.",
    sources: ["snps", "clinvar"],
  },
  {
    path: "/glucose",
    title: "Glucose & Diet",
    group: "Daily health",
    mode: "cgm",
    inputs:
      "Normalized CGM readings plus dated eaten-meal records with declared ingredients and portions",
    pipeline: [
      "Align each meal to its UTC-relative CGM window",
      "Measure positive and signed 2h area, peak rise, peak time and baseline sensitivity",
      "Explore food/response occasions, hourly partitions, meal-time scenarios and recorded activity intervals; export reproducible comparisons",
    ],
    output:
      "Selectable food/response atlas, linked curves, hourly area decomposition, meal-time sensitivity, repeated-recipe comparisons and reproducible CSV / JSON / HTML reports",
    current:
      "Connected food overview now shades completed recorded activity on the selected curve, shows union minutes by meal phase, filters recorded context and compares two occasions' activity. Inline logging saves to the training ledger; planned sessions stay separate. Activity CSV, HTML and full-input JSON preserve source state and context. 85 independent interval cases agree; existing glucose estimands remain unchanged.",
    next: "Refine the workbench from user review; evaluate synchronized public CGM/wrist-acceleration features before treating them as activity intensity or dietary effects. Preserve the cadence draft and its manual file gate.",
    sources: [
      "meal-activity-study",
      "meal-activity-intervals",
      "meal-cgm-bias",
      "meal-positive-area",
      "meal-iglu-profile",
      "meal-baseline-sensitivity",
      "meal-duplicate-variability",
      "meal-public-big-ideas",
      "cgm-consensus",
    ],
  },
  {
    path: "/supplements",
    title: "Supplements",
    group: "Daily health",
    mode: "supplements",
    inputs: "Ingredient, product, dose, schedule and medication context",
    pipeline: [
      "Normalize ingredient names",
      "Link an evidence source",
      "Review interactions and duplication",
    ],
    output: "Ingredient ledger with evidence and review status",
    current:
      "Persistent product and ingredient ledger with label sources, pause/resume, compatible-unit totals, overlap review, undo removal and reviewed JSON restore.",
    next: "Add versioned label lookups and ingredient-form resolution; medication interactions require a separately validated source.",
    sources: ["dsld", "vitamin-d", "ods"],
  },
  {
    path: "/diet",
    title: "Diet & Nutrition",
    group: "Daily health",
    mode: "meals",
    inputs: "Food identity, portion mass and nutrient source",
    pipeline: [
      "Resolve a food record",
      "Scale nutrients to the portion",
      "Aggregate recorded meals by day",
    ],
    output: "Dated meal diary with serving-based macro totals",
    current:
      "Persistent portion-based meal diary with nutrient sources, planned/eaten separation, dated totals, CSV/JSON outputs and quality-gated observed CGM context.",
    next: "Add reviewed food-database lookups and reusable food templates; evaluate extraction against field-level reference values.",
    sources: ["off", "wger", "usda-fdc", "meal-variability"],
  },
  {
    path: "/fitness",
    title: "Fitness",
    group: "Daily health",
    mode: "workouts",
    inputs: "Exercise definitions and completed sessions",
    pipeline: [
      "Separate plan and completion",
      "Record sets, reps and load",
      "Summarize comparable sessions",
    ],
    output: "Session history, volume trend and exercise details",
    current:
      "Persistent planned/completed sessions, editable exercise sets, kg/lb normalization, bodyweight separation, dated activity summaries and portable exports.",
    next: "Add exercise identifiers and activity-file import, preserving sensor provenance and recorded-versus-estimated measures.",
    sources: ["wger", "omh"],
  },
  {
    path: "/records",
    title: "Medical Records",
    group: "Clinical & family",
    mode: "records",
    inputs:
      "Manual source metadata or a local single-report FHIR R4 JSON Bundle",
    pipeline: [
      "Validate references and subject consistency",
      "Review source fields, units and statuses",
      "Save a traceable local report projection",
    ],
    output:
      "Searchable timeline, linked observations, source hash, metadata CSV and reviewed JSON backups",
    current:
      "Reviewed source register and separate notebooks with copy receipts, plus an inspectable cross-import Patient namespace audit and reproducible identity-only JSON. Held source previews show differing service bases/IDs without accepting an alias. Existing source values, receipt formats and default-report exclusion are preserved.",
    next: "Next define source-specific evidence, revocation and independent validation for accepted aliases. Namespace review currently explains compatibility and holds; multiple Patient identities remain blocked. Copies require current attribution and remain frozen snapshots.",
    sources: [
      "fhir-cross-import-identity",
      "hapi-idtype",
      "ehr2trace-paper",
      "ehr2trace-code",
      "fhir-patient-compartments",
      "medplum-scoped-repository",
      "fhir-reference-resolution",
      "synthea-reference-output",
      "fhir-report",
      "fhir-provenance",
      "medplum-match",
      "patient-linkage-preprint",
    ],
  },
  {
    path: "/annotations",
    title: "Genome Tracker",
    group: "Genetics",
    mode: "evidence",
    inputs:
      "Local forward-genomic SNV query CSV or saved manual notebook queries, explicit build, MedGen condition and optional RCV version",
    pipeline: [
      "Match exact primary-chromosome build, coordinate and REF/ALT to the bounded pinned source",
      "Review recorded historical condition-ID replacements as of the pinned release, retaining original inputs and unresolved/version/conflict context",
      "Inspect the readable report and export HTML/CSV/complete-source JSON; preserve the separate manual notebook",
    ],
    output:
      "Condition-specific source cards, historical-ID review queue, original/reviewed conditions, readable report preview/HTML, CSV and complete-source reproducible JSON; separate notebook histories/backups",
    current:
      "Local source-matching workbench over a bounded official monthly subset (175 SNVs / 193 RCVs), with 380 raw-XML cases. Official phenotype history adds explicitly reviewed replacements, validated against all 40,229 recorded old IDs and 132 source-context cases. Readable reports keep unresolved rows and original/reviewed IDs visible. This is source lookup, not personal carriage/risk or independent FASTA equality; the separate manual notebook is preserved.",
    next: "Continue the source-annotation milestone: expand independently evaluated allele coverage and add authoritative merged/deleted RCV/VCV reconciliation. Phenotype-ID replacements do not clear that separate accession gate; arbitrary condition aliases and personal carriage/risk remain unimplemented.",
    sources: [
      "clinvar-condition-history",
      "clinvar-pinned-release",
      "clinvar-rcv-projection",
      "clinvar",
      "clinvar-prototypes",
      "dnabert2-screen",
    ],
  },
  {
    path: "/medicine",
    title: "Medicine Checker",
    group: "Clinical & family",
    mode: "medications",
    inputs:
      "Reviewed product/ingredient strengths, route, explicit fixed-daily or PRN source instructions, status and calendar dates",
    pipeline: [
      "Preserve source quantity and schedule",
      "Gate date, route, ingredient label and unit dimension",
      "Review scheduled subtotals, optional PRN ceilings and repeated labels",
    ],
    output:
      "Editable source plan, dated ingredient review, inclusion/exclusion reasons, arithmetic provenance, CSV/JSON and personal report",
    current:
      "Working local medication source register and deterministic plan arithmetic. Unknown quantities and complex schedules stay unresolved; source-listed PRN ceilings are not safe limits. No interaction, contraindication or personal PGx assessment is installed.",
    next: "Validate a pinned external medication/PharmCAT report adapter with person/identity, guideline version and coverage checks before any gene–drug or drug–drug claim. Family Hub now has separate history profiles; existing personal imports remain unassigned.",
    sources: ["fhir-medication", "medplum-medications", "medextractor-screen"],
  },
  {
    path: "/bloodwork",
    title: "Blood Work",
    group: "Clinical & family",
    mode: "bloodwork",
    inputs:
      "Lab CSV with values, units, collection dates and optional reference intervals",
    pipeline: [
      "Review parsed observations",
      "Preserve laboratory units and ranges",
      "Group comparable results by marker, unit and lab",
    ],
    output:
      "Searchable longitudinal biomarker table, dated history and CSV/JSON report",
    current:
      "Personal lab imports replace demo biomarker cards; missing reference ranges stay unclassified.",
    next: "Add explicit, reviewed analyte mapping and unit conversions, retaining the original measurement.",
    sources: ["medplum", "function"],
  },
  {
    path: "/family",
    title: "Family Hub",
    group: "Clinical & family",
    mode: "family",
    inputs:
      "Separate source-backed person profiles, typed parent/caregiver links and explicit history assertions",
    pipeline: [
      "Validate identities, references and directed relationships",
      "Keep source assertions within their owning profile",
      "Review record coverage and export one person explicitly",
    ],
    output:
      "Person-specific history, entered connection inspector, mixed-assertion flags, selected-person CSV/JSON and reviewed full-workspace backups",
    current:
      "Working local Family Hub with profile/history CRUD, source chronology, reference/cycle gates and separate exports. Existing personal imports remain unassigned; no genetics, inheritance or disease-risk prediction is performed.",
    next: "Medical Records now has explicit attribution previews, reviewed file/paste backups and separate person exports. Evaluate multi-person source-store isolation before extending profile scope; Offspring Risk remains a demo until verified parental haplotypes and a validated clinical endpoint are available.",
    sources: ["fhir-family", "pedigreejs", "family-extraction"],
  },
  {
    path: "/offspring",
    title: "Offspring Risk",
    group: "Clinical & family",
    mode: "demo",
    inputs: "Confirmed parental genotypes and an explicit inheritance model",
    pipeline: [
      "Verify parental calls",
      "State Mendelian assumptions",
      "Show genotype transmission probabilities",
    ],
    output: "Illustrative inheritance table, not disease penetrance",
    current:
      "Punnett-square results use demo genotypes and do not estimate a child's disease probability.",
    next: "Require validated parental calls, linkage/phase context and appropriate counseling before personalized interpretation.",
    sources: ["phenotips", "clinvar"],
  },
  {
    path: "/enrichment",
    title: "Pathway Enrichment",
    group: "Genetics",
    mode: "demo",
    inputs: "Defined query genes and a defensible tested background",
    pipeline: [
      "Resolve gene identifiers",
      "Use a stated background",
      "Correct for multiple tests",
    ],
    output: "Term overlap table with adjusted p-values and database version",
    current:
      "Pathway plots and p-values are illustrative, not an analysis of your genome.",
    next: "Expose the background, query size, overlaps and correction method before enabling real results.",
    sources: ["gprofiler"],
  },
  {
    path: "/gwas",
    title: "GWAS & Disease",
    group: "Genetics",
    mode: "demo",
    inputs: "Study-level associations, effect alleles and ancestry metadata",
    pipeline: [
      "Harmonize allele and build",
      "Retain study population",
      "Show reported effects with uncertainty",
    ],
    output: "Study-linked association browser",
    current:
      "Disease associations are a fixed demonstration; no personal disease risk is calculated.",
    next: "Ingest versioned GWAS Catalog records with effect-allele and population context.",
    sources: ["gwas"],
  },
  {
    path: "/comparison",
    title: "Family Comparison",
    group: "Clinical & family",
    mode: "demo",
    inputs: "Two distinct profiles with harmonized, quality-controlled calls",
    pipeline: [
      "Keep profiles separate",
      "Match build and allele orientation",
      "Count callable concordant sites",
    ],
    output: "Variant comparison with missing and unresolved calls",
    current: "The self/partner comparison uses fictional profiles.",
    next: "Add separate profile imports and a denominator of jointly callable variants.",
    sources: ["snps", "fhir-family"],
  },
  {
    path: "/prs",
    title: "Polygenic Risk",
    group: "Genetics",
    mode: "demo",
    inputs:
      "A versioned PGS scoring file, harmonized genotypes and reference cohort",
    pipeline: [
      "Match effect alleles and weights",
      "Report matching QC",
      "Normalize against an appropriate reference",
    ],
    output:
      "Score, match coverage and ancestry/reference-specific distribution",
    current:
      "PRS percentiles and disease estimates are illustrative; no validated personal PRS has been computed.",
    next: "Integrate a reproducible scoring pipeline with score ID, build, matching QC and calibration evidence.",
    sources: ["pgsc", "gwas"],
  },
  {
    path: "/pharmacogenomics",
    title: "Pharmacogenomics",
    group: "Genetics",
    mode: "demo",
    inputs:
      "Validated pharmacogene calls including required structural-variant context",
    pipeline: [
      "Resolve haplotypes and diplotypes",
      "Translate to a supported phenotype",
      "Attach gene–drug guideline evidence",
    ],
    output: "Gene-level report with no-call/coverage and guideline versions",
    current:
      "Metabolizer profiles are demo examples. Imported consumer SNPs do not generate PGx phenotypes.",
    next: "Consume a versioned PharmCAT report and preserve ambiguous diplotypes and untested genes.",
    sources: ["pharmcat", "cpic"],
  },
  {
    path: "/import",
    title: "Import Data",
    group: "Overview",
    mode: "import",
    inputs: "CGM, raw genotype and laboratory CSV/text/Excel files",
    pipeline: [
      "Parse on this device",
      "Preview values and quality notes",
      "Save locally after review",
    ],
    output: "Reviewed local datasets with source filename and import date",
    current:
      "CGM, small-panel genome matching and blood-work CSV imports run locally.",
    next: "Add explicit provider adapters and format fixtures; evaluate document extraction independently.",
    sources: ["omh", "medplum", "snps", "medgemma"],
  },
];

export function sectionGuide(path: string) {
  return SECTION_GUIDES.find((section) => section.path === path);
}
export function sourcesFor(section: SectionGuide) {
  return RESEARCH_SOURCES.filter((source) =>
    section.sources.includes(source.id),
  );
}
