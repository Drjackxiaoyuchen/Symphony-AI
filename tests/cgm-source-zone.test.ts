import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { parseCgmCsv, parseCgmXlsx, cgmImportData } from "../src/lib/cgm";
import { createReport } from "../src/lib/report";
import { auditCgmTimestamps } from "../src/lib/cgm-timestamp-provenance";
import { auditCgmRowDiagnostics } from "../src/lib/cgm-row-diagnostics";

const reference = JSON.parse(
  readFileSync(
    "docs/validation/cgm-local-time-zoneinfo-2026-12-11.json",
    "utf8",
  ),
);
function inDevice(zone: string, code: string, input: unknown) {
  return JSON.parse(
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "-e",
        `
const {parseCgmCsv,cgmImportData}=require('./src/lib/cgm.ts');const {createReport}=require('./src/lib/report.ts');
const input=JSON.parse(process.argv[1]);${code}`,
        JSON.stringify(input),
      ],
      { encoding: "utf8", env: { ...process.env, TZ: zone } },
    ),
  );
}
for (const device of ["Asia/Shanghai", "America/New_York"]) {
  test(`declared-zone reject/earlier/later outcomes match 35 independent Python candidate sets on ${device}`, () => {
    const outcomes = inDevice(
      device,
      `console.log(JSON.stringify(input.flatMap(row=>['reject','earlier','later'].map(policy=>{
const p=parseCgmCsv('timestamp,glucose_mmol_l\\n'+row.input+',6',undefined,{timeZone:row.zone,repeatedTimePolicy:policy});
return p.ok?{ok:true,t:p.readings[0].t,metadata:p.timestampProvenance.localTimeInterpretation,device:p.timestampProvenance.deviceTimeZone}:{ok:false,reasons:p.rowDiagnostics?.reasonCounts};}))));`,
      reference.cases,
    );
    let index = 0;
    for (const row of reference.cases)
      for (const policy of ["reject", "earlier", "later"]) {
        const actual = outcomes[index++],
          candidates = row.possibleInstants;
        const accepted =
          candidates.length > 0 &&
          !(candidates.length === 2 && policy === "reject");
        assert.equal(actual.ok, accepted, `${row.zone} ${row.input} ${policy}`);
        if (accepted) {
          assert.equal(
            actual.t,
            policy === "later" ? candidates.at(-1) : candidates[0],
          );
          assert.equal(actual.device, device);
          assert.deepEqual(actual.metadata, {
            origin: "user-declared",
            timeZone: row.zone,
            repeatedTimePolicy: policy,
          });
        } else
          assert.equal(
            actual.reasons[
              candidates.length
                ? "timestamp-local-repeated"
                : "timestamp-local-gap"
            ],
            1,
          );
      }
  });
}

test("explicit offsets remain fixed even when they differ from declared source-zone rules", () => {
  const p = parseCgmCsv(
    "timestamp,glucose_mmol_l\n2026-03-08T02:30:00-05:00,6\n2026-03-08T07:35:00Z,7",
    undefined,
    { timeZone: "America/New_York", repeatedTimePolicy: "reject" },
  );
  assert.ok(p.ok);
  if (!p.ok) return;
  assert.deepEqual(
    p.readings.map((r) => r.t),
    ["2026-03-08T07:30:00.000Z", "2026-03-08T07:35:00.000Z"],
  );
});

test("invalid or missing declared zones and invalid policies fail before row normalization", () => {
  for (const options of [
    { timeZone: "Not/AZone" },
    { timeZone: "+08:00" },
    { timeZone: "a".repeat(101) },
    { repeatedTimePolicy: "later" },
    { timeZone: "UTC", repeatedTimePolicy: "invent" },
  ] as any[]) {
    const p = parseCgmCsv(
      "timestamp,glucose_mmol_l\n2026-12-01T08:00,6",
      undefined,
      options,
    );
    assert.equal(p.ok, false);
    assert.equal(p.rowDiagnostics, undefined);
  }
});

test("declared-zone rejection participates in counts without double-counting bad glucose", () => {
  const p = parseCgmCsv(
    "timestamp,glucose_mmol_l\n2026-11-01T01:30,bad\n2026-11-01T02:30,6",
    undefined,
    { timeZone: "America/New_York" },
  );
  assert.ok(p.ok);
  if (!p.ok) return;
  assert.equal(p.rowDiagnostics.reasonCounts["timestamp-local-repeated"], 1);
  assert.equal(p.timestampProvenance.counts.rejectedTimestampRecords, 1);
  assert.equal(p.timestampProvenance.counts.rejectedGlucoseRecords, 0);
  assert.equal(
    auditCgmRowDiagnostics(cgmImportData(p, "invented.csv")).status,
    "internally-consistent",
  );
});

test("later source interpretation survives storage and report generation on another device", () => {
  const source = inDevice(
    "Asia/Shanghai",
    `const p=parseCgmCsv(input,undefined,{timeZone:'America/New_York',repeatedTimePolicy:'later'});if(!p.ok)throw Error(p.error);console.log(JSON.stringify(cgmImportData(p,'invented.csv','2026-12-14T00:00:00Z')));`,
    "timestamp,glucose_mmol_l\n2026-11-01T01:30,6",
  );
  const report = inDevice(
    "UTC",
    `console.log(JSON.stringify(createReport({cgm:input,genome:null,bloodwork:null},'2026-12-14T00:00:00Z')));`,
    source,
  );
  assert.equal(report.cgm.readings[0].t, "2026-11-01T06:30:00.000Z");
  assert.equal(report.cgm.timestampAudit.status, "internally-consistent");
  assert.equal(
    report.cgm.timestampAudit.provenance.deviceTimeZone,
    "Asia/Shanghai",
  );
  assert.equal(
    report.cgm.localTimeAudit.recordedImportZone,
    "America/New_York",
  );
  assert.equal(
    report.cgm.localTimeAudit.examples[0].recordedCandidate,
    "later",
  );
  assert.equal(report.cgm.localTimeAudit.review, "needs-source-review");
  assert.equal(report.cgm.foldSensitivity.scenarios[2].changedReadings, 0);
});

test("duplicate resolution uses interpreted instants and retains the last source receipt", () => {
  const p = parseCgmCsv(
    "timestamp,glucose_mmol_l\n2026-11-01T01:30,6\n2026-11-01T01:30-05:00,8",
    undefined,
    { timeZone: "America/New_York", repeatedTimePolicy: "later" },
  );
  assert.ok(p.ok);
  if (!p.ok) return;
  assert.equal(p.readings.length, 1);
  assert.equal(p.readings[0].v, 8);
  assert.equal(p.timestampProvenance.counts.duplicateRecords, 1);
  assert.equal(
    p.timestampProvenance.retained.timestampTexts[0],
    "2026-11-01T01:30-05:00",
  );
});

test("older row diagnostics omit the new reason without being mutated or reconstructed", () => {
  const p = parseCgmCsv("timestamp,glucose_mmol_l\n2026-12-01T00:00Z,6");
  if (!p.ok) throw Error(p.error);
  const source: any = JSON.parse(
    JSON.stringify(cgmImportData(p, "invented.csv")),
  );
  delete source.rowDiagnostics.reasonCounts["timestamp-local-repeated"];
  const before = JSON.stringify(source),
    audit = auditCgmRowDiagnostics(source);
  assert.equal(audit.status, "internally-consistent");
  assert.equal(audit.diagnostics!.reasonCounts["timestamp-local-repeated"], 0);
  assert.equal(JSON.stringify(source), before);
  delete source.rowDiagnostics.reasonCounts["timestamp-missing"];
  assert.equal(auditCgmRowDiagnostics(source).status, "inconsistent");
});

test("malformed source interpretation metadata is withheld by the timestamp audit", () => {
  const p = parseCgmCsv(
    "timestamp,glucose_mmol_l\n2026-12-01T00:00,6",
    undefined,
    { timeZone: "UTC" },
  );
  if (!p.ok) throw Error(p.error);
  const source = cgmImportData(p, "invented.csv");
  (
    source.timestampProvenance!.localTimeInterpretation as any
  ).repeatedTimePolicy = "invent";
  assert.equal(auditCgmTimestamps(source).status, "inconsistent");
});

test("Excel projection carries the same source interpretation and rejection rules", async () => {
  const XLSX = await import("xlsx"),
    wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ["timestamp", "glucose_mmol_l"],
      ["2026-11-01T01:30", 6],
    ]),
    "Readings",
  );
  const file = new File(
    [XLSX.write(wb, { type: "array", bookType: "xlsx" })],
    "invented.xlsx",
  );
  const p = await parseCgmXlsx(file, undefined, {
    timeZone: "America/New_York",
    repeatedTimePolicy: "later",
  });
  assert.ok(p.ok);
  if (!p.ok) return;
  assert.equal(p.readings[0].t, "2026-11-01T06:30:00.000Z");
  assert.equal(
    p.timestampProvenance.inputRepresentation,
    "worksheet-projection",
  );
  assert.equal(
    p.timestampProvenance.localTimeInterpretation!.repeatedTimePolicy,
    "later",
  );
  const rejected = await parseCgmXlsx(file, undefined, {
    timeZone: "America/New_York",
  });
  assert.equal(rejected.ok, false);
  assert.equal(
    rejected.rowDiagnostics!.reasonCounts["timestamp-local-repeated"],
    1,
  );
});
