import {
  CLINVAR_METHOD,
  CLINVAR_SUBSET,
  sourceReviewStars,
  type AnnotationResult,
  type AnnotationInputContext,
} from "./clinvar-annotation";
import { CONDITION_HISTORY } from "./condition-history";

const escape = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

// Offline, script-free report. Candidates never become report classifications.
export function annotationReadableReport(
  results: AnnotationResult[],
  origin: string,
  generatedAt = new Date().toISOString(),
  context?: AnnotationInputContext,
) {
  const matched = results.filter((r) => r.status === "matched").length;
  const applied = results.filter(
    (r) => r.status === "matched" && r.input.reviewed_condition_id,
  ).length;
  const rows = results
    .map(
      (r) => `<article>
    <p class="eyebrow">Input row ${r.row} · ${r.status === "matched" ? "Source matched" : r.status === "condition-replacement-review" ? "Review required · no classification assigned" : "Unresolved · no classification assigned"}</p>
    <h2>${escape(r.input.chromosome)}:${escape(r.input.position)} ${escape(r.input.ref)} → ${escape(r.input.alt)}</h2>
    <p>${escape(r.input.assembly)} · requested RCV: ${escape(r.input.accession || "not specified")}</p>
    ${r.vcf ? `<p class="limit">VCF line ${r.vcf.line} · ID ${escape(r.vcf.columns[2])} · FILTER ${escape(r.vcf.columns[6])} · QUAL ${escape(r.vcf.columns[5])}. Naming/case changes: ${escape(r.vcf.normalizations.join("; ") || "none")}.</p>` : ""}
    <dl><div><dt>${r.vcf ? "Selected query condition" : "Submitted condition"}</dt><dd>${escape(r.input.condition_id || "not chosen")}</dd></div>
    <div><dt>Condition used for classification</dt><dd>${escape(r.effectiveConditionId || "None assigned")}</dd></div></dl>
    <p>${escape(r.reason)}</p>
    ${r.matches
      .map(
        (
          m,
        ) => `<section class="assertion"><p class="eyebrow">ClinVar source assertion · ${escape(m.record.genes.join(" / "))}</p>
      <h3>${escape(m.rcv.descriptions.map((d) => d.value).join(" / "))}</h3>
      <p>${escape(m.rcv.conditions.map((c) => c.name).join(" + "))}</p>
      <p>${escape(m.rcv.accession)} · ${escape(m.record.vcv)}</p>
      <p>Review: ${escape(m.rcv.reviewStatus || "unrecorded")} (${sourceReviewStars(m.rcv.reviewStatus) ?? "unassessed"} / 4 stars). Evaluated: ${escape(m.rcv.descriptions.map((d) => d.evaluatedOn || "unrecorded").join("; "))}.</p>
      <a href="https://www.ncbi.nlm.nih.gov/clinvar/${encodeURIComponent(m.rcv.accession)}/" target="_blank" rel="noreferrer">Inspect source record</a></section>`,
      )
      .join("")}
    ${
      r.conditionHistory
        ? `<details open><summary>Recorded condition history · ${escape(r.conditionHistory.status)}</summary>
      <p>Action cutoff: ${escape(r.conditionHistory.asOf)}. ${r.input.reviewed_condition_id ? `Explicit choice: ${escape(r.input.reviewed_condition_id)}.` : "No replacement choice applied."}</p>
      <ul>${r.conditionHistory.steps.map((s) => `<li>${escape(s.from)} → ${escape(s.to || "No longer reported")} · ${escape(s.dates.join(", "))}</li>`).join("")}</ul>
      <p>${r.conditionHistory.ignoredFutureActions} later action(s) excluded.</p></details>`
        : ""
    }
    </article>`,
    )
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Symphony AI · Variant evidence report</title>
    <meta name="generator" content="${CLINVAR_METHOD}"><style>
    *{box-sizing:border-box}body{margin:0;background:#f8f6f0;color:#332f2c;font:15px/1.6 system-ui,sans-serif;overflow-wrap:anywhere}main{max-width:1000px;margin:auto;padding:32px 24px}h1,h2,h3{font-family:Georgia,serif;font-weight:400;line-height:1.2}h1{font-size:38px;margin:12px 0}h2{font-size:27px;margin:12px 0}h3{font-size:25px;margin:12px 0}.eyebrow{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#92552f}article{background:white;border:1px solid #e7dfd2;border-radius:16px;padding:24px;margin:20px 0;break-inside:avoid}.assertion{background:#faf7f0;border-left:3px solid #ad7950;padding:16px;margin-top:20px}a,summary{color:#92552f}dl{display:grid;grid-template-columns:1fr 1fr;gap:16px}dt{font-size:12px;color:#6c625b}dd{margin:4px 0;font-family:monospace}details{font-size:13px;margin-top:16px}.summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:24px 0}.summary div{padding:14px;background:white;border:1px solid #e7dfd2;border-radius:12px}.summary b{display:block;font:28px Georgia,serif}.summary span{font-size:12px;color:#6c625b}.limit{font-size:13px;color:#6c625b}li{margin:6px 0}@media(max-width:600px){main{padding:22px 14px}h1{font-size:31px}article{padding:18px}.summary{grid-template-columns:1fr 1fr}dl{grid-template-columns:1fr}}@media print{body{background:white}main{padding:0}article{border-radius:0}a{color:inherit}.summary div{background:white}}
    </style></head><body><main><p class="eyebrow">Symphony AI / Genome Tracker</p><h1>Variant × condition evidence</h1>
    <p>${escape(origin)}</p><p class="limit">Prepared ${escape(generatedAt)} · ${CLINVAR_METHOD}</p>
    ${context ? `<p class="limit">${escape(context.vcfVersion)} site projection · declared ${escape(context.declaredAssembly)} · ${context.ignoredSampleColumns} sample column(s) excluded. Genotype, carriage and germline origin are not assessed. INFO annotations do not supply source classifications. PASS is a supplied label, not verified quality.</p><details><summary>Inspect the eight-field VCF projection</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${escape(context.siteProjection)}</pre></details>` : ""}
    <div class="summary">${[
      [results.length, "query rows"],
      [matched, "source matched"],
      [results.length - matched, "unresolved / review"],
      [applied, "reviewed replacements used"],
    ]
      .map(([n, label]) => `<div><b>${n}</b><span>${label}</span></div>`)
      .join("")}</div>
    <p class="limit">These are source assertions, not a personal genotype, diagnosis, risk prediction, independent reclassification or prescribing result. Uncovered does not mean benign. Review stars describe source review, not probability of disease.</p>
    ${rows}
    <details><summary>Sources, coverage and reproducibility</summary><p>Contains information from NCBI ClinVar and contributing submitters. Bounded ${CLINVAR_SUBSET.source.snvRecords}-SNV / ${CLINVAR_SUBSET.source.conditionRecords}-RCV subset, not full/latest ClinVar. ${escape(CLINVAR_SUBSET.source.releaseFile)}; XML date ${escape(CLINVAR_SUBSET.source.xmlReleaseDate)}.</p>
    <p>Source prefix SHA-256: ${CLINVAR_SUBSET.source.prefixSha256}</p><p>Official phenotype history: ${CONDITION_HISTORY.source.id}; raw SHA-256 ${CONDITION_HISTORY.source.rawSha256}; actions after ${CONDITION_HISTORY.source.asOf} excluded. No RCV/VCV accession replacement or clinical equivalence is inferred.</p>
    <p>The separate reproducible JSON contains input rows, explicit choices, complete bounded source snapshots and results. This readable report is an inspection view, not a substitute for those source snapshots.</p>
    <a href="${CONDITION_HISTORY.source.url}">Official condition history (live file)</a> · <a href="${CONDITION_HISTORY.source.termsUrl}">Data sharing terms</a></details>
    </main></body></html>`;
}
