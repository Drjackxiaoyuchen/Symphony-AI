// Backwards-compatible single-record helpers; the participant browser uses the data-free core.
import study from "../data/public-meal-study.json";
import reference from "../../docs/validation/public-meal-study-reference-2026-12-20.json";
import {
  analyzePublicMealStudy as analyzeCore,
  publicStudyReport as reportCore,
  publicStudyCsv as csvCore,
  type PublicStudyData,
  type PublicStudyReference,
} from "./public-meal-study-core";
import type { GlucoseWindow } from "./meal-response";
export type {
  PublicStudyData,
  PublicStudyReference,
  PublicStudyFood,
} from "./public-meal-study-core";
export { studyCurveRows } from "./public-meal-study-core";
export const PUBLIC_MEAL_STUDY: PublicStudyData = study;
export function analyzePublicMealStudy(
  data: PublicStudyData = study,
  ref: PublicStudyReference = reference,
) {
  return analyzeCore(data, ref);
}
export function publicStudyReport(
  selectedId: string,
  ids: string[],
  data: PublicStudyData = study,
  ref: PublicStudyReference = reference,
) {
  return reportCore(selectedId, ids, data, ref);
}
export function publicStudyCsv(
  events: GlucoseWindow[],
  data: PublicStudyData = study,
) {
  return csvCore(events, data);
}
