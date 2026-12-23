import { writeFileSync } from "node:fs";
import { mealResponseExample } from "../../src/data/meal-response-example";
import {
  analyzeMealResponses,
  prepareMealResponseReport,
} from "../../src/lib/meal-response";
import {
  mealResponseHtml,
  mealTimingReportCsvRows,
  mealResponseReportCsvRows,
} from "../../src/lib/meal-response-report";
import { toCsv } from "../../src/lib/tabular";
async function main() {
  const { cgm, meals } = mealResponseExample(),
    analysis = analyzeMealResponses(cgm.readings, meals);
  const report = await prepareMealResponseReport(
    analysis,
    {
      origin: "demonstration",
      timeZone: "UTC",
      selectedMealId: "example-3-0",
      filters: { date: "all", search: "", status: "eaten" },
      eventIds: analysis.events
        .filter((e) => e.meal.status === "eaten")
        .map((e) => e.meal.id),
    },
    cgm,
    "2026-12-23T18:00:00Z",
  ); // fixed illustrative report timestamp
  writeFileSync(
    "docs/examples/meal-insights-synthetic.html",
    mealResponseHtml(report).replace(/[ \t]+$/gm, ""),
  );
  writeFileSync(
    "docs/examples/meal-insights-synthetic.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  writeFileSync(
    "docs/examples/meal-insights-synthetic.csv",
    toCsv(mealResponseReportCsvRows(report)).replace(/\r\n/g, "\n") + "\n",
  );
  writeFileSync(
    "docs/examples/meal-insights-timing-synthetic.csv",
    toCsv(mealTimingReportCsvRows(report)).replace(/\r\n/g, "\n") + "\n",
  );
  process.stdout.write(
    "Generated invented report fixtures, not personal findings.\n",
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
