"use client";
import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  ComposedChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "./ui/card";
import { actionClass, fieldClass, messageOf } from "./ui/ledger-tools";
import {
  PUBLIC_MEAL_STUDY as study,
  analyzePublicMealStudy,
  studyCurveRows,
  publicStudyReport,
  publicStudyCsv,
} from "@/lib/public-meal-study";
import { downloadFile } from "@/lib/download";
import { toCsv } from "@/lib/tabular";
import styles from "./meal-response-workbench.module.css";
const fmt = (v: number | null | undefined, d = 1) =>
  v == null ? "—" : v.toFixed(d);
export default function PublicMealStudy() {
  const model = useMemo(() => analyzePublicMealStudy(), []);
  const [selectedId, setSelectedId] = useState(""),
    [filter, setFilter] = useState("all"),
    [relative, setRelative] = useState(true),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const visible = model.events.filter(
      (e) =>
        filter === "all" ||
        (filter === "ready" ? e.status === "ready" : e.status !== "ready"),
    ),
    active =
      visible.find((e) => e.meal.id === selectedId) ??
      visible.find((e) => e.status === "ready") ??
      visible[0],
    record = study.events.find((e) => e.id === active?.meal.id),
    incremental = relative && active?.baseline !== null,
    rows = active ? studyCurveRows(active, incremental) : [],
    verified = model.verification.every((v) => v.match);
  async function exportResult(kind: "csv" | "json") {
    setBusy(true);
    setError("");
    try {
      const report = await publicStudyReport(
        active?.meal.id ?? "",
        visible.map((e) => e.meal.id),
      );
      downloadFile(
        `symphony-public-study.${kind}`,
        kind === "json"
          ? JSON.stringify(report, null, 2)
          : toCsv(publicStudyCsv(report.events)),
        kind === "json" ? "application/json" : "text/csv",
      );
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <Card className={styles.hero}>
        <p className="text-micro uppercase tracking-widest text-copper-700">
          Public research record · participant 001 · not your data
        </p>
        <h3 className="font-serif text-[28px] sm:text-[34px] leading-tight mt-2">
          Real records, visible responses.
        </h3>
        <p className="text-caption text-stone-500 mt-3 max-w-2xl">
          Explore a fixed public CGM and food-log record from BIG IDEAs v1.1.3.
          Each eating occasion uses the same response method as your own
          records. These are observed study measurements, separate from
          simulated examples and personal data.
        </p>
        <div className={`${styles.metrics} mt-5`}>
          {[
            [String(study.readings.length), "CGM readings"],
            [String(study.events.length), "logged occasions"],
            [String(model.counts.ready), "response-ready"],
            [String(model.counts.held), "overlapping / held"],
          ].map(([n, label]) => (
            <div
              key={label}
              className="border border-cream-300 rounded-xl bg-white p-4"
            >
              <p className="font-serif text-[28px] text-copper-700">{n}</p>
              <p className="text-micro text-stone-500 mt-1">{label}</p>
            </div>
          ))}
        </div>
        <p className="text-micro text-stone-500 mt-4">
          Contains information from{" "}
          <a
            className="underline text-copper-700"
            href={study.source.url}
            target="_blank"
            rel="noreferrer"
          >
            BIG IDEAs Lab Glycemic Variability and Wearable Device Data
          </a>
          , made available under the{" "}
          <a
            className="underline text-copper-700"
            href={study.source.licenseUrl}
            target="_blank"
            rel="noreferrer"
          >
            ODC Attribution License
          </a>
          . {study.source.authors}
        </p>
      </Card>
      <Card>
        <div className="flex flex-wrap gap-3 justify-between items-end no-print">
          <label className="text-caption text-stone-600">
            Occasions to inspect
            <select
              aria-label="Public study response filter"
              className={fieldClass}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">All logged occasions</option>
              <option value="ready">Response-ready only</option>
              <option value="held">Held outcomes</option>
            </select>
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              className={actionClass}
              disabled={!verified || busy || !active}
              onClick={() => exportResult("csv")}
            >
              Study analysis CSV
            </button>
            <button
              className={actionClass}
              disabled={!verified || busy || !active}
              onClick={() => exportResult("json")}
            >
              {busy ? "Preparing…" : "Reproducible study JSON"}
            </button>
          </div>
        </div>
        {(!verified || error) && (
          <p role="alert" className="mt-3 text-caption text-rose-dark">
            {error ||
              "Independent reference mismatch; exports held for review."}
          </p>
        )}
        <label className="block text-caption text-stone-600 mt-4 no-print">
          Choose a logged occasion
          <select
            aria-label="Public study occasion"
            className={fieldClass}
            value={active?.meal.id ?? ""}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {visible.map((e) => {
              const r = study.events.find((r) => r.id === e.meal.id)!;
              return (
                <option key={r.id} value={r.id}>
                  {r.sourceTime} · {r.name} ·{" "}
                  {e.status === "ready" ? "Ready" : "Held"}
                </option>
              );
            })}
          </select>
        </label>
        {active && record && (
          <section className="mt-5" aria-label="Public study selected response">
            <p className="text-micro uppercase tracking-widest text-copper-700">
              Observed public record · source wall-clock label
            </p>
            <h4 className="font-serif text-[25px] text-stone-800 mt-1 break-words">
              {record.name}
            </h4>
            <p className="text-caption text-stone-500 mt-2">
              {record.sourceTime} ·{" "}
              {active.status === "ready"
                ? "Response ready"
                : "Individual response held"}
            </p>
            <p className="text-micro text-stone-500 mt-2">
              Dates/times are displayed as supplied. Their numerical anchor does
              not establish a true UTC offset.
            </p>
            {active.status !== "ready" && (
              <p className="mt-3 p-3 rounded-xl bg-amber-light text-caption text-stone-600">
                {active.reason} Supported curve: {fmt(active.supportMinutes, 0)}{" "}
                / 120 min.
              </p>
            )}
            <div className={`${styles.metrics} mt-5`}>
              {[
                ["Positive area · 2h", fmt(active.metrics?.iAuc), "mmol·min/L"],
                [
                  "Peak rise",
                  fmt(active.metrics?.peakRise, 2),
                  "mmol/L above own baseline",
                ],
                [
                  "Time to peak",
                  fmt(active.metrics?.timeToPeak, 1),
                  "minutes after logged start",
                ],
                [
                  "Two-hour change",
                  fmt(active.metrics?.delta120, 2),
                  "mmol/L from baseline",
                ],
              ].map(([label, value, unit]) => (
                <div
                  key={label}
                  className="rounded-xl border border-cream-300 bg-cream-50 p-3"
                >
                  <p className="text-micro text-stone-500">{label}</p>
                  <p className="font-serif text-[27px] mt-2">{value}</p>
                  <p className="text-micro text-stone-500 mt-1">{unit}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap gap-3 justify-between items-center">
              <div
                className="inline-flex bg-cream-100 border border-cream-300 rounded-lg p-1 text-micro"
                role="group"
                aria-label="Public study curve scale"
              >
                <button
                  className={`px-3 py-2 rounded-md ${incremental ? "bg-white text-copper-700" : ""}`}
                  aria-pressed={incremental}
                  disabled={active.baseline === null}
                  onClick={() => setRelative(true)}
                >
                  Above own baseline
                </button>
                <button
                  className={`px-3 py-2 rounded-md ${!incremental ? "bg-white text-copper-700" : ""}`}
                  aria-pressed={!incremental}
                  onClick={() => setRelative(false)}
                >
                  Absolute concentration
                </button>
              </div>
              <p className="text-micro text-stone-500">
                {incremental ? "Change from baseline" : "Glucose"} · mmol/L
              </p>
            </div>
            <div
              className={styles.chart}
              role="img"
              aria-label={`Observed study curve for ${record.sourceTime}; ${active.status === "ready" ? `positive area ${fmt(active.metrics?.iAuc)} mmol minutes per litre` : "metrics withheld because logged intakes overlap"}`}
            >
              <ResponsiveContainer>
                <ComposedChart
                  data={rows}
                  margin={{ top: 20, right: 18, left: -15, bottom: 6 }}
                >
                  <CartesianGrid
                    stroke="#E8E0D4"
                    strokeDasharray="3 4"
                    vertical={false}
                  />
                  <ReferenceArea
                    x1={-30}
                    x2={0}
                    fill="#D4CFC7"
                    fillOpacity={0.18}
                  />
                  <XAxis
                    type="number"
                    dataKey="minute"
                    domain={[-30, 120]}
                    ticks={[-30, 0, 30, 60, 90, 120]}
                    tick={{ fontSize: 11, fill: "#716C66" }}
                    tickFormatter={(v) => (v === 0 ? "Intake" : String(v))}
                  />
                  <YAxis
                    width={50}
                    tick={{ fontSize: 11, fill: "#716C66" }}
                    domain={["auto", "auto"]}
                    tickFormatter={(v) => Number(v).toFixed(1)}
                  />
                  <ReferenceLine x={0} stroke="#8A644B" strokeDasharray="4 4" />
                  <ReferenceLine
                    y={incremental ? 0 : (active.baseline ?? undefined)}
                    stroke="#A59A8D"
                    strokeDasharray="4 4"
                  />
                  <Tooltip
                    content={({ active, payload, label }) =>
                      active && payload?.length ? (
                        <div
                          className="rounded-xl border border-cream-300 bg-white p-3 text-micro shadow-card"
                          style={{ maxWidth: 180, whiteSpace: "normal" }}
                        >
                          <p>
                            {Number(label).toFixed(1)} min from logged intake
                          </p>
                          <p className="mt-1 text-copper-700">
                            {fmt(payload[0].value as number, 2)} mmol/L
                          </p>
                        </div>
                      ) : null
                    }
                  />
                  <Line
                    type="linear"
                    dataKey="value"
                    stroke="#8A644B"
                    strokeWidth={2.4}
                    connectNulls={false}
                    isAnimationActive={false}
                    dot={(p: any) =>
                      p.payload?.observed && p.value !== null ? (
                        <circle
                          key={p.index}
                          cx={p.cx}
                          cy={p.cy}
                          r={2}
                          fill="#8A644B"
                        />
                      ) : (
                        <g key={p.index} />
                      )
                    }
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <p className="text-micro text-stone-500">
              Dots are observed samples; short intervals use bounded linear
              reconstruction. Pre-meal median {fmt(active.baseline, 2)} mmol/L ·{" "}
              {active.baselineCount} samples · {fmt(active.coverage, 0)}%
              supported 2-hour curve.
            </p>
            <details className="mt-5 rounded-xl border border-cream-300 p-4 text-caption text-stone-600">
              <summary className="cursor-pointer text-copper-700">
                Inspect original food-log fields
              </summary>
              <p className="text-micro text-stone-500 mt-3">
                Values are preserved as supplied, not rescaled by portion or
                asserted to be complete meal totals. Nutrition field units are
                not normalized here. Missing values remain unknown. Only rows
                with the exact same logged start are grouped; recipe identity is
                not inferred.
              </p>
              <ul className="space-y-3 mt-3">
                {record.foods.map((f) => (
                  <li
                    key={f.sourceRow}
                    className="border-t border-cream-300 pt-3"
                  >
                    <p className="font-medium">{f.name}</p>
                    <p className="text-micro text-stone-500">
                      Recorded amount {f.amount || "unknown"}{" "}
                      {f.unit || "(unit not supplied)"} · source row{" "}
                      {f.sourceRow}
                    </p>
                    <p className="text-micro mt-1">
                      Source fields — total_carb: {fmt(f.carbs)} · protein:{" "}
                      {fmt(f.protein)}· total_fat: {fmt(f.fat)} · dietary_fiber:{" "}
                      {fmt(f.fiber)} · calorie: {fmt(f.kcal)}
                    </p>
                  </li>
                ))}
              </ul>
            </details>
          </section>
        )}
      </Card>
      <Card>
        <h3 className="font-serif text-title">What this record can tell you</h3>
        <p className="text-caption text-stone-500 mt-3">
          These curves describe measured interstitial glucose around logged
          intake. Other food, exercise, sleep, sensor error and logging accuracy
          can influence the pattern. A lower curve is not evidence that a food
          caused an improvement. No diagnosis, personalized diet advice or
          predictive model is produced.
        </p>
        <details className="mt-4 text-micro text-stone-500">
          <summary className="cursor-pointer text-copper-700">
            Method, independent checks & source files
          </summary>
          <p className="mt-3">
            {model.verification.filter((v) => v.match).length}/
            {model.verification.length} event outcomes agree with an independent
            Python/Fractions calculation: eligibility, baseline, supported
            duration and all eight numerical outputs for eligible events. One
            fixed participant, not a clinical cohort validation. The shared
            method retains all support/intake gates and uses no food portion
            conversion.
          </p>
          <p className="mt-3">{study.clockConvention}</p>
          <p className="mt-3">
            {study.conversion} Source metadata and alert rows are excluded;
            person/device header fields are not bundled.
          </p>
          <ul className="space-y-2 mt-3">
            {study.source.files.map((f) => (
              <li key={f.url} className="break-all">
                <a
                  href={f.url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline text-copper-700"
                >
                  {f.url.split("/").at(-1)}
                </a>{" "}
                · SHA-256 {f.sha256}
              </li>
            ))}
          </ul>
        </details>
      </Card>
    </div>
  );
}
