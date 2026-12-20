import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  analyzeMealTimings,
  analyzeMealResponses,
} from "../src/lib/meal-response";
import { mealResponseExample } from "../src/data/meal-response-example";
import {
  PUBLIC_MEAL_STUDY as study,
  analyzePublicMealStudy,
  studyCurveRows,
  publicStudyReport,
  publicStudyCsv,
} from "../src/lib/public-meal-study";
test("all 44 fixed public eating occasions match the independent rational eligibility and metric oracle", () => {
  const model = analyzePublicMealStudy();
  assert.equal(model.verification.length, 44);
  assert.ok(model.verification.every((e) => e.match));
  assert.deepEqual(model.counts, {
    eaten: 44,
    planned: 0,
    ready: 18,
    held: 26,
  });
  assert.equal(model.readings.length, 2561);
  const first = model.events[0];
  assert.ok(Math.abs(first.metrics!.iAuc - 331.75911314138057) < 1e-7);
  assert.ok(Math.abs(first.metrics!.timeToPeak - 48.53333333333333) < 1e-7);
  assert.equal(model.events[1].metrics!.iAuc, 0);
  assert.ok(model.events[1].metrics!.netAuc < 0);
});
test("timing-only extraction preserves the previous full personal response reference exactly", () => {
  const saved = JSON.parse(
    readFileSync(
      "docs/validation/meal-response-example-2026-12-17.json",
      "utf8",
    ),
  );
  const a = analyzeMealResponses(saved.source.readings, saved.inputMeals);
  assert.deepEqual(
    a.events.filter((e) => saved.context.eventIds.includes(e.meal.id)),
    saved.events,
  );
  const d = mealResponseExample(),
    timing = analyzeMealTimings(d.cgm.readings, d.meals);
  assert.deepEqual(
    timing.counts,
    analyzeMealResponses(d.cgm.readings, d.meals).counts,
  );
  assert.ok(
    timing.events.every((e) => !("foods" in e.meal) && !("nutrients" in e)),
  );
  assert.throws(
    () => analyzeMealResponses(d.cgm.readings, [{ ...d.meals[0], foods: [] }]),
    /./,
  );
  assert.throws(
    () =>
      analyzeMealTimings(
        [],
        [{ id: "bad", at: "not-an-instant", status: "eaten" }],
      ),
    /./,
  );
  assert.throws(
    () => analyzeMealTimings([], [d.meals[0], d.meals[0]]),
    /unique/,
  );
});
test("public extract retains missing food fields and reported portion units without inventing grams or meal totals", () => {
  assert.equal(study.audit.foodRows, 61);
  assert.equal(
    study.events.reduce((s, e) => s + e.foods.length, 0),
    61,
  );
  assert.equal(study.audit.nonEgvRows, 12);
  assert.equal(study.audit.invalidEgvRows, 0);
  const foods = study.events.flatMap<
    (typeof study.events)[number]["foods"][number]
  >((e) => e.foods);
  assert.ok(foods.some((f) => f.fat === null));
  assert.ok(foods.some((f) => f.unit === "fluid ounce"));
  assert.ok(foods.every((f) => !("grams" in f) && !("kcal100" in f)));
  assert.ok(!JSON.stringify(study).includes("DateOfBirth"));
  assert.equal(study.source.version, "1.1.3");
  assert.ok(study.source.files.every((f) => f.sha256.length === 64));
  assert.ok(study.clockConvention.includes("not a verified UTC offset"));
});
test("source jitter and each true zero are preserved; held outcomes remain blank in CSV", () => {
  const a = analyzePublicMealStudy(),
    first = a.events[0],
    rows = studyCurveRows(first, true),
    absolute = studyCurveRows(first, false);
  assert.ok(
    rows.some(
      (r) => Math.abs(r.minute - 48.53333333333333) < 1e-7 && r.observed,
    ),
  );
  rows.forEach((r, i) => {
    if (r.value !== null)
      assert.ok(
        Math.abs(absolute[i].value! - r.value - first.baseline!) < 1e-9,
      );
  });
  assert.ok(
    studyCurveRows({ ...first, baseline: null }, true).every(
      (r) => r.value === null,
    ),
  );
  const csv = publicStudyCsv(a.events),
    area = csv[0].indexOf("positive_iauc_mmol_min_l");
  assert.equal(csv[2][area], 0);
  a.events.forEach((e, i) => {
    if (e.status !== "ready") assert.equal(csv[i + 1][area], null);
  });
  assert.ok(csv[0].includes("source_wall_clock"));
  assert.ok(!csv[0].includes("meal_at_utc"));
});
test("study exports contain only attributed public inputs and preserve the selected scope", async () => {
  const a = analyzePublicMealStudy(),
    ids = a.events.filter((e) => e.status === "ready").map((e) => e.meal.id);
  const report = await publicStudyReport(ids[0], ids);
  assert.equal(report.origin, "public-study");
  assert.equal(report.events.length, 18);
  assert.equal(report.input.readings.length, 2561);
  assert.equal(report.input.events.length, 44);
  assert.equal(report.inputSha256.length, 64);
  assert.equal(report.selectedId, ids[0]);
  assert.ok(report.input.source.licenseUrl.includes("/by/1-0/"));
  assert.ok(!("personal" in report));
  assert.deepEqual(
    analyzeMealTimings(
      report.input.readings,
      report.input.events.map((e) => ({ ...e, status: "eaten" as const })),
    ).events.filter((e) => ids.includes(e.meal.id)),
    report.events,
  );
});
