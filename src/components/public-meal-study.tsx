"use client";
import { useMemo, useState, useEffect } from "react";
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
  analyzePublicMealStudy,
  studyCurveRows,
  publicStudyReport,
  publicStudyCsv,
  type PublicStudyData,
  type PublicStudyReference,
} from "@/lib/public-meal-study-core";
import {
  PUBLIC_STUDY_CATALOG as catalog,
  loadPublicStudyParticipant,
  type PublicStudyPacket,
} from "@/lib/public-meal-cohort";
import { downloadFile } from "@/lib/download";
import { toCsv } from "@/lib/tabular";
import styles from "./meal-response-workbench.module.css";
import MealResponseInsights from "./meal-response-insights";
const fmt = (v: number | null | undefined, d = 1) =>
  v == null ? "—" : v.toFixed(d);
function StudyRecord({
  study,
  reference,
}: {
  study: PublicStudyData;
  reference: PublicStudyReference;
}) {
  const model = useMemo(
    () => analyzePublicMealStudy(study, reference),
    [study, reference],
  );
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
    hasCurve = rows.some((row) => row.value !== null),
    verified =
      model.referenceComplete && model.verification.every((v) => v.match);
  async function exportResult(kind: "csv" | "json") {
    setBusy(true);
    setError("");
    try {
      const report = await publicStudyReport(
        active?.meal.id ?? "",
        visible.map((e) => e.meal.id),
        study,
        reference,
      );
      downloadFile(
        `symphony-public-study-${study.source.participant}.${kind}`,
        kind === "json"
          ? JSON.stringify(report, null, 2)
          : toCsv(publicStudyCsv(report.events, report.input)),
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
          Selected public record · participant {study.source.participant} · not
          your data
        </p>
        <div className={`${styles.metrics} mt-5`}>
          {[
            [String(study.readings.length), "CGM readings"],
            [String(study.events.length), "logged occasions"],
            [String(model.counts.ready), "response-ready"],
            [String(model.counts.held), "held by analysis rules"],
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
        {!active && (
          <div
            className="mt-5 rounded-xl border border-cream-300 bg-cream-50 p-5"
            role="status"
          >
            <h4 className="font-serif text-title">
              No occasions match this filter
            </h4>
            <p className="text-caption text-stone-500 mt-2">
              Participant {study.source.participant} has {model.counts.ready}{" "}
              response-ready and {model.counts.held} held occasions. Held
              measurements stay available with their reasons; missing metrics
              are not zero.
            </p>
            <button
              className={`${actionClass} mt-3`}
              onClick={() => setFilter("all")}
            >
              Show all occasions
            </button>
          </div>
        )}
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
            {hasCurve ? (
              <div
                className={styles.chart}
                role="img"
                aria-label={`Observed study curve for ${record.sourceTime}; ${active.status === "ready" ? `positive area ${fmt(active.metrics?.iAuc)} mmol minutes per litre` : "metrics withheld by analysis rules"}`}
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
                    <ReferenceLine
                      x={0}
                      stroke="#8A644B"
                      strokeDasharray="4 4"
                    />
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
            ) : (
              <div
                className={`${styles.chart} flex items-center justify-center rounded-xl border border-dashed border-cream-300 bg-cream-50 p-6`}
                role="status"
              >
                <div className="max-w-md text-center">
                  <p className="font-serif text-title">
                    No supported CGM samples around this logged start
                  </p>
                  <p className="mt-3 text-caption text-stone-500">
                    Source dates and times have not been shifted to create a
                    match. Choose another occasion to inspect its recorded
                    support.
                  </p>
                </div>
              </div>
            )}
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
                    {f.timingBasis && f.timingBasis !== "time_begin" && (
                      <p className="text-micro text-copper-700 mt-1">
                        Timing uses the supplied date + time because time_begin
                        is blank: {f.sourceDate} {f.sourceTimeField}. No intake
                        time is interpolated.
                      </p>
                    )}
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
      {active && record && (
        <MealResponseInsights
          analysis={model}
          event={active}
          mealName={record.name}
          clockNote="Public source-clock axis only: the Z suffix below is an arithmetic anchor, not a verified UTC offset. No nutrition or true meal time is inferred."
        />
      )}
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
            duration and all eight numerical outputs for eligible events.
            Selected-participant numerical checks, not a clinical cohort
            validation. The shared method retains all support/intake gates and
            uses no food portion conversion.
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
export default function PublicMealStudy() {
  const [participant, setParticipant] = useState("001"),
    [packet, setPacket] = useState<PublicStudyPacket | null>(null),
    [loadError, setLoadError] = useState<{
      id: string;
      message: string;
    } | null>(null),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setPacket(null);
    setLoadError(null);
    loadPublicStudyParticipant(participant)
      .then((value) => {
        if (current) setPacket(value);
      })
      .catch((e) => {
        if (current) setLoadError({ id: participant, message: messageOf(e) });
      });
    return () => {
      current = false;
    };
  }, [participant, attempt]);
  const owner =
    packet?.status === "available"
      ? packet.study.source.participant
      : packet?.source.participant;
  const selectedPacket = owner === participant ? packet : null,
    selectedError = loadError?.id === participant ? loadError.message : "";
  return (
    <div className="space-y-5">
      <Card className={styles.hero}>
        <p className="text-micro uppercase tracking-widest text-copper-700">
          Public study browser · BIG IDEAs 1.1.3
        </p>
        <h3 className="font-serif text-[28px] sm:text-[32px] leading-tight mt-2">
          Explore the study, one record at a time.
        </h3>
        <p className="text-caption text-stone-500 mt-3">
          {catalog.totals.sourceRecords} source records ·{" "}
          {catalog.totals.assessableRecords} with assessable food logs ·{" "}
          {catalog.totals.assessableOccasions} timed occasions ·{" "}
          {catalog.totals.unassessedRecords} source unassessed. Counts describe
          data availability, not participant health or a food ranking.
        </p>
        <label className="block text-caption text-stone-600 mt-4">
          Choose a public participant
          <select
            aria-label="Public study participant"
            className={fieldClass}
            value={participant}
            onChange={(e) => setParticipant(e.target.value)}
          >
            {catalog.records.map((r) => (
              <option key={r.participant} value={r.participant}>
                Participant {r.participant} ·{" "}
                {r.status === "available"
                  ? `${r.ready} ready / ${r.held} held`
                  : "Unassessed source format"}
              </option>
            ))}
          </select>
        </label>
        <details className="mt-4 text-micro text-stone-500">
          <summary className="cursor-pointer text-copper-700">
            Browse source coverage
          </summary>
          <div
            className="overflow-x-auto mt-3"
            tabIndex={0}
            role="region"
            aria-label="Public study source coverage"
          >
            <table className="w-full text-left">
              <thead>
                <tr>
                  {[
                    "Record",
                    "CGM readings",
                    "Food rows",
                    "Timed occasions",
                    "Ready",
                    "Held",
                  ].map((h) => (
                    <th key={h} className="p-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {catalog.records.map((r) => (
                  <tr key={r.participant} className="border-t border-cream-300">
                    <td className="p-2">
                      <button
                        className="text-copper-700 underline"
                        aria-label={`Open public participant ${r.participant}`}
                        onClick={() => setParticipant(r.participant)}
                      >
                        {r.participant}
                      </button>
                      {r.status !== "available" && (
                        <span className="block">Unassessed</span>
                      )}
                    </td>
                    <td className="p-2">{r.readings}</td>
                    <td className="p-2">{r.foodRows}</td>
                    <td className="p-2">{r.occasions ?? "—"}</td>
                    <td className="p-2">{r.ready ?? "—"}</td>
                    <td className="p-2">{r.held ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2">
            No curves, intakes or areas are pooled across participants. Records
            load on selection; exports contain only the selected participant;
            003 remains visible without guessed field mappings.
          </p>
        </details>
      </Card>
      {selectedError ? (
        <Card>
          <p role="alert" className="text-caption text-rose-dark">
            Could not load participant {participant}: {selectedError}
          </p>
          <button
            className={`${actionClass} mt-3`}
            onClick={() => setAttempt((n) => n + 1)}
          >
            Retry selected record
          </button>
        </Card>
      ) : !selectedPacket ? (
        <Card>
          <p role="status" className="text-caption text-stone-500">
            Loading public participant {participant}…
          </p>
        </Card>
      ) : selectedPacket.status === "unassessed" ? (
        <Card>
          <p className="text-micro uppercase tracking-widest text-copper-700">
            Public participant {participant} · source unassessed
          </p>
          <h4 className="font-serif text-[25px] mt-2">
            This food log needs a verified field map
          </h4>
          <p className="text-caption text-stone-600 mt-3">
            {selectedPacket.reason} No response metrics or exports are assigned
            to this record.
          </p>
          <p className="text-micro text-stone-500 mt-3">
            The source is retained in the catalog rather than excluded from the
            denominator. Contains information from BIG IDEAs v1.1.3 under{" "}
            <a
              className="underline"
              href={selectedPacket.source.licenseUrl}
              target="_blank"
              rel="noreferrer"
            >
              ODC-By 1.0
            </a>
            .
          </p>
          <ul className="mt-3 text-caption text-copper-700 space-y-2">
            {selectedPacket.source.files.map((f) => (
              <li key={f.url}>
                <a
                  className="underline"
                  href={f.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Inspect source {f.url.split("/").at(-1)}
                </a>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <StudyRecord
          key={participant}
          study={selectedPacket.study}
          reference={selectedPacket.reference}
        />
      )}
    </div>
  );
}
