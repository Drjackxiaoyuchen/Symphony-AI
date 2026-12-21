"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Dna, Play, Upload } from "lucide-react";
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
import {
  CLINVAR_SUBSET,
  CLINVAR_METHOD,
  annotateClinvarRows,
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
} from "@/lib/clinvar-annotation";

const labels: Record<AnnotationResult["status"], string> = {
  matched: "Source matched",
  invalid: "Input needs correction",
  "not-covered": "Outside subset coverage",
  "reference-mismatch": "Reference differs",
  "alternate-not-covered": "Alternate not covered",
  "condition-required": "Choose a condition",
  "condition-not-covered": "Condition not represented",
  "condition-unresolved": "Condition unresolved",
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
    } | null>(null),
    [error, setError] = useState(""),
    [selected, setSelected] = useState(0),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState("");
  const readToken = useRef(0),
    file = useRef<HTMLInputElement>(null);
  const resultStart = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (analysis)
      resultStart.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
  }, [analysis]);
  const current =
    analysis?.text === text && analysis?.origin === origin ? analysis : null;
  const active = current?.results[selected] ?? current?.results[0];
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
    }),
    [current],
  );
  const browse = CLINVAR_SUBSET.records.filter((r) =>
    `${r.name} ${r.genes.join(" ")} ${r.vcv}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  function edit(value: string, basis = "local query input") {
    readToken.current++;
    setText(value);
    setOrigin(basis);
    setError("");
  }
  function run(value = text, basis = origin) {
    setError("");
    try {
      const rows = parseAnnotationCsv(value);
      setAnalysis({
        text: value,
        origin: basis,
        rows,
        results: annotateClinvarRows(rows),
      });
      setSelected(0);
    } catch (e) {
      setAnalysis(null);
      setError(messageOf(e));
    }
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
  async function exportResults(kind: "csv" | "json") {
    if (!current) return;
    setBusy(true);
    setError("");
    try {
      const report = await annotationReport(current.rows, current.origin);
      downloadFile(
        `symphony-clinvar-source-analysis.${kind}`,
        kind === "json"
          ? JSON.stringify(report, null, 2)
          : toCsv(annotationCsv(report.results)),
        kind === "json" ? "application/json" : "text/csv",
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
              differences together.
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
          <button className={actionClass} onClick={useExamples}>
            <Play size={13} />
            Try public source examples
          </button>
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
          <button className={actionClass} onClick={() => file.current?.click()}>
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
              if (token === readToken.current) edit(value, "local query file");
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
            assembly,chromosome,position,ref,alt,condition_id,accession.
            accession is optional; an empty condition_id shows source candidates
            without assigning a condition-specific result. Up to 1,000 rows.
            Indels, reverse-strand alleles, genotype inference, liftover, alias
            expansion and merged/deleted RCV substitution are not performed.
          </p>
        </details>
      </Card>
      {current ? (
        <>
          <div
            className={`${styles.counts} scroll-mt-52 sm:scroll-mt-24`}
            aria-label="Source analysis summary"
            ref={resultStart}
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
                  onChange={(e) => setSelected(Number(e.target.value))}
                >
                  {current.results.map((r, i) => (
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
                {current.results.slice(0, 100).map((r, i) => (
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
            {active && (
              <Card className="min-w-0">
                <section aria-label="Selected source annotation">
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
                  <div className="mt-5 space-y-4">
                    {active.matches.map((m) => (
                      <SourceCard
                        key={`${m.record.vcv}/${m.rcv.accession}`}
                        match={m}
                      />
                    ))}
                  </div>
                  {!active.matches.length && active.candidates.length > 0 && (
                    <div className="mt-5 space-y-3">
                      <h4 className="font-serif text-title">
                        Source contexts to inspect
                      </h4>
                      <p className="text-micro text-stone-500">
                        Candidates are not assigned results. Choose the exact
                        supplied condition ID; nonspecific/multi-condition
                        sources remain unresolved.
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
                          {conditionSpecific(m.rcv) && (
                            <button
                              className={`${actionClass} mt-3 block`}
                              onClick={() => {
                                const inputs = current.rows.map((r) =>
                                  r.row === active.row
                                    ? {
                                        ...r.input,
                                        condition_id: `${m.rcv.conditions[0].db}:${m.rcv.conditions[0].id}`,
                                        accession: m.rcv.accession,
                                      }
                                    : r.input,
                                );
                                const value = queriesToCsv(inputs);
                                edit(value, current.origin);
                                run(value, current.origin);
                                setSelected(selected);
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
        </>
      ) : (
        <Card>
          <h3 className="font-serif text-title">
            A source match, with its context
          </h3>
          <p className="text-caption text-stone-500 mt-2">
            Try public examples to see condition-specific classifications, a
            conflicting source and a deliberately mismatched REF. Or paste your
            own query CSV and analyze it locally.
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
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Gene, HGVS title or VCV accession"
            />
          </label>
          <p className="text-micro text-stone-500 mt-3">
            Showing {Math.min(12, browse.length)} of {browse.length} matching
            records.
          </p>
          <div className="grid sm:grid-cols-2 gap-3 mt-3">
            {browse.slice(0, 12).map((r) => (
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
