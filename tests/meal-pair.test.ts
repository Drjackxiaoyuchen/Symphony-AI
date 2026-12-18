import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  analyzeMealResponses,
  mealPairComparison,
  mealPairChartRows,
  prepareMealResponseReport,
} from "../src/lib/meal-response";
import {
  mealResponseHtml,
  mealResponseReportCsvRows,
} from "../src/lib/meal-response-report";
import { mealResponseExample } from "../src/data/meal-response-example";
const near = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);
const example = () => {
  const d = mealResponseExample();
  return { d, a: analyzeMealResponses(d.cgm.readings, d.meals) };
};
test("30 pairs of independently specified irregular windows reproduce signed quantity differences", () => {
  const cases = JSON.parse(
    readFileSync(
      "docs/validation/meal-response-reference-2026-12-17.json",
      "utf8",
    ),
  ).pipelineCases;
  const template = mealResponseExample().meals[0];
  for (let i = 0; i < cases.length; i += 2) {
    const events = cases
      .slice(i, i + 2)
      .map(
        (c: any, j: number) =>
          analyzeMealResponses(c.readings, [
            { ...template, id: `pair-${j}`, at: c.at },
          ]).events[0],
      );
    const pair = mealPairComparison(events, "pair-0", "pair-1")!;
    assert.ok(pair);
    for (const [quantity, key] of [
      ["iAuc", "positive"],
      ["netAuc", "net"],
      ["peakRise", "peakRise"],
      ["timeToPeak", "timeToPeak"],
      ["delta120", "delta120"],
    ]) {
      const q = pair.quantities.find((q) => q.key === quantity)!;
      near(q.difference, cases[i].expected[key] - cases[i + 1].expected[key]);
    }
    const reverse = mealPairComparison(events, "pair-1", "pair-0")!;
    pair.quantities.forEach((q, j) =>
      near(q.difference, -reverse.quantities[j].difference),
    );
  }
});
test("comparison rejects self, held, missing, changed-recipe and changed-portion pairs", () => {
  const { a } = example(),
    one = a.events.find((e) => e.meal.id === "example-3-0")!;
  for (const id of [one.meal.id, "missing", "example-gap", "example-3-1", null])
    assert.equal(mealPairComparison(a.events, one.meal.id, id), null);
  const changed = structuredClone(one);
  changed.meal.id = "changed";
  changed.recipeKey += "different-portion";
  assert.equal(
    mealPairComparison([one, changed], one.meal.id, "changed"),
    null,
  );
  changed.recipeKey = one.recipeKey;
  changed.status = "planned";
  changed.metrics = null;
  assert.deepEqual(mealPairChartRows(one, changed), []);
});
test("both original sample grids survive and each relative curve removes its own baseline", () => {
  const { a } = example(),
    one = a.events.find((e) => e.meal.id === "example-3-0")!,
    two = a.events.find((e) => e.meal.id === "example-2-0")!;
  const r = structuredClone(two);
  r.curve.push({ minute: 37.25, glucose: 7.25 });
  r.curve.sort((x, y) => x.minute - y.minute);
  const relative = mealPairChartRows(one, r),
    absolute = mealPairChartRows(one, r, false);
  assert.ok(relative.some((p) => p.minute === 37.25 && p.referenceObserved));
  for (let i = 0; i < relative.length; i++) {
    if (relative[i].value !== null)
      near(absolute[i].value! - relative[i].value!, one.baseline!);
    if (relative[i].reference !== null)
      near(absolute[i].reference! - relative[i].reference!, two.baseline!);
  }
  const reverse = mealPairChartRows(r, one);
  assert.deepEqual(
    relative.map((p) => p.minute),
    reverse.map((p) => p.minute),
  );
  relative.forEach((p, i) => {
    assert.equal(p.value, reverse[i].reference);
    assert.equal(p.reference, reverse[i].value);
  });
});
test("zero exposure and zero differences remain numbers without percent-change or ratio claims", () => {
  const { a } = example(),
    one = structuredClone(a.events.find((e) => e.meal.id === "example-3-0")!);
  one.metrics!.iAuc = 0;
  one.metrics!.netAuc = -120;
  const two = structuredClone(one);
  two.meal.id = "zero-repeat";
  const p = mealPairComparison([one, two], one.meal.id, two.meal.id)!;
  assert.ok(p.quantities.every((q) => q.difference === 0));
  assert.ok(!JSON.stringify(p).includes("percent"));
});
test("frozen pair context replays in JSON and appears only on selected CSV row and in readable HTML", async () => {
  const { a, d } = example(),
    context = {
      origin: "demonstration" as const,
      timeZone: "Asia/Shanghai",
      selectedMealId: "example-3-0",
      comparisonMealId: "example-2-0",
      filters: { date: "all", search: "", status: "eaten" },
      eventIds: a.events
        .filter((e) => e.meal.status === "eaten")
        .map((e) => e.meal.id),
    };
  const pending = prepareMealResponseReport(a, context, d.cgm);
  context.comparisonMealId = "example-1-0";
  const r = await pending;
  assert.equal(r.comparison!.referenceId, "example-2-0");
  assert.deepEqual(
    r.comparison,
    mealPairComparison(
      r.events,
      r.context.selectedMealId,
      r.context.comparisonMealId,
    ),
  );
  const csv = mealResponseReportCsvRows(r),
    column = csv[0].indexOf("comparison_reference_meal_id");
  assert.equal(csv.filter((row, i) => i > 0 && row[column] !== null).length, 1);
  assert.equal(
    csv.find((row) => row[0] === "example-3-0")![column],
    "example-2-0",
  );
  const html = mealResponseHtml(r);
  assert.ok(html.includes("Same recipe · two occasions"));
  assert.ok(html.includes("selected − reference"));
  assert.ok(html.includes('stroke-dasharray="7 4"'));
  assert.ok(html.includes("SIMULATED EXAMPLE"));
});
test("filtered-out reference cannot leak into the pair report; old contexts remain valid", async () => {
  const { a, d } = example(),
    context = {
      origin: "demonstration" as const,
      timeZone: "UTC",
      selectedMealId: "example-3-0",
      comparisonMealId: "example-2-0",
      filters: { date: "2026-12-03", search: "", status: "eaten" },
      eventIds: ["example-3-0"],
    };
  const filtered = await prepareMealResponseReport(a, context, d.cgm);
  assert.equal(filtered.comparison, null);
  const { comparisonMealId, ...old } = context;
  const legacy = await prepareMealResponseReport(a, old, d.cgm);
  assert.equal(legacy.comparison, null);
  assert.ok(!mealResponseHtml(legacy).includes("Same recipe · two occasions"));
});
