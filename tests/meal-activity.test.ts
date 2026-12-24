import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import {
  mealActivityContexts,
  activityShadingRanges,
  activityRows,
  type MealActivityInput,
} from "../src/lib/meal-activity";
import { mealActivityExample } from "../src/data/meal-activity-example";
import { mealResponseExample } from "../src/data/meal-response-example";
import {
  analyzeMealResponses,
  prepareMealResponseReport,
  mealTimingSensitivity,
} from "../src/lib/meal-response";
import {
  mealActivityReportCsvRows,
  mealResponseReportCsvRows,
  mealResponseHtml,
} from "../src/lib/meal-response-report";
import { projectionDigest } from "../src/lib/record-ownership";
import { toCsv } from "../src/lib/tabular";
const file = "docs/validation/meal-activity-reference-2026-12-24.json";
const fixture = JSON.parse(readFileSync(file, "utf8"));
const at = "2026-11-01T08:55:00Z",
  instant = (m: number) => new Date(Date.parse(at) + m * 60000).toISOString();
const meal = { id: "meal", at, status: "eaten" as const };
const example = mealResponseExample(),
  template = mealActivityExample(example.meals).workouts[0];
const near = (a: number | null, b: number) =>
  assert.ok(a !== null && Math.abs(a - b) < 1e-8, `${a} != ${b}`);
test("85 independent atomic-occupancy cases match all phase unions, session gates and indices", () => {
  assert.deepEqual(
    JSON.parse(
      execFileSync(
        "python3",
        ["scripts/benchmarks/meal-activity-reference.py"],
        { encoding: "utf8" },
      ),
    ),
    fixture,
  );
  for (const c of fixture.cases) {
    const input: MealActivityInput = {
      state: "recorded",
      updatedAt: at,
      workouts: c.sessions.map((s: any) => ({
        ...template,
        id: s.id,
        at: instant(s.start),
        durationMin: s.duration,
        status: s.status,
      })),
    };
    const before = JSON.stringify(input),
      result = mealActivityContexts([meal], input)[0];
    for (const k of [
      "baselineMinutes",
      "firstHourMinutes",
      "secondHourMinutes",
      "postMealMinutes",
    ] as const)
      near(result[k], c.expected[k]);
    assert.equal(result.completedCount, c.expected.completedCount);
    assert.equal(result.plannedCount, c.expected.plannedCount);
    assert.deepEqual(
      result.sessions.map((s) => s.id),
      c.expected.sessionIds,
    );
    assert.equal(JSON.stringify(input), before);
    near(
      result.firstHourMinutes! + result.secondHourMinutes!,
      result.postMealMinutes!,
    );
  }
});
test("overlap is counted once; planned sessions never shade a curve or inflate completed minutes", () => {
  const input = mealActivityExample(example.meals),
    c = mealActivityContexts(example.meals, input).find(
      (c) => c.mealId === "example-3-0",
    )!;
  assert.equal(c.baselineMinutes, 15);
  assert.equal(c.postMealMinutes, 25);
  assert.equal(c.firstHourMinutes, 25);
  assert.equal(c.secondHourMinutes, 0);
  assert.equal(c.completedCount, 3);
  assert.equal(c.plannedCount, 1);
  assert.deepEqual(activityShadingRanges(c), [
    [-20, -5],
    [20, 45],
  ]);
  const csv = activityRows([c], input);
  assert.equal(csv.length, 5);
});
test("missing, unreadable and explicitly empty sources preserve unknown versus zero logged minutes", () => {
  for (const state of ["not-recorded", "unavailable"] as const) {
    const c = mealActivityContexts([meal], {
      state,
      updatedAt: null,
      workouts: [],
    })[0];
    assert.equal(c.postMealMinutes, null);
    assert.equal(c.firstHourMinutes, null);
    assert.deepEqual(c.sessions, []);
  }
  const c = mealActivityContexts([meal], {
    state: "recorded",
    updatedAt: at,
    workouts: [],
  })[0];
  assert.equal(c.postMealMinutes, 0);
  assert.equal(c.status, "no-recorded-overlap");
});
test("invalid, duplicate or contradictory activity inputs fail without partial assignment", () => {
  const input: MealActivityInput = {
    state: "recorded",
    updatedAt: at,
    workouts: [template],
  };
  for (const patch of [
    { durationMin: 0 },
    { durationMin: -1 },
    { durationMin: Infinity },
    { at: "bad" },
    { status: "unknown" },
  ])
    assert.throws(() =>
      mealActivityContexts([meal], {
        ...input,
        workouts: [{ ...template, ...patch } as any],
      }),
    );
  assert.throws(
    () =>
      mealActivityContexts([meal], {
        ...input,
        workouts: [template, template],
      }),
    /unique/,
  );
  assert.throws(
    () => mealActivityContexts([meal], { ...input, state: "unavailable" }),
    /cannot supply/,
  );
});
test("absolute-time arithmetic survives midnight, DST folds and differing offset labels", () => {
  const input: MealActivityInput = {
    state: "recorded",
    updatedAt: at,
    workouts: [
      { ...template, at: "2026-11-01T01:55:00-07:00", durationMin: 30 },
    ],
  };
  const a = mealActivityContexts(
    [{ ...meal, at: "2026-11-01T01:55:00-07:00" }],
    input,
  )[0];
  assert.equal(a.postMealMinutes, 30);
  assert.equal(a.sessions[0].end, "2026-11-01T09:25:00.000Z");
  const b = mealActivityContexts(
    [{ ...meal, at: "2026-11-01T08:55:00Z" }],
    input,
  )[0];
  assert.equal(a.postMealMinutes, b.postMealMinutes);
  const midnight = mealActivityContexts(
    [{ ...meal, at: "2026-12-23T23:55:00Z" }],
    {
      ...input,
      workouts: [{ ...template, at: "2026-12-24T00:05:00Z", durationMin: 20 }],
    },
  )[0];
  assert.equal(midnight.postMealMinutes, 20);
  assert.equal(midnight.sessions[0].startMinute, 10);
});
test("frozen full-input reports replay context, preserve CGM estimands and bind activity separately", async () => {
  const a = analyzeMealResponses(example.cgm.readings, example.meals),
    input = mealActivityExample(example.meals),
    before = JSON.stringify(a);
  const context = {
    origin: "demonstration" as const,
    timeZone: "UTC",
    selectedMealId: "example-3-0",
    comparisonMealId: "example-1-0",
    filters: { date: "all", search: "", status: "ready", activity: "post" },
    eventIds: ["example-3-0", "example-1-0"],
  };
  const frozen = structuredClone(input),
    pending = prepareMealResponseReport(
      a,
      context,
      example.cgm,
      "2026-12-24T17:00:00Z",
      input,
    );
  input.workouts[0].name = "late edit";
  input.workouts[0].durationMin = 1;
  const r = await pending,
    legacy = await prepareMealResponseReport(a, context, example.cgm);
  assert.equal(JSON.stringify(a), before);
  assert.deepEqual(r.events, legacy.events);
  assert.deepEqual(
    r.selectedInsights.timing,
    mealTimingSensitivity(a, context.selectedMealId),
  );
  assert.equal(r.inputSha256, legacy.inputSha256);
  assert.deepEqual(r.activityContext!.input, frozen);
  assert.equal(r.activityContext!.input.workouts.length, 6);
  assert.equal(r.activityContext!.contexts.length, 2);
  assert.deepEqual(
    r.activityContext!.contexts,
    mealActivityContexts(
      r.events.map((e) => e.meal),
      r.activityContext!.input,
    ),
  );
  assert.equal(r.activityContext!.sourceSha256, await projectionDigest(frozen));
  assert.equal(
    r.activityContext!.combinedInputSha256,
    await projectionDigest({
      source: r.source,
      meals: r.inputMeals,
      activityInput: frozen,
    }),
  );
  assert.equal(legacy.activityContext, null);
  const rows = mealResponseReportCsvRows(r),
    ix = rows[0].indexOf("completed_post_meal_union_minutes");
  assert.equal(rows.find((row) => row[0] === "example-3-0")![ix], 25);
  const activity = mealActivityReportCsvRows(r);
  assert.ok(
    activity.slice(1).every((row) => row.length === activity[0].length),
  );
  assert.ok(mealResponseHtml(r).includes("Activity alongside this meal"));
});
test("CSV and HTML preserve unknowns, held glucose outputs and escaped source labels", async () => {
  const a = analyzeMealResponses(example.cgm.readings, example.meals),
    input = mealActivityExample(example.meals);
  input.workouts[1].name = "<script>alert(1)</script>";
  const context = {
    origin: "demonstration" as const,
    timeZone: "UTC",
    selectedMealId: "example-3-0",
    filters: { date: "all", search: "", status: "eaten" },
    eventIds: a.events.map((e) => e.meal.id),
  };
  const r = await prepareMealResponseReport(
      a,
      context,
      example.cgm,
      undefined,
      input,
    ),
    html = mealResponseHtml(r);
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes('fill-opacity="0.12"'));
  const missing = await prepareMealResponseReport(
    a,
    context,
    example.cgm,
    undefined,
    { state: "not-recorded", updatedAt: null, workouts: [] },
  );
  const rows = mealActivityReportCsvRows(missing),
    index = rows[0].indexOf("completed_post_meal_union_minutes");
  assert.ok(rows.slice(1).every((row) => row[index] === null));
  assert.equal(
    missing.events.find((e) => e.meal.id === "example-gap")!.metrics,
    null,
  );
  input.workouts[1].name = '=HYPERLINK("bad")';
  const r2 = await prepareMealResponseReport(
    a,
    context,
    example.cgm,
    undefined,
    input,
  );
  assert.ok(toCsv(mealActivityReportCsvRows(r2)).includes("'=HYPERLINK"));
});
