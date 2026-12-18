import { writeFileSync } from "node:fs";
import { mealResponseExample } from "../../src/data/meal-response-example";
import {
  analyzeMealResponses,
  prepareMealResponseReport,
} from "../../src/lib/meal-response";
import {
  mealResponseHtml,
  mealResponseReportCsvRows,
} from "../../src/lib/meal-response-report";
import { toCsv } from "../../src/lib/tabular";
async function run() {
  const d = mealResponseExample(),
    a = analyzeMealResponses(d.cgm.readings, d.meals),
    report = await prepareMealResponseReport(
      a,
      {
        origin: "demonstration",
        timeZone: "Asia/Shanghai",
        selectedMealId: "example-3-0",
        comparisonMealId: "example-2-0",
        filters: { date: "all", search: "", status: "eaten" },
        eventIds: a.events
          .filter((e) => e.meal.status === "eaten")
          .map((e) => e.meal.id),
      },
      d.cgm,
      "2026-12-18T01:00:00Z",
    );
  writeFileSync(
    "docs/examples/meal-pair-report-synthetic.html",
    mealResponseHtml(report),
  );
  writeFileSync(
    "docs/validation/meal-pair-example-2026-12-18.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  writeFileSync(
    "docs/validation/meal-pair-example-2026-12-18.csv",
    toCsv(mealResponseReportCsvRows(report)),
  );
  console.log(report.comparison);
}
run();
