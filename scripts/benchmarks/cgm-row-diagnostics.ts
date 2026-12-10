import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { cgmImportData, computeStats, parseCgmCsv } from "../../src/lib/cgm";
import { auditCgmRowDiagnostics } from "../../src/lib/cgm-row-diagnostics";
import { createReport } from "../../src/lib/report";

const generatedAt = "2026-12-10T00:00:00Z";
const csv = [
  "timestamp,glucose_mmol_l",
  ...Array.from({ length: 10000 }, (_, i) => `invented-invalid-${i},6`),
  "2026-12-01T00:00:00Z,6",
  "2026-12-01T00:05:00Z,8",
].join("\n");
const start = performance.now(),
  parsed = parseCgmCsv(csv);
if (!parsed.ok) throw Error(parsed.error);
const source = cgmImportData(
  parsed,
  "invented-exclusion-stress.csv",
  generatedAt,
);
const parseMs = performance.now() - start;
const auditStart = performance.now();
const audit = auditCgmRowDiagnostics(JSON.parse(JSON.stringify(source)));
const auditMs = performance.now() - auditStart;
assert.equal(audit.status, "internally-consistent");
assert.deepEqual(source.readings, [
  { t: "2026-12-01T00:00:00.000Z", v: 6 },
  { t: "2026-12-01T00:05:00.000Z", v: 8 },
]);
const d = audit.diagnostics!,
  stats = computeStats(source.readings)!;
assert.equal(d.rejectedRecords, 10000);
assert.equal(d.reasonCounts["timestamp-format-invalid"], 10000);
assert.equal(d.sample.length, 200);
assert.equal(d.omittedRecords, 9800);
assert.equal(d.sample[0].sourceRecord, 2);
assert.equal(d.sample.at(-1)!.sourceRecord, 201);
assert.equal(stats.avg, 7);
assert.equal(stats.observedMinutes, 10);
assert.equal(stats.coverage, 100);
assert.equal(stats.tir, 100);
const without = { ...source };
delete without.rowDiagnostics;
const output = {
  date: "2026-12-10",
  syntheticOnly: true,
  method: d.method,
  recipe: {
    inputRecords: 10002,
    rejectedRecords: 10000,
    retainedReadings: 2,
    csvSha256: createHash("sha256").update(csv).digest("hex"),
  },
  runtime: {
    node: process.versions.node,
    icu: process.versions.icu,
    tz: process.versions.tz,
    deviceTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  },
  results: {
    status: audit.status,
    rejectedRecords: d.rejectedRecords,
    sampledRecords: d.sample.length,
    omittedRecords: d.omittedRecords,
    firstSampledRecord: d.sample[0].sourceRecord,
    lastSampledRecord: d.sample.at(-1)!.sourceRecord,
    normalizedReadingsMatchRecipe: true,
    meanMmolL: stats.avg,
    observedMinutes: stats.observedMinutes,
    coveragePercent: stats.coverage,
    tirPercent: stats.tir,
  },
  storageUtf8Bytes: {
    withoutRowDiagnostics: Buffer.byteLength(JSON.stringify(without)),
    withRowDiagnostics: Buffer.byteLength(JSON.stringify(source)),
    rowDiagnosticsOnly: Buffer.byteLength(JSON.stringify(d)),
  },
  descriptiveTimingMilliseconds: {
    parseAndPrepare: parseMs,
    auditAfterJsonStorage: auditMs,
  },
  limits: [
    "One local synthetic stress case; timings are descriptive, not a performance guarantee.",
    "Serialized UTF-8 bytes do not establish browser storage quota or whole-parser memory bounds.",
    "Only bounded excerpts from the first 200 rejected parsed records are preserved; this is not a random or complete text sample.",
    "No missingness correction, clinical validation or original-file authentication.",
  ],
};
writeFileSync(
  "docs/validation/cgm-row-diagnostics-reference-2026-12-10.json",
  JSON.stringify(output, null, 2) + "\n",
);
const example = parseCgmCsv(
  [
    "metadata,invented only",
    "timestamp,glucose_mg_dl",
    ",bad",
    "2026-12-01,108",
    "2026-02-30T00:00Z,108",
    "2026-12-01T24:00Z,108",
    "2026-12-01T00:00+24:00,108",
    "2026-12-01T00:00Z,",
    "2026-12-01T00:00Z,not-numeric",
    "2026-12-01T00:00Z,900",
    "2026-12-01T00:00Z,108.1092",
    "2026-12-01T00:05Z,144.1456",
  ].join("\n"),
);
if (!example.ok) throw Error(example.error);
const saved = JSON.parse(
  JSON.stringify(
    cgmImportData(example, "invented-row-diagnostics.csv", generatedAt),
  ),
);
const report = createReport(
  { cgm: saved, genome: null, bloodwork: null },
  generatedAt,
);
assert.equal(report.cgm!.rowDiagnostics.status, "internally-consistent");
assert.equal(report.cgm!.timestampAudit.status, "internally-consistent");
assert.equal(report.cgm!.rowDiagnostics.diagnostics!.rejectedRecords, 8);
writeFileSync(
  "docs/validation/cgm-row-diagnostics-example-2026-12-10.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(output, null, 2));
