import { validReadings, type CgmReading, type CgmStored } from "./cgm";
import { mealSchema, mealNutrients, type Meal } from "./personal-ledgers";
import { glucoseDisplay } from "./glucose-view";
import { projectionDigest } from "./record-ownership";
import {
  mealActivityContexts,
  validateActivityInput,
  MEAL_ACTIVITY_METHOD,
  MEAL_ACTIVITY_LIMIT,
  type MealActivityInput,
} from "./meal-activity";
export const MEAL_RESPONSE_METHOD = "symphony-meal-response-v1";
export const MEAL_RESPONSE_RECIPE = {
  baselineStart: -30,
  baselineEnd: 0,
  baseline: "median of observed pre-meal samples",
  postMinutes: 120,
  maxGapMinutes: 15,
  minBaselineSamples: 2,
  minBaselineSpanMinutes: 10,
  latestBaselineMinutes: 15,
  intakeSeparationMinutes: 120,
  area: "exact positive area of piecewise-linear glucose minus baseline; split at zero crossings",
  spread: "observed repeat distribution, not a confidence interval",
} as const;
export type CurvePoint = { minute: number; glucose: number };
export type MealTiming = Pick<Meal, "id" | "at" | "status">;
export type GlucoseWindow = {
  meal: MealTiming;
  status: "ready" | "overlap" | "baseline" | "incomplete" | "planned";
  reason: string;
  baseline: number | null;
  baselineMean: number | null;
  baselineRange: [number, number] | null;
  baselineCount: number;
  supportMinutes: number;
  coverage: number;
  largestGap: number;
  overlapIds: string[];
  overlapCount: number;
  curve: CurvePoint[];
  metrics: null | {
    iAuc: number;
    netAuc: number;
    peak: number;
    peakRise: number;
    timeToPeak: number;
    at120: number;
    delta120: number;
    meanBaselineIAuc: number;
  };
};
export type MealResponse = Omit<GlucoseWindow, "meal"> & {
  meal: Meal;
  recipeKey: string;
  nutrients: ReturnType<typeof mealNutrients>;
};
export function quantile(input: number[], p: number): number | null {
  if (!input.length) return null;
  const a = [...input].sort((a, b) => a - b),
    at = (a.length - 1) * p,
    i = Math.floor(at);
  return a[i] + (a[Math.ceil(at)] - a[i]) * (at - i);
}
// The integral of max(linear interpolation - baseline, 0), including exact crossing triangles.
export function positiveArea(points: CurvePoint[], baseline: number) {
  if (
    !Number.isFinite(baseline) ||
    points.some(
      (p) => !Number.isFinite(p.minute) || !Number.isFinite(p.glucose),
    )
  )
    throw Error("Area inputs must be finite.");
  let positive = 0,
    net = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      dt = b.minute - a.minute;
    if (!Number.isFinite(dt) || dt <= 0)
      throw Error("Curve times must be finite and strictly increasing.");
    const x = a.glucose - baseline,
      y = b.glucose - baseline;
    net += ((x + y) * dt) / 2;
    if (x >= 0 && y >= 0) positive += ((x + y) * dt) / 2;
    else if (x > 0) positive += (dt * x * x) / (2 * (x - y));
    else if (y > 0) positive += (dt * y * y) / (2 * (y - x));
  }
  return { positive, net };
}
function lowerBound(a: number[], t: number) {
  let l = 0,
    r = a.length;
  while (l < r) {
    const m = (l + r) >>> 1;
    if (a[m] < t) l = m + 1;
    else r = m;
  }
  return l;
}
export function curveValue(
  points: CurvePoint[],
  minute: number,
): number | null {
  const i = lowerBound(
    points.map((p) => p.minute),
    minute,
  );
  if (points[i]?.minute === minute) return points[i].glucose;
  if (i === 0 || i === points.length) return null;
  const a = points[i - 1],
    b = points[i];
  if (b.minute - a.minute > MEAL_RESPONSE_RECIPE.maxGapMinutes + 1e-8)
    return null;
  return (
    a.glucose +
    ((b.glucose - a.glucose) * (minute - a.minute)) / (b.minute - a.minute)
  );
}
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
export function mealRecipeKey(meal: Meal) {
  return JSON.stringify([
    norm(meal.name),
    meal.foods
      .map((f) => [
        norm(f.name),
        f.grams,
        f.portionBasis,
        f.kcal100,
        f.protein100,
        f.carbs100,
        f.fat100,
        f.fiber100,
      ])
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
  ]);
}
export function analyzeMealTimings(
  input: CgmReading[],
  mealInput: MealTiming[],
) {
  const meals = mealSchema
    .pick({ id: true, at: true, status: true })
    .array()
    .max(5000)
    .parse(mealInput)
    .sort(
      (a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id.localeCompare(b.id),
    );
  if (new Set(meals.map((m) => m.id)).size !== meals.length)
    throw Error("Meal IDs must be unique.");
  if (input.length > 250000)
    throw Error("Use at most 250,000 CGM readings per workbench.");
  const conflicts = new Map<number, number>();
  let conflictingDuplicates = 0,
    invalidReadings = 0;
  for (const r of input) {
    const t = Date.parse(r?.t);
    if (!Number.isFinite(t) || !Number.isFinite(r?.v) || r.v < 1 || r.v > 40) {
      invalidReadings++;
      continue;
    }
    if (conflicts.has(t) && conflicts.get(t) !== r.v) conflictingDuplicates++;
    conflicts.set(t, r.v);
  }
  const readings = validReadings(input),
    times = readings.map((r) => Date.parse(r.t)),
    eaten = meals.filter((m) => m.status === "eaten"),
    eatenTimes = eaten.map((m) => Date.parse(m.at));
  const events: GlucoseWindow[] = meals.map((meal) => {
    const at = Date.parse(meal.at),
      start = lowerBound(times, at - 45 * 60000),
      end = lowerBound(times, at + 135 * 60000);
    const curve = readings
      .slice(Math.max(0, start - 1), Math.min(readings.length, end + 1))
      .map((r) => ({ minute: (Date.parse(r.t) - at) / 60000, glucose: r.v }));
    const pre = curve.filter((p) => p.minute >= -30 && p.minute < 0),
      baseline = quantile(
        pre.map((p) => p.glucose),
        0.5,
      ),
      baselineMean = pre.length
        ? pre.reduce((s, p) => s + p.glucose, 0) / pre.length
        : null;
    let supportMinutes = 0,
      largestGap = 0;
    for (let i = 1; i < curve.length; i++) {
      const a = curve[i - 1],
        b = curve[i],
        lo = Math.max(0, a.minute),
        hi = Math.min(120, b.minute);
      if (hi > lo) {
        largestGap = Math.max(largestGap, b.minute - a.minute);
        if (b.minute - a.minute <= 15 + 1e-8) supportMinutes += hi - lo;
      }
    }
    const endIndex = lowerBound(
        curve.map((p) => p.minute),
        120,
      ),
      rightSupport = curve[endIndex]?.minute ?? 120;
    const upper = rightSupport <= 135 ? Math.max(120, rightSupport) : 120;
    const oi = lowerBound(eatenTimes, at - 120 * 60000),
      oj = lowerBound(eatenTimes, at + upper * 60000 + 1),
      others = eaten.slice(oi, oj).filter((m) => m.id !== meal.id);
    const row: GlucoseWindow = {
      meal,
      status: "incomplete",
      reason:
        "The full 0–120 min curve needs bracketing samples and no gap longer than 15 min. Area and peak summaries are withheld.",
      baseline,
      baselineMean,
      baselineRange: pre.length
        ? [
            Math.min(...pre.map((p) => p.glucose)),
            Math.max(...pre.map((p) => p.glucose)),
          ]
        : null,
      baselineCount: pre.length,
      supportMinutes,
      coverage: (100 * supportMinutes) / 120,
      largestGap,
      overlapIds: others.slice(0, 10).map((m) => m.id),
      overlapCount: others.length,
      curve,
      metrics: null,
    };
    if (meal.status === "planned")
      return {
        ...row,
        status: "planned",
        reason: "Planned meal; no observed response is assigned.",
      };
    if (conflictingDuplicates)
      return {
        ...row,
        reason:
          "Conflicting values share a timestamp in the saved CGM source. Review the import before analysis.",
      };
    if (others.length)
      return {
        ...row,
        status: "overlap",
        reason:
          "Another recorded intake falls within the 2-hour separation window or endpoint support. Individual-meal metrics are withheld.",
      };
    if (
      pre.length < 2 ||
      pre.at(-1)!.minute - pre[0].minute < 10 ||
      pre.at(-1)!.minute < -15 ||
      pre.some((p, i) => i > 0 && p.minute - pre[i - 1].minute > 15 + 1e-8)
    )
      return {
        ...row,
        status: "baseline",
        reason:
          "Baseline needs ≥2 pre-meal samples spanning ≥10 min, the latest within 15 min, and no baseline sample gap above 15 min.",
      };
    const v0 = curveValue(curve, 0),
      v120 = curveValue(curve, 120);
    if (supportMinutes < 120 - 1e-6 || v0 === null || v120 === null) return row;
    const post = [
        { minute: 0, glucose: v0 },
        ...curve.filter((p) => p.minute > 0 && p.minute < 120),
        { minute: 120, glucose: v120 },
      ],
      area = positiveArea(post, baseline!);
    const peak = post.reduce((a, b) => (b.glucose > a.glucose ? b : a)),
      alt = positiveArea(post, baselineMean!);
    return {
      ...row,
      status: "ready",
      reason:
        "Complete supported 2-hour response. Short intervals are reconstructed linearly; these are observed associations, not food-effect estimates.",
      metrics: {
        iAuc: area.positive,
        netAuc: area.net,
        peak: peak.glucose,
        peakRise: peak.glucose - baseline!,
        timeToPeak: peak.minute,
        at120: v120,
        delta120: v120 - baseline!,
        meanBaselineIAuc: alt.positive,
      },
    };
  });
  return {
    method: MEAL_RESPONSE_METHOD,
    recipe: MEAL_RESPONSE_RECIPE,
    readings,
    meals,
    events,
    inputAudit: {
      inputCount: input.length,
      validCount: readings.length,
      invalidReadings,
      duplicateRows: input.length - invalidReadings - readings.length,
      conflictingDuplicates,
    },
    counts: {
      eaten: eaten.length,
      planned: meals.length - eaten.length,
      ready: events.filter((e) => e.status === "ready").length,
      held: events.filter(
        (e) => e.meal.status === "eaten" && e.status !== "ready",
      ).length,
    },
  };
}
// Nutrition is optional for timing-only analysis, but saved personal meals retain their full schema.
export function analyzeMealResponses(input: CgmReading[], mealInput: Meal[]) {
  const parsed = mealSchema.array().max(5000).parse(mealInput);
  const model = analyzeMealTimings(input, parsed),
    byId = new Map(parsed.map((m) => [m.id, m]));
  const meals = model.meals.map((m) => byId.get(m.id)!);
  const events: MealResponse[] = model.events.map((row) => {
    const meal = byId.get(row.meal.id)!;
    return {
      ...row,
      meal,
      recipeKey: mealRecipeKey(meal),
      nutrients: mealNutrients(meal),
    };
  });
  return { ...model, meals, events };
}
export type MealAnalysis = ReturnType<typeof analyzeMealResponses>;
export const MEAL_INSIGHTS_METHOD = "symphony-meal-insights-v1";
// Fixed descriptive partitions, sharing the original pre-meal baseline.
export function mealPhaseSummary(event: GlucoseWindow) {
  if (event.status !== "ready" || !event.metrics || event.baseline === null)
    return null;
  const areas = ([0, 60] as const).map((start) => {
    const end = start + 60,
      a = curveValue(event.curve, start),
      b = curveValue(event.curve, end);
    if (a === null || b === null) return null;
    return positiveArea(
      [
        { minute: start, glucose: a },
        ...event.curve.filter((p) => p.minute > start && p.minute < end),
        { minute: end, glucose: b },
      ],
      event.baseline!,
    );
  });
  if (!areas[0] || !areas[1]) return null;
  const total = areas[0].positive + areas[1].positive;
  return {
    method: MEAL_INSIGHTS_METHOD,
    earlyIAuc: areas[0].positive,
    lateIAuc: areas[1].positive,
    earlyNet: areas[0].net,
    lateNet: areas[1].net,
    lateShare: total > 0 ? (100 * areas[1].positive) / total : null,
    at60: curveValue(event.curve, 60)!,
    delta60: curveValue(event.curve, 60)! - event.baseline,
  };
}
export const MEAL_TIME_OFFSETS = [-15, -5, 0, 5, 15] as const;
export const MEAL_TIMING_INTERPRETATION =
  "Five hypothetical meal-start shifts; negative means earlier. Only this meal moves; sensor readings and other intake times remain fixed. Baseline, support and intake gates are recomputed. These discrete cases are not confidence bounds, a sensor-lag correction or an inferred true meal time. Held cases have no area; valid cases never replace the recorded result.";
export function mealTimingSensitivity(
  analysis: ReturnType<typeof analyzeMealTimings>,
  selectedId: string,
) {
  const event = analysis.events.find((e) => e.meal.id === selectedId);
  if (!event) return null;
  const at = Date.parse(event.meal.at);
  // Every possible baseline/support sample is inside [-60,+150] min;
  // a 15-min margin and the complete intake neighborhood preserve all gates.
  const localReadings = analysis.readings.filter((r) => {
    const minutes = (Date.parse(r.t) - at) / 60000;
    return minutes >= -75 && minutes <= 165;
  });
  const neighbors = analysis.meals.filter(
    (m) => Math.abs(Date.parse(m.at) - at) <= 300 * 60000,
  );
  const scenarios = MEAL_TIME_OFFSETS.map((offsetMinutes) => {
    const shiftedAt = new Date(at + offsetMinutes * 60000).toISOString();
    const shifted = neighbors.map((m) => ({
      id: m.id,
      status: m.status,
      at: m.id === selectedId ? shiftedAt : m.at,
    }));
    const row =
      offsetMinutes === 0
        ? event
        : analyzeMealTimings(localReadings, shifted).events.find(
            (e) => e.meal.id === selectedId,
          )!;
    // Normalization must not erase a conflict detected anywhere in the source.
    const conflict =
      analysis.inputAudit.conflictingDuplicates > 0 &&
      event.meal.status !== "planned";
    const metrics = conflict ? null : row.metrics;
    return {
      offsetMinutes,
      mealAt: shiftedAt,
      status: conflict ? "source-conflict" : row.status,
      reason: conflict
        ? "Conflicting source values share a timestamp. All timing cases are withheld."
        : row.reason,
      baseline: row.baseline,
      baselineCount: row.baselineCount,
      supportMinutes: row.supportMinutes,
      overlapCount: row.overlapCount,
      metrics,
      areaDifference:
        metrics && event.metrics ? metrics.iAuc - event.metrics.iAuc : null,
    };
  });
  return {
    method: MEAL_INSIGHTS_METHOD,
    selectedMealId: selectedId,
    recordedAt: event.meal.at,
    offsetsMinutes: [...MEAL_TIME_OFFSETS],
    interpretation: MEAL_TIMING_INTERPRETATION,
    eligibleScenarios: scenarios.filter((s) => s.metrics !== null).length,
    scenarios,
  };
}
export type ResponseGroup = ReturnType<typeof responseGroups>[number];
export function responseGroups(events: MealResponse[], timeZone: string) {
  const clock = glucoseDisplay(timeZone),
    map = new Map<string, MealResponse[]>();
  for (const e of events.filter((e) => e.status === "ready")) {
    const a = map.get(e.recipeKey) || [];
    a.push(e);
    map.set(e.recipeKey, a);
  }
  return [...map]
    .map(([key, rows]) => {
      rows.sort(
        (a, b) =>
          Date.parse(a.meal.at) - Date.parse(b.meal.at) ||
          a.meal.id.localeCompare(b.meal.id),
      );
      const areas = rows.map((r) => r.metrics!.iAuc);
      return {
        key,
        name: rows[0].meal.name,
        rows,
        n: rows.length,
        days: new Set(rows.map((r) => clock.day(r.meal.at))).size,
        median: quantile(areas, 0.5)!,
        q1: quantile(areas, 0.25)!,
        q3: quantile(areas, 0.75)!,
        min: Math.min(...areas),
        max: Math.max(...areas),
        carbs: rows[0].nutrients.carbs,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.key.localeCompare(b.key));
}
export function responseChartRows(
  selected: MealResponse,
  peers: MealResponse[],
  incremental = true,
) {
  const x = new Set<number>(Array.from({ length: 31 }, (_, i) => i * 5 - 30));
  selected.curve
    .filter((p) => p.minute >= -30 && p.minute <= 120)
    .forEach((p) => x.add(p.minute));
  const subtract = (value: number | null, e: MealResponse) =>
    value === null
      ? null
      : incremental
        ? e.baseline === null
          ? null
          : value - e.baseline
        : value;
  return [...x]
    .sort((a, b) => a - b)
    .map((minute) => {
      const values = peers
          .filter((e) => e.status === "ready")
          .map((e) => subtract(curveValue(e.curve, minute), e))
          .filter((v): v is number => v !== null),
        value = subtract(curveValue(selected.curve, minute), selected);
      return {
        minute,
        value,
        observed: selected.curve.some(
          (p) => Math.abs(p.minute - minute) < 1e-7,
        ),
        median: values.length >= 2 ? quantile(values, 0.5) : null,
        band:
          values.length >= 3
            ? [quantile(values, 0.25), quantile(values, 0.75)]
            : null,
        n: values.length,
      };
    });
}
export const MEAL_RESPONSE_LIMITS = [
  "CGM interstitial measurements, meal timing and sensor error affect results. No capillary-glucose equivalence, diagnosis or glycaemic index is established.",
  "Unlogged intake, prior meals, activity, sleep and medication can confound comparisons. Recipe matching uses declared labels, ingredients, portions and nutrient values; it does not verify identical food or preparation.",
  "Repeat ranges and interquartile bands describe these records, not confidence intervals, predictions or causal effects.",
  "Baseline/gap/intake gates are explicit engineering choices, not validated clinical cutoffs. Daily TIR uses its separate capped left-hold estimator.",
];
// A difference between two recorded occasions, never an intervention-effect estimate.
export function mealPairComparison(
  events: MealResponse[],
  selectedId: string | null,
  referenceId: string | null | undefined,
) {
  const selected = events.find((e) => e.meal.id === selectedId),
    reference = events.find((e) => e.meal.id === referenceId);
  if (
    !selected ||
    !reference ||
    selected === reference ||
    selected.meal.id === reference.meal.id ||
    selected.status !== "ready" ||
    reference.status !== "ready" ||
    !selected.metrics ||
    !reference.metrics ||
    selected.recipeKey !== reference.recipeKey
  )
    return null;
  const quantities = [
    [
      "baseline",
      "Pre-meal median",
      "mmol/L",
      selected.baseline!,
      reference.baseline!,
    ],
    [
      "iAuc",
      "Positive iAUC · 2h",
      "mmol·min/L",
      selected.metrics.iAuc,
      reference.metrics.iAuc,
    ],
    [
      "netAuc",
      "Signed net area · 2h",
      "mmol·min/L",
      selected.metrics.netAuc,
      reference.metrics.netAuc,
    ],
    [
      "peakRise",
      "Peak rise",
      "mmol/L",
      selected.metrics.peakRise,
      reference.metrics.peakRise,
    ],
    [
      "timeToPeak",
      "Time to peak",
      "min",
      selected.metrics.timeToPeak,
      reference.metrics.timeToPeak,
    ],
    [
      "delta120",
      "Change at two hours",
      "mmol/L",
      selected.metrics.delta120,
      reference.metrics.delta120,
    ],
  ] as const;
  return {
    method: "symphony-meal-pair-v1",
    selectedId: selected.meal.id,
    referenceId: reference.meal.id,
    recipeKey: selected.recipeKey,
    direction: "selected minus reference",
    quantities: quantities.map(([key, label, unit, a, b]) => ({
      key,
      label,
      unit,
      selected: a,
      reference: b,
      difference: a - b,
    })),
    interpretation:
      "Two recorded occasions with the same declared recipe and portion. Differences describe these records, not a causal food effect, confidence interval or test of repeatability. Baselines are removed separately in the relative curve.",
  };
}
export function mealPairChartRows(
  selected: MealResponse,
  reference: MealResponse,
  incremental = true,
) {
  if (
    !mealPairComparison(
      [selected, reference],
      selected.meal.id,
      reference.meal.id,
    )
  )
    return [];
  const minutes = new Set(Array.from({ length: 31 }, (_, i) => i * 5 - 30));
  for (const event of [selected, reference])
    for (const p of event.curve)
      if (p.minute >= -30 && p.minute <= 120) minutes.add(p.minute);
  const value = (e: MealResponse, minute: number) => {
    const v = curveValue(e.curve, minute);
    return v === null ? null : v - (incremental ? e.baseline! : 0);
  };
  return [...minutes]
    .sort((a, b) => a - b)
    .map((minute) => ({
      minute,
      value: value(selected, minute),
      reference: value(reference, minute),
      observed: selected.curve.some((p) => Math.abs(p.minute - minute) < 1e-7),
      referenceObserved: reference.curve.some(
        (p) => Math.abs(p.minute - minute) < 1e-7,
      ),
      median: null,
      band: null,
      n: 0,
    }));
}
export function mealResponseCsvRows(
  events: MealResponse[],
  origin: string,
  timeZone: string,
): unknown[][] {
  const clock = glucoseDisplay(timeZone);
  return [
    [
      "meal_id",
      "meal_name",
      "meal_at_utc",
      "meal_at_local",
      "status",
      "reason",
      "carbs_g_recorded",
      "protein_g_recorded",
      "fat_g_recorded",
      "baseline_median_mmol_l",
      "baseline_mean_mmol_l",
      "supported_minutes",
      "support_percent",
      "positive_iauc_mmol_min_l",
      "net_iauc_mmol_min_l",
      "peak_mmol_l",
      "peak_rise_mmol_l",
      "time_to_peak_min",
      "at_120_mmol_l",
      "mean_baseline_iauc_mmol_min_l",
      "data_origin",
      "display_time_zone",
      "method",
    ],
    ...events.map((e) => [
      e.meal.id,
      e.meal.name,
      new Date(e.meal.at).toISOString(),
      clock.localIso(e.meal.at),
      e.status,
      e.reason,
      e.nutrients.carbs,
      e.nutrients.protein,
      e.nutrients.fat,
      e.baseline,
      e.baselineMean,
      e.supportMinutes,
      e.coverage,
      e.metrics?.iAuc ?? null,
      e.metrics?.netAuc ?? null,
      e.metrics?.peak ?? null,
      e.metrics?.peakRise ?? null,
      e.metrics?.timeToPeak ?? null,
      e.metrics?.at120 ?? null,
      e.metrics?.meanBaselineIAuc ?? null,
      origin,
      timeZone,
      MEAL_RESPONSE_METHOD,
    ]),
  ];
}
export async function prepareMealResponseReport(
  analysis: MealAnalysis,
  context: {
    origin: "personal-import" | "demonstration";
    timeZone: string;
    selectedMealId: string | null;
    comparisonMealId?: string | null;
    filters: {
      date: string;
      search: string;
      status: string;
      activity?: string;
    };
    eventIds: string[];
  },
  source: CgmStored,
  generatedAt = new Date().toISOString(),
  activityInput?: MealActivityInput,
) {
  const frozen = JSON.parse(
    JSON.stringify({ analysis, context, source, activityInput }),
  ) as {
    analysis: MealAnalysis;
    context: typeof context;
    source: CgmStored;
    activityInput?: MealActivityInput;
  };
  const events = frozen.analysis.events.filter((e) =>
    frozen.context.eventIds.includes(e.meal.id),
  );
  const activitySource = frozen.activityInput
    ? validateActivityInput(frozen.activityInput)
    : null;
  const activityContext = activitySource
    ? {
        format: "symphony-meal-activity-report-v1",
        method: MEAL_ACTIVITY_METHOD,
        input: activitySource,
        contexts: mealActivityContexts(
          events.map((e) => e.meal),
          activitySource,
        ),
        sourceSha256: await projectionDigest(activitySource),
        combinedInputSha256: await projectionDigest({
          source: frozen.source,
          meals: frozen.analysis.meals,
          activityInput: activitySource,
        }),
        limitation: MEAL_ACTIVITY_LIMIT,
      }
    : null;
  return {
    format: "symphony-meal-response-report-v1",
    generatedAt,
    method: MEAL_RESPONSE_METHOD,
    recipe: MEAL_RESPONSE_RECIPE,
    context: frozen.context,
    source: frozen.source,
    inputMeals: frozen.analysis.meals,
    normalizedReadings: frozen.analysis.readings,
    inputSha256: await projectionDigest({
      source: frozen.source,
      meals: frozen.analysis.meals,
    }),
    inputAudit: frozen.analysis.inputAudit,
    events,
    activityContext,
    selectedInsights: {
      method: MEAL_INSIGHTS_METHOD,
      phases: events.find((e) => e.meal.id === frozen.context.selectedMealId)
        ? mealPhaseSummary(
            events.find((e) => e.meal.id === frozen.context.selectedMealId)!,
          )
        : null,
      timing: events.some((e) => e.meal.id === frozen.context.selectedMealId)
        ? mealTimingSensitivity(frozen.analysis, frozen.context.selectedMealId!)
        : null,
    },
    comparison: mealPairComparison(
      events,
      frozen.context.selectedMealId,
      frozen.context.comparisonMealId,
    ),
    groups: responseGroups(events, frozen.context.timeZone).map(
      ({ rows, ...r }) => ({
        ...r,
        eventIds: rows.map((e) => e.meal.id),
      }),
    ),
    limitations: MEAL_RESPONSE_LIMITS,
  };
}
