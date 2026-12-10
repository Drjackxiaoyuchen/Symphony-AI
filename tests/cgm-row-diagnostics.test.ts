import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  cgmImportData,
  computeStats,
  parseCgmCsv,
  parseCgmXlsx,
  type CgmStored,
} from "../src/lib/cgm";
import {
  auditCgmRowDiagnostics,
  CGM_EXCERPT_LIMITS,
  MAX_CGM_ROW_ISSUES,
} from "../src/lib/cgm-row-diagnostics";
import { inspectTimestamp, parseTimestamp } from "../src/lib/tabular";
import { createReport } from "../src/lib/report";

const header = "timestamp,glucose_mmol_l\n";
const valid = "2026-12-01T00:00:00Z,6";
function imported(text = header + "bad,6\n" + valid) {
  const parsed = parseCgmCsv(text);
  if (!parsed.ok) throw new Error(parsed.error);
  return cgmImportData(
    parsed,
    "invented-diagnostics.csv",
    "2026-12-10T00:00:00Z",
  );
}
function inZone(zone: string, code: string, input: unknown = null) {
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
        JSON.stringify(input),
      ],
      { encoding: "utf8", env: { ...process.env, TZ: zone } },
    ),
  );
}

test("primary reasons partition timestamp and glucose exclusions without double counting", () => {
  const source = imported(
    header +
      [
        ",bad",
        "2026-12-01,bad",
        "12/01/2026 08:00,6",
        "2026-02-30T00:00Z,6",
        "2026-12-01T24:00Z,6",
        "2026-12-01T08:00+24:00,6",
        "2026-12-01T08:00+01:60,6",
        "2026-12-01T00:00Z,",
        "2026-12-01T00:00Z,Infinity",
        "2026-12-01T00:00Z,40.1",
        valid,
      ].join("\n"),
  );
  const d = source.rowDiagnostics!;
  assert.deepEqual(
    d.sample.map((r) => r.code),
    [
      "timestamp-missing",
      "timestamp-clock-required",
      "timestamp-format-invalid",
      "timestamp-calendar-invalid",
      "timestamp-clock-invalid",
      "timestamp-offset-invalid",
      "timestamp-offset-invalid",
      "glucose-missing",
      "glucose-not-numeric",
      "glucose-out-of-bounds",
    ],
  );
  assert.deepEqual(
    d.sample.map((r) => r.sourceRecord),
    [2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  );
  assert.equal(d.inputRecords, 11);
  assert.equal(d.rejectedRecords, 10);
  assert.equal(
    Object.values(d.reasonCounts).reduce((a, b) => a + b, 0),
    10,
  );
  assert.equal(source.timestampProvenance!.counts.rejectedTimestampRecords, 7);
  assert.equal(source.timestampProvenance!.counts.rejectedGlucoseRecords, 3);
  assert.equal(auditCgmRowDiagnostics(source).status, "internally-consistent");
});

test("shared timestamp inspector preserves date-only lab sentinels and parser instants", () => {
  for (const [value, reason] of [
    [undefined, "timestamp-missing"],
    ["", "timestamp-missing"],
    ["tomorrow", "timestamp-format-invalid"],
    ["2026-02-29", "timestamp-calendar-invalid"],
    ["2026-01-01T00:60Z", "timestamp-clock-invalid"],
    ["2026-01-01T00:00-2460", "timestamp-offset-invalid"],
  ] as const) {
    assert.deepEqual(inspectTimestamp(value), { ok: false, reason });
    if (value !== undefined) assert.equal(parseTimestamp(value), null);
  }
  assert.equal(
    parseTimestamp("2026-12-01")?.toISOString(),
    "2026-12-01T00:00:00.000Z",
  );
  assert.equal(
    parseTimestamp("2026-12-01T08:00+0800")?.toISOString(),
    "2026-12-01T00:00:00.000Z",
  );
});

test("application glucose bounds, explicit mg/dL conversion and duplicate winner stay unchanged", () => {
  const source = imported(
    "timestamp,glucose_mg_dl\n" +
      [
        "2026-12-01T00:00Z,18.0182",
        "2026-12-01T00:05Z,720.728",
        "2026-12-01T00:05Z,144.1456",
        "2026-12-01T00:10Z,18",
        "2026-12-01T00:10Z,721",
      ].join("\n"),
  );
  assert.deepEqual(
    source.readings.map((r) => r.v),
    [1, 8],
  );
  assert.equal(source.timestampProvenance!.counts.duplicateRecords, 1);
  assert.equal(source.rowDiagnostics!.reasonCounts["glucose-out-of-bounds"], 2);
  assert.equal(source.rowDiagnostics!.originalUnit, "mg/dL");
  const stats = computeStats(source.readings)!;
  assert.equal(stats.avg, 4.5);
  assert.equal(stats.observedMinutes, 10);
  assert.equal(stats.tir, 50);
  assert.equal(auditCgmRowDiagnostics(source).status, "internally-consistent");
});

test("full counts continue beyond the first 200 rejected records; omissions are exact", () => {
  const source = imported(
    header +
      Array.from({ length: 1000 }, (_, i) => `bad-${i},bad`).join("\n") +
      "\n" +
      valid,
  );
  const d = source.rowDiagnostics!;
  assert.equal(d.sample.length, MAX_CGM_ROW_ISSUES);
  assert.equal(d.omittedRecords, 800);
  assert.equal(d.rejectedRecords, 1000);
  assert.equal(d.reasonCounts["timestamp-format-invalid"], 1000);
  assert.equal(d.sample[0].timestampText, "bad-0");
  assert.equal(d.sample.at(-1)!.timestampText, "bad-199");
  assert.equal(d.sample.at(-1)!.sourceRecord, 201);
  assert.equal(auditCgmRowDiagnostics(source).status, "internally-consistent");
});

test("excerpts cap Unicode code points, preserve empty cells and flag truncation", () => {
  const source = imported(
    header +
      [
        "😀".repeat(81) + "," + "🧬".repeat(33),
        "x," + "g".repeat(32),
        ",6",
        valid,
      ].join("\n"),
  );
  const [long, exact, empty] = source.rowDiagnostics!.sample;
  assert.equal([...long.timestampText!].length, CGM_EXCERPT_LIMITS.timestamp);
  assert.equal([...long.glucoseText!].length, CGM_EXCERPT_LIMITS.glucose);
  assert.equal(long.timestampText, "😀".repeat(80));
  assert.equal(long.timestampTextTruncated, true);
  assert.equal(long.glucoseTextTruncated, true);
  assert.equal(exact.glucoseTextTruncated, false);
  assert.equal(empty.timestampText, "");
  assert.equal(empty.timestampTextTruncated, false);
  assert.equal(auditCgmRowDiagnostics(source).status, "internally-consistent");
});

test("positions count parsed nonempty records, including preamble and embedded newlines", () => {
  const source = imported(
    "metadata,example\n\n" +
      header +
      '" bad\ntext ","  not numeric  "\n\n' +
      valid,
  );
  assert.equal(source.rowDiagnostics!.headerRecord, 2);
  assert.equal(source.rowDiagnostics!.sample[0].sourceRecord, 3);
  assert.equal(source.rowDiagnostics!.sample[0].timestampText, "bad\ntext");
  assert.equal(source.rowDiagnostics!.sample[0].glucoseText, "not numeric");
  assert.equal(source.timestampProvenance!.retained.sourceRecords[0], 4);
});

test("missing columns are distinct from present empty cells", () => {
  const source = imported(
    "glucose_mmol_l,timestamp\n6\n6,\n6,2026-12-01T00:00Z",
  );
  assert.equal(source.rowDiagnostics!.sample[0].timestampText, null);
  assert.equal(source.rowDiagnostics!.sample[1].timestampText, "");
});

test("all-invalid input returns diagnostics with the failure and creates no readings", () => {
  const parsed = parseCgmCsv(header + "2026-12-01,6\nbad,bad");
  assert.equal(parsed.ok, false);
  if (parsed.ok) return;
  assert.equal(parsed.rowDiagnostics!.inputRecords, 2);
  assert.equal(parsed.rowDiagnostics!.rejectedRecords, 2);
  assert.equal("readings" in parsed, false);
});

test("header/unit/CSV syntax failures do not fabricate per-record diagnostics", () => {
  for (const [text, unit] of [
    ["date,sugar\nbad,bad", undefined],
    ["timestamp,glucose\nbad,6", undefined],
    [header + valid, "mg/dL"],
    [header + '"bad,6', undefined],
  ] as const) {
    const parsed = parseCgmCsv(text, unit);
    assert.equal(parsed.ok, false);
    assert.equal(parsed.rowDiagnostics, undefined);
  }
});

test("legacy reports explicitly leave diagnostics unrecorded", () => {
  const source = imported();
  delete source.rowDiagnostics;
  const audit = createReport({ cgm: source, genome: null, bloodwork: null })
    .cgm!.rowDiagnostics;
  assert.equal(audit.status, "unrecorded");
  assert.equal(audit.diagnostics, null);
});

test("malformed and contradictory persisted diagnostics are withheld from the validated field", () => {
  const original = imported(header + "bad,6\n2026-12-01T00:00Z,bad\n" + valid);
  const changes: ((s: CgmStored) => void)[] = [
    (s) => {
      (s.rowDiagnostics as any).method = "future";
    },
    (s) => {
      s.rowDiagnostics!.reasonCounts["timestamp-format-invalid"]++;
    },
    (s) => {
      s.rowDiagnostics!.omittedRecords = 1;
    },
    (s) => {
      s.rowDiagnostics!.sample.pop();
    },
    (s) => {
      s.rowDiagnostics!.sample.reverse();
    },
    (s) => {
      s.rowDiagnostics!.sample[1].sourceRecord = 2;
    },
    (s) => {
      s.rowDiagnostics!.sample[0].sourceRecord = 1;
    },
    (s) => {
      s.rowDiagnostics!.sample[0].sourceRecord = 4;
    },
    (s) => {
      s.rowDiagnostics!.sample[0].timestampText = "a".repeat(81);
    },
    (s) => {
      s.rowDiagnostics!.sample[0].timestampTextTruncated = true;
    },
    (s) => {
      s.rowDiagnostics!.sample[0].code = "glucose-not-numeric";
    },
    (s) => {
      s.rowDiagnostics!.inputRepresentation = "worksheet-projection";
    },
    (s) => {
      s.rowDiagnostics!.originalUnit = "mg/dL";
    },
    (s) => {
      s.rowDiagnostics!.inputRecords++;
    },
    (s) => {
      s.rowDiagnostics!.headerRecord++;
    },
    (s) => {
      delete s.timestampProvenance;
    },
    (s) => {
      s.rowDiagnostics!.sample[0].code = "timestamp-missing";
      s.rowDiagnostics!.reasonCounts["timestamp-missing"] = 1;
      s.rowDiagnostics!.reasonCounts["timestamp-format-invalid"] = 0;
    },
  ];
  for (const change of changes) {
    const changed = structuredClone(original);
    change(changed);
    const audit = createReport({ cgm: changed, genome: null, bloodwork: null })
      .cgm!.rowDiagnostics;
    assert.equal(audit.status, "inconsistent", change.toString());
    assert.equal(audit.diagnostics, null);
    assert.ok(audit.issues.length);
  }
});

test("import-time local-gap reasons survive serialization and reporting in a different zone", () => {
  const source = inZone(
    "America/New_York",
    `const p=parseCgmCsv(input); if(!p.ok)throw Error(p.error); console.log(JSON.stringify(cgmImportData(p,'invented.csv','2026-12-10T00:00:00Z')));`,
    header + "2026-03-08T02:30:00,bad\n2026-03-08T03:30:00,6",
  );
  const report = inZone(
    "Asia/Shanghai",
    "console.log(JSON.stringify(createReport({cgm:input,genome:null,bloodwork:null},'2026-12-10T00:00:00Z')));",
    source,
  );
  assert.equal(report.timeZone, "Asia/Shanghai");
  assert.equal(report.cgm.rowDiagnostics.status, "internally-consistent");
  assert.equal(
    report.cgm.rowDiagnostics.diagnostics.sample[0].code,
    "timestamp-local-gap",
  );
  assert.equal(
    report.cgm.timestampAudit.provenance.deviceTimeZone,
    "America/New_York",
  );
  assert.equal(report.cgm.readings[0].t, "2026-03-08T07:30:00.000Z");
});

async function workbook(rows: string[][]) {
  const XLSX = await import("xlsx"),
    wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Readings");
  return new File(
    [XLSX.write(wb, { type: "array", bookType: "xlsx" })],
    "invented.xlsx",
  );
}

test("Excel diagnostics identify the formatted worksheet projection on successful imports", async () => {
  const p = await parseCgmXlsx(
    await workbook([
      ["timestamp", "glucose_mmol_l"],
      ["bad", "6"],
      ["2026-12-01T00:00Z", "6"],
    ]),
  );
  assert.equal(p.ok, true);
  if (!p.ok) return;
  const source = cgmImportData(p, "invented.xlsx");
  assert.equal(
    source.rowDiagnostics!.inputRepresentation,
    "worksheet-projection",
  );
  assert.equal(auditCgmRowDiagnostics(source).status, "internally-consistent");
});

test("all-invalid Excel failures also label their diagnostic projection correctly", async () => {
  const p = await parseCgmXlsx(
    await workbook([
      ["timestamp", "glucose_mmol_l"],
      ["bad", "6"],
    ]),
  );
  assert.equal(p.ok, false);
  assert.equal(p.rowDiagnostics!.inputRepresentation, "worksheet-projection");
});

test("zero exclusions have complete zero counts and an empty internally consistent sample", () => {
  const source = imported(header + valid);
  assert.equal(source.rowDiagnostics!.rejectedRecords, 0);
  assert.deepEqual(source.rowDiagnostics!.sample, []);
  assert.equal(source.rowDiagnostics!.omittedRecords, 0);
  assert.equal(auditCgmRowDiagnostics(source).status, "internally-consistent");
});

test("internal consistency cannot authenticate coordinated edits to rejected source text", () => {
  const source = imported();
  source.rowDiagnostics!.sample[0].timestampText =
    "a different invented bad time";
  const audit = auditCgmRowDiagnostics(source);
  assert.equal(audit.status, "internally-consistent");
  assert.ok(audit.scope.includes("not original-file authentication"));
});
