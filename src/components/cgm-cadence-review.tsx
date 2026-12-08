"use client";
import { useEffect, useMemo, useState } from "react";
import { Clock3, Download } from "lucide-react";
import { Card } from "./ui/card";
import { SectionTitle } from "./ui/section-title";
import {
  Field,
  fieldClass,
  primaryClass,
  actionClass,
} from "./ui/ledger-tools";
import { validateCadence, type CgmStored } from "@/lib/cgm";
import { cadenceSensitivity, cadenceReviewReport } from "@/lib/cgm-cadence";

export default function CgmCadenceReview({
  source,
  personal,
  cadence,
  onApply,
  onReset,
}: {
  source: CgmStored;
  personal: boolean;
  cadence?: number;
  onApply: (minutes: number) => void;
  onReset: () => void;
}) {
  const [draft, setDraft] = useState<{
    source: CgmStored;
    text: string;
    ack: boolean;
    error: string;
  } | null>(null);
  const form =
    draft?.source === source
      ? draft
      : { source, text: "", ack: false, error: "" };
  const scenarios = useMemo(
    () => cadenceSensitivity(source, cadence),
    [source, cadence],
  );
  const [prepared, setPrepared] = useState<{
    source: CgmStored;
    cadence: number | undefined;
    url: string;
    json: string;
    bytes: number;
    generatedAt: string;
    count: number;
    timeZone: string;
    cadenceMinutes: number;
    cadenceSource: string;
  } | null>(null);
  const [exportError, setExportError] = useState("");
  const [copyFeedback, setCopyFeedback] = useState<{
    url: string;
    message: string;
  } | null>(null);
  // Hide a stale link during render, before effect cleanup runs.
  const file =
    prepared?.source === source && prepared.cadence === cadence
      ? prepared
      : null;
  useEffect(() => {
    setPrepared(null);
    setExportError("");
    setCopyFeedback(null);
  }, [source, cadence]);
  useEffect(() => {
    return () => {
      if (prepared) URL.revokeObjectURL(prepared.url);
    };
  }, [prepared]);
  function prepareAnalysis() {
    setPrepared(null);
    setExportError("");
    setCopyFeedback(null);
    try {
      const report = cadenceReviewReport(source, cadence);
      const summary = report.analysis.summary;
      if (!summary) throw new Error("No valid readings to export.");
      const json = JSON.stringify(report, null, 2);
      const blob = new Blob([json], {
        type: "application/json",
      });
      setPrepared({
        source,
        cadence,
        url: URL.createObjectURL(blob),
        json,
        bytes: blob.size,
        generatedAt: report.generatedAt,
        count: report.input.readings.length,
        timeZone: report.analysis.timeZone,
        cadenceMinutes: summary.cadence,
        cadenceSource: summary.cadenceSource,
      });
    } catch {
      setExportError("The analysis file could not be prepared. Try again.");
    }
  }
  return (
    <section id="sampling-support" className="scroll-mt-56 md:scroll-mt-28">
      <Card>
        <SectionTitle
          stackOnMobile
          icon={Clock3}
          title="Review sampling support"
          subtitle="Cadence is an assumption worth checking"
          action={
            <button
              className={`${actionClass} no-print`}
              onClick={prepareAnalysis}
            >
              <Download size={14} /> Prepare applied analysis
            </button>
          }
        />
        <div
          role="status"
          className="rounded-xl border border-cream-300 bg-cream-50 p-4 text-caption"
        >
          <p className="font-medium text-copper-700">
            {cadence === undefined
              ? `Automatic baseline · ${scenarios[0].cadenceMinutes.toFixed(1)} min · ${scenarios[0].cadenceSource}`
              : `Applied declaration · ${cadence} min`}
          </p>
          <p className="text-stone-500 mt-2">
            Repeated missing samples can inflate an inferred interval. Check the
            export or sensor documentation before declaring one.{" "}
            {personal ? "Imported readings" : "Illustrative demo readings"} stay
            unchanged.
          </p>
        </div>
        {exportError && (
          <p role="alert" className="text-caption text-red-700 mt-3">
            {exportError}
          </p>
        )}
        {file && (
          <div
            role="region"
            aria-label="Prepared analysis file"
            aria-live="polite"
            className="rounded-xl border border-cream-300 bg-cream-50 p-4 mt-4 no-print"
          >
            <p className="text-caption font-medium text-copper-700">
              Ready for this applied analysis
            </p>
            <p className="text-caption text-stone-600 mt-2 break-words">
              {source.sourceFile || "Previous upload"} ·{" "}
              {file.count.toLocaleString()} normalized readings
              {" · "}
              {file.cadenceMinutes.toFixed(1)} min {file.cadenceSource}
              {" · "}
              {file.timeZone}
            </p>
            <p className="text-micro text-stone-500 mt-1 break-words">
              Prepared {file.generatedAt} · JSON · {file.bytes.toLocaleString()}{" "}
              bytes
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              <a
                href={file.url}
                download="symphony-cgm-cadence-review.json"
                className={actionClass}
              >
                <Download size={14} /> Download analysis JSON
              </a>
              <button
                className={actionClass}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(file.json);
                    setCopyFeedback({
                      url: file.url,
                      message: "Analysis JSON copied.",
                    });
                  } catch {
                    setCopyFeedback({
                      url: file.url,
                      message:
                        "Copy is unavailable. Open Inspect analysis JSON and select the text to copy it.",
                    });
                  }
                }}
              >
                Copy analysis JSON
              </button>
              <button className={actionClass} onClick={() => setPrepared(null)}>
                Discard prepared file
              </button>
            </div>
            {copyFeedback?.url === file.url && (
              <p role="status" className="text-caption text-stone-600 mt-3">
                {copyFeedback.message}
              </p>
            )}
            <details className="mt-3 text-caption text-stone-600">
              <summary className="cursor-pointer">
                Inspect analysis JSON
              </summary>
              <label className="block mt-3">
                <span className="text-micro">Applied analysis JSON</span>
                <textarea
                  aria-label="Applied analysis JSON"
                  readOnly
                  value={file.json}
                  rows={10}
                  spellCheck={false}
                  wrap="off"
                  className={`${fieldClass} mt-1 font-mono text-micro`}
                />
              </label>
            </details>
            <p className="text-micro text-stone-500 mt-3">
              Includes your glucose readings and source identifiers. Keep this
              file private. Changing the applied cadence or dataset removes this
              prepared link.
            </p>
          </div>
        )}
        <div className="grid sm:grid-cols-[1fr_2fr] gap-4 mt-5 no-print">
          <Field label="Declared cadence (minutes)">
            <input
              type="number"
              min={1}
              max={30}
              step={1}
              className={fieldClass}
              value={form.text}
              onChange={(e) =>
                setDraft({
                  ...form,
                  text: e.target.value,
                  ack: false,
                  error: "",
                })
              }
            />
          </Field>
          <label className="flex items-start gap-2 text-caption text-stone-600 sm:pt-7">
            <input
              type="checkbox"
              className="mt-1"
              checked={form.ack}
              onChange={(e) =>
                setDraft({ ...form, ack: e.target.checked, error: "" })
              }
            />
            I checked the source sampling interval and want to apply it to this
            glucose view.
          </label>
        </div>
        <div className="flex flex-wrap gap-2 mt-4 no-print">
          <button
            className={primaryClass}
            disabled={!form.ack}
            onClick={() => {
              try {
                onApply(validateCadence(Number(form.text)));
                setDraft({ ...form, ack: false, error: "" });
              } catch (e) {
                setDraft({
                  ...form,
                  error: e instanceof Error ? e.message : "Check the cadence.",
                });
              }
            }}
          >
            Apply reviewed cadence
          </button>
          <button
            className={actionClass}
            disabled={cadence === undefined}
            onClick={() => {
              onReset();
              setDraft(null);
            }}
          >
            Use automatic baseline
          </button>
        </div>
        {form.error && (
          <p role="alert" className="text-caption text-red-700 mt-3">
            {form.error}
          </p>
        )}
        <p className="text-micro text-stone-500 mt-4">
          Whole minutes, 1–30. Applies to this view's summary, trace gaps,
          daily/hourly audit and exports. Reload, navigation or dataset
          replacement clears it. Dashboard, default personal reports, sample
          percentiles and meal summaries retain their existing methods.
        </p>
        <div
          role="region"
          aria-label="Scrollable cadence sensitivity comparison"
          tabIndex={0}
          className="overflow-x-auto mt-5"
        >
          <table className="w-full min-w-[640px] text-caption text-left">
            <caption className="text-left text-stone-600 pb-3">
              Cadence sensitivity · scenarios are not sensor recommendations
            </caption>
            <thead>
              <tr>
                {[
                  "Support assumption",
                  "Observed / window (min)",
                  "Coverage",
                  "Mean (mmol/L)",
                  "Observed TIR",
                  "Full-window TIR bounds",
                ].map((h) => (
                  <th key={h} className="font-medium text-stone-500 pb-3 pr-4">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {scenarios.map((row) => (
                <tr key={row.label} className="border-t border-cream-300">
                  <th scope="row" className="font-medium py-3 pr-4">
                    {row.label}
                    <span className="block font-normal text-micro text-stone-500">
                      {row.cadenceMinutes.toFixed(1)} min · {row.cadenceSource}
                    </span>
                  </th>
                  <td className="pr-4 tabular-nums">
                    {row.observedMinutes.toFixed(1)} /{" "}
                    {row.windowMinutes.toFixed(1)}
                  </td>
                  <td className="pr-4">{row.coverage.toFixed(1)}%</td>
                  <td className="pr-4">{row.mean.toFixed(2)}</td>
                  <td className="pr-4">{row.observedTir.toFixed(1)}%</td>
                  <td>
                    {row.bounds.lower.toFixed(1)}–{row.bounds.upper.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-micro text-stone-500 mt-4">
          Each reading supports at most one chosen interval; longer gaps stay
          missing. The final reading contributes one interval, so each scenario
          has a different full window. These bounds describe missing-duration
          sensitivity, not confidence or device wear. Calendar grouping remains
          in the device time zone; selecting a zone is not yet supported.
        </p>
      </Card>
    </section>
  );
}
