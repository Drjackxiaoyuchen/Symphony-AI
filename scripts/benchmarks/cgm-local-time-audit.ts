import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import type { CgmStored } from "../../src/lib/cgm";
import { computeStats } from "../../src/lib/cgm";
import { auditCgmLocalTimes } from "../../src/lib/cgm-local-time-audit";
import { createReport } from "../../src/lib/report";

const generatedAt = "2026-12-11T00:00:00Z";
function newYorkImport(csv: string): CgmStored {
  return JSON.parse(
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "-e",
        `
const fs=require('node:fs');
const {parseCgmCsv,cgmImportData}=require('./src/lib/cgm.ts');
const p=parseCgmCsv(fs.readFileSync(0,'utf8'));if(!p.ok)throw Error(p.error);
console.log(JSON.stringify(cgmImportData(p,'invented-local-clock.csv','${generatedAt}')));
`,
      ],
      {
        input: csv,
        encoding: "utf8",
        env: { ...process.env, TZ: "America/New_York" },
        maxBuffer: 8 * 1024 * 1024,
      },
    ),
  );
}
const first = Date.parse("2026-11-01T00:00:00Z");
const csv = [
  "timestamp,glucose_mmol_l",
  ...Array.from(
    { length: 8640 },
    (_, i) => new Date(first + i * 300000).toISOString().slice(0, -1) + ",6",
  ),
].join("\n");
const source = newYorkImport(csv);
const before = JSON.stringify(source);
const start = performance.now();
const audit = auditCgmLocalTimes(source);
const auditMs = performance.now() - start;
assert.equal(JSON.stringify(source), before);
assert.equal(audit.status, "assessed");
assert.equal(audit.review, "needs-source-review");
assert.equal(audit.counts!.deviceLocalReadings, 8640);
assert.equal(audit.counts!.ordinaryLocalReadings, 8628);
assert.equal(audit.counts!.repeatedLocalReadings, 12);
assert.equal(audit.counts!.recordedInstantMismatches, 0);
assert.equal(audit.examples.length, 12);
const reportStart = performance.now();
const report = createReport(
  { cgm: source, genome: null, bloodwork: null },
  generatedAt,
);
const reportMs = performance.now() - reportStart;
const stats = report.cgm!.summary!;
assert.deepEqual(stats, computeStats(source.readings));
assert.equal(stats.avg, 6);
assert.equal(stats.observedMinutes, 43200);
assert.equal(stats.elapsedMinutes, 43260);
assert.equal(stats.coverage, (43200 / 43260) * 100);
assert.equal(stats.tir, 100);
assert.equal(JSON.stringify(source), before);
const results = {
  date: "2026-12-11",
  syntheticOnly: true,
  method: audit.method,
  recipe: {
    readings: 8640,
    localWallStart: "2026-11-01T00:00:00",
    wallSpacingMinutes: 5,
    glucoseMmolL: 6,
    importDeviceZone: "America/New_York",
    csvSha256: createHash("sha256").update(csv).digest("hex"),
  },
  runtime: {
    node: process.versions.node,
    icu: process.versions.icu,
    tz: process.versions.tz,
    reportDeviceZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  },
  results: {
    review: audit.review,
    counts: audit.counts,
    examples: audit.examples.length,
    storedSourceUnchanged: true,
    summaryMatchesExistingEstimator: true,
    meanMmolL: stats.avg,
    observedMinutes: stats.observedMinutes,
    elapsedMinutes: stats.elapsedMinutes,
    coveragePercent: stats.coverage,
    tirPercent: stats.tir,
  },
  reportUtf8Bytes: {
    withLocalTimeAudit: Buffer.byteLength(JSON.stringify(report)),
    localTimeAuditOnly: Buffer.byteLength(
      JSON.stringify(report.cgm!.localTimeAudit),
    ),
  },
  descriptiveTimingMilliseconds: {
    localTimeAudit: auditMs,
    wholeReport: reportMs,
  },
  limits: [
    "One local descriptive run; no browser latency, memory or quota guarantee.",
    "One-hour backward transition leaves 12 repeated readings; inferred earlier choices create an unobserved hour in the existing support calculation.",
    "Source-zone authentication, clock calibration, exhaustive time-zone conformance and uncertainty correction are not established.",
  ],
};
writeFileSync(
  "docs/validation/cgm-local-time-reference-2026-12-11.json",
  JSON.stringify(results, null, 2) + "\n",
);
const example = newYorkImport(
  "timestamp,glucose_mmol_l\n2026-11-01T01:30:00,6\n2026-11-01T01:35:00,8\n2026-11-01T01:30:00-05:00,7",
);
const exampleReport = createReport(
  { cgm: JSON.parse(JSON.stringify(example)), genome: null, bloodwork: null },
  generatedAt,
);
writeFileSync(
  "docs/validation/cgm-local-time-example-2026-12-11.json",
  JSON.stringify(exampleReport, null, 2) + "\n",
);
console.log(JSON.stringify(results, null, 2));
