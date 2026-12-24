import { z } from "zod";
import { workoutSchema, type Workout } from "./personal-ledgers";
import type { MealTiming } from "./meal-response";
export const MEAL_ACTIVITY_METHOD = "symphony-meal-activity-v1";
export const MEAL_ACTIVITY_LIMIT =
  "Activity intervals use recorded starts and durations, not continuous wearable observation or verified intensity. No recorded overlap does not establish inactivity. Timing context does not isolate an exercise effect or alter glucose eligibility/metrics.";
export type MealActivityInput = {
  state: "recorded" | "not-recorded" | "unavailable";
  updatedAt: string | null;
  workouts: Workout[];
  reason?: string;
};
export function validateActivityInput(
  input: MealActivityInput,
): MealActivityInput {
  if (!["recorded", "not-recorded", "unavailable"].includes(input.state))
    throw Error("Unknown activity source state.");
  const workouts = workoutSchema.array().max(50000).parse(input.workouts);
  if (new Set(workouts.map((w) => w.id)).size !== workouts.length)
    throw Error("Activity record IDs must be unique.");
  if (input.state !== "recorded" && workouts.length)
    throw Error(
      "Unavailable/unrecorded activity sources cannot supply sessions.",
    );
  if (input.updatedAt !== null && !Number.isFinite(Date.parse(input.updatedAt)))
    throw Error("Invalid activity source update time.");
  return { ...input, workouts };
}
export type ActivityInterval = {
  id: string;
  name: string;
  type: Workout["type"];
  status: Workout["status"];
  start: string;
  end: string;
  startMinute: number;
  endMinute: number;
  durationMin: number;
  baselineMinutes: number;
  firstHourMinutes: number;
  secondHourMinutes: number;
};
// Half-open elapsed-minute intervals. Union prevents double counting overlap.
function mergeIntervals(intervals: [number, number][], lo: number, hi: number) {
  const clipped = intervals
    .map(([a, b]) => [Math.max(lo, a), Math.min(hi, b)] as [number, number])
    .filter(([a, b]) => b > a)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: [number, number][] = [];
  for (const [a, b] of clipped) {
    const last = merged.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  return merged;
}
export function intervalUnionMinutes(
  intervals: [number, number][],
  lo: number,
  hi: number,
) {
  return mergeIntervals(intervals, lo, hi).reduce(
    (sum, [a, b]) => sum + b - a,
    0,
  );
}
function lowerBound(times: number[], t: number) {
  let l = 0,
    r = times.length;
  while (l < r) {
    const m = (l + r) >>> 1;
    if (times[m] < t) l = m + 1;
    else r = m;
  }
  return l;
}
export function mealActivityContexts(
  meals: MealTiming[],
  input: MealActivityInput,
) {
  const source = validateActivityInput(input);
  const sessions = source.workouts
    .map((w) => ({
      workout: w,
      start: Date.parse(w.at),
      end: Date.parse(w.at) + w.durationMin * 60000,
    }))
    .sort(
      (a, b) => a.start - b.start || a.workout.id.localeCompare(b.workout.id),
    );
  const starts = sessions.map((s) => s.start);
  return meals.map((meal) => {
    const at = Date.parse(meal.at);
    if (!Number.isFinite(at))
      throw Error("Meal activity context needs a valid meal instant.");
    const lo = at - 30 * 60000,
      hi = at + 120 * 60000;
    const candidates = sessions
      .slice(lowerBound(starts, lo - 1440 * 60000), lowerBound(starts, hi))
      .filter((s) => s.end > lo);
    const intervals: ActivityInterval[] = candidates.map(
      ({ workout: w, start, end }) => {
        const a = (start - at) / 60000,
          b = (end - at) / 60000;
        const overlap = (lo: number, hi: number) =>
          Math.max(0, Math.min(hi, b) - Math.max(lo, a));
        return {
          id: w.id,
          name: w.name,
          type: w.type,
          status: w.status,
          start: new Date(start).toISOString(),
          end: new Date(end).toISOString(),
          startMinute: a,
          endMinute: b,
          durationMin: w.durationMin,
          baselineMinutes: overlap(-30, 0),
          firstHourMinutes: overlap(0, 60),
          secondHourMinutes: overlap(60, 120),
        };
      },
    );
    const completed = intervals.filter((s) => s.status === "completed"),
      planned = intervals.filter((s) => s.status === "planned"),
      ranges = completed.map(
        (s) => [s.startMinute, s.endMinute] as [number, number],
      );
    return {
      mealId: meal.id,
      mealAt: meal.at,
      mealStatus: meal.status,
      sourceState: source.state,
      status:
        source.state !== "recorded"
          ? source.state
          : completed.length
            ? ("logged-overlap" as const)
            : ("no-recorded-overlap" as const),
      baselineMinutes:
        source.state === "recorded"
          ? intervalUnionMinutes(ranges, -30, 0)
          : null,
      firstHourMinutes:
        source.state === "recorded"
          ? intervalUnionMinutes(ranges, 0, 60)
          : null,
      secondHourMinutes:
        source.state === "recorded"
          ? intervalUnionMinutes(ranges, 60, 120)
          : null,
      postMealMinutes:
        source.state === "recorded"
          ? intervalUnionMinutes(ranges, 0, 120)
          : null,
      completedCount: completed.length,
      plannedCount: planned.length,
      sessions: intervals,
    };
  });
}
export type MealActivityContext = ReturnType<
  typeof mealActivityContexts
>[number];
export function activityShadingRanges(
  context: MealActivityContext | undefined,
) {
  return context
    ? mergeIntervals(
        context.sessions
          .filter((s) => s.status === "completed")
          .map((s) => [s.startMinute, s.endMinute]),
        -30,
        120,
      )
    : [];
}
export function activityRows(
  contexts: MealActivityContext[],
  input: MealActivityInput,
): unknown[][] {
  return [
    [
      "meal_id",
      "meal_at_utc",
      "activity_source_state",
      "context_status",
      "session_id",
      "session_name",
      "session_type_recorded",
      "session_status",
      "session_start_utc",
      "session_end_utc",
      "start_minutes_from_meal",
      "end_minutes_from_meal",
      "recorded_duration_minutes",
      "session_baseline_overlap_minutes",
      "session_first_hour_overlap_minutes",
      "session_second_hour_overlap_minutes",
      "completed_baseline_union_minutes",
      "completed_first_hour_union_minutes",
      "completed_second_hour_union_minutes",
      "completed_post_meal_union_minutes",
      "method",
    ],
    ...contexts.flatMap((c) =>
      (c.sessions.length ? c.sessions : [null]).map((s) => [
        c.mealId,
        c.mealAt,
        input.state,
        c.status,
        s?.id ?? null,
        s?.name ?? null,
        s?.type ?? null,
        s?.status ?? null,
        s?.start ?? null,
        s?.end ?? null,
        s?.startMinute ?? null,
        s?.endMinute ?? null,
        s?.durationMin ?? null,
        s?.baselineMinutes ?? null,
        s?.firstHourMinutes ?? null,
        s?.secondHourMinutes ?? null,
        c.baselineMinutes,
        c.firstHourMinutes,
        c.secondHourMinutes,
        c.postMealMinutes,
        MEAL_ACTIVITY_METHOD,
      ]),
    ),
  ];
}
