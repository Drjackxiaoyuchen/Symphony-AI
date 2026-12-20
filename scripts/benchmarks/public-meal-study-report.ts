import { writeFileSync } from "node:fs";
import {
  analyzePublicMealStudy,
  publicStudyReport,
  publicStudyCsv,
} from "../../src/lib/public-meal-study";
import { toCsv } from "../../src/lib/tabular";
async function run() {
  const model = analyzePublicMealStudy();
  const report = await publicStudyReport(
    model.events[0].meal.id,
    model.events.map((e) => e.meal.id),
  );
  // Fixed fixture preparation time; the application uses the actual preparation instant.
  report.generatedAt = "2026-12-20T01:20:53.273Z";
  writeFileSync(
    "docs/validation/public-meal-study-example-2026-12-20.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  writeFileSync(
    "docs/validation/public-meal-study-example-2026-12-20.csv",
    toCsv(publicStudyCsv(report.events)),
  );
  console.log({
    events: report.events.length,
    verified: model.verification.filter((e) => e.match).length,
    sourceHash: report.inputSha256,
  });
}
run();
