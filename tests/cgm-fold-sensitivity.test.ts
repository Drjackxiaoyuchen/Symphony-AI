import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import {
  cgmImportData,
  parseCgmCsv,
  computeStats,
  type CgmStored,
} from "../src/lib/cgm";
import { analyzeCgmFoldSensitivity } from "../src/lib/cgm-fold-sensitivity";
import { auditCgmLocalTimes } from "../src/lib/cgm-local-time-audit";
import { createReport } from "../src/lib/report";

const reference = JSON.parse(
  readFileSync("docs/validation/cgm-fold-reference-2026-12-12.json", "utf8"),
);
function importInZone(zone: string, rows: [string, number][]): CgmStored {
  const csv =
    "timestamp,glucose_mmol_l\n" + rows.map(([t, v]) => `${t},${v}`).join("\n");
  return JSON.parse(
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "-e",
        `
const {parseCgmCsv,cgmImportData}=require('./src/lib/cgm.ts');const p=parseCgmCsv(JSON.parse(process.argv[1]));
if(!p.ok)throw Error(p.error);console.log(JSON.stringify(cgmImportData(p,'invented-fold.csv','2026-12-12T00:00:00Z')));
`,
        JSON.stringify(csv),
      ],
      { encoding: "utf8", env: { ...process.env, TZ: zone } },
    ),
  );
}
function ny(rows: [string, number][] = [["2026-11-01T01:30:00", 6]]) {
  return importInZone("America/New_York", rows);
}
function imported() {
  const p = parseCgmCsv("timestamp,glucose_mmol_l\n2026-12-01T00:00Z,6");
  if (!p.ok) throw Error(p.error);
  return cgmImportData(p, "invented.csv");
}
for (const fixture of reference.cases) {
  test(`fold scenarios reproduce independent Python metrics: ${fixture.id}`, () => {
    const source = importInZone(fixture.zone, fixture.rows);
    assert.deepEqual(source.readings, fixture.expected.normalizedReadings);
    const result = analyzeCgmFoldSensitivity(source).sensitivity;
    assert.equal(result.status, "compared");
    for (const expected of fixture.expected.scenarios) {
      const actual: (typeof result.scenarios)[number] = result.scenarios.find(
        (s) => s.policy === expected.policy,
      )!;
      for (const key of [
        "status",
        "changedReadings",
        "reorderedReadings",
        "collisionGroups",
        "collisionReadings",
        "collisions",
      ] as const)
        assert.deepEqual(actual[key], expected[key]);
      if (expected.metrics === null) {
        assert.equal(actual.metrics, null);
        assert.equal(actual.changeFromRecorded, null);
      } else
        for (const [key, value] of Object.entries(expected.metrics)) {
          const a =
            actual.metrics![key as keyof NonNullable<typeof actual.metrics>];
          if (typeof value === "number")
            assert.ok(
              Math.abs((a as number) - value) <= 1e-9,
              `${fixture.id} ${key}`,
            );
          else assert.equal(a, value);
        }
    }
  });
}

test("every repeated reading is reassigned even after the local audit's 100-example cap", () => {
  const rows = Array.from(
    { length: 130 },
    (_, i) =>
      [
        `2026-11-01T01:${String(Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}`,
        6,
      ] as [string, number],
  );
  const source = ny(rows),
    result = analyzeCgmFoldSensitivity(source);
  assert.equal(result.localTimeAudit.examples.length, 100);
  assert.equal(result.localTimeAudit.omittedExamples, 30);
  const later = result.sensitivity.scenarios[2];
  assert.equal(later.changedReadings, 130);
  assert.equal(later.metrics!.count, 130);
  assert.equal(later.metrics!.startUTC, "2026-11-01T06:00:00.000Z");
  assert.equal(later.metrics!.endUTC, "2026-11-01T06:02:09.000Z");
});

test("equal-valued colliding measurements are blocked without deduplication", () => {
  const source = ny([
    ["2026-11-01T01:30:00", 6],
    ["2026-11-01T01:30:00-05:00", 6],
  ]);
  const before = JSON.stringify(source),
    later = analyzeCgmFoldSensitivity(source).sensitivity.scenarios[2];
  assert.equal(later.status, "blocked-collision");
  assert.equal(later.metrics, null);
  assert.equal(later.changeFromRecorded, null);
  assert.equal(later.collisionGroups, 1);
  assert.equal(later.collisionReadings, 2);
  assert.deepEqual(later.collisions[0].sourceRecords, [2, 3]);
  assert.equal(JSON.stringify(source), before);
});

test("a recorded later claim can make the all-earlier scenario collide", () => {
  const source = ny([
    ["2026-11-01T01:30:00-04:00", 6],
    ["2026-11-01T01:30:00-05:00", 8],
  ]);
  const p = source.timestampProvenance!;
  p.retained.timestampTexts[1] = "2026-11-01T01:30:00";
  p.eligibleModes["numeric-offset"]--;
  p.eligibleModes["device-local"]++;
  const result = analyzeCgmFoldSensitivity(source).sensitivity;
  assert.equal(result.scenarios[1].status, "blocked-collision");
  assert.equal(result.scenarios[2].status, "computed");
  assert.equal(result.scenarios[2].changedReadings, 0);
});

test("missing or inconsistent provenance and unknown/mismatched zones fail closed", () => {
  const missing = ny();
  delete missing.timestampProvenance;
  const inconsistent = ny();
  inconsistent.timestampProvenance!.retained.timestampTexts[0] =
    "2026-11-02T01:30:00";
  const unsupported = ny();
  unsupported.timestampProvenance!.deviceTimeZone = "No/SuchZone";
  const mismatch = ny();
  mismatch.timestampProvenance!.deviceTimeZone = "Asia/Shanghai";
  for (const source of [missing, inconsistent, unsupported, mismatch]) {
    const result = analyzeCgmFoldSensitivity(source).sensitivity;
    assert.equal(result.status, "unavailable");
    assert.deepEqual(result.scenarios, []);
    assert.ok(result.issues.length);
  }
});

test("explicit-offset-only or ordinary local data does not fabricate fold scenarios", () => {
  const ordinary = importInZone("Asia/Shanghai", [["2026-12-01T08:00:00", 6]]);
  for (const source of [ordinary, imported()]) {
    const result = analyzeCgmFoldSensitivity(source).sensitivity;
    assert.equal(result.status, "not-needed");
    assert.equal(result.repeatedReadings, 0);
    assert.deepEqual(result.scenarios, []);
  }
});

test("report JSON adds scenarios while source, primary statistics and prior local audit stay unchanged", () => {
  const fixture = reference.cases[0],
    source = importInZone(fixture.zone, fixture.rows),
    before = JSON.stringify(source);
  const priorAudit = auditCgmLocalTimes(source);
  const report = createReport(
    { cgm: source, genome: null, bloodwork: null },
    "2026-12-12T00:00:00Z",
  );
  assert.equal(JSON.stringify(source), before);
  assert.deepEqual(report.cgm!.localTimeAudit, priorAudit);
  assert.deepEqual(report.cgm!.summary, computeStats(source.readings));
  assert.equal(report.cgm!.foldSensitivity.status, "compared");
  const later = report.cgm!.foldSensitivity.scenarios[2],
    recorded = report.cgm!.foldSensitivity.scenarios[0];
  assert.equal(
    later.changeFromRecorded!.tirPercentagePoints,
    later.metrics!.tirPercent - recorded.metrics!.tirPercent,
  );
  assert.equal(
    later.changeFromRecorded!.windowMinutes,
    later.metrics!.windowMinutes - recorded.metrics!.windowMinutes,
  );
});

test("mixed assignments can fall outside the two uniform-policy TIR results", () => {
  const fixture = reference.cases.find(
    (c: any) => c.id === "mixed-assignment-counterexample",
  );
  const source = importInZone(fixture.zone, fixture.rows),
    result = analyzeCgmFoldSensitivity(source).sensitivity;
  const mixed = source.readings.map((r) => ({
    ...r,
    t: r.t === "2026-11-01T05:00:00.000Z" ? "2026-11-01T06:00:00.000Z" : r.t,
  }));
  const mixedTir = computeStats(mixed)!.tir;
  assert.equal(mixedTir, 10);
  assert.ok(
    mixedTir <
      Math.min(
        result.scenarios[1].metrics!.tirPercent,
        result.scenarios[2].metrics!.tirPercent,
      ),
  );
  assert.ok(result.scope.includes("not exhaustive mixed assignments"));
});

test("earlier duplicate replacements remain disclosed and are not reconstructed", () => {
  const source = ny([
    ["2026-11-01T01:30:00", 6],
    ["2026-11-01T01:30:00", 8],
  ]);
  const result = analyzeCgmFoldSensitivity(source).sensitivity;
  assert.equal(result.duplicateReplacedInputRecords, 1);
  assert.equal(result.retainedReadings, 1);
  assert.equal(result.scenarios[2].metrics!.count, 1);
  assert.equal(result.scenarios[2].metrics!.meanMmolL, 8);
});

test("collision totals remain complete when the example list is capped", () => {
  const rows: [string, number][] = [];
  for (let i = 0; i < 25; i++) {
    const t = `2026-11-01T01:00:${String(i).padStart(2, "0")}`;
    rows.push([t, 6], [t + "-05:00", 8]);
  }
  const later = analyzeCgmFoldSensitivity(ny(rows)).sensitivity.scenarios[2];
  assert.equal(later.status, "blocked-collision");
  assert.equal(later.collisionGroups, 25);
  assert.equal(later.collisionReadings, 50);
  assert.equal(later.collisions.length, 20);
  assert.equal(later.omittedCollisionGroups, 5);
  assert.equal(later.metrics, null);
});

test("sensitivity metrics are invariant to the report device's zone", () => {
  const source = ny([
    ["2026-11-01T00:55:00", 2],
    ["2026-11-01T01:00:00", 6],
    ["2026-11-01T02:02:00", 8],
  ]);
  const results = ["UTC", "Asia/Shanghai"].map((zone) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        [
          "--import",
          "tsx",
          "-e",
          `const {analyzeCgmFoldSensitivity}=require('./src/lib/cgm-fold-sensitivity.ts');console.log(JSON.stringify(analyzeCgmFoldSensitivity(JSON.parse(process.argv[1])).sensitivity));`,
          JSON.stringify(source),
        ],
        { encoding: "utf8", env: { ...process.env, TZ: zone } },
      ),
    ),
  );
  assert.deepEqual(results[0], results[1]);
});

test("internally consistent skipped wall-clock claims cannot produce alternative statistics", () => {
  const source = ny([["2026-03-08T03:30:00", 6]]);
  source.timestampProvenance!.retained.timestampTexts[0] =
    "2026-03-08T02:30:00";
  source.timestampProvenance!.retained.effectiveOffsetsMilliseconds[0] =
    -18000000;
  const result = analyzeCgmFoldSensitivity(source);
  assert.equal(result.localTimeAudit.counts!.skippedLocalReadings, 1);
  assert.equal(result.sensitivity.status, "unavailable");
  assert.deepEqual(result.sensitivity.scenarios, []);
});
