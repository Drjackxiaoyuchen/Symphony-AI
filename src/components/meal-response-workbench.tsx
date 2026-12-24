"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Activity,
  ArrowUpRight,
  Download,
  FileText,
  Utensils,
  Search,
  CheckCircle2,
  Clock3,
  SlidersHorizontal,
  FlaskConical,
} from "lucide-react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/ui/card";
import {
  actionClass,
  primaryClass,
  fieldClass,
  messageOf,
} from "@/components/ui/ledger-tools";
import { KEYS } from "@/lib/user-data";
import { useLocalData } from "@/lib/use-local-data";
import { useLedger } from "@/lib/use-ledger";
import { mealSchema, workoutSchema, type Meal } from "@/lib/personal-ledgers";
import type { CgmStored } from "@/lib/cgm";
import { glucoseDisplay } from "@/lib/glucose-view";
import { createZonedClock } from "@/lib/zoned-calendar";
import {
  analyzeMealResponses,
  responseGroups,
  responseChartRows,
  mealPairChartRows,
  mealPairComparison,
  prepareMealResponseReport,
  MEAL_RESPONSE_METHOD,
  MEAL_RESPONSE_LIMITS,
  type MealResponse,
  type ResponseGroup,
} from "@/lib/meal-response";
import { mealResponseExample } from "@/data/meal-response-example";
import { downloadFile } from "@/lib/download";
import { toCsv } from "@/lib/tabular";
import GlucoseDetails from "./glucose-details";
import FoodResponseAtlas from "./food-response-atlas";
import MealResponseInsights from "./meal-response-insights";
import MealActivityPanel from "./meal-activity-panel";
import {
  mealActivityContexts,
  activityShadingRanges,
  type MealActivityInput,
  type MealActivityContext,
} from "@/lib/meal-activity";
import { mealActivityExample } from "@/data/meal-activity-example";
import {
  mealResponseHtml,
  mealResponseReportCsvRows,
  mealTimingReportCsvRows,
  mealActivityReportCsvRows,
} from "@/lib/meal-response-report";
import styles from "./meal-response-workbench.module.css";
const PublicMealStudy = dynamic(() => import("./public-meal-study"), {
  loading: () => (
    <Card>
      <p role="status">Loading public study record…</p>
    </Card>
  ),
});
const EXAMPLE = mealResponseExample(),
  ACTIVITY_EXAMPLE = mealActivityExample(EXAMPLE.meals),
  EMPTY_MEALS: Meal[] = [],
  EMPTY_CGM: CgmStored = {
    uploadedAt: "",
    sourceFile: "No saved CGM",
    count: 0,
    unit: "mmol/L",
    readings: [],
  };
const number = (v: number | null | undefined, d = 1) =>
  v == null ? "—" : v.toFixed(d);
const signed = (v: number | null | undefined) =>
  v == null ? "—" : (v > 0 ? "+" : "") + v.toFixed(2);
const statusLabel = (e: MealResponse) =>
  ({
    ready: "Response ready",
    overlap: "Overlapping intake",
    baseline: "Baseline incomplete",
    incomplete: "Curve incomplete",
    planned: "Planned",
  })[e.status];
function Metric({
  label,
  value,
  unit,
  help,
}: {
  label: string;
  value: string;
  unit: string;
  help?: string;
}) {
  return (
    <div className="rounded-xl border border-cream-300 bg-cream-50 p-3 min-w-0">
      <p className="text-micro text-stone-500">{label}</p>
      <p className="font-serif text-[25px] text-stone-800 leading-tight mt-2">
        {value}
      </p>
      <p className="text-micro text-stone-500 mt-1">{unit}</p>
      {help && <p className="text-micro text-stone-500 mt-1">{help}</p>}
    </div>
  );
}
function ResponseCurve({
  event,
  peers,
  incremental,
  overlay,
  reference,
  activity,
}: {
  event: MealResponse;
  peers: MealResponse[];
  incremental: boolean;
  overlay: boolean;
  reference?: MealResponse;
  activity?: MealActivityContext;
}) {
  const rows = useMemo(
    () =>
      reference
        ? mealPairChartRows(event, reference, incremental)
        : responseChartRows(event, overlay ? peers : [], incremental),
    [event, peers, incremental, overlay, reference],
  );
  if (!rows.some((row) => row.value !== null))
    return (
      <div
        className={`${styles.chart} flex items-center justify-center rounded-xl bg-cream-50 border border-dashed border-cream-300`}
      >
        <p className="max-w-xs p-6 text-center text-caption text-stone-500">
          No supported CGM curve for this meal. Import the matching glucose
          window to inspect a response.
        </p>
      </div>
    );
  return (
    <div
      className={styles.chart}
      role="img"
      aria-label={`Glucose response for ${event.meal.name}; ${reference ? "solid selected and dashed reference occasion; each relative curve subtracts its own baseline; " : ""}time is minutes relative to meal. ${event.metrics ? `Positive incremental area ${event.metrics.iAuc.toFixed(1)} mmol minutes per litre. Peak rise ${event.metrics.peakRise.toFixed(2)} mmol per litre at ${event.metrics.timeToPeak.toFixed(0)} minutes.` : "Incomplete or overlapping data; response metrics withheld."}`}
    >
      <ResponsiveContainer>
        <ComposedChart
          data={rows}
          margin={{ top: 18, right: 18, left: -16, bottom: 5 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="#E8E0D4"
            strokeDasharray="3 4"
          />
          <ReferenceArea x1={-30} x2={0} fill="#D4CFC7" fillOpacity={0.15} />
          {activityShadingRanges(activity).map(([a, b], i) => (
            <ReferenceArea
              key={i}
              x1={a}
              x2={b}
              fill="#6A8061"
              fillOpacity={0.12}
            />
          ))}
          <XAxis
            dataKey="minute"
            type="number"
            domain={[-30, 120]}
            ticks={[-30, 0, 30, 60, 90, 120]}
            tick={{ fontSize: 11, fill: "#716C66" }}
            tickFormatter={(v) => (v === 0 ? "Meal" : `${v}`)}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "#716C66" }}
            width={50}
            domain={["auto", "auto"]}
            tickFormatter={(v) => number(v, 1)}
          />
          <ReferenceLine x={0} stroke="#8A644B" strokeDasharray="4 4" />
          {(incremental || event.baseline !== null) && (
            <ReferenceLine
              y={incremental ? 0 : event.baseline!}
              stroke="#A59A8D"
              strokeDasharray="4 4"
            />
          )}
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload;
              return (
                <div className="rounded-xl border border-cream-300 bg-white p-3 text-micro shadow-card max-w-[220px]">
                  <p className="font-medium">
                    {Number(label) < 0
                      ? `${Math.abs(Number(label)).toFixed(0)} min before meal`
                      : `${Number(label).toFixed(0)} min after meal`}
                  </p>
                  <p className="mt-1 text-copper-700">
                    Selected: {number(p.value, 2)} mmol/L
                  </p>
                  {reference && (
                    <p className="text-slate">
                      Reference: {number(p.reference, 2)} mmol/L
                    </p>
                  )}
                  {p.median !== null && (
                    <p>Repeat median: {number(p.median, 2)} mmol/L</p>
                  )}
                  <p className="text-stone-500 mt-1">
                    {p.observed
                      ? "Sample time"
                      : "Short-interval linear reconstruction"}
                  </p>
                </div>
              );
            }}
          />
          <Area
            type="linear"
            dataKey="band"
            stroke="none"
            fill="#7B8FA4"
            fillOpacity={0.16}
            connectNulls={false}
            isAnimationActive={false}
          />
          <Line
            type="linear"
            dataKey="median"
            stroke="#7B8FA4"
            strokeWidth={1.5}
            strokeDasharray="5 4"
            dot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
          <Line
            type="linear"
            dataKey="reference"
            name="Reference occasion"
            stroke="#7B8FA4"
            strokeWidth={2.5}
            strokeDasharray="7 4"
            dot={(props: any) =>
              props.payload?.referenceObserved && props.value !== null ? (
                <circle
                  key={props.index}
                  cx={props.cx}
                  cy={props.cy}
                  r={2.1}
                  fill="#7B8FA4"
                />
              ) : (
                <g key={props.index} />
              )
            }
            connectNulls={false}
            isAnimationActive={false}
          />
          <Line
            type="linear"
            dataKey="value"
            name="Selected meal"
            stroke="#8A644B"
            strokeWidth={2.8}
            connectNulls={false}
            isAnimationActive={false}
            dot={(props: any) =>
              props.payload?.observed && props.value !== null ? (
                <circle
                  key={props.index}
                  cx={props.cx}
                  cy={props.cy}
                  r={2.1}
                  fill="#8A644B"
                  stroke="white"
                  strokeWidth={0.5}
                />
              ) : (
                <g key={props.index} />
              )
            }
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
function PairSummary({
  pair,
  selected,
  reference,
  zone,
}: {
  pair: NonNullable<ReturnType<typeof mealPairComparison>>;
  selected: MealResponse;
  reference: MealResponse;
  zone: string;
}) {
  const clock = glucoseDisplay(zone);
  return (
    <section
      className="mt-4 rounded-xl border border-cream-300 bg-cream-50 p-4"
      aria-label="Two occasion comparison"
    >
      <p className="text-micro uppercase tracking-widest text-copper-700">
        Same recipe · two occasions
      </p>
      <h4 className="font-serif text-title mt-1">
        Two responses, side by side
      </h4>
      <div className="flex flex-wrap gap-x-5 gap-y-2 mt-3 text-micro">
        <span className="text-copper-700">
          Solid · selected {clock.day(selected.meal.at)}{" "}
          {clock.time(selected.meal.at)}
        </span>
        <span className="text-slate">
          Dashed · reference {clock.day(reference.meal.at)}{" "}
          {clock.time(reference.meal.at)}
        </span>
      </div>
      <p className="font-serif text-[28px] text-copper-700 mt-4">
        {signed(pair.quantities.find((q) => q.key === "iAuc")!.difference)}
        <span className="font-sans text-micro text-stone-500 ml-2">
          mmol·min/L · area difference
        </span>
      </p>
      <div
        className="overflow-x-auto mt-3"
        tabIndex={0}
        role="region"
        aria-label="Occasion difference table"
      >
        <table className="w-full text-micro text-left">
          <thead>
            <tr>
              {["Quantity", "Selected", "Reference", "Difference"].map((v) => (
                <th key={v} className="p-2 font-medium text-stone-500">
                  {v}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pair.quantities.map((q) => (
              <tr key={q.key} className="border-t border-cream-300">
                <th className="p-2 font-medium">
                  {q.label}
                  <span className="block text-stone-500 font-normal">
                    {q.unit}
                  </span>
                </th>
                <td className="p-2">
                  {number(q.selected, q.unit === "min" ? 0 : 2)}
                </td>
                <td className="p-2">
                  {number(q.reference, q.unit === "min" ? 0 : 2)}
                </td>
                <td className="p-2 font-medium text-copper-700">
                  {signed(q.difference)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-micro text-stone-500 mt-3">
        Difference = selected minus reference. Relative curves remove each
        occasion’s own pre-meal median. Two occasions do not establish a stable
        response, improvement or food effect.
      </p>
    </section>
  );
}
function RepeatCards({
  groups,
  onSelect,
}: {
  groups: ResponseGroup[];
  onSelect?: (g: ResponseGroup) => void;
}) {
  const maximum = Math.max(1, ...groups.map((g) => g.max));
  return (
    <div className={styles.comparisons}>
      {groups.map((g) => (
        <article
          key={g.key}
          className="rounded-xl border border-cream-300 p-4 bg-cream-50 min-w-0"
        >
          <div className="flex justify-between items-start gap-2">
            <h4 className="font-medium text-caption text-stone-700">
              {g.name}
            </h4>
            <span className="text-micro text-stone-500 whitespace-nowrap">
              n = {g.n}
            </span>
          </div>
          <p className="text-micro text-stone-500 mt-1">
            {g.days} recorded {g.days === 1 ? "day" : "days"} ·{" "}
            {number(g.carbs, 0)} g declared carbs
          </p>
          <p className="font-serif text-[30px] mt-4 text-copper-700">
            {number(g.median, 0)}{" "}
            <span className="font-sans text-micro text-stone-500">
              mmol·min/L
            </span>
          </p>
          <div className="h-7 relative mt-2" aria-hidden="true">
            <div className="absolute top-3 h-px bg-cream-300 w-full" />
            <div
              className="absolute top-3 h-0.5 bg-copper/40"
              style={{
                left: `${(100 * g.min) / maximum}%`,
                width: `${(100 * (g.max - g.min)) / maximum}%`,
              }}
            />
            {g.rows.map((e) => (
              <span
                key={e.meal.id}
                className="absolute top-2 h-2 w-2 rounded-full border border-white bg-copper/60 -translate-x-1/2"
                style={{ left: `${(100 * e.metrics!.iAuc) / maximum}%` }}
              />
            ))}
            <span
              className="absolute top-1.5 h-3 w-1 bg-copper -translate-x-1/2"
              style={{ left: `${(100 * g.median) / maximum}%` }}
            />
          </div>
          <p className="text-micro text-stone-500">
            {g.n >= 2
              ? `Observed range ${number(g.min, 0)}–${number(g.max, 0)}`
              : "One response; repeat spread unavailable"}
          </p>
          {onSelect && (
            <button
              className="mt-4 text-caption text-copper-700 font-medium inline-flex items-center gap-1"
              onClick={() => onSelect(g)}
              aria-label={`Review repeats: ${g.name}, ${number(g.carbs, 0)} grams carbs`}
            >
              Review repeats <ArrowUpRight size={13} />
            </button>
          )}
        </article>
      ))}
    </div>
  );
}
function SourceMethod({
  source,
  model,
  origin,
  zoneText,
  setZoneText,
  applyZone,
  resetZone,
  zone,
  pending,
  error,
}: {
  source: CgmStored;
  model: ReturnType<typeof analyzeMealResponses>;
  origin: string;
  zoneText: string;
  setZoneText: (v: string) => void;
  applyZone: () => void;
  resetZone: () => void;
  zone: string;
  pending: boolean;
  error: string;
}) {
  return (
    <Card className="no-print">
      <details>
        <summary className="cursor-pointer flex items-center gap-2 text-caption font-medium text-stone-600">
          <SlidersHorizontal size={16} /> Method, source & display settings
        </summary>
        <div className="mt-5 space-y-4 text-caption text-stone-600">
          <p>
            <strong>What is measured:</strong> positive area above the pre-meal
            median over 0–120 min, plus peak rise and earliest time to peak.
            Segments crossing baseline use their exact positive triangle. This
            is not a glycaemic index or a food-effect estimate.
          </p>
          <p>
            Baseline: observed −30 to &lt;0 min; ≥2 samples spanning ≥10 min,
            latest within 15 min. Complete endpoint support and no CGM gap
            &gt;15 min are required. Another intake within ±2 hours (or the
            endpoint interpolation support) withholds individual-meal metrics.
            These are declared analytical gates, not clinical cutoffs.
          </p>
          <p>
            Repeat matches require the same normalized meal name, food labels,
            portions, portion basis and nutrient values. The spread is
            descriptive; no confidence interval or prediction is reported.
          </p>
          <div className="rounded-xl bg-cream-100 border border-cream-300 p-4 text-micro break-words">
            <p>
              {source.sourceFile || "Saved CGM"} ·{" "}
              {model.readings.length.toLocaleString()} normalized readings ·{" "}
              {model.meals.length} saved meals · {origin}
            </p>
            <p className="mt-1">
              Input: {model.inputAudit.invalidReadings} invalid rows omitted ·{" "}
              {model.inputAudit.duplicateRows} duplicate rows ·{" "}
              {model.inputAudit.conflictingDuplicates} conflicting duplicates
              (blocks response metrics).
            </p>
            <p className="mt-1">
              Method: {MEAL_RESPONSE_METHOD} · stored CGM values are normalized
              to mmol/L.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="block text-micro flex-1 min-w-0">
              Display timezone
              <input
                className={fieldClass}
                value={zoneText}
                placeholder="Device default, e.g. Asia/Shanghai"
                onChange={(e) => setZoneText(e.target.value)}
                aria-describedby="response-zone-help"
              />
            </label>
            <button className={actionClass} onClick={applyZone}>
              Apply timezone
            </button>
            <button className={actionClass} onClick={resetZone}>
              Device default
            </button>
          </div>
          <p id="response-zone-help" className="text-micro">
            Applied: {zone}. Dates and labels follow this zone; elapsed response
            times stay absolute.{" "}
            {pending ? "Edit pending; apply or reset to export." : ""}
          </p>
          {error && (
            <p role="alert" className="text-rose-dark">
              {error}
            </p>
          )}
          <p className="text-micro">
            Sources:{" "}
            <a
              className="underline"
              href="https://doi.org/10.1079/NRR2005100"
              target="_blank"
              rel="noreferrer"
            >
              Brouns et al., area methodology
            </a>{" "}
            ·{" "}
            <a
              className="underline"
              href="https://github.com/irinagain/iglu/tree/f4151a786cbd2ad67e06bee21e7177301a87dc11"
              target="_blank"
              rel="noreferrer"
            >
              iglu, declared interpolation and distributions
            </a>{" "}
            ·{" "}
            <a
              className="underline"
              href="https://arxiv.org/abs/2604.13141v1"
              target="_blank"
              rel="noreferrer"
            >
              Tozzi preprint, baseline sensitivity
            </a>
            . Our sampling gates, baseline window and estimands differ; no
            published biological finding is claimed as reproduced.
          </p>
        </div>
      </details>
    </Card>
  );
}
export default function MealResponseWorkbench() {
  const uploaded = useLocalData<CgmStored>(KEYS.cgm),
    ledger = useLedger(KEYS.meals, "meals", mealSchema),
    activityLedger = useLedger(KEYS.workouts, "workouts", workoutSchema);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [modeChoice, setModeChoice] = useState<
      "personal" | "example" | "study" | null
    >(null),
    [view, setView] = useState<"atlas" | "responses" | "daily" | "report">(
      "atlas",
    ),
    [selectedId, setSelectedId] = useState(""),
    [referenceId, setReferenceId] = useState(""),
    [search, setSearch] = useState(""),
    [date, setDate] = useState("all"),
    [status, setStatus] = useState("eaten"),
    [activityFilter, setActivityFilter] = useState("all"),
    [incremental, setIncremental] = useState(true),
    [overlay, setOverlay] = useState(true),
    [zoneText, setZoneText] = useState(""),
    [appliedZone, setAppliedZone] = useState<string | undefined>(),
    [zoneError, setZoneError] = useState(""),
    [busy, setBusy] = useState(false),
    [exportError, setExportError] = useState("");
  const hasCgm =
      Array.isArray(uploaded?.readings) && uploaded.readings.length > 0,
    hasMeals = (ledger.stored?.entries.length || 0) > 0;
  const mode = modeChoice ?? (hasCgm || hasMeals ? "personal" : "example"),
    studyMode = mode === "study",
    example = mode === "example",
    source = example ? EXAMPLE.cgm : hasCgm ? uploaded! : EMPTY_CGM,
    meals = example
      ? EXAMPLE.meals
      : ledger.error
        ? EMPTY_MEALS
        : (ledger.stored?.entries ?? EMPTY_MEALS);
  const analyzed = useMemo(() => {
    try {
      return { model: analyzeMealResponses(source.readings, meals), error: "" };
    } catch (e) {
      return { model: null, error: messageOf(e) };
    }
  }, [source, meals]);
  const zone = appliedZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    clock = useMemo(() => glucoseDisplay(zone), [zone]);
  const events = analyzed.model?.events ?? [],
    dates = [...new Set(events.map((e) => clock.day(e.meal.at)))]
      .sort()
      .reverse();
  const activityInput = useMemo<MealActivityInput>(
    () =>
      example
        ? ACTIVITY_EXAMPLE
        : {
            state: activityLedger.error
              ? "unavailable"
              : activityLedger.stored
                ? "recorded"
                : "not-recorded",
            updatedAt: activityLedger.error
              ? null
              : (activityLedger.stored?.updatedAt ?? null),
            workouts: activityLedger.error
              ? []
              : (activityLedger.stored?.entries ?? []),
            ...(activityLedger.error ? { reason: activityLedger.error } : {}),
          },
    [example, activityLedger.error, activityLedger.stored],
  );
  const activityModel = useMemo(() => {
    try {
      return {
        input: activityInput,
        contexts: mealActivityContexts(
          events.map((e) => e.meal),
          activityInput,
        ),
      };
    } catch (e) {
      const input: MealActivityInput = {
        state: "unavailable",
        updatedAt: null,
        workouts: [],
        reason: messageOf(e),
      };
      return {
        input,
        contexts: mealActivityContexts(
          events.map((e) => e.meal),
          input,
        ),
      };
    }
  }, [analyzed.model, activityInput]);
  const activityById = useMemo(
    () => new Map(activityModel.contexts.map((c) => [c.mealId, c])),
    [activityModel],
  );
  const visible = useMemo(
    () =>
      events
        .filter(
          (e) =>
            (date === "all" || clock.day(e.meal.at) === date) &&
            (activityFilter === "all" ||
              (activityFilter === "post"
                ? (activityById.get(e.meal.id)?.postMealMinutes ?? 0) > 0
                : activityFilter === "no-post"
                  ? activityById.get(e.meal.id)?.postMealMinutes === 0
                  : activityById.get(e.meal.id)?.postMealMinutes === null)) &&
            `${e.meal.name} ${e.meal.foods.map((f) => f.name).join(" ")}`
              .toLowerCase()
              .includes(search.toLowerCase()) &&
            (status === "eaten"
              ? e.meal.status === "eaten"
              : status === "ready"
                ? e.status === "ready"
                : status === "held"
                  ? e.meal.status === "eaten" && e.status !== "ready"
                  : e.status === "planned"),
        )
        .sort(
          (a, b) =>
            Date.parse(b.meal.at) - Date.parse(a.meal.at) ||
            a.meal.id.localeCompare(b.meal.id),
        ),
    [events, date, search, status, clock, activityFilter, activityById],
  );
  const groups = useMemo(() => responseGroups(visible, zone), [visible, zone]);
  const active =
      visible.find((e) => e.meal.id === selectedId) ??
      (example
        ? visible.find(
            (e) => e.status === "ready" && e.meal.name === "Oat & berry bowl",
          )
        : undefined) ??
      visible.find((e) => e.status === "ready") ??
      visible[0],
    activeGroup = groups.find((g) => g.key === active?.recipeKey),
    peers = activeGroup?.rows ?? (EMPTY_MEALS as unknown as MealResponse[]);
  const pair = mealPairComparison(
      visible,
      active?.meal.id ?? null,
      referenceId,
    ),
    reference = pair
      ? visible.find((e) => e.meal.id === pair.referenceId)
      : undefined,
    referenceChoices = peers.filter((e) => e.meal.id !== active?.meal.id);
  const readyEvents = visible.filter((e) => e.status === "ready"),
    medianAreas = readyEvents.map((e) => e.metrics!.iAuc).sort((a, b) => a - b),
    typical = medianAreas.length
      ? (medianAreas[Math.floor((medianAreas.length - 1) / 2)] +
          medianAreas[Math.ceil((medianAreas.length - 1) / 2)]) /
        2
      : null;
  const pending = zoneText.trim() !== (appliedZone ?? ""),
    origin = example ? "demonstration" : "personal-import";
  function changeMode(next: "personal" | "example" | "study") {
    setModeChoice(next);
    setSelectedId("");
    setReferenceId("");
    setDate("all");
    setSearch("");
    setStatus("eaten");
    setActivityFilter("all");
    setView("atlas");
    setExportError("");
  }
  function selectAtlasMeal(id: string) {
    setSelectedId(id);
    if (window.matchMedia("(max-width: 1100px)").matches)
      requestAnimationFrame(() =>
        document
          .getElementById("food-selected-response")
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
  }
  function applyZone() {
    try {
      const text = zoneText.trim();
      if (text) createZonedClock(text);
      setAppliedZone(text || undefined);
      setDate("all");
      setZoneError("");
    } catch (e) {
      setZoneError(messageOf(e));
    }
  }
  async function exportReport(
    kind: "json" | "html" | "csv" | "timing" | "activity",
  ) {
    if (!analyzed.model) return;
    setBusy(true);
    setExportError("");
    try {
      const report = await prepareMealResponseReport(
        analyzed.model,
        {
          origin,
          timeZone: zone,
          selectedMealId: active?.meal.id ?? null,
          comparisonMealId: reference?.meal.id ?? null,
          filters: { date, search, status, activity: activityFilter },
          eventIds: visible.map((e) => e.meal.id),
        },
        source,
        undefined,
        activityModel.input,
      );
      downloadFile(
        kind === "activity"
          ? "symphony-meal-activity-context.csv"
          : kind === "timing"
            ? "symphony-meal-time-sensitivity.csv"
            : `symphony-meal-response.${kind}`,
        kind === "json"
          ? JSON.stringify(report, null, 2)
          : kind === "activity"
            ? toCsv(mealActivityReportCsvRows(report))
            : kind === "timing"
              ? toCsv(mealTimingReportCsvRows(report))
              : kind === "csv"
                ? toCsv(mealResponseReportCsvRows(report))
                : mealResponseHtml(report),
        kind === "json"
          ? "application/json"
          : kind === "csv" || kind === "timing" || kind === "activity"
            ? "text/csv"
            : "text/html",
      );
    } catch (e) {
      setExportError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  if (!ready || !ledger.ready || !activityLedger.ready)
    return (
      <Card>
        <p role="status" className="text-caption text-stone-500">
          Preparing your glucose & food workspace…
        </p>
      </Card>
    );
  const summary = (
    <div className={styles.stats}>
      <Metric
        label="Meals in this view"
        value={String(visible.length)}
        unit={
          status === "planned" ? "planned records" : "recorded eating episodes"
        }
      />
      <Metric
        label="Response-ready"
        value={String(readyEvents.length)}
        unit={`${visible.filter((e) => e.meal.status === "eaten" && e.status !== "ready").length} need review`}
      />
      <Metric
        label="Repeated recipes"
        value={String(groups.filter((g) => g.n >= 2).length)}
        unit="same declared recipe & portion"
      />
      <Metric
        label="Median positive iAUC"
        value={number(typical, 0)}
        unit="mmol·min/L · eligible meals"
      />
    </div>
  );
  const exportBar = (
    <div className="flex flex-wrap gap-2 no-print">
      <button
        className={actionClass}
        disabled={!visible.length || pending || busy}
        onClick={() => exportReport("activity")}
      >
        Activity CSV
      </button>
      <button
        className={actionClass}
        disabled={!active || pending || busy}
        onClick={() => exportReport("timing")}
      >
        Timing cases CSV
      </button>
      <button
        className={actionClass}
        disabled={!visible.length || pending || busy}
        onClick={() => exportReport("csv")}
      >
        <Download size={14} /> Export meal CSV
      </button>
      <button
        className={actionClass}
        disabled={!visible.length || pending || busy}
        onClick={() => exportReport("json")}
      >
        Analysis JSON
      </button>
      <button
        className={primaryClass}
        disabled={!visible.length || pending || busy}
        onClick={() => exportReport("html")}
      >
        <FileText size={14} />
        {busy ? "Preparing…" : "Download report"}
      </button>
    </div>
  );
  const hero = (
    <Card className={styles.hero}>
      {!studyMode && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="max-w-2xl">
              <p className="text-micro uppercase tracking-[.15em] text-copper-700 flex items-center gap-2">
                <Utensils size={14} /> Glucose × food
              </p>
              <h2 className="font-serif text-[27px] sm:text-[34px] leading-[1.16] tracking-tight text-stone-800 mt-3">
                A clearer picture of every meal.
              </h2>
              <p className="text-caption text-stone-500 mt-3 max-w-xl">
                Explore your food and glucose together. Inspect each response,
                compare repeated meals, and see how timing changes the analysis.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 no-print">
              <Link href="/import" className={actionClass}>
                Import glucose <ArrowUpRight size={13} />
              </Link>
              <Link href="/diet" className={actionClass}>
                Log a meal <ArrowUpRight size={13} />
              </Link>
            </div>
          </div>
        </>
      )}
      <div
        className={`${studyMode ? "" : "mt-4 pt-3 border-t border-cream-300"} flex flex-wrap gap-3 items-center justify-between`}
      >
        <div
          role="group"
          aria-label="Data workspace"
          className="inline-flex flex-wrap rounded-xl bg-cream-100 border border-cream-300 p-1 gap-1"
        >
          <button
            className={`px-3 py-2 rounded-lg text-caption ${!example && !studyMode ? "bg-white shadow-subtle text-copper-700" : "text-stone-500"}`}
            aria-pressed={!example && !studyMode}
            onClick={() => changeMode("personal")}
          >
            My records
          </button>
          <button
            className={`px-3 py-2 rounded-lg text-caption ${example ? "bg-white shadow-subtle text-copper-700" : "text-stone-500"}`}
            aria-pressed={example}
            onClick={() => changeMode("example")}
          >
            Example workspace
          </button>
          <button
            className={`px-3 py-2 rounded-lg text-caption ${studyMode ? "bg-white shadow-subtle text-copper-700" : "text-stone-500"}`}
            aria-pressed={studyMode}
            onClick={() => changeMode("study")}
          >
            Public study
          </button>
        </div>
        <p className="text-micro text-stone-500 flex items-center gap-2">
          {example ? <FlaskConical size={14} /> : <Activity size={14} />}{" "}
          {studyMode
            ? "Public measurements · not your data"
            : example
              ? "Simulated curves & meals · not personal predictions"
              : `${hasCgm ? source.count.toLocaleString() + " CGM readings" : "No saved CGM"} · ${meals.length} saved meals · ${zone}`}
        </p>
      </div>
    </Card>
  );
  if (studyMode)
    return (
      <div
        className={`${styles.workspace} space-y-5`}
        data-workbench-view="study"
      >
        {hero}
        <PublicMealStudy />
      </div>
    );
  return (
    <div className={`${styles.workspace} space-y-5`} data-workbench-view={view}>
      {hero}
      {((!example && ledger.error) || analyzed.error) && (
        <p
          role="alert"
          className="rounded-xl border border-rose/30 bg-rose-light p-4 text-caption text-rose-dark"
        >
          {(!example && ledger.error) || analyzed.error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div
          role="group"
          aria-label="Workbench view"
          className="inline-flex flex-wrap gap-1 p-1 border border-cream-300 bg-cream-100 rounded-xl"
        >
          {(
            [
              ["atlas", "Food overview"],
              ["responses", "Meal responses"],
              ["daily", "Daily glucose"],
              ["report", "Report preview"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              className={`px-3 py-2 rounded-lg text-caption ${view === key ? "bg-white shadow-subtle font-medium text-copper-700" : "text-stone-500"}`}
              aria-pressed={view === key}
              onClick={() => setView(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-micro text-stone-500">
          0–120 min · baseline-adjusted · mmol/L
        </span>
      </div>
      {!example && !hasCgm && hasMeals && (
        <p
          role="status"
          className="rounded-xl border border-cream-300 bg-white p-4 text-caption text-stone-600"
        >
          Your meal log is ready.{" "}
          <Link href="/import" className="underline text-copper-700">
            Import a CGM export
          </Link>{" "}
          to calculate these responses.
        </p>
      )}
      {view !== "daily" && (
        <>
          <div className={`${styles.filters} no-print`}>
            <label className="relative flex-1 min-w-[180px]">
              <span className="sr-only">Search meal responses</span>
              <Search
                size={15}
                className="absolute left-3 top-3 text-stone-400"
              />
              <input
                aria-label="Search meal responses"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find a meal or ingredient"
                className="w-full rounded-xl border-cream-300 pl-9 text-caption"
              />
            </label>
            <select
              aria-label="Response date filter"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl border-cream-300 text-caption"
            >
              <option value="all">All dates</option>
              {dates.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <select
              aria-label="Response status filter"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-xl border-cream-300 text-caption"
            >
              <option value="eaten">Eaten meals</option>
              <option value="ready">Response-ready</option>
              <option value="held">Needs review</option>
              <option value="planned">Planned only</option>
            </select>
            <select
              aria-label="Meal activity filter"
              className={`rounded-xl border-cream-300 text-caption ${styles.activityFilter}`}
              value={activityFilter}
              onChange={(e) => setActivityFilter(e.target.value)}
            >
              <option value="all">All activity context</option>
              <option value="post">Logged after meal</option>
              <option value="no-post">No post-meal overlap recorded</option>
              <option value="unknown">Activity source unknown</option>
            </select>
          </div>
          {summary}
        </>
      )}
      {view === "daily" ? (
        <GlucoseDetails
          key={mode}
          source={source}
          mealEntries={meals}
          personal={!example}
          timeZone={appliedZone}
          exportDisabled={pending}
        />
      ) : !analyzed.model || !visible.length ? (
        <Card>
          <div className="py-8 max-w-2xl">
            <Utensils size={28} className="text-copper mb-4" />
            <h3 className="font-serif text-[26px]">
              {!events.length
                ? "Bring your meals and glucose together"
                : "No meals match this view"}
            </h3>
            <p className="text-caption text-stone-500 mt-3">
              {!events.length
                ? "Import a CGM export, then record when you ate and what was in the meal. The workbench will align those records and show which responses can be compared."
                : "Change the date, search or status filter to see the other records. Missing results are never replaced with example data."}
            </p>
            <div className="flex flex-wrap gap-2 mt-5">
              <Link href="/import" className={primaryClass}>
                Import CGM
              </Link>
              <Link href="/diet" className={actionClass}>
                Add meals
              </Link>
              <button
                className={actionClass}
                onClick={() =>
                  example
                    ? (setDate("all"), setSearch(""), setStatus("eaten"))
                    : changeMode("example")
                }
              >
                {example ? "Clear filters" : "Explore the example"}
              </button>
            </div>
          </div>
        </Card>
      ) : (
        <>
          {view === "atlas" ? (
            <>
              <div className={styles.overviewGrid}>
                <FoodResponseAtlas
                  events={visible}
                  selectedId={active?.meal.id ?? ""}
                  timeZone={zone}
                  onSelect={selectAtlasMeal}
                />
                {active && (
                  <Card className={`!p-4 sm:!p-5 ${styles.anchor}`}>
                    <span
                      id="food-selected-response"
                      className={`${styles.anchor} block`}
                    />
                    <p className="text-micro uppercase tracking-widest text-copper-700">
                      {example ? "Simulated occasion" : "Selected occasion"}
                    </p>
                    <div className="flex flex-wrap justify-between gap-2 mt-1">
                      <h3 className="font-serif text-[25px]">
                        {active.meal.name}
                      </h3>
                      <span
                        className={`self-start rounded-full px-2 py-1 text-micro ${active.status === "ready" ? "text-sage-dark bg-sage-light" : "text-amber-dark bg-amber-light"}`}
                      >
                        {statusLabel(active)}
                      </span>
                    </div>
                    <p className="text-micro text-stone-500 mt-1">
                      {clock.day(active.meal.at)} · {clock.time(active.meal.at)}{" "}
                      · {zone}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-4">
                      {[
                        ["Carbs", active.nutrients.carbs],
                        ["Protein", active.nutrients.protein],
                        ["Fat", active.nutrients.fat],
                      ].map(([label, value]) => (
                        <span
                          key={label}
                          className="text-micro bg-cream-100 rounded-lg px-3 py-2 text-stone-600"
                        >
                          {label}{" "}
                          <strong className="font-medium">
                            {Number(value).toFixed(0)} g
                          </strong>
                        </span>
                      ))}
                    </div>
                    <div className={styles.overviewMetrics}>
                      <Metric
                        label="Positive iAUC · 2h"
                        value={number(active.metrics?.iAuc, 0)}
                        unit="mmol·min/L"
                      />
                      <Metric
                        label="Peak rise"
                        value={signed(active.metrics?.peakRise)}
                        unit="mmol/L above baseline"
                      />
                    </div>
                    <p className="text-micro text-stone-500 mt-4">
                      Change from own pre-meal baseline · mmol/L
                    </p>
                    <ResponseCurve
                      event={active}
                      peers={peers}
                      incremental={active.baseline !== null}
                      overlay={true}
                      activity={activityById.get(active.meal.id)}
                    />
                    <p className="text-micro text-sage-dark mt-2">
                      Green shading: completed activity recorded for this
                      occasion ·{" "}
                      {activityById.get(active.meal.id)?.postMealMinutes == null
                        ? "source unrecorded"
                        : `${number(activityById.get(active.meal.id)!.postMealMinutes, 1)} unique logged min after meal`}
                      .
                    </p>
                    <p className="text-micro text-stone-500">
                      Solid: selected occasion · dashed: repeat median when
                      available. Dots mark sensor samples; the band is the
                      observed 25–75% range with ≥3 repeats.
                    </p>
                    {active.status !== "ready" && (
                      <p className="text-caption text-stone-600 bg-amber-light rounded-xl p-3 mt-3">
                        {active.reason}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 mt-4">
                      <button
                        className={primaryClass}
                        onClick={() => setView("responses")}
                      >
                        Inspect full response <ArrowUpRight size={13} />
                      </button>
                      <button
                        className={actionClass}
                        onClick={() => setView("report")}
                      >
                        Report preview
                      </button>
                      <a
                        href="#food-response-atlas"
                        className={`${actionClass} xl:hidden`}
                      >
                        Back to food atlas ↑
                      </a>
                    </div>
                  </Card>
                )}
              </div>
              {active && (
                <MealActivityPanel
                  key={`${mode}-${active.meal.id}`}
                  context={activityById.get(active.meal.id)!}
                  demonstration={example}
                  timeZone={zone}
                  reason={activityModel.input.reason}
                  onSave={example ? undefined : activityLedger.save}
                  disabled={pending || !!activityLedger.error}
                />
              )}
              {active && analyzed.model && (
                <MealResponseInsights
                  analysis={analyzed.model}
                  event={active}
                  mealName={active.meal.name}
                />
              )}
              <Card>
                <div className="flex flex-wrap justify-between gap-3 items-center">
                  <p className="text-caption text-stone-500">
                    CSVs follow this view, including held outcomes. Full-input
                    JSON includes all saved glucose, meal and activity records,
                    including outside these filters.
                  </p>
                  {exportBar}
                </div>
              </Card>
            </>
          ) : view === "report" ? (
            <Card className={styles.reportDocument}>
              <div className="flex flex-wrap gap-3 justify-between items-start">
                <div>
                  <p className="text-micro uppercase tracking-widest text-copper-700">
                    Symphony AI / Analysis report
                  </p>
                  <h3 className="font-serif text-[28px] mt-2">
                    Glucose & meal responses
                  </h3>
                  <p className="text-caption text-stone-500 mt-2">
                    {example
                      ? "Demonstration using simulated data"
                      : "Personal imported records"}{" "}
                    · {visible.length} meals in scope · {zone}
                  </p>
                </div>
                {exportBar}
              </div>
              <p className="mt-4 p-4 rounded-xl bg-cream-100 text-caption text-stone-600">
                {readyEvents.length} responses meet the declared sampling and
                intake rules. {groups.filter((g) => g.n >= 2).length} recipes
                have repeated eligible records. Spread reflects the recorded
                occasions; it is not a food ranking, confidence interval or
                causal estimate.
              </p>
              {active && (
                <div className="mt-6">
                  <h4 className="font-serif text-title">
                    Selected: {active.meal.name}
                  </h4>
                  <p className="text-micro text-stone-500 mt-1">
                    {clock.day(active.meal.at)} · {clock.time(active.meal.at)} ·{" "}
                    {statusLabel(active)}
                  </p>
                  <ResponseCurve
                    event={active}
                    peers={peers}
                    incremental={active.baseline !== null}
                    overlay={true}
                    reference={reference}
                    activity={activityById.get(active.meal.id)}
                  />
                  {pair && reference && (
                    <PairSummary
                      pair={pair}
                      selected={active}
                      reference={reference}
                      zone={zone}
                    />
                  )}
                </div>
              )}
              <div className="mt-5">
                {active && (
                  <MealActivityPanel
                    key={`${mode}-${active.meal.id}`}
                    context={activityById.get(active.meal.id)!}
                    demonstration={example}
                    reference={
                      reference
                        ? activityById.get(reference.meal.id)
                        : undefined
                    }
                    timeZone={zone}
                    reason={activityModel.input.reason}
                  />
                )}
                <RepeatCards groups={groups} />
              </div>
              {active && analyzed.model && (
                <div className="mt-5">
                  <MealResponseInsights
                    analysis={analyzed.model}
                    event={active}
                    mealName={active.meal.name}
                  />
                </div>
              )}
              <div
                className="overflow-x-auto mt-6 border border-cream-300 rounded-xl"
                tabIndex={0}
                role="region"
                aria-label="Meal response report table"
              >
                <table
                  className={`${styles.table} w-full text-caption text-left`}
                >
                  <thead className="bg-cream-100">
                    <tr>
                      {[
                        "Meal / local time",
                        "Status",
                        "iAUC",
                        "Peak rise",
                        "Peak time",
                        "Support",
                      ].map((h) => (
                        <th key={h} className="p-3 font-medium text-stone-600">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((e) => (
                      <tr key={e.meal.id} className="border-t border-cream-300">
                        <td className="p-3">
                          <p>{e.meal.name}</p>
                          <p className="text-micro text-stone-500">
                            {clock.localIso(e.meal.at)}
                          </p>
                        </td>
                        <td className="p-3">{statusLabel(e)}</td>
                        <td className="p-3">
                          {number(e.metrics?.iAuc)}
                          <small className="block text-stone-500">
                            mmol·min/L
                          </small>
                        </td>
                        <td className="p-3">
                          {signed(e.metrics?.peakRise)}
                          <small className="block text-stone-500">mmol/L</small>
                        </td>
                        <td className="p-3">
                          {number(e.metrics?.timeToPeak, 0)} min
                        </td>
                        <td className="p-3">{number(e.coverage, 0)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-4 text-micro text-stone-500">
                {MEAL_RESPONSE_LIMITS.join(" ")}
              </p>
              <p className="mt-2 text-micro text-stone-500">
                CSV follows these filters. Analysis JSON includes the complete
                saved CGM source, meal inputs and full activity log for
                reproduction, including records outside this filtered view.
              </p>
              <div className="mt-4 no-print">
                <button className={actionClass} onClick={() => window.print()}>
                  Print this report
                </button>
              </div>
            </Card>
          ) : (
            <>
              <div className={styles.split}>
                <aside className={styles.desktopMeals}>
                  <Card className="!p-4">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="font-serif text-title">
                        Your meal timeline
                      </h3>
                      <span className="text-micro text-stone-500">
                        {visible.length} records
                      </span>
                    </div>
                    <div className={styles.meals}>
                      {visible.map((e) => (
                        <button
                          key={e.meal.id}
                          aria-pressed={active?.meal.id === e.meal.id}
                          aria-label={`Inspect meal: ${e.meal.name}, ${clock.localIso(e.meal.at)}`}
                          onClick={() => setSelectedId(e.meal.id)}
                          className={`w-full text-left p-3 rounded-xl mb-2 border transition-colors ${active?.meal.id === e.meal.id ? "border-copper/40 bg-copper-50" : "border-transparent hover:bg-cream-100"}`}
                        >
                          <div className="flex gap-2 items-start justify-between">
                            <p className="text-caption font-medium text-stone-700">
                              {e.meal.name}
                            </p>
                            {e.status === "ready" ? (
                              <CheckCircle2
                                size={15}
                                className="text-sage-dark mt-0.5 shrink-0"
                              />
                            ) : (
                              <Clock3
                                size={15}
                                className="text-amber-dark mt-0.5 shrink-0"
                              />
                            )}
                          </div>
                          <p className="text-micro text-stone-500 mt-1">
                            {clock.day(e.meal.at).slice(5)} ·{" "}
                            {clock.time(e.meal.at)}
                          </p>
                          <p className="text-micro text-stone-500 mt-2">
                            {e.metrics
                              ? `${number(e.metrics.iAuc, 0)} mmol·min/L · ${number(e.nutrients.carbs, 0)} g carbs`
                              : statusLabel(e)}
                          </p>
                        </button>
                      ))}
                    </div>
                  </Card>
                </aside>
                <div className="min-w-0 space-y-4">
                  <div className={styles.mobilePicker}>
                    <label className="block text-caption text-stone-600">
                      Choose a meal
                      <select
                        className={fieldClass}
                        aria-label="Choose a meal response"
                        value={active?.meal.id ?? ""}
                        onChange={(e) => setSelectedId(e.target.value)}
                      >
                        {visible.map((e) => (
                          <option key={e.meal.id} value={e.meal.id}>
                            {e.meal.name} · {clock.day(e.meal.at).slice(5)}{" "}
                            {clock.time(e.meal.at)} · {statusLabel(e)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {active && (
                    <Card className="!p-4 sm:!p-6">
                      <div id="meal-curve" className={styles.anchor}>
                        <div className="flex flex-wrap gap-3 items-start justify-between">
                          <div>
                            <p className="text-micro uppercase tracking-widest text-copper-700">
                              {example
                                ? "Example meal response"
                                : "Selected meal response"}
                            </p>
                            <h3 className="font-serif text-[25px] mt-1 text-stone-800">
                              {active.meal.name}
                            </h3>
                            <p className="text-micro text-stone-500 mt-1">
                              {clock.day(active.meal.at)} ·{" "}
                              {clock.time(active.meal.at)}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-3 py-1 text-micro ${active.status === "ready" ? "bg-sage-light text-sage-dark" : "bg-amber-light text-amber-dark"}`}
                          >
                            {statusLabel(active)}
                          </span>
                        </div>
                        {active.status !== "ready" && (
                          <p className="rounded-xl bg-amber-light border border-amber/20 p-3 mb-4 text-caption text-stone-600">
                            {active.reason} Supported curve:{" "}
                            {number(active.supportMinutes, 0)} / 120 min.
                          </p>
                        )}
                        <div className={`${styles.metrics} mt-4 mb-4`}>
                          <Metric
                            label="Positive iAUC · 2h"
                            value={number(active.metrics?.iAuc, 0)}
                            unit="mmol·min/L"
                          />
                          <Metric
                            label="Peak rise"
                            value={signed(active.metrics?.peakRise)}
                            unit="mmol/L above baseline"
                          />
                          <Metric
                            label="Time to peak"
                            value={number(active.metrics?.timeToPeak, 0)}
                            unit="minutes after meal"
                          />
                          <Metric
                            label="At two hours"
                            value={signed(active.metrics?.delta120)}
                            unit="mmol/L from baseline"
                          />
                        </div>
                        <div className="mt-4 rounded-xl border border-cream-300 bg-cream-50 p-3 no-print">
                          <label className="text-caption text-stone-700 block">
                            Compare another occasion
                            <select
                              aria-label="Reference meal occasion"
                              className={fieldClass}
                              value={reference?.meal.id ?? ""}
                              disabled={
                                active.status !== "ready" ||
                                !referenceChoices.length
                              }
                              onChange={(e) => setReferenceId(e.target.value)}
                            >
                              <option value="">
                                Repeat summary · no individual reference
                              </option>
                              {referenceChoices.map((e) => (
                                <option key={e.meal.id} value={e.meal.id}>
                                  {clock.day(e.meal.at)} ·{" "}
                                  {clock.time(e.meal.at)} ·{" "}
                                  {number(e.metrics?.iAuc, 1)} mmol·min/L
                                </option>
                              ))}
                            </select>
                          </label>
                          <p className="text-micro text-stone-500 mt-2">
                            {active.status !== "ready"
                              ? "Complete eligible responses are required for both occasions."
                              : !referenceChoices.length
                                ? "No other eligible occasion with this exact declared recipe and portion in the current filters. Broaden the date or search filter to compare repeats."
                                : "Choose a matching recipe and portion to overlay two individual responses. Both must pass the same support and intake rules."}
                          </p>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-3 items-center justify-between">
                          <div
                            role="group"
                            aria-label="Curve scale"
                            className="inline-flex p-1 rounded-lg border border-cream-300 bg-cream-100 text-micro"
                          >
                            <button
                              className={`rounded-md px-2.5 py-1.5 ${incremental && active.baseline !== null ? "bg-white text-copper-700 shadow-subtle" : ""}`}
                              disabled={active.baseline === null}
                              aria-pressed={
                                incremental && active.baseline !== null
                              }
                              onClick={() => setIncremental(true)}
                            >
                              Above baseline
                            </button>
                            <button
                              className={`rounded-md px-2.5 py-1.5 ${!incremental || active.baseline === null ? "bg-white text-copper-700 shadow-subtle" : ""}`}
                              aria-pressed={
                                !incremental || active.baseline === null
                              }
                              onClick={() => setIncremental(false)}
                            >
                              Absolute glucose
                            </button>
                          </div>
                          {!reference && (
                            <label className="text-micro text-stone-500 inline-flex gap-2 items-center">
                              <input
                                type="checkbox"
                                className="rounded border-cream-400 text-copper focus:ring-copper"
                                checked={overlay}
                                onChange={(e) => setOverlay(e.target.checked)}
                              />{" "}
                              Show repeat context
                            </label>
                          )}
                        </div>
                        <p className="text-micro text-stone-500 mt-4">
                          {incremental && active.baseline !== null
                            ? "Change from pre-meal baseline"
                            : "Glucose concentration"}{" "}
                          · mmol/L
                        </p>
                        <ResponseCurve
                          event={active}
                          peers={peers}
                          incremental={incremental && active.baseline !== null}
                          overlay={overlay}
                          reference={reference}
                          activity={activityById.get(active.meal.id)}
                        />
                        <div className="flex flex-wrap gap-x-5 gap-y-2 text-micro text-stone-500 mb-5">
                          <span className="inline-flex items-center gap-2">
                            <i className="w-4 h-0.5 bg-copper" />
                            Selected curve · dots are samples
                          </span>
                          {reference && (
                            <span className="inline-flex items-center gap-2 text-slate">
                              <i className="w-4 border-t-2 border-dashed border-slate" />
                              Reference occasion ·{" "}
                              {clock.day(reference.meal.at)}
                            </span>
                          )}
                          {!reference && overlay && peers.length >= 2 && (
                            <span className="inline-flex items-center gap-2">
                              <i className="w-4 h-0.5 bg-slate" />
                              Repeat median · n = {peers.length}
                            </span>
                          )}
                          {!reference && overlay && peers.length >= 3 && (
                            <span className="inline-flex items-center gap-2">
                              <i className="w-4 h-2 rounded-sm bg-slate/20" />
                              25–75% observed band
                            </span>
                          )}
                          <span>Minutes relative to meal start</span>
                        </div>
                        {pair && reference && (
                          <PairSummary
                            pair={pair}
                            selected={active}
                            reference={reference}
                            zone={zone}
                          />
                        )}
                        <div className="mt-5 pt-4 border-t border-cream-300">
                          <div className={styles.nutrients}>
                            {[
                              ["Recorded carbs", active.nutrients.carbs],
                              ["Protein", active.nutrients.protein],
                              ["Fat", active.nutrients.fat],
                            ].map(([label, value]) => (
                              <div key={label}>
                                <p className="text-micro text-stone-500">
                                  {label}
                                </p>
                                <p className="text-caption font-medium text-stone-700 mt-1">
                                  {Number(value).toFixed(0)} g
                                </p>
                              </div>
                            ))}
                          </div>
                          <p className="text-micro text-stone-500 mt-3">
                            Pre-meal median {number(active.baseline, 2)} mmol/L
                            · {active.baselineCount} baseline samples ·{" "}
                            {number(active.coverage, 0)}% supported 2-hour curve
                          </p>
                        </div>
                        <details className="mt-4 text-micro text-stone-500">
                          <summary className="cursor-pointer text-copper-700">
                            Inspect baseline sensitivity & meal details
                          </summary>
                          <p className="mt-3">
                            Median baseline: {number(active.baseline, 2)}; mean
                            baseline: {number(active.baselineMean, 2)} mmol/L.{" "}
                            {active.metrics
                              ? `Positive area changes from ${number(active.metrics.iAuc, 1)} to ${number(active.metrics.meanBaselineIAuc, 1)} mmol·min/L using the mean instead. This is method sensitivity, not a confidence interval.`
                              : "Response metrics are withheld for this record."}
                          </p>
                          <p className="mt-2">
                            Pre-meal observed range:{" "}
                            {active.baselineRange
                              ?.map((v) => number(v, 2))
                              .join("–") ?? "—"}{" "}
                            mmol/L. Net signed area:{" "}
                            {number(active.metrics?.netAuc, 1)} mmol·min/L.
                          </p>
                          <ul className="mt-3 space-y-1">
                            {active.meal.foods.map((f, i) => (
                              <li key={i}>
                                {f.name} · {f.grams} g ({f.portionBasis}) ·{" "}
                                {f.source}
                              </li>
                            ))}
                          </ul>
                          <p className="mt-2">{active.meal.notes}</p>
                        </details>
                      </div>
                    </Card>
                  )}
                  <p className="text-micro text-stone-500 px-1">
                    CGM patterns can vary with meal timing, prior intake, sleep,
                    activity and sensor error. These comparisons describe your
                    records and do not isolate the effect of a food.
                  </p>
                  {active && analyzed.model && (
                    <MealActivityPanel
                      key={`${mode}-${active.meal.id}`}
                      context={activityById.get(active.meal.id)!}
                      demonstration={example}
                      reference={
                        reference
                          ? activityById.get(reference.meal.id)
                          : undefined
                      }
                      timeZone={zone}
                      reason={activityModel.input.reason}
                      onSave={example ? undefined : activityLedger.save}
                      disabled={pending || !!activityLedger.error}
                    />
                  )}
                  {active && analyzed.model && (
                    <MealResponseInsights
                      analysis={analyzed.model}
                      event={active}
                      mealName={active.meal.name}
                    />
                  )}
                </div>
              </div>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
                  <div>
                    <p className="text-micro uppercase tracking-widest text-copper-700">
                      Same recipe, repeated occasions
                    </p>
                    <h3 className="font-serif text-[25px] mt-1">
                      Compare your repeat meals
                    </h3>
                    <p className="text-caption text-stone-500 mt-2">
                      Median two-hour positive area, with every eligible
                      occasion and its observed range. Portions and declared
                      ingredients must match.
                    </p>
                  </div>
                  <button
                    className={actionClass}
                    onClick={() => setView("report")}
                  >
                    <FileText size={14} /> Preview report
                  </button>
                </div>
                {groups.length ? (
                  <RepeatCards
                    groups={groups}
                    onSelect={(g) => {
                      setSelectedId(g.rows.at(-1)!.meal.id);
                      setOverlay(true);
                      document.getElementById("meal-curve")?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      });
                    }}
                  />
                ) : (
                  <p className="text-caption text-stone-500">
                    No response-ready meals in this view. Inspect the missing
                    baseline, overlapping intake or curve gaps above.
                  </p>
                )}
                <p className="mt-4 text-micro text-stone-500">
                  These are within-record comparisons, not nutritional rankings.
                  Repeat ranges and curve bands show observed variability, not
                  confidence intervals. A single response cannot establish a
                  stable personal pattern.
                </p>
              </Card>
              <Card className="no-print">
                <div className="flex flex-wrap justify-between gap-4 items-center">
                  <div>
                    <h3 className="font-serif text-title">
                      Take the analysis with you
                    </h3>
                    <p className="text-micro text-stone-500 mt-1">
                      Filtered meal/activity CSVs, a readable report, and JSON
                      with complete glucose, meal and activity inputs.
                    </p>
                  </div>
                  {exportBar}
                </div>
              </Card>
            </>
          )}
        </>
      )}
      {exportError && (
        <p role="alert" className="text-caption text-rose-dark">
          {exportError}
        </p>
      )}
      {analyzed.model && (
        <SourceMethod
          source={source}
          model={analyzed.model}
          origin={origin}
          zoneText={zoneText}
          setZoneText={(v) => {
            setZoneText(v);
            setZoneError("");
          }}
          applyZone={applyZone}
          resetZone={() => {
            setZoneText("");
            setAppliedZone(undefined);
            setDate("all");
            setZoneError("");
          }}
          zone={zone}
          pending={pending}
          error={zoneError}
        />
      )}
    </div>
  );
}
