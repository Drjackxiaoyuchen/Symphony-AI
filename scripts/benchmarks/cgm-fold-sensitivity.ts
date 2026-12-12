import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { computeStats, type CgmStored } from "../../src/lib/cgm";
import { analyzeCgmFoldSensitivity } from "../../src/lib/cgm-fold-sensitivity";
import { createReport } from "../../src/lib/report";

const generatedAt = "2026-12-12T00:00:00Z";
function newYorkImport(csv: string): CgmStored {
  return JSON.parse(
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "-e",
        `
const fs=require('node:fs');const {parseCgmCsv,cgmImportData}=require('./src/lib/cgm.ts');
const p=parseCgmCsv(fs.readFileSync(0,'utf8'));if(!p.ok)throw Error(p.error);
console.log(JSON.stringify(cgmImportData(p,'invented-fold-sensitivity.csv','${generatedAt}')));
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
    (_, i) =>
      `${new Date(first + i * 300000).toISOString().slice(0, -1)},${[3, 6, 12][i % 3]}`,
  ),
].join("\n");
const source = newYorkImport(csv),
  before = JSON.stringify(source);
const start = performance.now(),
  analysis = analyzeCgmFoldSensitivity(source);
const analysisMs = performance.now() - start;
assert.equal(analysis.sensitivity.status, "compared");
assert.equal(analysis.sensitivity.repeatedReadings, 12);
assert.equal(analysis.sensitivity.scenarios[2].changedReadings, 12);
for (const scenario of analysis.sensitivity.scenarios) {
  assert.equal(scenario.status, "computed");
  assert.equal(scenario.metrics!.count, 8640);
  assert.equal(scenario.metrics!.meanMmolL, 7);
  assert.equal(scenario.metrics!.observedMinutes, 43200);
  assert.equal(scenario.metrics!.windowMinutes, 43260);
  assert.ok(Math.abs(scenario.metrics!.tirPercent - 100 / 3) <= 1e-9);
  assert.equal(scenario.metrics!.coveragePercent, (43200 / 43260) * 100);
}
assert.equal(JSON.stringify(source), before);
const reportStart = performance.now(),
  report = createReport(
    { cgm: source, genome: null, bloodwork: null },
    generatedAt,
  );
const reportMs = performance.now() - reportStart;
assert.deepEqual(report.cgm!.summary, computeStats(source.readings));
assert.equal(JSON.stringify(source), before);
const output = {
  date: "2026-12-12",
  method: analysis.sensitivity.method,
  syntheticOnly: true,
  recipe: {
    readings: 8640,
    wallStart: "2026-11-01T00:00:00",
    wallSpacingMinutes: 5,
    repeatingGlucoseMmolL: [3, 6, 12],
    importZone: "America/New_York",
    csvSha256: createHash("sha256").update(csv).digest("hex"),
  },
  runtime: {
    node: process.versions.node,
    icu: process.versions.icu,
    tz: process.versions.tz,
    reportZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  },
  results: {
    sourceUnchanged: true,
    primarySummaryUnchanged: true,
    repeatedReadings: analysis.sensitivity.repeatedReadings,
    scenarios: analysis.sensitivity.scenarios,
  },
  descriptiveTimingMilliseconds: {
    auditAndSensitivity: analysisMs,
    wholeReport: reportMs,
  },
  foldSensitivityUtf8Bytes: Buffer.byteLength(
    JSON.stringify(report.cgm!.foldSensitivity),
  ),
  limits: [
    "One synthetic local execution; no browser latency, memory/quota or clinical validation guarantee.",
    "Equal metrics in this regular recipe do not imply folds are harmless in irregular series.",
    "Uniform earlier/later assignments are not exhaustive uncertainty bounds; collision-free retained readings and current host rules are assumed.",
  ],
};
writeFileSync(
  "docs/validation/cgm-fold-performance-2026-12-12.json",
  JSON.stringify(output, null, 2) + "\n",
);
const example = newYorkImport(
  "timestamp,glucose_mmol_l\n2026-11-01T01:00:00,2\n2026-11-01T01:07:00,2\n2026-11-01T04:55:00Z,2\n2026-11-01T05:04:00Z,6",
);
const exampleReport = createReport(
  { cgm: JSON.parse(JSON.stringify(example)), genome: null, bloodwork: null },
  generatedAt,
);
writeFileSync(
  "docs/validation/cgm-fold-example-2026-12-12.json",
  JSON.stringify(exampleReport, null, 2) + "\n",
);
console.log(
  JSON.stringify(
    {
      results: output.results,
      descriptiveTimingMilliseconds: output.descriptiveTimingMilliseconds,
      foldSensitivityUtf8Bytes: output.foldSensitivityUtf8Bytes,
    },
    null,
    2,
  ),
);
