import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { buildCgmQuality } from "../src/lib/cgm-quality";
import {
  cgmImportData,
  parseCgmCsv,
  computeStats,
  buildAgp,
  type CgmReading,
} from "../src/lib/cgm";
import { createReport, cgmHourlyCsvRows } from "../src/lib/report";
import {
  createZonedClock,
  ZONED_CALENDAR_METHOD,
} from "../src/lib/zoned-calendar";
const reference = JSON.parse(
  readFileSync(
    "docs/validation/cgm-report-zone-reference-2026-12-15.json",
    "utf8",
  ),
);
function readings(row: any): CgmReading[] {
  return Array.from({ length: row.count }, (_, i) => ({
    t: new Date(Date.parse(row.start) + i * 300000).toISOString(),
    v: i % 3 === 0 ? 12 : 6,
  })).filter((_, i) => !row.dropIndices.includes(i));
}
function close(a: any, b: any): void {
  if (typeof a === "number" && typeof b === "number") {
    assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);
    return;
  }
  if (Array.isArray(a)) {
    assert.equal(a.length, b.length);
    a.forEach((v, i) => close(v, b[i]));
    return;
  }
  if (a && typeof a === "object") {
    assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort());
    for (const k of Object.keys(a)) close(a[k], b[k]);
    return;
  }
  assert.equal(a, b);
}
for (const device of ["Asia/Shanghai", "America/New_York"])
  test(`named-zone calendar and profile match independent second-grid references on ${device}`, () => {
    const actual = JSON.parse(
      execFileSync(
        process.execPath,
        [
          "--import",
          "tsx",
          "-e",
          `
 const fs=require('node:fs');const {buildCgmQuality}=require('./src/lib/cgm-quality.ts');const {computeStats,buildAgp}=require('./src/lib/cgm.ts');
 const rows=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify(rows.map(r=>{const q=buildCgmQuality(r.readings,r.zone),s=computeStats(r.readings,r.zone);return {days:q.days.map(d=>({day:d.day,hours:d.hours.map(c=>[c.calendarMinutes,c.windowMinutes,c.observedMinutes,c.inRangeMinutes,c.glucoseMinutes])})),summary:{days:s.days,windowMinutes:q.windowMinutes,observedMinutes:q.observedMinutes,inRangeMinutes:q.inRangeMinutes,avg:s.avg,tir:s.tir},profile:buildAgp(r.readings,r.zone)};})));
 `,
        ],
        {
          input: JSON.stringify(
            reference.cases.map((r: any) => ({ ...r, readings: readings(r) })),
          ),
          encoding: "utf8",
          env: { ...process.env, TZ: device },
          maxBuffer: 8 * 1024 * 1024,
        },
      ),
    );
    reference.cases.forEach((r: any, i: number) =>
      close(r.expected, actual[i]),
    );
  });
test("report calendar choice changes grouping while preserving source receipts and absolute statistics", () => {
  const p = parseCgmCsv(
    "timestamp,glucose_mmol_l\n2026-11-01T23:55Z,6\n2026-11-02T00:05Z,12",
    undefined,
    { timeZone: "Asia/Shanghai", repeatedTimePolicy: "reject" },
  );
  if (!p.ok) throw Error(p.error);
  const source = cgmImportData(p, "invented.csv", "2026-12-15T00:00:00Z"),
    before = JSON.stringify(source);
  const ny = createReport(
    { cgm: source, genome: null, bloodwork: null },
    "2026-12-15T00:00:00Z",
    { cgmTimeZone: "America/New_York" },
  ).cgm!;
  const utc = createReport(
    { cgm: source, genome: null, bloodwork: null },
    "2026-12-15T00:00:00Z",
    { cgmTimeZone: "UTC" },
  ).cgm!;
  assert.equal(ny.summary!.days, 1);
  assert.equal(utc.summary!.days, 2);
  const { days: nd, ...ns } = ny.summary!,
    { days: ud, ...us } = utc.summary!;
  assert.deepEqual(ns, us);
  assert.deepEqual(ny.readings, utc.readings);
  assert.deepEqual(ny.timestampAudit, utc.timestampAudit);
  assert.deepEqual(ny.localTimeAudit, utc.localTimeAudit);
  assert.deepEqual(ny.foldSensitivity, utc.foldSensitivity);
  assert.equal(ny.analysisContext.timeZone, "America/New_York");
  assert.equal(ny.analysisContext.selection, "report-choice");
  assert.equal(ny.localTimeAudit.recordedImportZone, "Asia/Shanghai");
  assert.equal(ny.qualityAudit!.method, ZONED_CALENDAR_METHOD);
  assert.equal(JSON.stringify(source), before);
});
test("CSV hourly rows include applied zone and calendar method for all 24 bins", () => {
  const p = parseCgmCsv("timestamp,glucose_mmol_l\n2026-12-01T00:00Z,6");
  if (!p.ok) throw Error(p.error);
  const report = createReport(
    { cgm: cgmImportData(p, "invented.csv"), genome: null, bloodwork: null },
    "2026-12-15T00:00:00Z",
    { cgmTimeZone: "Asia/Kathmandu" },
  );
  const csv = cgmHourlyCsvRows(report.cgm!);
  assert.equal(csv.length, 25);
  assert.equal(csv[0][8], "time_zone");
  assert.ok(
    csv
      .slice(1)
      .every((r) => r[8] === "Asia/Katmandu" || r[8] === "Asia/Kathmandu"),
  );
  assert.ok(csv.slice(1).every((r) => r[9] === ZONED_CALENDAR_METHOD));
});
test("skipped civil date has zero calendar duration and an undefined coverage ratio", () => {
  const row = reference.cases.find((r: any) => r.zone === "Pacific/Apia");
  const q = buildCgmQuality(readings(row), row.zone)!;
  const skipped = q.days.find((d) => d.day === "2011-12-30")!;
  assert.equal(skipped.calendarMinutes, 0);
  assert.equal(skipped.observedMinutes, 0);
  assert.equal(skipped.calendarCoverage, null);
  assert.equal(skipped.mean, null);
  assert.equal(skipped.tir, null);
});
test("subsecond support is split at a named-zone midnight without rounding", () => {
  const r = [
    { t: "2026-12-01T23:59:59.900Z", v: 6 },
    { t: "2026-12-02T00:00:00.100Z", v: 8 },
  ];
  const q = buildCgmQuality(r, "UTC")!;
  close(q.days[0].observedMinutes, 0.1 / 60);
  close(q.days[1].observedMinutes, 0.3 / 60);
  close(q.observedMinutes, computeStats(r)!.observedMinutes);
});
test("detail truncation preserves full-window totals while bounding calendar allocation", () => {
  const r = [
    { t: "2020-01-01T00:00:00Z", v: 6 },
    { t: "2026-12-01T00:00:00Z", v: 8 },
  ];
  const q = buildCgmQuality(r, "America/New_York")!;
  assert.equal(q.detailTruncated, true);
  assert.equal(q.days.length, 366);
  assert.equal(q.observedMinutes, 10);
  close(
    q.days.reduce((s, d) => s + d.observedMinutes, 0),
    5,
  );
});
test("invalid zone settings are rejected and default report context stays explicit", () => {
  for (const zone of ["", "Not/AZone", "+08:00", "a".repeat(101)])
    assert.throws(() => createZonedClock(zone));
  assert.throws(() =>
    createReport(
      { cgm: null, genome: null, bloodwork: null },
      "2026-12-15T00:00:00Z",
      { cgmTimeZone: "bad" },
    ),
  );
  const p = parseCgmCsv("timestamp,glucose_mmol_l\n2026-12-01T00:00Z,6");
  if (!p.ok) throw Error(p.error);
  const report = createReport({
    cgm: cgmImportData(p, "invented.csv"),
    genome: null,
    bloodwork: null,
  });
  assert.equal(report.cgm!.analysisContext.selection, "device-default");
  assert.equal(report.cgm!.analysisContext.timeZone, report.timeZone);
  assert.equal(report.cgm!.qualityAudit!.method, "symphony-cgm-quality-v1");
  assert.equal(buildAgp(report.cgm!.readings, "UTC")[0].n, 1);
});
