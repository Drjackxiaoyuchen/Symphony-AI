import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { mealResponseExample } from "../../src/data/meal-response-example";
import { mealActivityExample } from "../../src/data/meal-activity-example";
import {
  mealActivityContexts,
  type MealActivityInput,
} from "../../src/lib/meal-activity";
import {
  analyzeMealResponses,
  prepareMealResponseReport,
} from "../../src/lib/meal-response";
import {
  mealActivityReportCsvRows,
  mealResponseReportCsvRows,
  mealResponseHtml,
} from "../../src/lib/meal-response-report";
import { toCsv } from "../../src/lib/tabular";
async function main() {
  const example = mealResponseExample(),
    analysis = analyzeMealResponses(example.cgm.readings, example.meals),
    input = mealActivityExample(example.meals);
  const report = await prepareMealResponseReport(
    analysis,
    {
      origin: "demonstration",
      timeZone: "UTC",
      selectedMealId: "example-3-0",
      comparisonMealId: "example-1-0",
      filters: { date: "all", search: "", status: "eaten", activity: "all" },
      eventIds: analysis.events
        .filter((e) => e.meal.status === "eaten")
        .map((e) => e.meal.id),
    },
    example.cgm,
    "2026-12-24T17:00:00Z",
    input,
  );
  writeFileSync(
    "docs/examples/meal-activity-synthetic.html",
    mealResponseHtml(report).replace(/[ \t]+$/gm, ""),
  );
  writeFileSync(
    "docs/examples/meal-activity-synthetic.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  writeFileSync(
    "docs/examples/meal-activity-synthetic.csv",
    toCsv(mealActivityReportCsvRows(report)).replace(/\r\n/g, "\n") + "\n",
  );
  writeFileSync(
    "docs/examples/meal-activity-meals-synthetic.csv",
    toCsv(mealResponseReportCsvRows(report)).replace(/\r\n/g, "\n") + "\n",
  );
  const at = Date.parse("2026-01-01T00:00:00Z"),
    template = input.workouts[0],
    large: MealActivityInput = {
      state: "recorded",
      updatedAt: "2026-12-24T00:00:00Z",
      workouts: Array.from({ length: 10000 }, (_, i) => ({
        ...template,
        id: `bench-${i}`,
        at: new Date(at + i * 15 * 60000).toISOString(),
        durationMin: 20 + (i % 3) * 10,
        status: i % 4 === 0 ? "planned" : "completed",
      })),
    },
    meals = Array.from({ length: 1000 }, (_, i) => ({
      id: `meal-${i}`,
      at: new Date(at + (30 + i * 120) * 60000).toISOString(),
      status: "eaten" as const,
    })),
    before = JSON.stringify(large);
  const start = performance.now(),
    contexts = mealActivityContexts(meals, large),
    elapsedMs = performance.now() - start;
  assert.equal(JSON.stringify(large), before);
  writeFileSync(
    "docs/validation/meal-activity-performance-2026-12-24.json",
    JSON.stringify(
      {
        runtime: process.version,
        origin: "invented workload",
        workouts: large.workouts.length,
        meals: meals.length,
        returnedContexts: contexts.length,
        returnedSessionRows: contexts.reduce(
          (s, c) => s + c.sessions.length,
          0,
        ),
        elapsedMs,
        sourceUnchanged: true,
        note: "One local Node observation, not browser/clinical performance or a cross-machine latency guarantee.",
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    "Generated invented activity report and one local performance observation.",
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
