import study from "../data/public-meal-study.json";
import reference from "../../docs/validation/public-meal-study-reference-2026-12-20.json";
import {
  analyzeMealTimings,
  curveValue,
  MEAL_RESPONSE_METHOD,
  type GlucoseWindow,
} from "./meal-response";
import { projectionDigest } from "./record-ownership";
export const PUBLIC_MEAL_STUDY = study;
export function analyzePublicMealStudy() {
  const model = analyzeMealTimings(
    study.readings,
    study.events.map((e) => ({ id: e.id, at: e.at, status: "eaten" as const })),
  );
  const verification = reference.expected.map((expected) => {
    const result = model.events.find((e) => e.meal.id === expected.id)!;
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
  return { ...model, verification };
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
export async function publicStudyReport(selectedId: string, ids: string[]) {
  const model = analyzePublicMealStudy();
  if (model.verification.some((v) => !v.match))
    throw Error("Public study reference mismatch. Review before exporting.");
  const input = JSON.parse(JSON.stringify(study)) as typeof study;
  return {
    format: "symphony-public-meal-study-v1",
    origin: "public-study",
    method: MEAL_RESPONSE_METHOD,
    generatedAt: new Date().toISOString(),
    selectedId,
    input,
    events: model.events.filter((e) => ids.includes(e.meal.id)),
    inputSha256: await projectionDigest(input),
    verification: model.verification,
    limitations: [
      "A single fixed public participant, not a clinical cohort evaluation or personal result.",
      "Source clock labels use a numerical anchor only; true UTC offset and elapsed time across an unrecorded clock change are not established.",
      "Exact-time food rows are grouped; no near-time merging, recipe verification, portion conversion or nutrient imputation.",
      "Recorded nutrients and quantities are retained as supplied and not interpreted as complete meal totals.",
      "Observational CGM responses; no diagnosis, food-effect or predictive model is established.",
    ],
  };
}
export function publicStudyCsv(events: GlucoseWindow[]): unknown[][] {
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
      "source_url",
      "source_license_url",
      "clock_convention",
    ],
    ...events.map((e) => {
      const source = study.events.find((row) => row.id === e.meal.id)!;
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
        study.source.url,
        study.source.licenseUrl,
        study.clockConvention,
      ];
    }),
  ];
}
