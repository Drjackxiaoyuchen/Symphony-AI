import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { cgmImportData, parseCgmCsv, computeStats } from "../src/lib/cgm";
import { auditCgmTimestamps } from "../src/lib/cgm-timestamp-provenance";
import {
  auditCgmLocalTimes,
  createWallTimeResolver,
} from "../src/lib/cgm-local-time-audit";
import { createReport } from "../src/lib/report";

function imported(csv = "timestamp,glucose_mmol_l\n2026-12-01T00:00Z,6") {
  const p = parseCgmCsv(csv);
  if (!p.ok) throw Error(p.error);
  return cgmImportData(p, "invented-local-time.csv", "2026-12-11T00:00:00Z");
}
function inZone(zone: string, code: string, value: unknown) {
  return JSON.parse(
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "-e",
        `
const {parseCgmCsv,cgmImportData}=require('./src/lib/cgm.ts');
const {createReport}=require('./src/lib/report.ts');
const input=JSON.parse(process.argv[1]);
${code}`,
        JSON.stringify(value),
      ],
      { encoding: "utf8", env: { ...process.env, TZ: zone } },
    ),
  );
}
function localSource(texts: string[], zone: string, offset: number) {
  // Invented internally consistent receipt claims; not a real import/device.
  const source = imported(
    "timestamp,glucose_mmol_l\n" + texts.map((t) => t + "Z,6").join("\n"),
  );
  const p = source.timestampProvenance!;
  p.deviceTimeZone = zone;
  p.eligibleModes = {
    "z-designator": 0,
    "numeric-offset": 0,
    "negative-zero-offset": 0,
    "device-local": texts.length,
  };
  p.retained.timestampTexts = texts;
  p.retained.effectiveOffsetsMilliseconds = texts.map(() => offset);
  source.readings = source.readings.map((r) => ({
    ...r,
    t: new Date(Date.parse(r.t) - offset).toISOString(),
  }));
  assert.equal(auditCgmTimestamps(source).status, "internally-consistent");
  return source;
}

const reference = JSON.parse(
  readFileSync(
    "docs/validation/cgm-local-time-zoneinfo-2026-12-11.json",
    "utf8",
  ),
);
for (const zone of new Set<string>(
  reference.cases.map((row: any) => row.zone),
)) {
  test(`candidate sets match frozen Python/ZoneInfo values: ${zone}`, () => {
    const resolver = createWallTimeResolver(zone);
    for (const row of reference.cases.filter((r: any) => r.zone === zone))
      assert.deepEqual(
        resolver.candidates(row.input),
        row.possibleInstants,
        row.input,
      );
  });
}

test("New York import and Shanghai report expose both fold candidates without changing readings/statistics", () => {
  const source = inZone(
    "America/New_York",
    `const p=parseCgmCsv(input);if(!p.ok)throw Error(p.error);console.log(JSON.stringify(cgmImportData(p,'invented.csv','2026-12-11T00:00:00Z')));`,
    "timestamp,glucose_mmol_l\n2026-11-01T01:30:00,6\n2026-11-01T01:35:00,8",
  );
  const report = inZone(
    "Asia/Shanghai",
    `console.log(JSON.stringify(createReport({cgm:input,genome:null,bloodwork:null},'2026-12-11T00:00:00Z')));`,
    source,
  );
  const audit = report.cgm.localTimeAudit;
  assert.equal(report.timeZone, "Asia/Shanghai");
  assert.equal(audit.recordedImportZone, "America/New_York");
  assert.equal(audit.status, "assessed");
  assert.equal(audit.review, "needs-source-review");
  assert.equal(audit.counts.repeatedLocalReadings, 2);
  assert.equal(audit.counts.recordedInstantMismatches, 0);
  assert.equal(audit.examples[0].recordedCandidate, "earlier");
  assert.deepEqual(audit.examples[0].candidateInstants, [
    "2026-11-01T05:30:00.000Z",
    "2026-11-01T06:30:00.000Z",
  ]);
  assert.deepEqual(report.cgm.readings, source.readings);
  assert.deepEqual(report.cgm.summary, computeStats(source.readings));
});

test("explicit Z, numeric offsets and negative-zero offsets define instants without local fold inference", () => {
  const source = imported(
    "timestamp,glucose_mmol_l\n2026-11-01T01:30-04:00,6\n2026-11-01T01:30-05:00,7\n2026-11-01T08:00Z,8\n2026-11-01T08:05-00:00,9",
  );
  source.timestampProvenance!.deviceTimeZone = "Unknown/Zone";
  const audit = auditCgmLocalTimes(source);
  assert.equal(audit.status, "assessed");
  assert.equal(audit.counts!.explicitOffsetReadings, 4);
  assert.equal(audit.counts!.deviceLocalReadings, 0);
  assert.equal(audit.review, "no-local-ambiguity-detected");
  assert.deepEqual(audit.examples, []);
});

test("ordinary local readings match their recorded instant under the recorded zone", () => {
  const source = localSource(
    ["2026-12-01T08:00:00.1234"],
    "Asia/Shanghai",
    28800000,
  );
  const audit = auditCgmLocalTimes(source);
  assert.equal(audit.counts!.ordinaryLocalReadings, 1);
  assert.equal(audit.review, "no-local-ambiguity-detected");
  assert.equal(audit.omittedExamples, 0);
});

test("an internally consistent wrong zone claim produces a recorded-instant mismatch", () => {
  const source = localSource(
    ["2026-12-01T08:00:00"],
    "America/New_York",
    28800000,
  );
  const audit = auditCgmLocalTimes(source);
  assert.equal(audit.counts!.recordedInstantMismatches, 1);
  assert.equal(audit.examples[0].classification, "ordinary-mismatch");
  assert.equal(audit.examples[0].recordedCandidate, "neither");
  assert.deepEqual(audit.examples[0].candidateInstants, [
    "2026-12-01T13:00:00.000Z",
  ]);
  assert.equal(audit.review, "needs-source-review");
});

test("a self-consistent skipped-time receipt is held for source review by the independent zone check", () => {
  const source = localSource(
    ["2026-03-08T02:30:00"],
    "America/New_York",
    -18000000,
  );
  const audit = auditCgmLocalTimes(source);
  assert.equal(audit.counts!.skippedLocalReadings, 1);
  assert.equal(audit.counts!.recordedInstantMismatches, 1);
  assert.deepEqual(audit.examples[0].candidateInstants, []);
  assert.equal(audit.examples[0].classification, "skipped");
  assert.equal(audit.review, "needs-source-review");
});

test("later fold receipt is recognized but does not resolve source ambiguity", () => {
  const source = localSource(
    ["2026-11-01T01:30:00"],
    "America/New_York",
    -18000000,
  );
  const audit = auditCgmLocalTimes(source);
  assert.equal(audit.examples[0].recordedCandidate, "later");
  assert.equal(audit.counts!.recordedInstantMismatches, 0);
  assert.equal(audit.review, "needs-source-review");
});

test("absent or inconsistent provenance cannot be upgraded to zero ambiguity", () => {
  const source = imported();
  delete source.timestampProvenance;
  assert.equal(auditCgmLocalTimes(source).counts, null);
  assert.equal(auditCgmLocalTimes(source).review, "needs-source-review");
  const broken = imported();
  broken.timestampProvenance!.retained.timestampTexts[0] = "2026-12-02T00:00Z";
  assert.equal(auditCgmLocalTimes(broken).status, "unassessed");
  assert.equal(auditCgmLocalTimes(broken).counts, null);
});

test("missing and unsupported import zones retain known counts but leave local candidates unassessed", () => {
  for (const zone of [null, "Not/AZone"]) {
    const source = localSource(["2026-12-01T08:00:00"], "UTC", 0);
    source.timestampProvenance!.deviceTimeZone = zone;
    const audit = auditCgmLocalTimes(source);
    assert.equal(audit.counts!.unassessedLocalReadings, 1);
    assert.equal(audit.counts!.recordedInstantMismatches, 0);
    assert.equal(audit.examples[0].classification, "unassessed");
    assert.equal(audit.examples[0].recordedCandidate, null);
    assert.equal(audit.review, "needs-source-review");
    assert.ok(audit.issues.length);
  }
});

test("full ambiguous counts continue past the 100 chronological examples", () => {
  const texts = Array.from(
    { length: 130 },
    (_, i) =>
      `2026-11-01T01:${String(Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}`,
  );
  const source = localSource(texts, "America/New_York", -14400000);
  const audit = auditCgmLocalTimes(source);
  assert.equal(audit.counts!.repeatedLocalReadings, 130);
  assert.equal(audit.examples.length, 100);
  assert.equal(audit.omittedExamples, 30);
  assert.equal(audit.counts!.recordedInstantMismatches, 0);
});

test("long fractional input is truncated in examples without changing millisecond candidates", () => {
  const source = localSource(
    ["2026-11-01T01:30:00." + "1".repeat(1000)],
    "America/New_York",
    -14400000,
  );
  const audit = auditCgmLocalTimes(source);
  assert.equal(audit.examples[0].timestampExcerpt.length, 80);
  assert.equal(audit.examples[0].timestampTextTruncated, true);
  assert.deepEqual(audit.examples[0].candidateInstants, [
    "2026-11-01T05:30:00.111Z",
    "2026-11-01T06:30:00.111Z",
  ]);
});

test("resolver rejects unsupported text/zone and never falls back to the report device zone", () => {
  assert.throws(() => createWallTimeResolver("Not/AZone"));
  const resolver = createWallTimeResolver("UTC");
  for (const value of [
    "2026-12-01",
    "2026-12-01T00:00Z",
    "2026-02-30T00:00",
    "bad",
  ])
    assert.throws(() => resolver.candidates(value));
});

test("rule agreement does not authenticate a coordinated fabricated zone/offset claim", () => {
  const source = localSource(
    ["2026-12-01T08:00:00"],
    "Asia/Shanghai",
    28800000,
  );
  const audit = auditCgmLocalTimes(source);
  assert.equal(audit.review, "no-local-ambiguity-detected");
  assert.ok(audit.scope.includes("Not a confirmed source zone"));
});
