"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  Dna,
  History,
  Play,
  Upload,
} from "lucide-react";
import { Card } from "./ui/card";
import styles from "./clinvar-workbench.module.css";
import {
  actionClass,
  primaryClass,
  fieldClass,
  messageOf,
} from "./ui/ledger-tools";
import { downloadFile } from "@/lib/download";
import { toCsv } from "@/lib/tabular";
import type { GenomeEvidence } from "@/lib/genome-evidence";
import { CONDITION_HISTORY } from "@/lib/condition-history";
import { annotationReadableReport } from "@/lib/clinvar-readable-report";
import ClinvarVcfInput from "./clinvar-vcf-input";
import { parseVcfSites } from "@/lib/clinvar-vcf";
import {
  CLINVAR_SUBSET,
  CLINVAR_METHOD,
  annotateClinvarRows,
  updateAnnotationQuery,
  annotationCsv,
  annotationReport,
  parseAnnotationCsv,
  queriesToCsv,
  queryForSource,
  conditionSpecific,
  sourceNeedsReview,
  sourceReviewStars,
  type AnnotationResult,
  type AnnotationRow,
  type SourceMatch,
  type AnnotationInput,
  type AnnotationInputContext,
} from "@/lib/clinvar-annotation";

const labels: Record<AnnotationResult["status"], string> = {
  matched: "Source matched",
  invalid: "Input needs correction",
  "input-held": "VCF record withheld",
  "not-covered": "Outside subset coverage",
  "reference-mismatch": "Reference differs",
  "alternate-not-covered": "Alternate not covered",
  "condition-required": "Choose a condition",
  "condition-not-covered": "Condition not represented",
  "condition-unresolved": "Condition unresolved",
  "condition-replacement-review": "Review recorded replacement",
  "condition-retired": "Condition ID discontinued",
  "condition-history-unresolved": "Condition history unresolved",
  "accession-unresolved": "Accession unresolved",
  "version-mismatch": "Version differs",
};
const sourceLink = (accession: string) =>
  `https://www.ncbi.nlm.nih.gov/clinvar/${accession}/`;
function SourceCard({ match }: { match: SourceMatch }) {
  const stars = sourceReviewStars(match.rcv.reviewStatus);
  return (
    <article className="rounded-xl border border-cream-300 bg-cream-50 p-4 sm:p-5">
      <div className="flex flex-wrap justify-between items-start gap-3">
        <div className="min-w-0">
          <p className="text-micro uppercase tracking-widest text-copper-700">
            ClinVar condition-specific source
          </p>
          <h4 className="font-serif text-[24px] mt-2 break-words">
            {match.rcv.descriptions.map((d) => d.value).join(" / ") ||
              "Classification unrecorded"}
          </h4>
          <p className="text-caption text-stone-600 mt-2 break-words">
            {match.rcv.conditions.map((c) => c.name).join(" + ") ||
              "Condition unrecorded"}
          </p>
        </div>
        <a
          href={sourceLink(match.rcv.accession)}
          target="_blank"
          rel="noreferrer"
          className={actionClass}
        >
          {match.rcv.accession} <ArrowUpRight size={13} />
        </a>
      </div>
      <div className="grid sm:grid-cols-2 gap-3 mt-4 text-caption">
        <div>
          <p className="text-micro text-stone-500">Source review</p>
          <p className="mt-1">
            {stars === null ? "Stars unassessed" : `${stars} / 4 review stars`}{" "}
            · {match.rcv.reviewStatus || "unrecorded"}
          </p>
        </div>
        <div>
          <p className="text-micro text-stone-500">Source last evaluated</p>
          <p className="mt-1">
            {match.rcv.descriptions
              .map((d) => d.evaluatedOn || "Unrecorded")
              .join("; ")}
          </p>
        </div>
      </div>
      {sourceNeedsReview(match) && (
        <p className="mt-4 text-micro text-copper-700">
          Review the underlying evidence. Limited review, uncertainty or source
          disagreement is retained; matching a source does not resolve it.
        </p>
      )}
      <details className="mt-4 text-micro text-stone-500">
        <summary className="cursor-pointer text-copper-700">
          Inspect source identity & allele mappings
        </summary>
        <p className="mt-3 break-words">{match.record.name}</p>
        <p className="mt-2">
          {match.record.vcv} · updated {match.record.updatedOn} · status{" "}
          {match.record.status}
        </p>
        <p className="mt-2 break-all">
          {match.rcv.conditions
            .map((c) => `${c.db || "unrecorded"}:${c.id || "unrecorded"}`)
            .join(" + ")}
        </p>
        <ul className="mt-3 space-y-2">
          {match.record.locations.map((l) => (
            <li key={l.assembly} className="break-words">
              {l.assembly} · {l.chromosome}:{l.position} {l.ref} → {l.alt} ·{" "}
              {l.accession}
            </li>
          ))}
        </ul>
        <p className="mt-3 break-all">
          Source record SHA-256: {match.record.sourceRecordSha256}
        </p>
      </details>
    </article>
  );
}
function EvidenceReportPreview({
  results,
  origin,
  context,
}: {
  results: AnnotationResult[];
  origin: string;
  context?: AnnotationInputContext;
}) {
  const matched = results.filter((r) => r.status === "matched").length;
  return (
    <section
      aria-label="Complete variant evidence report"
      className="space-y-4 mt-4"
    >
      <div className="rounded-xl border border-cream-300 bg-cream-50 p-4">
        <p className="text-micro uppercase tracking-widest text-copper-700">
          Symphony AI / Genome Tracker
        </p>
        <h3 className="font-serif text-[28px] mt-2">
          Variant × condition evidence
        </h3>
        <p className="text-caption text-stone-500 mt-3 break-words">{origin}</p>
        {context && (
          <p className="text-micro text-stone-500 mt-3">
            {context.vcfVersion} site projection · declared{" "}
            {context.declaredAssembly} · {context.ignoredSampleColumns} sample
            column(s) excluded. Listed ALT sites are not genotype/carriage
            findings. INFO classifications are not used.
          </p>
        )}
        <div className={`${styles.counts} mt-4`}>
          {[
            [results.length, "query rows"],
            [matched, "source matched"],
            [results.length - matched, "unresolved / review"],
            [
              results.filter(
                (r) => r.status === "matched" && r.input.reviewed_condition_id,
              ).length,
              "reviewed replacements used",
            ],
          ].map(([n, label]) => (
            <div
              className="rounded-xl border border-cream-300 bg-white p-3"
              key={label}
            >
              <p className="font-serif text-[26px]">{n}</p>
              <p className="text-micro text-stone-500 mt-1">{label}</p>
            </div>
          ))}
        </div>
        <p className="text-micro text-stone-500 mt-4">
          These are source assertions, not a personal genotype, diagnosis, risk
          prediction or independent reclassification. Uncovered does not mean
          benign. Review stars describe source review, not probability of
          disease.
        </p>
      </div>
      {results.map((r) => (
        <article
          key={r.row}
          className="rounded-xl border border-cream-300 p-3 sm:p-5 min-w-0"
        >
          <p className="text-micro uppercase tracking-widest text-copper-700">
            Input row {r.row} · {labels[r.status]}
          </p>
          <h4 className="font-serif text-[24px] break-words mt-2">
            {r.input.chromosome}:{r.input.position} {r.input.ref} →{" "}
            {r.input.alt}
          </h4>
          <p className="text-micro text-stone-500 mt-2 break-all">
            {r.input.assembly} · requested RCV:{" "}
            {r.input.accession || "not specified"}
          </p>
          {r.vcf && (
            <p className="text-micro text-stone-500 mt-2 break-words">
              VCF line {r.vcf.line} · ID {r.vcf.columns[2]} · FILTER{" "}
              {r.vcf.columns[6]} · QUAL {r.vcf.columns[5]} ·{" "}
              {r.vcf.normalizations.join("; ") ||
                "No naming/case normalization"}
            </p>
          )}
          <dl className="grid sm:grid-cols-2 gap-3 mt-4 text-caption">
            <div>
              <dt className="text-micro text-stone-500">
                {r.vcf ? "Selected query condition" : "Submitted condition"}
              </dt>
              <dd className="font-mono break-all mt-1">
                {r.input.condition_id || "Not chosen"}
              </dd>
            </div>
            <div>
              <dt className="text-micro text-stone-500">
                Condition used for classification
              </dt>
              <dd className="font-mono break-all mt-1">
                {r.effectiveConditionId || "None assigned"}
              </dd>
            </div>
          </dl>
          <p className="text-caption text-stone-600 mt-4">{r.reason}</p>
          <div className="space-y-3 mt-4">
            {r.matches.map((m) => (
              <SourceCard
                key={`${m.record.vcv}/${m.rcv.accession}`}
                match={m}
              />
            ))}
          </div>
          {r.conditionHistory && (
            <details className="text-micro text-stone-500 mt-4">
              <summary className="text-copper-700 cursor-pointer">
                Recorded condition history · {r.conditionHistory.status}
              </summary>
              <p className="mt-2">
                Action cutoff {r.conditionHistory.asOf}.{" "}
                {r.input.reviewed_condition_id
                  ? `Choice provided: ${r.input.reviewed_condition_id}.`
                  : "No replacement choice applied."}
              </p>
              <ul className="mt-2 space-y-2">
                {r.conditionHistory.steps.map((s, i) => (
                  <li key={i} className="break-words">
                    {s.from} → {s.to || "No longer reported"} ·{" "}
                    {s.dates.join(", ")}
                  </li>
                ))}
              </ul>
              <p className="mt-2">
                {r.conditionHistory.ignoredFutureActions} later action(s)
                excluded.
              </p>
            </details>
          )}
        </article>
      ))}
      <details className="text-micro text-stone-500">
        <summary className="text-copper-700 cursor-pointer">
          Inspect report sources & coverage
        </summary>
        <p className="mt-3">
          Contains information from NCBI ClinVar and contributing submitters.{" "}
          {CLINVAR_SUBSET.source.releaseFile} · XML date{" "}
          {CLINVAR_SUBSET.source.xmlReleaseDate}. Bounded{" "}
          {CLINVAR_SUBSET.source.snvRecords} SNVs /{" "}
          {CLINVAR_SUBSET.source.conditionRecords} RCVs, not full/latest
          ClinVar. Phenotype-ID history is not RCV/VCV accession reconciliation
          or clinical equivalence.
        </p>
        <p className="mt-2 break-all">
          Source prefix SHA-256: {CLINVAR_SUBSET.source.prefixSha256}
        </p>
        <p className="mt-2 break-all">
          History snapshot: {CONDITION_HISTORY.source.id} · SHA-256:{" "}
          {CONDITION_HISTORY.source.rawSha256}
        </p>
        <p className="mt-2">
          The later daily history snapshot is filtered by recorded action dates;
          it is not an archived complete table from the XML release day. The
          separate reproducible JSON contains complete bounded source/history
          snapshots.
        </p>
      </details>
    </section>
  );
}
export default function ClinvarWorkbench({
  entries,
  notebookAvailable,
}: {
  entries: GenomeEvidence[];
  notebookAvailable: boolean;
}) {
  const [text, setText] = useState(""),
    [origin, setOrigin] = useState("local query input"),
    [analysis, setAnalysis] = useState<{
      text: string;
      origin: string;
      rows: AnnotationRow[];
      results: AnnotationResult[];
      context?: AnnotationInputContext;
    } | null>(null),
    [inputMode, setInputMode] = useState<"csv" | "vcf">("vcf"),
    [error, setError] = useState(""),
    [selected, setSelected] = useState(0),
    [filter, setFilter] = useState("all"),
    [busy, setBusy] = useState(false),
    [reportOpen, setReportOpen] = useState(false),
    [search, setSearch] = useState(""),
    [browsePage, setBrowsePage] = useState(0);
  const readToken = useRef(0),
    file = useRef<HTMLInputElement>(null);
  const resultStart = useRef<HTMLDivElement>(null);
  const activeStart = useRef<HTMLElement>(null);
  const scrollToResults = useRef<"summary" | "active">("summary");
  useEffect(() => {
    if (analysis)
      (scrollToResults.current === "active"
        ? activeStart.current
        : resultStart.current
      )?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    scrollToResults.current = "summary";
  }, [analysis]);
  const current =
    analysis?.text === text && analysis?.origin === origin ? analysis : null;
  const active = current?.results[selected] ?? current?.results[0];
  const readable = useMemo(
    () =>
      current
        ? annotationReadableReport(
            current.results,
            current.origin,
            undefined,
            current.context,
          )
        : "",
    [current],
  );
  const counts = useMemo(
    () => ({
      matched:
        current?.results.filter((r) => r.status === "matched").length ?? 0,
      invalid:
        current?.results.filter((r) => r.status === "invalid").length ?? 0,
      attention:
        current?.results.filter(
          (r) => r.status === "matched" && r.matches.some(sourceNeedsReview),
        ).length ?? 0,
      review:
        current?.results.filter(
          (r) => r.status === "condition-replacement-review",
        ).length ?? 0,
      conditions:
        current?.results.filter((r) => r.status === "condition-required")
          .length ?? 0,
      applied:
        current?.results.filter(
          (r) => r.status === "matched" && r.input.reviewed_condition_id,
        ).length ?? 0,
    }),
    [current],
  );
  const filtered = (current?.results ?? [])
    .map((r, i) => ({ r, i }))
    .filter(
      ({ r }) =>
        filter === "all" ||
        (filter === "conditions"
          ? r.status === "condition-required"
          : filter === "review"
            ? r.status === "condition-replacement-review"
            : filter === "matched"
              ? r.status === "matched"
              : r.status !== "matched" &&
                r.status !== "condition-replacement-review"),
    );
  const browse = CLINVAR_SUBSET.records.filter((r) =>
    `${r.name} ${r.genes.join(" ")} ${r.vcv} ${r.rcvs.map((c) => `${c.accession} ${c.conditions.map((x) => `${x.id} ${x.name}`).join(" ")}`).join(" ")}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const page = Math.min(
    browsePage,
    Math.max(0, Math.ceil(browse.length / 12) - 1),
  );
  function edit(value: string, basis = "local query input") {
    readToken.current++;
    setText(value);
    setOrigin(basis);
    setError("");
    setReportOpen(false);
  }
  function run(value = text, basis = origin, focusResult = false) {
    setInputMode("csv");
    setError("");
    setReportOpen(false);
    try {
      const rows = parseAnnotationCsv(value);
      scrollToResults.current = focusResult ? "active" : "summary";
      setAnalysis({
        text: value,
        origin: basis,
        rows,
        results: annotateClinvarRows(rows),
      });
      setSelected(0);
      setFilter("all");
    } catch (e) {
      setAnalysis(null);
      setError(messageOf(e));
    }
  }
  function runVcf(value: string, assembly: string, basis: string) {
    edit(value, basis);
    try {
      const parsed = parseVcfSites(value, assembly);
      scrollToResults.current = "summary";
      setAnalysis({
        text: value,
        origin: basis,
        rows: parsed.rows,
        context: parsed.context,
        results: annotateClinvarRows(parsed.rows),
      });
      setSelected(0);
      setFilter("all");
    } catch (err) {
      setAnalysis(null);
      setError(messageOf(err));
    }
  }
  function updateQuery(
    patch: Partial<
      Pick<
        AnnotationInput,
        "condition_id" | "accession" | "reviewed_condition_id"
      >
    >,
  ) {
    if (!current || !active) return;
    const rows = updateAnnotationQuery(current.rows, active.row, patch);
    if (current.context) {
      scrollToResults.current = "active";
      setAnalysis({ ...current, rows, results: annotateClinvarRows(rows) });
      setReportOpen(false);
      setFilter("all");
    } else {
      const value = queriesToCsv(rows.map((r) => r.input));
      edit(value, current.origin);
      run(value, current.origin, true);
      setSelected(selected);
    }
  }
  function historicalExamples() {
    const pairs = [
      ["30250", "CN078925"],
      ["30110", "CN078919"],
      ["31112", "CN078037"],
    ];
    const inputs = pairs.map(([id, old]) => ({
      ...queryForSource(
        CLINVAR_SUBSET.records.find((r) => r.variationId === id)!,
      ),
      condition_id: `MedGen:${old}`,
    }));
    // Public QA query, not evidence of a historical variant/condition assertion.
    inputs.push({ ...inputs[0], condition_id: "MedGen:CN043601" });
    const value = queriesToCsv(inputs),
      basis =
        "public QA queries · current alleles with historical condition IDs; last row deliberately discontinued";
    edit(value, basis);
    run(value, basis);
  }
  function reviewCondition(value: string) {
    updateQuery({ reviewed_condition_id: value });
  }
  function useExamples() {
    const lpl = CLINVAR_SUBSET.records.find((r) => r.variationId === "1549")!;
    const conflict = CLINVAR_SUBSET.records.find((r) =>
      r.rcvs.some((c) =>
        c.descriptions.some((d) => /Conflicting/.test(d.value)),
      ),
    )!;
    const first = CLINVAR_SUBSET.records[0];
    const qs = [
      queryForSource(first),
      queryForSource(lpl, lpl.rcvs[0]),
      queryForSource(
        conflict,
        conflict.rcvs.find((c) =>
          c.descriptions.some((d) => /Conflicting/.test(d.value)),
        ),
      ),
      { ...queryForSource(first), ref: "A" },
    ];
    const value = queriesToCsv(qs);
    edit(
      value,
      "public source examples, including an intentionally altered REF",
    );
    run(
      value,
      "public source examples, including an intentionally altered REF",
    );
  }
  async function exportResults(kind: "csv" | "json" | "html") {
    if (!current) return;
    setBusy(true);
    setError("");
    try {
      const report = await annotationReport(
        current.rows,
        current.origin,
        current.context,
      );
      downloadFile(
        `symphony-clinvar-source-analysis.${kind}`,
        kind === "html"
          ? readable
          : kind === "json"
            ? JSON.stringify(report, null, 2)
            : toCsv(annotationCsv(report.results)),
        kind === "html"
          ? "text/html"
          : kind === "json"
            ? "application/json"
            : "text/csv",
      );
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="clinvar-workbench" className="space-y-5 scroll-mt-24">
      <Card className="!bg-gradient-to-br from-white to-cream-100">
        <div className="flex items-start justify-between gap-4">
          <div className="max-w-3xl min-w-0">
            <p className="text-micro uppercase tracking-[.15em] text-copper-700">
              Symphony AI / Genome Tracker · source workbench
            </p>
            <h2 className="font-serif text-[29px] sm:text-[35px] leading-tight tracking-tight mt-3">
              From a variant to its evidence.
            </h2>
            <p className="text-caption text-stone-500 mt-3">
              Match an exact genomic allele and condition to a pinned ClinVar
              source. See the classification, review context and unresolved
              differences together. Bring old condition IDs through an explicit,
              source-backed review into the same result and report.
            </p>
          </div>
          <Dna
            size={30}
            className="hidden sm:block text-copper-700 shrink-0"
            aria-hidden="true"
          />
        </div>
        <div className={`${styles.counts} mt-5`}>
          {[
            [String(CLINVAR_SUBSET.source.snvRecords), "source SNVs"],
            [
              String(CLINVAR_SUBSET.source.conditionRecords),
              "condition records",
            ],
            ["37 / 38", "source assemblies"],
            ["2026-12", "monthly file"],
          ].map(([n, l]) => (
            <div
              key={l}
              className="rounded-xl border border-cream-300 bg-white p-3"
            >
              <p className="font-serif text-[25px] text-copper-700">{n}</p>
              <p className="text-micro text-stone-500 mt-1">{l}</p>
            </div>
          ))}
        </div>
        <p className="text-micro text-stone-500 mt-4">
          Bounded release subset, not full or latest ClinVar. “Not covered”
          never means benign. Your input remains in this tab; no genotype or
          health record is uploaded. Public presets are not your genotype
          results.
        </p>
      </Card>
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Source input format"
      >
        {[
          ["vcf", "VCF sites"],
          ["csv", "Query CSV / notebook"],
        ].map(([mode, label]) => (
          <button
            key={mode}
            aria-pressed={inputMode === mode}
            className={`${actionClass} ${inputMode === mode ? "!border-copper !bg-cream-100" : ""}`}
            onClick={() => {
              setInputMode(mode as "csv" | "vcf");
              edit("");
              setAnalysis(null);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {inputMode === "vcf" ? (
        <ClinvarVcfInput
          value={text}
          origin={origin}
          error={error}
          onChange={edit}
          onAnalyze={runVcf}
          onError={setError}
          onInvalidate={() => {
            readToken.current++;
            setAnalysis(null);
            setReportOpen(false);
            setError("");
          }}
        />
      ) : (
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="font-serif text-title">
                Choose the variants to inspect
              </h3>
              <p className="text-caption text-stone-500 mt-2">
                CSV · forward genomic SNVs · 1-based coordinates · exact MedGen
                condition IDs
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className={actionClass} onClick={useExamples}>
                <Play size={13} /> Try public source examples
              </button>
              <button className={actionClass} onClick={historicalExamples}>
                <History size={13} /> Try historical condition IDs
              </button>
            </div>
          </div>
          <label className="block text-caption text-stone-600 mt-4">
            Variant query CSV
            <textarea
              aria-label="Variant query CSV"
              spellCheck={false}
              className={`${fieldClass} font-mono min-h-[150px] text-[12px]`}
              value={text}
              placeholder="assembly,chromosome,position,ref,alt,condition_id,accession"
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2 mt-3">
            <button
              className={primaryClass}
              onClick={() => run()}
              disabled={!text.trim()}
            >
              <Dna size={14} />
              Analyze source matches
            </button>
            <button
              className={actionClass}
              onClick={() => file.current?.click()}
            >
              <Upload size={13} />
              Open query CSV
            </button>
            <button
              className={actionClass}
              disabled={!notebookAvailable || !entries.length}
              onClick={() => {
                const value = queriesToCsv(
                  entries.map((e) => ({
                    ...e.variant,
                    position: String(e.variant.position),
                    condition_id: e.conditionId,
                    accession: e.accession,
                  })),
                );
                edit(value, "saved manual notebook queries");
                run(value, "saved manual notebook queries");
              }}
            >
              Analyze saved notebook (
              {notebookAvailable ? entries.length : "unavailable"})
            </button>
            <button
              className={actionClass}
              disabled={!text}
              onClick={() => {
                edit("");
                setAnalysis(null);
              }}
            >
              Clear queries
            </button>
          </div>
          <input
            ref={file}
            type="file"
            accept=".csv,.tsv,text/csv,text/tab-separated-values"
            hidden
            aria-label="Open variant query file"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              const token = ++readToken.current;
              setError("");
              try {
                if (f.size > 2_000_000)
                  throw Error("Use a query file under 2 MB.");
                const value = await f.text();
                if (token === readToken.current)
                  edit(value, "local query file");
              } catch (err) {
                if (token === readToken.current) setError(messageOf(err));
              }
            }}
          />
          {analysis && !current && (
            <p role="status" className="text-caption text-copper-700 mt-3">
              Queries changed. Analyze again to prepare current results and
              exports.
            </p>
          )}
          {error && (
            <p role="alert" className="text-caption text-rose-dark mt-3">
              {error}
            </p>
          )}
          <details className="mt-4 text-micro text-stone-500">
            <summary className="cursor-pointer text-copper-700">
              CSV format & supported scope
            </summary>
            <p className="mt-3 break-words">
              Headers:
              assembly,chromosome,position,ref,alt,condition_id,accession,reviewed_condition_id.
              accession and reviewed_condition_id are optional; an empty
              condition_id shows source candidates without assigning a
              condition-specific result. Up to 1,000 rows. Indels,
              reverse-strand alleles, genotype inference, liftover, alias
              expansion and merged/deleted RCV substitution are not performed. A
              reviewed_condition_id explicitly selects a recorded, unambiguous
              phenotype-ID replacement as of the source release; the original
              condition_id remains unchanged. It cannot override an exact source
              match.
            </p>
          </details>
        </Card>
      )}
      {inputMode === "vcf" && analysis && !current && (
        <p role="status" className="text-caption text-copper-700">
          VCF text changed. Analyze again; previous condition choices and report
          outputs are withheld.
        </p>
      )}
      {current ? (
        <>
          {current.context && (
            <div ref={resultStart} className="scroll-mt-52 sm:scroll-mt-24">
              <Card>
                <p className="text-micro uppercase tracking-widest text-copper-700">
                  VCF sites → exact condition evidence
                </p>
                <h3 className="font-serif text-title mt-2">
                  {current.rows.filter((r) => !r.error).length} supported PASS
                  sites ready for source lookup
                </h3>
                <p className="text-caption text-stone-500 mt-2">
                  {current.rows.filter((r) => r.inputGate === "held").length}{" "}
                  withheld · {counts.invalid} input errors · {counts.conditions}{" "}
                  covered sites awaiting an exact condition. Every record
                  remains in the results. Choose a supplied source condition to
                  prepare an assigned source result.
                </p>
                <details className="mt-3 text-micro text-stone-500">
                  <summary className="cursor-pointer text-copper-700">
                    Inspect the VCF site projection
                  </summary>
                  <p className="mt-2">
                    {current.context.vcfVersion} · declared{" "}
                    {current.context.declaredAssembly} · recognized header build
                    hints: {current.context.referenceHints.join(", ") || "none"}
                    . {current.context.ignoredSampleColumns} sample column(s)
                    and all FORMAT/genotype fields excluded; INFO retained
                    without interpretation. {current.context.ignoredBlankLines}{" "}
                    blank line(s) ignored. Rerunning resets condition choices.
                  </p>
                  <textarea
                    readOnly
                    aria-label="Projected VCF site fields"
                    className={`${fieldClass} font-mono min-h-[130px] text-[12px]`}
                    value={current.context.siteProjection}
                  />
                </details>
              </Card>
            </div>
          )}
          <div
            className={`${styles.counts} scroll-mt-52 sm:scroll-mt-24`}
            aria-label="Source analysis summary"
            ref={current.context ? undefined : resultStart}
          >
            {[
              [current.results.length, "query rows"],
              [counts.matched, "source matched"],
              [
                current.results.length - counts.matched,
                "unresolved / outside scope",
              ],
              [counts.attention, "matched · inspect review"],
            ].map(([n, l]) => (
              <Card key={l}>
                <p className="font-serif text-[27px]">{n}</p>
                <p className="text-micro text-stone-500 mt-1">{l}</p>
              </Card>
            ))}
          </div>
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-micro uppercase tracking-widest text-copper-700">
                  Condition review queue
                </p>
                <h3 className="font-serif text-title mt-2">
                  {current.context
                    ? counts.conditions
                      ? `${counts.conditions} covered sites need a condition`
                      : "Source outcomes ready to inspect"
                    : counts.review
                      ? `${counts.review} recorded replacement${counts.review === 1 ? "" : "s"} to review`
                      : "Every submitted condition stays traceable"}
                </h3>
                <p className="text-caption text-stone-500 mt-2">
                  {current.context ? (
                    "Select an exact supplied condition for each covered site. INFO labels do not select a condition, and choosing one never releases withheld records."
                  ) : (
                    <>
                      {counts.applied} reviewed replacement
                      {counts.applied === 1 ? "" : "s"} used · original IDs
                      retained. Recorded actions through{" "}
                      {CONDITION_HISTORY.source.asOf}; this is phenotype-ID
                      history, not RCV accession merging.
                    </>
                  )}
                </p>
              </div>
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Filter source query results"
              >
                {[
                  ["all", "All queries"],
                  ["conditions", `Choose condition (${counts.conditions})`],
                  ["review", `Needs review (${counts.review})`],
                  ["matched", `Matched (${counts.matched})`],
                  ["unresolved", "Other unresolved"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    className={`${actionClass} ${filter === value ? "!border-copper !bg-cream-100" : ""}`}
                    aria-pressed={filter === value}
                    onClick={() => {
                      setFilter(value);
                      const next = current.results.findIndex(
                        (r) =>
                          value === "all" ||
                          (value === "conditions"
                            ? r.status === "condition-required"
                            : value === "review"
                              ? r.status === "condition-replacement-review"
                              : value === "matched"
                                ? r.status === "matched"
                                : r.status !== "matched" &&
                                  r.status !== "condition-replacement-review"),
                      );
                      if (next >= 0) setSelected(next);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {!filtered.length && (
              <p role="status" className="mt-3 text-caption text-stone-500">
                No query rows in this view. Choose another filter.
              </p>
            )}
          </Card>
          <div className="grid lg:grid-cols-[minmax(230px,0.75fr)_minmax(0,1.7fr)] gap-5">
            <Card className="min-w-0">
              <h3 className="font-serif text-title">Your query results</h3>
              <p className="mt-2 text-micro text-stone-500">
                {current.origin.startsWith("public")
                  ? "Public source examples · not your genotype"
                  : current.origin}
              </p>
              <label className="block mt-3 text-caption">
                Inspect query
                <select
                  aria-label="Selected variant query"
                  className={fieldClass}
                  value={selected}
                  disabled={!filtered.length}
                  onChange={(e) => setSelected(Number(e.target.value))}
                >
                  {filtered.map(({ r, i }) => (
                    <option key={r.row} value={i}>
                      Row {r.row} · {r.input.chromosome}:{r.input.position}{" "}
                      {r.input.ref}→{r.input.alt} · {labels[r.status]}
                    </option>
                  ))}
                </select>
              </label>
              <div
                className="mt-4 max-h-[390px] overflow-y-auto space-y-2 hidden lg:block"
                aria-label="Variant result list"
              >
                {filtered.slice(0, 100).map(({ r, i }) => (
                  <button
                    key={r.row}
                    aria-pressed={selected === i}
                    onClick={() => setSelected(i)}
                    className={`w-full text-left border rounded-xl p-3 ${selected === i ? "border-copper bg-cream-100" : "border-cream-300"}`}
                  >
                    <p className="text-micro text-stone-500">
                      Row {r.row} · {r.input.assembly}
                    </p>
                    <p className="text-caption mt-1 break-all">
                      {r.input.chromosome}:{r.input.position} {r.input.ref} →{" "}
                      {r.input.alt}
                    </p>
                    <p className="text-micro text-copper-700 mt-2">
                      {labels[r.status]}
                    </p>
                  </button>
                ))}
              </div>
              {current.results.length > 100 && (
                <p className="text-micro text-stone-500 mt-3">
                  First 100 buttons shown; the selector and exports include all{" "}
                  {current.results.length} rows.
                </p>
              )}
              <div className="flex flex-wrap gap-2 mt-4">
                <button
                  className={actionClass}
                  disabled={busy}
                  onClick={() => exportResults("html")}
                >
                  Readable HTML
                </button>
                <button
                  className={actionClass}
                  disabled={busy}
                  onClick={() => exportResults("csv")}
                >
                  Analysis CSV
                </button>
                <button
                  className={actionClass}
                  disabled={busy}
                  onClick={() => exportResults("json")}
                >
                  Reproducible JSON
                </button>
              </div>
            </Card>
            {active && filtered.length > 0 && (
              <Card className="min-w-0">
                <section
                  aria-label="Selected source annotation"
                  ref={activeStart}
                  className="scroll-mt-52 sm:scroll-mt-24"
                >
                  <p className="text-micro uppercase tracking-widest text-copper-700">
                    {labels[active.status]} · input row {active.row}
                  </p>
                  <h3 className="font-serif text-[26px] mt-2 break-words">
                    {active.input.chromosome}:{active.input.position}{" "}
                    {active.input.ref} → {active.input.alt}
                  </h3>
                  <p className="text-micro text-stone-500 mt-2 break-all">
                    {active.input.assembly} ·{" "}
                    {active.input.condition_id || "Condition not chosen"}{" "}
                    {active.input.accession
                      ? `· ${active.input.accession}`
                      : ""}
                  </p>
                  <p className="text-caption text-stone-600 mt-4">
                    {active.reason}
                  </p>
                  {active.vcf && (
                    <details className="mt-3 text-micro text-stone-500">
                      <summary className="cursor-pointer text-copper-700">
                        VCF line {active.vcf.line} · FILTER{" "}
                        {active.vcf.columns[6]} · QUAL {active.vcf.columns[5]}
                      </summary>
                      <p className="mt-2 break-words">
                        Naming/case changes:{" "}
                        {active.vcf.normalizations.join("; ") || "none"}.
                        Genotypes and INFO classifications were not interpreted.
                      </p>
                      <dl className="mt-2 space-y-2">
                        {[
                          "CHROM",
                          "POS",
                          "ID",
                          "REF",
                          "ALT",
                          "QUAL",
                          "FILTER",
                          "INFO",
                        ].map((key, i) => (
                          <div key={key}>
                            <dt>{key}</dt>
                            <dd className="break-all font-mono">
                              {active.vcf!.columns[i]}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  )}
                  {active.matches.length > 0 && (
                    <div className="mt-5 space-y-4">
                      {active.matches.map((m) => (
                        <SourceCard
                          key={`${m.record.vcv}/${m.rcv.accession}`}
                          match={m}
                        />
                      ))}
                    </div>
                  )}
                  {active.conditionHistory &&
                    active.conditionHistory.status !== "unrecorded" && (
                      <section
                        aria-label="Recorded condition history"
                        className="rounded-xl border border-copper/30 bg-cream-100 p-4 mt-5"
                      >
                        <p className="text-micro uppercase tracking-widest text-copper-700 flex gap-2 items-center">
                          <History size={14} aria-hidden="true" /> Official
                          phenotype-ID history
                        </p>
                        <h4 className="font-serif text-[23px] mt-2">
                          {active.input.reviewed_condition_id &&
                          active.status === "matched"
                            ? "Reviewed replacement applied"
                            : active.input.reviewed_condition_id
                              ? "Replacement choice not applied"
                              : active.status === "condition-replacement-review"
                                ? "Review the recorded replacement"
                                : "History retained · no replacement applied"}
                        </h4>
                        {active.effectiveConditionId && (
                          <p className="text-caption text-copper-700 mt-2 break-all">
                            Condition used: {active.effectiveConditionId}
                          </p>
                        )}
                        <details
                          className="mt-3"
                          open={active.status !== "matched"}
                        >
                          <summary className="text-micro text-copper-700 cursor-pointer">
                            Inspect submitted ID & recorded path
                          </summary>
                          <p className="text-micro text-stone-500 mt-2">
                            Submitted condition
                          </p>
                          <p className="text-caption font-mono break-all mt-1">
                            {active.input.condition_id}
                          </p>
                          <ol className="mt-3 space-y-3">
                            {active.conditionHistory.steps.map((step, i) => (
                              <li key={`${step.from}/${step.to}/${i}`}>
                                <ArrowDown
                                  size={15}
                                  className="text-copper-700 mb-2"
                                  aria-hidden="true"
                                />
                                <p className="font-mono text-caption break-all">
                                  {step.from} →{" "}
                                  {step.to || "No longer reported"}
                                </p>
                                <p className="text-micro text-stone-500 mt-1">
                                  Recorded action: {step.dates.join(", ")}
                                </p>
                              </li>
                            ))}
                          </ol>
                          {!active.conditionHistory.steps.length && (
                            <p className="text-caption mt-3">
                              No usable action on or before this release.
                            </p>
                          )}
                          <p className="text-micro text-stone-500 mt-3">
                            Action cutoff: {active.conditionHistory.asOf}.{" "}
                            {active.conditionHistory.ignoredFutureActions > 0
                              ? `${active.conditionHistory.ignoredFutureActions} later action(s) excluded. `
                              : ""}
                            A recorded ID change does not establish clinical
                            equivalence, personal risk or an RCV replacement.
                          </p>
                        </details>
                        {active.status === "condition-replacement-review" &&
                          active.conditionHistory.target && (
                            <button
                              className={`${primaryClass} mt-4`}
                              onClick={() =>
                                reviewCondition(
                                  active.conditionHistory!.target!,
                                )
                              }
                            >
                              Use recorded replacement
                            </button>
                          )}
                        {active.input.reviewed_condition_id && (
                          <button
                            className={`${actionClass} mt-4`}
                            onClick={() => reviewCondition("")}
                          >
                            Restore submitted condition
                          </button>
                        )}
                        <details className="text-micro text-stone-500 mt-4">
                          <summary className="cursor-pointer text-copper-700">
                            Inspect the pinned history source
                          </summary>
                          <p className="mt-2">
                            {CONDITION_HISTORY.source.id} · accessed{" "}
                            {CONDITION_HISTORY.source.accessDate} ·{" "}
                            {CONDITION_HISTORY.source.uniqueActions.toLocaleString()}{" "}
                            recorded actions, including later actions excluded
                            from resolution.
                          </p>
                          <p className="mt-2">
                            A later daily snapshot filtered by action date is
                            not an archived copy of the complete table on that
                            earlier day.
                          </p>
                          <a
                            href={CONDITION_HISTORY.source.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block underline mt-2 text-copper-700"
                          >
                            Official ConceptID history (live file may change)
                          </a>
                          <p className="break-all mt-2">
                            Raw SHA-256: {CONDITION_HISTORY.source.rawSha256}
                          </p>
                        </details>
                      </section>
                    )}
                  {!active.matches.length && active.candidates.length > 0 && (
                    <div className="mt-5 space-y-3">
                      <h4 className="font-serif text-title">
                        Source contexts to inspect
                      </h4>
                      <p className="text-micro text-stone-500">
                        {active.conditionHistory &&
                        active.conditionHistory.status !== "unrecorded"
                          ? "These contexts belong to the allele and are not assigned to the submitted condition. Only a supported, explicitly reviewed replacement can connect this query to a source classification."
                          : "Candidates are not assigned results. Choose the exact supplied condition ID; nonspecific/multi-condition sources remain unresolved."}
                      </p>
                      {active.candidates.map((m) => (
                        <div
                          key={`${m.record.vcv}/${m.rcv.accession}`}
                          className="rounded-xl border border-cream-300 p-3 text-caption"
                        >
                          <p className="break-words">
                            {m.rcv.conditions.map((c) => c.name).join(" + ") ||
                              "Condition unrecorded"}
                          </p>
                          <p className="text-micro text-stone-500 mt-2 break-all">
                            {m.rcv.conditions
                              .map((c) => `${c.db}:${c.id}`)
                              .join(" + ")}{" "}
                            · {m.rcv.accession}
                          </p>
                          <a
                            href={sourceLink(m.rcv.accession)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-copper-700 underline inline-block mt-2"
                          >
                            Inspect original source
                          </a>
                          {conditionSpecific(m.rcv) &&
                            (!active.conditionHistory ||
                              active.conditionHistory.status ===
                                "unrecorded") && (
                              <button
                                className={`${actionClass} mt-3 block`}
                                onClick={() => {
                                  updateQuery({
                                    condition_id: `${m.rcv.conditions[0].db}:${m.rcv.conditions[0].id}`,
                                    accession: m.rcv.accession,
                                    reviewed_condition_id: "",
                                  });
                                }}
                              >
                                Use this source condition
                              </button>
                            )}
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="mt-5 text-micro text-stone-500">
                    Source assertions are about this variant/condition. They do
                    not establish that you carry the allele or determine
                    diagnosis, penetrance, personal risk or treatment. Review
                    stars describe source review, not a probability of disease.
                  </p>
                </section>
              </Card>
            )}
          </div>
          <Card>
            <details
              open={reportOpen}
              onToggle={(e) => setReportOpen(e.currentTarget.open)}
            >
              <summary className="font-serif text-title cursor-pointer">
                Read the complete evidence report
              </summary>
              <p className="text-micro text-stone-500 mt-3">
                All {current.results.length} submitted rows, source assertions,
                original conditions and reviewed choices. Preview locally, or
                save Readable HTML for an offline / printable copy.
              </p>
              {reportOpen && (
                <EvidenceReportPreview
                  results={current.results}
                  origin={current.origin}
                  context={current.context}
                />
              )}
            </details>
          </Card>
        </>
      ) : (
        <Card>
          <h3 className="font-serif text-title">
            A source match, with its context
          </h3>
          <p className="text-caption text-stone-500 mt-2">
            {inputMode === "vcf" ? (
              "Try the public VCF sites to walk through source condition selection, three newly covered expert-reviewed source examples and deliberately withheld/invalid records. Or paste a bounded site list and declare its assembly."
            ) : (
              <>
                Try public examples to see condition-specific classifications, a
                conflicting source and a deliberately mismatched REF. Or paste
                your own query CSV and analyze it locally. Historical-ID
                examples show recorded replacements and a deliberately
                discontinued condition, with no automatic classification until
                review.
              </>
            )}
          </p>
        </Card>
      )}
      <Card>
        <details>
          <summary className="font-serif text-title cursor-pointer">
            Browse the bundled public source
          </summary>
          <p className="text-caption text-stone-500 mt-3">
            Search {CLINVAR_SUBSET.records.length} SNVs. Coverage is a fixed
            release prefix, not a representative clinical cohort or a
            genome-wide database.
          </p>
          <label className="block text-caption mt-4">
            Find a gene or source variant
            <input
              aria-label="Search bundled ClinVar source"
              className={fieldClass}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setBrowsePage(0);
              }}
              placeholder="Gene, condition, HGVS title, VCV or RCV"
            />
          </label>
          <p className="text-micro text-stone-500 mt-3">
            Showing {browse.length ? page * 12 + 1 : 0}–
            {Math.min((page + 1) * 12, browse.length)} of {browse.length}{" "}
            matching records.
          </p>
          <div className="grid sm:grid-cols-2 gap-3 mt-3">
            {browse.slice(page * 12, (page + 1) * 12).map((r) => (
              <article
                key={r.vcv}
                className="min-w-0 border border-cream-300 rounded-xl p-4"
              >
                <p className="text-micro uppercase tracking-widest text-copper-700">
                  {r.genes.join(" / ") || "Gene unrecorded"}
                </p>
                <p className="text-caption break-words mt-2">{r.name}</p>
                <p className="text-micro text-stone-500 mt-2">
                  {r.vcv} · {r.rcvs.length} condition record(s)
                </p>
                <button
                  className={`${actionClass} mt-3`}
                  onClick={() => {
                    const q = queryForSource(r);
                    const value = queriesToCsv([
                      { ...q, condition_id: "", accession: "" },
                    ]);
                    edit(value, "public source browsing query");
                    run(value, "public source browsing query");
                  }}
                >
                  Inspect this allele
                </button>
              </article>
            ))}
          </div>
          {browse.length > 12 && (
            <div className="flex flex-wrap items-center gap-3 mt-4">
              <button
                className={actionClass}
                disabled={page === 0}
                onClick={() => setBrowsePage(page - 1)}
              >
                Previous source page
              </button>
              <p className="text-micro text-stone-500">
                Page {page + 1} / {Math.ceil(browse.length / 12)}
              </p>
              <button
                className={actionClass}
                disabled={(page + 1) * 12 >= browse.length}
                onClick={() => setBrowsePage(page + 1)}
              >
                Next source page
              </button>
            </div>
          )}
          {!browse.length && (
            <p role="status" className="text-caption text-stone-500 mt-3">
              No bundled source records match this search.
            </p>
          )}
        </details>
        <details className="mt-5 text-micro text-stone-500">
          <summary className="cursor-pointer text-copper-700">
            Release, method & scientific limits
          </summary>
          <p className="mt-3">
            {CLINVAR_METHOD}. Exact matching only. Only one explicit MedGen
            condition with a usable germline description is assigned. All other
            input rows retain an unresolved reason; no VCV overall class
            substitutes for an RCV class.
          </p>
          <p className="mt-3">
            File: {CLINVAR_SUBSET.source.releaseFile}; XML ReleaseDate:{" "}
            {CLINVAR_SUBSET.source.xmlReleaseDate}; accessed{" "}
            {CLINVAR_SUBSET.source.accessDate}. The filename month and XML date
            are distinct source fields.
          </p>
          <p className="mt-3">
            {CLINVAR_SUBSET.source.selection}{" "}
            {CLINVAR_SUBSET.source.completeArchivesInPrefix} complete archives
            inspected; {CLINVAR_SUBSET.source.snvRecords} supported SNVs
            retained. The entire 6.09 GB compressed release was not downloaded
            or verified.
          </p>
          <p className="mt-3 break-all">
            Compressed prefix SHA-256: {CLINVAR_SUBSET.source.prefixSha256}
          </p>
          <p className="mt-3">{CLINVAR_SUBSET.source.limits}</p>
          <p className="mt-3">
            Contains information from NCBI ClinVar and its contributing
            submitters.{" "}
            <a
              className="underline text-copper-700"
              href={CLINVAR_SUBSET.source.url}
              target="_blank"
              rel="noreferrer"
            >
              Pinned official release
            </a>{" "}
            ·{" "}
            <a
              className="underline text-copper-700"
              href={CLINVAR_SUBSET.source.termsUrl}
              target="_blank"
              rel="noreferrer"
            >
              Data sharing terms
            </a>
          </p>
        </details>
      </Card>
    </section>
  );
}
