import { writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import {
  PUBLIC_STUDY_CATALOG,
  loadPublicStudyParticipant,
} from "../../src/lib/public-meal-cohort";
import {
  analyzePublicMealStudy,
  publicStudyReport,
  publicStudyCsv,
} from "../../src/lib/public-meal-study-core";
import { toCsv } from "../../src/lib/tabular";
async function run() {
  const rows = [];
  const start = performance.now();
  for (const record of PUBLIC_STUDY_CATALOG.records) {
    const p = await loadPublicStudyParticipant(record.participant);
    if (p.status === "unassessed") {
      rows.push({
        participant: record.participant,
        status: p.status,
        reason: p.reason,
      });
      continue;
    }
    const begin = performance.now(),
      a = analyzePublicMealStudy(p.study, p.reference);
    if (!a.referenceComplete || a.verification.some((v) => !v.match))
      throw Error(`Reference mismatch ${record.participant}`);
    rows.push({
      participant: record.participant,
      status: p.status,
      readings: a.readings.length,
      outcomes: a.events.length,
      counts: a.counts,
      matched: a.verification.length,
      analyzeMs: performance.now() - begin,
    });
  }
  writeFileSync(
    "docs/validation/public-study-browser-reference-run-2026-12-21.json",
    JSON.stringify(
      {
        date: "2026-12-21",
        node: process.version,
        rows,
        totalMs: performance.now() - start,
        limits:
          "One local numerical/reference run. Timings include local module loading; not browser latency, clinical validation or prediction accuracy.",
      },
      null,
      2,
    ) + "\n",
  );
  const p = await loadPublicStudyParticipant("016");
  if (p.status !== "available") throw Error("Expected assessable 016");
  const a = analyzePublicMealStudy(p.study, p.reference),
    selected = a.events.find((e) => e.status === "ready")!;
  const report = await publicStudyReport(
    selected.meal.id,
    a.events.map((e) => e.meal.id),
    p.study,
    p.reference,
  );
  report.generatedAt = "2026-12-21T01:00:00Z";
  writeFileSync(
    "docs/validation/public-study-browser-example-016.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  writeFileSync(
    "docs/validation/public-study-browser-example-016.csv",
    toCsv(publicStudyCsv(report.events, report.input)),
  );
  console.log({
    source: report.input.source.participant,
    selected: p.study.events.find((e) => e.id === selected.meal.id),
    metrics: selected.metrics,
  });
}
run();
