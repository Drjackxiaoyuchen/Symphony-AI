"use client";
import { useRef, useState } from "react";
import { Card } from "./ui/card";
import {
  Field,
  actionClass,
  primaryClass,
  fieldClass,
  messageOf,
} from "./ui/ledger-tools";
import type { GenomeEvidence } from "@/lib/genome-evidence";
import {
  createReferenceCheck,
  referenceCheckCsvRows,
  type Assembly,
} from "@/lib/genome-reference";
import { downloadFile } from "@/lib/download";
import { toCsv } from "@/lib/tabular";
export default function GenomeReferenceCheck({
  entries,
  disabled,
}: {
  entries: GenomeEvidence[];
  disabled: boolean;
}) {
  const [fasta, setFasta] = useState(""),
    [assembly, setAssembly] = useState<Assembly>("GRCh38"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [page, setPage] = useState(0);
  const request = useRef(0),
    [saved, setSaved] = useState<{
      input: string;
      assembly: Assembly;
      entries: string;
      check: Awaited<ReturnType<typeof createReferenceCheck>>;
    } | null>(null);
  const entriesKey = JSON.stringify(entries),
    current =
      saved &&
      saved.input === fasta &&
      saved.assembly === assembly &&
      saved.entries === entriesKey &&
      !disabled
        ? saved.check
        : null;
  const pages = Math.max(1, Math.ceil((current?.rows.length || 0) / 20)),
    currentPage = Math.min(page, pages - 1);
  function invalidate() {
    request.current++;
    setSaved(null);
    setError("");
    setBusy(false);
    setPage(0);
  }
  return (
    <section id="reference-check" className="scroll-mt-52 md:scroll-mt-28">
      <Card>
        <p className="text-micro uppercase tracking-widest text-copper-700">
          Genome / Reference identity
        </p>
        <h3 className="font-serif text-title mt-1">
          Check the base behind your record
        </h3>
        <p className="text-caption text-stone-600 mt-2 max-w-3xl">
          Compare saved SNV reference alleles with one versioned, forward RefSeq
          FASTA window. This checks equality with the supplied sequence; it does
          not authenticate the source, validate an RCV classification or connect
          to your genotype calls.
        </p>
        <form
          className="mt-5 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ticket = ++request.current;
            setBusy(true);
            setSaved(null);
            setError("");
            try {
              const check = await createReferenceCheck(
                fasta,
                assembly,
                entries,
              );
              if (ticket === request.current) {
                setSaved({
                  input: fasta,
                  assembly,
                  entries: entriesKey,
                  check,
                });
                setPage(0);
              }
            } catch (e) {
              if (ticket === request.current) setError(messageOf(e));
            } finally {
              if (ticket === request.current) setBusy(false);
            }
          }}
        >
          <div className="max-w-xs">
            <Field label="Reference assembly">
              <select
                className={fieldClass}
                value={assembly}
                onChange={(e) => {
                  invalidate();
                  setAssembly(e.target.value as Assembly);
                }}
              >
                <option>GRCh38</option>
                <option>GRCh37</option>
              </select>
            </Field>
          </div>
          <Field label="Reference FASTA window">
            <textarea
              className={`${fieldClass} font-mono min-h-36`}
              spellCheck={false}
              maxLength={1100000}
              placeholder={
                ">NC_000006.12:107634815-107634835\nPaste the matching forward sequence"
              }
              value={fasta}
              onChange={(e) => {
                invalidate();
                setFasta(e.target.value);
              }}
              aria-describedby="reference-window-help"
            />
          </Field>
          <p id="reference-window-help" className="text-micro text-stone-500">
            Primary chromosomes only · version required · 1-based inclusive
            coordinates · up to 1,000,000 bases. Ambiguous bases remain
            unassessed. Inputs and results stay in this visit and clear on
            reload.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              className={primaryClass}
              disabled={disabled || busy || !entries.length || !fasta.trim()}
            >
              {busy ? "Checking reference…" : "Check saved snapshots"}
            </button>
            <button
              type="button"
              className={actionClass}
              onClick={() => {
                invalidate();
                setFasta("");
              }}
            >
              Clear reference
            </button>
          </div>
          {!entries.length && (
            <p className="text-caption text-stone-500">
              Add or restore evidence snapshots to compare. No demonstration
              records are inserted.
            </p>
          )}
        </form>
        {error && (
          <p
            role="alert"
            className="mt-4 text-caption text-rose-dark break-words"
          >
            {error}
          </p>
        )}
        {saved && !current && (
          <p role="status" className="mt-4 text-caption text-copper-700">
            Saved evidence changed. Run the check again; the previous result is
            withheld.
          </p>
        )}
        {current && (
          <div className="mt-5 space-y-4" aria-live="polite">
            <div className="grid !grid-cols-2 sm:!grid-cols-4 gap-3">
              {[
                ["Snapshots", current.counts.total],
                ["REF matches", current.counts.match],
                ["REF mismatches", current.counts.mismatch],
                ["Unassessed", current.counts.unassessed],
              ].map(([label, n]) => (
                <div
                  key={label}
                  className="rounded-xl border border-cream-300 p-3"
                >
                  <p className="text-micro text-stone-500">{label}</p>
                  <p className="font-serif text-title">{n}</p>
                </div>
              ))}
            </div>
            <p className="text-caption text-stone-600 break-words">
              {current.reference.assembly} · {current.reference.accession}:
              {current.reference.start}–{current.reference.end} · forward strand
            </p>
            <div
              className="hidden md:block overflow-x-auto rounded-xl border border-cream-300"
              role="region"
              aria-label="Reference comparison results"
              tabIndex={0}
            >
              <table className="w-full min-w-[660px] text-caption">
                <thead>
                  <tr className="bg-cream-100 text-left">
                    {[
                      "Snapshot / variant",
                      "Saved REF",
                      "Supplied base",
                      "Result",
                    ].map((t) => (
                      <th key={t} className="p-3 font-medium">
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {current.rows
                    .slice(currentPage * 20, (currentPage + 1) * 20)
                    .map((r) => (
                      <tr key={r.id} className="border-t border-cream-300">
                        <td className="p-3">
                          <p>
                            {r.name} · {r.accession}
                          </p>
                          <p className="text-micro text-stone-500">
                            {r.variant}
                          </p>
                        </td>
                        <td className="p-3">{r.ref}</td>
                        <td className="p-3">{r.observedBase ?? "—"}</td>
                        <td className="p-3">
                          <strong
                            className={
                              r.status === "mismatch"
                                ? "text-rose-dark"
                                : "text-stone-700"
                            }
                          >
                            {r.status}
                          </strong>
                          <p className="text-micro text-stone-500">
                            {r.reason}
                          </p>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <div
              className="md:hidden space-y-3"
              role="region"
              aria-label="Reference comparison results"
              tabIndex={0}
            >
              {current.rows
                .slice(currentPage * 20, (currentPage + 1) * 20)
                .map((r) => (
                  <article
                    key={r.id}
                    className="rounded-xl border border-cream-300 p-4 text-caption break-words"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="font-medium">{r.name}</p>
                      <span
                        className={`rounded-full bg-cream-100 px-2 py-1 text-micro ${r.status === "mismatch" ? "text-rose-dark" : "text-stone-700"}`}
                      >
                        {r.status}
                      </span>
                    </div>
                    <p className="text-micro text-stone-500 mt-1">
                      {r.accession} · {r.variant}
                    </p>
                    <dl className="grid !grid-cols-2 gap-3 mt-3">
                      <div>
                        <dt className="text-micro text-stone-500">Saved REF</dt>
                        <dd className="font-serif text-title">{r.ref}</dd>
                      </div>
                      <div>
                        <dt className="text-micro text-stone-500">
                          Supplied base
                        </dt>
                        <dd className="font-serif text-title">
                          {r.observedBase ?? "—"}
                        </dd>
                      </div>
                    </dl>
                    <p className="mt-2 text-micro text-stone-500">{r.reason}</p>
                  </article>
                ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-caption">
              <button
                className={actionClass}
                disabled={currentPage === 0}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <span>
                Page {currentPage + 1} / {pages} · up to 20 snapshots shown
              </span>
              <button
                className={actionClass}
                disabled={currentPage >= pages - 1}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
            <p className="text-micro text-stone-500">
              A match covers REF only. ALT and personal carriage are untested;
              repeated source snapshots count separately. Mismatches are
              inspection flags and do not correct records. Results are excluded
              from personal reports.
            </p>
            <details className="text-micro text-stone-500">
              <summary className="cursor-pointer">
                Inspect reproducibility receipt
              </summary>
              <p className="mt-2 break-all">
                FASTA input SHA-256: {current.reference.inputSha256}
              </p>
              <p className="break-all">
                Evidence projection SHA-256: {current.entriesSha256}
              </p>
              <p className="break-words">
                {current.checkedAt} · {current.method}
              </p>
              <p className="mt-2">
                The fingerprint binds bytes, not source authenticity. The JSON
                includes all source snapshots, the supplied reference sequence
                and comparison rows.
              </p>
            </details>
            <div className="flex flex-wrap gap-2">
              <button
                className={actionClass}
                onClick={() =>
                  downloadFile(
                    "symphony-genome-reference.json",
                    JSON.stringify(current, null, 2),
                    "application/json",
                  )
                }
              >
                Export reference JSON
              </button>
              <button
                className={actionClass}
                onClick={() =>
                  downloadFile(
                    "symphony-genome-reference.csv",
                    toCsv(referenceCheckCsvRows(current)),
                    "text/csv",
                  )
                }
              >
                Export reference CSV
              </button>
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}
