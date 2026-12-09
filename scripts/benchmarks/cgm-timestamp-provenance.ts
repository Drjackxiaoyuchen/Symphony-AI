import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { parseCgmCsv, cgmImportData, computeStats } from "../../src/lib/cgm";
import { auditCgmTimestamps } from "../../src/lib/cgm-timestamp-provenance";
import { createReport } from "../../src/lib/report";

const count = 8640,
  first = Date.parse("2026-11-01T00:00:00Z");
const csv =
  [
    "timestamp,glucose_mmol_l",
    ...Array.from(
      { length: count },
      (_, i) => `${new Date(first + i * 300000).toISOString()},6`,
    ),
  ].join("\n") + "\n";
const start = performance.now();
const parsed = parseCgmCsv(csv);
if (!parsed.ok) throw Error(parsed.error);
const source = cgmImportData(
  parsed,
  "invented-30-day-reference.csv",
  "2026-12-09T00:00:00Z",
);
assert.deepEqual(
  source.readings,
  Array.from({ length: count }, (_, i) => ({
    t: new Date(first + i * 300000).toISOString(),
    v: 6,
  })),
);
const parseMs = performance.now() - start;
const auditStart = performance.now();
const audit = auditCgmTimestamps(JSON.parse(JSON.stringify(source)));
const auditMs = performance.now() - auditStart;
assert.equal(audit.status, "internally-consistent");
assert.equal(audit.provenance!.retained.timestampTexts.length, count);
const stats = computeStats(source.readings)!;
assert.equal(stats.count, count);
assert.equal(stats.avg, 6);
assert.equal(stats.observedMinutes, 43200);
assert.equal(stats.elapsedMinutes, 43200);
assert.equal(stats.coverage, 100);
const legacy = { ...source };
delete legacy.timestampProvenance;
const output = {
  date: "2026-12-09",
  syntheticOnly: true,
  method: "symphony-cgm-timestamp-provenance-v1",
  recipe: {
    readings: count,
    start: "2026-11-01T00:00:00.000Z",
    spacingMilliseconds: 300000,
    glucoseMmolL: 6,
    csvSha256: createHash("sha256").update(csv).digest("hex"),
  },
  runtime: {
    node: process.versions.node,
    icu: process.versions.icu,
    tz: process.versions.tz,
    deviceTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  },
  results: {
    timestampStatus: audit.status,
    counts: audit.provenance!.counts,
    meanMmolL: stats.avg,
    observedMinutes: stats.observedMinutes,
    elapsedMinutes: stats.elapsedMinutes,
    coveragePercent: stats.coverage,
    normalizedReadingsMatchRecipe: true,
    referenceStatisticsMatched: true,
  },
  storageUtf8Bytes: {
    withoutTimestampMetadata: Buffer.byteLength(JSON.stringify(legacy)),
    withTimestampMetadata: Buffer.byteLength(JSON.stringify(source)),
  },
  descriptiveTimingMilliseconds: {
    parseAndPrepare: parseMs,
    auditAfterJsonStorage: auditMs,
  },
  limits: [
    "One local descriptive timing, not a performance guarantee or clinical benchmark.",
    "UTF-8 serialized byte sizes do not establish browser-specific localStorage quota or memory usage. Metadata increases storage; existing atomic-save error handling remains in use.",
    "No source authentication, original-file hash or clock-accuracy claim.",
  ],
};
writeFileSync(
  "docs/validation/cgm-timestamp-provenance-reference-2026-12-09.json",
  JSON.stringify(output, null, 2) + "\n",
);
const example = parseCgmCsv(
  "timestamp,glucose_mmol_l\n2026-12-01T00:00:00Z,6\n2026-12-01T08:00:00+0800,8\n2026-12-01T00:05:00-00:00,7\n2026-12-01,9\n2026-12-01T00:10:00Z,bad",
);
if (!example.ok) throw Error(example.error);
const saved = JSON.parse(
  JSON.stringify(
    cgmImportData(
      example,
      "invented-mixed-timestamps.csv",
      "2026-12-09T00:00:00Z",
    ),
  ),
);
const report = createReport(
  { cgm: saved, genome: null, bloodwork: null },
  "2026-12-09T00:00:00Z",
);
assert.equal(report.cgm!.timestampAudit.status, "internally-consistent");
writeFileSync(
  "docs/validation/cgm-timestamp-provenance-example-2026-12-09.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(
  JSON.stringify(
    {
      results: output.results,
      storageUtf8Bytes: output.storageUtf8Bytes,
      descriptiveTimingMilliseconds: output.descriptiveTimingMilliseconds,
    },
    null,
    2,
  ),
);
