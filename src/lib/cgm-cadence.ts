import {
  computeStats,
  validReadings,
  validateCadence,
  CGM_SUPPORT_METHOD,
  type CgmStored,
} from "./cgm";
import { buildCgmQuality, rangeBounds } from "./cgm-quality";

export const CGM_CADENCE_METHOD = "symphony-cgm-cadence-review-v1";
export function cadenceSensitivity(source: CgmStored, declared?: number) {
  if (declared !== undefined) validateCadence(declared);
  const inferred = computeStats(source.readings);
  if (!inferred) return [];
  // These are explicit scenarios, not estimates of the device's true cadence.
  const intervals = [
    ...new Set([1, 5, 15, ...(declared === undefined ? [] : [declared])]),
  ].sort((a, b) => a - b);
  const summarize = (
    stats: NonNullable<ReturnType<typeof computeStats>>,
    label: string,
  ) => ({
    label,
    cadenceMinutes: stats.cadence,
    cadenceSource: stats.cadenceSource,
    observedMinutes: stats.observedMinutes,
    windowMinutes: stats.elapsedMinutes,
    coverage: stats.coverage,
    mean: stats.avg,
    observedTir: stats.tir,
    bounds: rangeBounds(
      (stats.tir * stats.observedMinutes) / 100,
      stats.observedMinutes,
      stats.elapsedMinutes,
    )!,
  });
  return [
    summarize(inferred, "Automatic baseline"),
    ...intervals.map((c) =>
      summarize(computeStats(source.readings, c)!, `${c} min scenario`),
    ),
  ];
}
export function cadenceReviewReport(
  source: CgmStored,
  declared?: number,
  generatedAt = new Date().toISOString(),
) {
  if (declared !== undefined) validateCadence(declared);
  const readings = validReadings(source.readings);
  return {
    format: CGM_CADENCE_METHOD,
    product: "Symphony AI",
    generatedAt,
    source: {
      filename: source.sourceFile || "Previous upload",
      uploadedAt: source.uploadedAt,
      originalUnit: source.unit,
    },
    input: { normalizedUnit: "mmol/L", readings },
    analysis: {
      supportMethod: CGM_SUPPORT_METHOD,
      declaredCadenceMinutes: declared ?? null,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      summary: computeStats(readings, declared),
      quality: buildCgmQuality(readings, declared),
    },
    sensitivity: cadenceSensitivity({ ...source, readings }, declared),
    scope:
      "Current glucose view only. Reload, navigation or dataset replacement clears the declaration. Default personal reports, dashboard, hourly sample percentiles and meal analysis retain their existing methods. No stored readings or timestamps are changed.",
    assumptions: [
      "Left-hold each reading until min(next reading, reading time + cadence). The last reading contributes one cadence. Longer gaps stay missing; no interpolation or imputation.",
      "Each scenario has its own window, first reading to last reading + its cadence. Bounds across scenarios target different windows and are not confidence intervals or sensor-wear measurements.",
      "The declaration is user supplied, not independently verified sensor metadata. Whole minutes 1–30 are a product input bound, not a clinically recommended interval.",
      "Normalized instants are preserved. Calendar grouping uses the executing device time zone; original offset-free timestamp interpretation cannot be recovered from these readings.",
      "The export includes private glucose readings and source identifiers. Keep it private. No signature, original-file hash or clinical validation is implied.",
    ],
  };
}
