import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { cgmImportData, computeStats, parseCgmCsv } from "../../src/lib/cgm";
import { createReport } from "../../src/lib/report";

const generatedAt = "2026-12-14T00:00:00Z";
const startWall = Date.parse("2026-11-01T00:00:00Z");
const csv = [
  "timestamp,glucose_mmol_l",
  ...Array.from(
    { length: 8640 },
    (_, i) =>
      new Date(startWall + i * 300000).toISOString().slice(0, -1) + ",6",
  ),
].join("\n");
const runs = (["reject", "earlier", "later"] as const).map((policy) => {
  const start = performance.now();
  const parsed = parseCgmCsv(csv, undefined, {
    timeZone: "America/New_York",
    repeatedTimePolicy: policy,
  });
  const parseMs = performance.now() - start;
  if (!parsed.ok) throw Error(parsed.error);
  const source = cgmImportData(
    parsed,
    "invented-thirty-day-clock.csv",
    generatedAt,
  );
  const before = JSON.stringify(source);
  const reportStart = performance.now();
  const report = createReport(
    { cgm: source, genome: null, bloodwork: null },
    generatedAt,
  );
  const reportMs = performance.now() - reportStart;
  assert.equal(JSON.stringify(source), before);
  assert.equal(parsed.readings.length, policy === "reject" ? 8628 : 8640);
  assert.equal(
    parsed.rowDiagnostics.reasonCounts["timestamp-local-repeated"],
    policy === "reject" ? 12 : 0,
  );
  assert.equal(report.cgm!.timestampAudit.status, "internally-consistent");
  assert.equal(report.cgm!.rowDiagnostics.status, "internally-consistent");
  assert.equal(report.cgm!.localTimeAudit.counts!.recordedInstantMismatches, 0);
  assert.equal(
    report.cgm!.localTimeAudit.counts!.repeatedLocalReadings,
    policy === "reject" ? 0 : 12,
  );
  assert.deepEqual(report.cgm!.summary, computeStats(source.readings));
  return {
    policy,
    retained: parsed.readings.length,
    repeatedHeld:
      parsed.rowDiagnostics.reasonCounts["timestamp-local-repeated"],
    storedSourceUnchanged: true,
    summaryMatchesExistingEstimator: true,
    summary: report.cgm!.summary,
    descriptiveTimingMilliseconds: { parse: parseMs, report: reportMs },
  };
});
writeFileSync(
  "docs/validation/cgm-source-zone-performance-2026-12-14.json",
  JSON.stringify(
    {
      date: "2026-12-14",
      syntheticOnly: true,
      runtime: {
        node: process.versions.node,
        icu: process.versions.icu,
        tz: process.versions.tz,
        deviceZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      recipe: {
        inputRecords: 8640,
        spacingMinutes: 5,
        wallStart: "2026-11-01T00:00:00",
        glucoseMmolL: 6,
        declaredSourceZone: "America/New_York",
        csvSha256: createHash("sha256").update(csv).digest("hex"),
      },
      runs,
      limits:
        "One descriptive local run; not a browser latency, memory or storage-quota guarantee, or an independent estimator validation.",
    },
    null,
    2,
  ) + "\n",
);

const exampleCsv =
  "timestamp,glucose_mmol_l\n2026-11-01T01:30:00,6\n2026-11-01T01:35:00,8\n2026-03-08T02:30:00,9";
const example = parseCgmCsv(exampleCsv, undefined, {
  timeZone: "America/New_York",
  repeatedTimePolicy: "later",
});
if (!example.ok) throw Error(example.error);
writeFileSync(
  "docs/validation/cgm-source-zone-example-2026-12-14.json",
  JSON.stringify(
    {
      syntheticOnly: true,
      csv: exampleCsv,
      report: createReport(
        {
          cgm: cgmImportData(example, "pasted-cgm.csv", generatedAt),
          genome: null,
          bloodwork: null,
        },
        generatedAt,
      ),
    },
    null,
    2,
  ) + "\n",
);
console.log(
  JSON.stringify(
    runs.map(({ policy, retained, descriptiveTimingMilliseconds }) => ({
      policy,
      retained,
      descriptiveTimingMilliseconds,
    })),
  ),
);
