import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import {
  buildGlucoseView,
  createGlucoseDataset,
  selectGlucoseDay,
  glucoseViewCsvRows,
} from "../../src/lib/glucose-view";
import { mealSchema } from "../../src/lib/personal-ledgers";
import { toCsv } from "../../src/lib/tabular";
const ref = JSON.parse(
  readFileSync(
    "docs/validation/glucose-view-reference-2026-12-16.json",
    "utf8",
  ),
);
const c = ref.cases[0],
  food = JSON.parse(
    readFileSync("docs/examples/daily-records/meals.json", "utf8"),
  ).entries[0].foods;
const meals = c.meals.map((m: any) =>
  mealSchema.parse({
    ...m,
    name: "Synthetic " + m.id,
    foods: food,
    notes: "Invented clock-alignment fixture only.",
  }),
);
const csv =
  [
    "timestamp,glucose_mmol_l",
    ...c.readings.map((r: any) => r.t + "," + r.v),
  ].join("\n") + "\n";
writeFileSync("docs/examples/glucose-view-synthetic.csv", csv);
writeFileSync(
  "docs/examples/glucose-view-meals-synthetic.json",
  JSON.stringify(
    {
      format: "symphony-ledger-v1",
      kind: "meals",
      updatedAt: "2026-12-16T00:00:00Z",
      entries: meals,
    },
    null,
    2,
  ) + "\n",
);
const views = [
  { timeZone: "America/New_York", selectedDay: "2026-11-01" },
  { timeZone: "UTC", selectedDay: "2026-11-02" },
].map((options) => {
  const v = buildGlucoseView(c.readings, meals, options);
  return {
    options,
    timeZone: v.timeZone,
    day: v.day,
    readings: v.rows,
    localTimes: v.rows.map((r) => v.display.localIso(r.t)),
    mealIds: v.datedMeals.map((m) => m.id),
    markerIds: v.markers.map((m) => m.id),
    trace: v.trace,
    fullUploadSummary: v.stats,
    selectedDayAudit: v.dayAudit,
  };
});
assert.equal(views[0].readings.length, 4);
assert.equal(views[1].readings.length, 1);
assert.equal(views[0].fullUploadSummary!.avg, views[1].fullUploadSummary!.avg);
writeFileSync(
  "docs/validation/glucose-view-example-2026-12-16.json",
  JSON.stringify({ date: "2026-12-16", syntheticOnly: true, views }, null, 2) +
    "\n",
);
const ny = buildGlucoseView(c.readings, meals, {
  timeZone: "America/New_York",
  selectedDay: "2026-11-01",
});
writeFileSync(
  "docs/validation/glucose-view-day-example-2026-12-16.csv",
  toCsv(
    glucoseViewCsvRows(
      ny,
      {
        filename: "pasted-cgm.csv",
        uploadedAt: "2026-12-16T00:00:00Z",
        personal: true,
      },
      "selected-day",
    ),
  ),
);
const readings = Array.from({ length: 8640 }, (_, i) => ({
  t: new Date(Date.parse("2026-11-01T00:00:00Z") + i * 300000).toISOString(),
  v: i % 4 === 0 ? 12 : 6,
}));
const before = JSON.stringify(readings),
  start = performance.now(),
  dataset = createGlucoseDataset(readings, { timeZone: "America/New_York" }),
  datasetMs = performance.now() - start;
const selectionStart = performance.now();
for (let i = 0; i < 100; i++) {
  const v = selectGlucoseDay(
    dataset,
    meals,
    dataset.dates[i % dataset.dates.length],
  );
  assert.equal(v.stats, dataset.stats);
  assert.equal(v.quality, dataset.quality);
}
const selection100Ms = performance.now() - selectionStart;
assert.equal(JSON.stringify(readings), before);
writeFileSync(
  "docs/validation/glucose-view-performance-2026-12-16.json",
  JSON.stringify(
    {
      date: "2026-12-16",
      syntheticOnly: true,
      runtime: {
        node: process.versions.node,
        icu: process.versions.icu,
        tz: process.versions.tz,
        deviceZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      recipe: {
        readings: 8640,
        spacingMinutes: 5,
        start: "2026-11-01T00:00:00Z",
        zone: "America/New_York",
      },
      results: {
        datasetMs,
        selection100Ms,
        sourceUnchanged: true,
        globalAnalysisReused: true,
      },
      limits:
        "One local descriptive Node run; not browser latency, memory or clinical validation.",
    },
    null,
    2,
  ) + "\n",
);
console.log(JSON.stringify({ datasetMs, selection100Ms }));
