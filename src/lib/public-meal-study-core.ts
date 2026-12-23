import {
  analyzeMealTimings,
  curveValue,
  MEAL_RESPONSE_METHOD,
  type GlucoseWindow,
  mealPhaseSummary,
  mealTimingSensitivity,
  MEAL_INSIGHTS_METHOD,
} from "./meal-response";
import { projectionDigest } from "./record-ownership";
export type PublicStudyFood = {
  sourceRow: number;
  name: string;
  amount: string;
  unit: string;
  kcal: number | null;
  carbs: number | null;
  protein: number | null;
  fat: number | null;
  fiber: number | null;
  timingBasis?: string;
  sourceDate?: string;
  sourceTimeField?: string;
  sourceTimeBegin?: string;
};
export type PublicStudySource = {
  dataset: string;
  version: string;
  participant: string;
  url: string;
  doi: string;
  authors: string;
  license: string;
  licenseUrl: string;
  accessDate: string;
  files: { url: string; sha256: string; bytes: number }[];
  notice: string;
};
export type PublicStudyData = {
  source: PublicStudySource;
  audit: {
    cgmRows: number;
    nonEgvRows: number;
    invalidEgvRows: number;
    foodRows: number;
    invalidFoodRows: number;
    separateDateTimeRows?: number[];
  };
  clockConvention: string;
  conversion: string;
  readings: { t: string; v: number }[];
  events: {
    id: string;
    at: string;
    status: string;
    sourceTime: string;
    name: string;
    foods: PublicStudyFood[];
  }[];
};
export type PublicStudyReference = {
  source: { participant: string };
  expected: {
    id: string;
    status: string;
    baseline: number | null;
    supportMinutes: number;
    metrics: GlucoseWindow["metrics"];
  }[];
};
export function analyzePublicMealStudy(
  studyData: PublicStudyData,
  referenceData: PublicStudyReference,
) {
  const study = studyData;
  const model = analyzeMealTimings(
    study.readings,
    study.events.map((e) => ({ id: e.id, at: e.at, status: "eaten" as const })),
  );
  const referenceComplete =
    referenceData.source.participant === study.source.participant &&
    referenceData.expected.length > 0 &&
    referenceData.expected.length === model.events.length &&
    new Set(referenceData.expected.map((e) => e.id)).size ===
      model.events.length &&
    referenceData.expected.every((e) =>
      model.events.some((r) => r.meal.id === e.id),
    );
  const verification = referenceData.expected.map((expected) => {
    const result = model.events.find((e) => e.meal.id === expected.id);
    if (!result) return { id: expected.id, match: false };
    const same = (a: number | null, b: number | null) =>
      a === null || b === null ? a === b : Math.abs(a - b) < 1e-7;
    const match =
      result.status === expected.status &&
      same(result.baseline, expected.baseline) &&
      same(result.supportMinutes, expected.supportMinutes) &&
      (result.metrics === null || expected.metrics === null
        ? result.metrics === expected.metrics
        : Object.entries(expected.metrics).every(([k, v]) =>
            same(result.metrics![k as keyof typeof result.metrics], v),
          ));
    return { id: expected.id, match };
  });
  return { ...model, verification, referenceComplete };
}
export function studyCurveRows(event: GlucoseWindow, incremental: boolean) {
  const minutes = new Set(Array.from({ length: 31 }, (_, i) => i * 5 - 30));
  event.curve
    .filter((p) => p.minute >= -30 && p.minute <= 120)
    .forEach((p) => minutes.add(p.minute));
  return [...minutes]
    .sort((a, b) => a - b)
    .map((minute) => {
      const raw = curveValue(event.curve, minute);
      return {
        minute,
        value:
          raw === null || (incremental && event.baseline === null)
            ? null
            : raw - (incremental ? event.baseline! : 0),
        observed: event.curve.some((p) => Math.abs(p.minute - minute) < 1e-7),
      };
    });
}
export async function publicStudyReport(
  selectedId: string,
  ids: string[],
  studyData: PublicStudyData,
  referenceData: PublicStudyReference,
) {
  const study = studyData;
  const model = analyzePublicMealStudy(study, referenceData);
  if (!model.referenceComplete || model.verification.some((v) => !v.match))
    throw Error("Public study reference mismatch. Review before exporting.");
  const input = JSON.parse(JSON.stringify(study)) as typeof study;
  return {
    format: "symphony-public-meal-study-v1",
    origin: "public-study",
    method: MEAL_RESPONSE_METHOD,
    generatedAt: new Date().toISOString(),
    selectedId,
    input,
    selectedInsights: {
      method: MEAL_INSIGHTS_METHOD,
      phases:
        ids.includes(selectedId) &&
        model.events.some((e) => e.meal.id === selectedId)
          ? mealPhaseSummary(
              model.events.find((e) => e.meal.id === selectedId)!,
            )
          : null,
      timing: ids.includes(selectedId)
        ? mealTimingSensitivity(model, selectedId)
        : null,
      clockConvention: study.clockConvention,
    },
    events: model.events.filter((e) => ids.includes(e.meal.id)),
    inputSha256: await projectionDigest(input),
    verification: model.verification,
    limitations: [
      "This export contains one selected public participant. Catalog counts describe source availability, not clinical reliability, population estimates or personal results.",
      "Source clock labels use a numerical anchor only; true UTC offset and elapsed time across an unrecorded clock change are not established.",
      "Exact-time food rows are grouped; no near-time merging, recipe verification, portion conversion or nutrient imputation.",
      "Recorded nutrients and quantities are retained as supplied and not interpreted as complete meal totals.",
      "Observational CGM responses; no diagnosis, food-effect or predictive model is established.",
    ],
  };
}
export function publicStudyCsv(
  events: GlucoseWindow[],
  studyData: PublicStudyData,
): unknown[][] {
  const study = studyData;
  return [
    [
      "event_id",
      "source_wall_clock",
      "food_log_labels",
      "status",
      "reason",
      "baseline_mmol_l",
      "supported_minutes",
      "positive_iauc_mmol_min_l",
      "net_iauc_mmol_min_l",
      "peak_rise_mmol_l",
      "time_to_peak_min",
      "delta_120_mmol_l",
      "data_origin",
      "participant_id",
      "source_url",
      "source_license_url",
      "clock_convention",
    ],
    ...events.map((e) => {
      const source = study.events.find((row) => row.id === e.meal.id);
      if (!source)
        throw Error(
          "Event does not belong to the selected public participant.",
        );
      return [
        source.id,
        source.sourceTime,
        source.name,
        e.status,
        e.reason,
        e.baseline,
        e.supportMinutes,
        e.metrics?.iAuc ?? null,
        e.metrics?.netAuc ?? null,
        e.metrics?.peakRise ?? null,
        e.metrics?.timeToPeak ?? null,
        e.metrics?.delta120 ?? null,
        "public-study",
        study.source.participant,
        study.source.url,
        study.source.licenseUrl,
        study.clockConvention,
      ];
    }),
  ];
}
