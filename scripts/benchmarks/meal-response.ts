import { writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import {
  analyzeMealResponses,
  responseGroups,
  responseChartRows,
  prepareMealResponseReport,
} from "../../src/lib/meal-response";
import {
  mealResponseHtml,
  mealResponseReportCsvRows,
} from "../../src/lib/meal-response-report";
import { mealResponseExample } from "../../src/data/meal-response-example";
import { toCsv } from "../../src/lib/tabular";
async function run() {
  const demo = mealResponseExample(),
    a = analyzeMealResponses(demo.cgm.readings, demo.meals),
    events = a.events.filter((e) => e.meal.status === "eaten"),
    report = await prepareMealResponseReport(
      a,
      {
        origin: "demonstration",
        timeZone: "Asia/Shanghai",
        selectedMealId: "example-3-0",
        filters: { date: "all", search: "", status: "eaten" },
        eventIds: events.map((e) => e.meal.id),
      },
      demo.cgm,
      "2026-12-17T00:00:00Z",
    );
  writeFileSync(
    "docs/validation/meal-response-example-2026-12-17.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  writeFileSync(
    "docs/validation/meal-response-example-2026-12-17.csv",
    toCsv(mealResponseReportCsvRows(report)),
  );
  writeFileSync(
    "docs/examples/meal-response-report-synthetic.html",
    mealResponseHtml(report),
  );
  if (process.argv.includes("--artifacts-only")) return;
  const start = Date.parse("2026-11-01T00:00:00Z"),
    meals = Array.from({ length: 90 }, (_, i) => ({
      ...demo.meals[i % 3],
      id: "bench-" + i,
      at: new Date(
        start + Math.floor(i / 3) * 86400000 + (8 + (i % 3) * 5) * 3600000,
      ).toISOString(),
    }));
  const times = meals.map((m) => Date.parse(m.at)),
    readings = Array.from({ length: 8640 }, (_, i) => {
      const t = start + i * 300000,
        meal = times.findIndex((at) => t >= at && t <= at + 7200000),
        m = meal < 0 ? -1 : (t - times[meal]) / 60000,
        rise =
          m < 0
            ? 0
            : (1 + (meal % 3) * 0.5) * Math.max(0, 1 - Math.abs(m - 60) / 60);
      return { t: new Date(t).toISOString(), v: 5 + rise };
    });
  const before = JSON.stringify({ readings, meals }),
    begin = performance.now(),
    analysis = analyzeMealResponses(readings, meals),
    analyzeMs = performance.now() - begin,
    g = responseGroups(analysis.events, "UTC")[0],
    t = performance.now(),
    chart = responseChartRows(g.rows[0], g.rows, true),
    chartMs = performance.now() - t;
  writeFileSync(
    "docs/validation/meal-response-performance-2026-12-17.json",
    JSON.stringify(
      {
        date: "2026-12-17",
        syntheticOnly: true,
        node: process.version,
        readings: readings.length,
        meals: meals.length,
        ready: analysis.counts.ready,
        analyzeMs,
        chartMs,
        chartPoints: chart.length,
        sourceUnchanged: before === JSON.stringify({ readings, meals }),
        limits:
          "One local Node observation, not browser latency, clinical validity or model performance.",
      },
      null,
      2,
    ) + "\n",
  );
  console.log({
    example: report.events.length,
    groups: report.groups.length,
    ready: analysis.counts.ready,
    analyzeMs,
    chartMs,
  });
}
run();
