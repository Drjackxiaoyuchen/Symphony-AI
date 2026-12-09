import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import {
  parseCgmCsv,
  parseCgmXlsx,
  cgmImportData,
  type CgmStored,
} from "../src/lib/cgm";
import { auditCgmTimestamps } from "../src/lib/cgm-timestamp-provenance";
import { createReport } from "../src/lib/report";

function imported(
  text = "timestamp,glucose_mmol_l\n2026-12-01T00:00:00Z,6\n2026-12-01T00:05:00Z,8",
) {
  const parsed = parseCgmCsv(text);
  if (!parsed.ok) throw new Error(parsed.error);
  return cgmImportData(parsed, "invented.csv", "2026-12-09T00:00:00Z");
}
function run(zone: string, code: string, value: unknown = null) {
  return JSON.parse(
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "-e",
        `
const {parseCgmCsv,cgmImportData}=require('./src/lib/cgm.ts');
const {auditCgmTimestamps}=require('./src/lib/cgm-timestamp-provenance.ts');
const {createReport}=require('./src/lib/report.ts');
const input=JSON.parse(process.argv[1]);
${code}`,
        JSON.stringify(value),
      ],
      { encoding: "utf8", env: { ...process.env, TZ: zone } },
    ),
  );
}

test("mixed source forms retain exact parser text, effective offsets and count partitions", () => {
  const csv =
    "metadata,example\ntimestamp,glucose_mmol_l\n 2026-12-01T00:00:00Z ,6\n2026-12-01T08:05:00+0800,7\n2026-12-01T00:10:00-00:00,8\n2026-12-01T00:15:00,9\n2026-12-01,5\n2026-12-01T01:00:00Z,bad\nno-date,bad";
  const source = run(
    "America/New_York",
    "const p=parseCgmCsv(input); console.log(JSON.stringify(p.ok?cgmImportData(p,'invented.csv','2026-12-09T00:00:00Z'):p));",
    csv,
  );
  const audit = auditCgmTimestamps(source);
  assert.equal(audit.status, "internally-consistent");
  const p = audit.provenance!;
  assert.equal(p.deviceTimeZone, "America/New_York");
  assert.equal(p.headerRecord, 2);
  assert.deepEqual(p.counts, {
    inputRecords: 7,
    rejectedTimestampRecords: 2,
    rejectedGlucoseRecords: 1,
    eligibleRecords: 4,
    duplicateRecords: 0,
    retainedReadings: 4,
  });
  assert.deepEqual(p.retained.sourceRecords, [3, 4, 5, 6]);
  assert.deepEqual(
    p.retained.effectiveOffsetsMilliseconds,
    [0, 28800000, 0, -18000000],
  );
  assert.deepEqual(Object.values(p.eligibleModes), [1, 1, 1, 1]);
  assert.equal(p.retained.timestampTexts[0], "2026-12-01T00:00:00Z");
  assert.equal(p.retained.timestampTexts[1], "2026-12-01T08:05:00+0800");
});

test("duplicate resolution keeps the last source receipt alongside the last glucose value", () => {
  const source = imported(
    "timestamp,glucose_mmol_l\n2026-12-01T00:00:00Z,6\n2026-12-01T08:00:00+08:00,8",
  );
  assert.deepEqual(source.readings, [{ t: "2026-12-01T00:00:00.000Z", v: 8 }]);
  const p = source.timestampProvenance!;
  assert.equal(p.counts.eligibleRecords, 2);
  assert.equal(p.counts.duplicateRecords, 1);
  assert.equal(p.counts.retainedReadings, 1);
  assert.equal(p.eligibleModes["z-designator"], 1);
  assert.equal(p.eligibleModes["numeric-offset"], 1);
  assert.equal(p.retained.sourceRecords[0], 3);
  assert.equal(p.retained.timestampTexts[0], "2026-12-01T08:00:00+08:00");
  assert.equal(auditCgmTimestamps(source).status, "internally-consistent");
});

const reference = JSON.parse(
  readFileSync("docs/validation/timestamp-zoneinfo-2026-12-08.json", "utf8"),
);
for (const group of reference.groups) {
  test(`timestamp receipts reproduce independent expected instants: ${group.zone}`, () => {
    const result = run(
      group.zone,
      `console.log(JSON.stringify(input.map(row=>{
const p=parseCgmCsv('timestamp,glucose_mmol_l\\n'+row.input+',6');
if(!p.ok)return {ok:false};
const source=cgmImportData(p,'invented.csv','2026-12-09T00:00:00Z');
return {ok:true,t:source.readings[0].t,text:source.timestampProvenance.retained.timestampTexts[0],record:source.timestampProvenance.retained.sourceRecords[0],status:auditCgmTimestamps(source).status};
})));`,
      group.cases,
    );
    for (let i = 0; i < group.cases.length; i++) {
      const expected = group.cases[i],
        actual = result[i];
      assert.equal(actual.ok, expected.expectedISO !== null, expected.input);
      if (actual.ok) {
        assert.equal(actual.t, expected.expectedISO);
        assert.equal(actual.text, expected.input);
        assert.equal(actual.record, 2);
        assert.equal(actual.status, "internally-consistent");
      }
    }
  });
}

test("reporting on another device zone preserves import-time interpretation after JSON storage", () => {
  const source = run(
    "America/New_York",
    "const p=parseCgmCsv(input); console.log(JSON.stringify(cgmImportData(p,'invented.csv','2026-12-09T00:00:00Z')));",
    "timestamp,glucose_mmol_l\n2026-12-01T08:00:00,6",
  );
  const report = run(
    "Asia/Shanghai",
    "console.log(JSON.stringify(createReport({cgm:input,genome:null,bloodwork:null},'2026-12-09T00:00:00Z')));",
    source,
  );
  assert.equal(report.timeZone, "Asia/Shanghai");
  assert.equal(report.cgm.timestampAudit.status, "internally-consistent");
  assert.equal(
    report.cgm.timestampAudit.provenance.deviceTimeZone,
    "America/New_York",
  );
  assert.equal(report.cgm.readings[0].t, "2026-12-01T13:00:00.000Z");
  assert.equal(
    report.cgm.timestampAudit.provenance.retained
      .effectiveOffsetsMilliseconds[0],
    -18000000,
  );
});

test("historical sub-minute offsets survive source timestamp capture", () => {
  const source = run(
    "Europe/Paris",
    "const p=parseCgmCsv(input); console.log(JSON.stringify(cgmImportData(p,'invented.csv','2026-12-09T00:00:00Z')));",
    "timestamp,glucose_mmol_l\n1910-01-01T12:00:00,6",
  );
  assert.equal(source.readings[0].t, "1910-01-01T11:50:39.000Z");
  assert.equal(
    source.timestampProvenance.retained.effectiveOffsetsMilliseconds[0],
    561000,
  );
  assert.equal(auditCgmTimestamps(source).status, "internally-consistent");
});

test("legacy provenance stays unrecorded instead of inventing the current device zone", () => {
  const source = imported();
  delete source.timestampProvenance;
  const report = createReport({ cgm: source, genome: null, bloodwork: null });
  assert.equal(report.cgm!.timestampAudit.status, "unrecorded");
  assert.equal(report.cgm!.timestampAudit.provenance, null);
});

test("inconsistent stored receipts and counts are disclosed without claiming validated provenance", () => {
  const original = imported();
  const changes: ((s: CgmStored) => void)[] = [
    (s) => {
      (s.timestampProvenance as unknown as { method: string }).method =
        "unsupported";
    },
    (s) => {
      s.timestampProvenance = null as unknown as NonNullable<
        CgmStored["timestampProvenance"]
      >;
    },
    (s) => {
      s.timestampProvenance!.retained.timestampTexts[0] =
        "2026-12-01T00:01:00Z";
    },
    (s) => {
      s.timestampProvenance!.retained.effectiveOffsetsMilliseconds[0] = 60000;
    },
    (s) => {
      s.timestampProvenance!.retained.timestampTexts[0] =
        "2026-12-01T00:00:00+00:00";
    },
    (s) => {
      s.timestampProvenance!.retained.sourceRecords[1] = 2;
    },
    (s) => {
      s.timestampProvenance!.retained.sourceRecords.pop();
    },
    (s) => {
      s.readings.reverse();
    },
    (s) => {
      s.timestampProvenance!.counts.inputRecords++;
    },
    (s) => {
      s.timestampProvenance!.eligibleModes["z-designator"]++;
    },
    (s) => {
      s.count++;
    },
    (s) => {
      s.readings[1].t = s.readings[0].t;
    },
    (s) => {
      (s.readings as unknown[])[0] = null;
    },
  ];
  for (const change of changes) {
    const s = structuredClone(original);
    change(s);
    const audit = auditCgmTimestamps(s);
    assert.equal(audit.status, "inconsistent");
    assert.equal(audit.provenance, null);
    assert.ok(audit.issues.length);
  }
  assert.equal(auditCgmTimestamps(original).status, "internally-consistent");
});

test("timestamp consistency does not authenticate glucose values or reconstruct rejected rows", () => {
  const source = imported();
  source.readings[0].v = 9;
  const audit = auditCgmTimestamps(source);
  assert.equal(audit.status, "internally-consistent");
  assert.ok(audit.scope.includes("not a signature"));
  assert.equal(
    audit.provenance!.retained.timestampTexts[0],
    "2026-12-01T00:00:00Z",
  );
  const report = createReport({ cgm: source, genome: null, bloodwork: null });
  assert.equal(report.cgm!.summary!.avg, 8.5);
  assert.equal(report.cgm!.timestampAudit.status, "internally-consistent");
});

test("Excel metadata identifies formatted worksheet timestamps as a projection", async () => {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ["timestamp", "glucose_mmol_l"],
      ["2026-12-01T08:00:00+08:00", 6],
    ]),
    "Readings",
  );
  const parsed = await parseCgmXlsx(
    new File(
      [XLSX.write(wb, { type: "array", bookType: "xlsx" })],
      "invented.xlsx",
    ),
  );
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const source = cgmImportData(parsed, "invented.xlsx", "2026-12-09T00:00:00Z");
  assert.equal(
    source.timestampProvenance!.inputRepresentation,
    "worksheet-projection",
  );
  assert.equal(
    source.timestampProvenance!.retained.timestampTexts[0],
    "2026-12-01T08:00:00+08:00",
  );
  assert.equal(auditCgmTimestamps(source).status, "internally-consistent");
});
