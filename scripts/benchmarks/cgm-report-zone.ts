import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { parseCgmCsv, cgmImportData } from "../../src/lib/cgm";
import { createReport, cgmHourlyCsvRows } from "../../src/lib/report";
import { toCsv } from "../../src/lib/tabular";
const at = "2026-12-15T00:00:00Z";
const csv =
  "timestamp,glucose_mmol_l\n2026-11-01T05:30:00Z,6\n2026-11-01T06:30:00Z,8\n2026-11-01T23:55:00Z,6\n2026-11-02T00:05:00Z,12";
const parsed = parseCgmCsv(csv, undefined, { timeZone: "America/New_York" });
if (!parsed.ok) throw Error(parsed.error);
const source = cgmImportData(parsed, "pasted-cgm.csv", at),
  before = JSON.stringify(source);
const contexts = ["America/New_York", "UTC"].map(
  (cgmTimeZone) =>
    createReport({ cgm: source, genome: null, bloodwork: null }, at, {
      cgmTimeZone,
    }).cgm!,
);
assert.equal(contexts[0].summary!.days, 1);
assert.equal(contexts[1].summary!.days, 2);
assert.equal(JSON.stringify(source), before);
writeFileSync(
  "docs/validation/cgm-report-zone-example-2026-12-15.json",
  JSON.stringify({ syntheticOnly: true, csv, contexts }, null, 2) + "\n",
);
writeFileSync(
  "docs/validation/cgm-report-zone-hourly-example-2026-12-15.csv",
  toCsv(cgmHourlyCsvRows(contexts[0])),
);
const first = Date.parse("2026-11-01T00:00:00Z");
const largeCsv = [
  "timestamp,glucose_mmol_l",
  ...Array.from(
    { length: 8640 },
    (_, i) =>
      new Date(first + i * 300000).toISOString() + "," + (i % 4 === 0 ? 12 : 6),
  ),
].join("\n");
const large = parseCgmCsv(largeCsv);
if (!large.ok) throw Error(large.error);
const largeSource = cgmImportData(large, "invented-thirty-day.csv", at);
const timings = ["America/New_York", "UTC"].map((cgmTimeZone) => {
  const begin = performance.now();
  const cgm = createReport(
    { cgm: largeSource, genome: null, bloodwork: null },
    at,
    { cgmTimeZone },
  ).cgm!;
  const ms = performance.now() - begin;
  assert.equal(cgm.qualityAudit!.observedMinutes, cgm.summary!.observedMinutes);
  assert.ok(
    Math.abs(
      cgm.qualityAudit!.days.reduce((s, d) => s + d.observedMinutes, 0) -
        cgm.summary!.observedMinutes,
    ) < 1e-7,
  );
  return {
    zone: cgmTimeZone,
    milliseconds: ms,
    readings: cgm.summary!.count,
    representedDays: cgm.summary!.days,
    mean: cgm.summary!.avg,
    tir: cgm.summary!.tir,
  };
});
assert.equal(timings[0].mean, timings[1].mean);
assert.equal(timings[0].tir, timings[1].tir);
writeFileSync(
  "docs/validation/cgm-report-zone-performance-2026-12-15.json",
  JSON.stringify(
    {
      date: "2026-12-15",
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
        startUtc: new Date(first).toISOString(),
        csvSha256: createHash("sha256").update(largeCsv).digest("hex"),
      },
      timings,
      limits:
        "One descriptive Node run, not a browser latency, memory, storage quota or clinical performance guarantee.",
    },
    null,
    2,
  ) + "\n",
);
console.log(JSON.stringify(timings));
