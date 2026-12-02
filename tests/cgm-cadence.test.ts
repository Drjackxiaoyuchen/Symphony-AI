import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeStats,
  cgmExposure,
  CGM_SUPPORT_METHOD,
  type CgmStored,
} from "../src/lib/cgm";
import { buildCgmQuality, qualityCsvRows } from "../src/lib/cgm-quality";
import {
  cadenceSensitivity,
  cadenceReviewReport,
} from "../src/lib/cgm-cadence";
import { createReport } from "../src/lib/report";
const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);
const epoch = Date.parse("2026-12-01T00:00:00Z");
const reading = (minute: number, v: number) => ({
  t: new Date(epoch + minute * 60000).toISOString(),
  v,
});
const stored = (
  readings = [reading(0, 6), reading(10, 12), reading(20, 6)],
): CgmStored => ({
  uploadedAt: "2026-12-02T00:00:00Z",
  sourceFile: "synthetic-cadence.csv",
  unit: "mmol/L",
  count: readings.length,
  readings,
});
test("repeated missing samples: declared five-minute cadence exposes the hidden support loss", () => {
  const s = stored(),
    inferred = computeStats(s.readings)!,
    declared = computeStats(s.readings, 5)!,
    q = buildCgmQuality(s.readings, 5)!;
  assert.equal(inferred.cadence, 10);
  assert.equal(inferred.coverage, 100);
  assert.equal(declared.cadenceSource, "declared");
  assert.equal(declared.observedMinutes, 15);
  assert.equal(declared.elapsedMinutes, 25);
  close(declared.coverage, 60);
  close(declared.avg, 8);
  close(declared.tir, 200 / 3);
  assert.deepEqual(q.bounds, { lower: 40, upper: 80, missingMinutes: 10 });
  assert.equal(q.cadenceInferred, false);
  assert.equal(q.supportMethod, CGM_SUPPORT_METHOD);
});
test("declared cadence rejects invalid values even for empty data, rather than silently falling back", () => {
  for (const c of [0, -1, 31, 1.5, NaN, Infinity, null, "5", true]) {
    assert.throws(() => cgmExposure([], c as number), /whole-number/);
    assert.throws(
      () => cadenceReviewReport(stored(), c as number),
      /whole-number/,
    );
  }
  assert.equal(cgmExposure([], 5), null);
  for (const c of [1, 30])
    assert.equal(cgmExposure(stored().readings, c)!.cadence, c);
});
test("defaults preserve inferred and fallback behavior; declaration does not alter the readings", () => {
  const s = stored(),
    before = JSON.stringify(s),
    one = [reading(0, 7)];
  assert.equal(cgmExposure(one)!.cadenceSource, "fallback");
  assert.equal(cgmExposure(one, 15)!.weights[0], 15);
  assert.equal(cgmExposure(s.readings)!.cadenceSource, "inferred");
  cadenceReviewReport(s, 5);
  assert.equal(JSON.stringify(s), before);
});
test("sub-minute irregular input agrees with an independent second-grid integration oracle", () => {
  const rows = [
    reading(0, 3),
    reading(1.5, 14),
    reading(12, 3.9),
    reading(80, 10),
  ];
  for (const c of [1, 5, 15, 30]) {
    const x = computeStats(rows, c)!,
      q = buildCgmQuality(rows, c)!;
    let seconds = 0,
      inRange = 0,
      glucose = 0,
      squares = 0;
    // Grid aligned at sample boundaries; latest valid observation queried independently per second.
    for (let sec = 0; sec < (80 + c) * 60; sec++) {
      const time = epoch + sec * 1000;
      const r = [...rows].reverse().find((r) => Date.parse(r.t) <= time);
      if (!r || time - Date.parse(r.t) >= c * 60000) continue;
      seconds++;
      glucose += r.v;
      squares += r.v * r.v;
      if (r.v >= 3.9 && r.v <= 10) inRange++;
    }
    close(x.observedMinutes, seconds / 60);
    close(x.avg, glucose / seconds);
    close(x.tir, (100 * inRange) / seconds);
    close(
      x.cv,
      (100 * Math.sqrt(squares / seconds - (glucose / seconds) ** 2)) /
        (glucose / seconds),
    );
    close(
      q.days.reduce((n, d) => n + d.observedMinutes, 0),
      seconds / 60,
    );
    close(q.inRangeMinutes, inRange / 60);
    close(q.windowMinutes, 80 + c);
  }
});
test("support is clipped at the next sample and split across civil midnight", () => {
  const rows = [
    { t: "2026-12-01T23:58:00", v: 4 },
    { t: "2026-12-02T00:02:00", v: 12 },
  ];
  const q = buildCgmQuality(rows, 15)!;
  assert.equal(q.days.length, 2);
  close(q.days[0].observedMinutes, 2);
  close(q.days[1].observedMinutes, 17);
  close(q.observedMinutes, 19);
  close(q.bounds.lower, 400 / 19);
  close(q.bounds.upper, 400 / 19);
});
test("scenario denominators and labels disclose changing windows, including a custom declared cadence", () => {
  const s = cadenceSensitivity(stored(), 7);
  assert.deepEqual(
    s.map((r) => r.label),
    [
      "Automatic baseline",
      "1 min scenario",
      "5 min scenario",
      "7 min scenario",
      "15 min scenario",
    ],
  );
  assert.deepEqual(
    s.map((r) => r.windowMinutes),
    [30, 21, 25, 27, 35],
  );
  for (const row of s)
    close(row.bounds.upper - row.bounds.lower, 100 - row.coverage);
});
test("JSON reproduces applied summary and audit; CSV carries support provenance while default reports stay automatic", () => {
  const input = stored(),
    report = cadenceReviewReport(input, 5, "2026-12-02T01:00:00Z");
  assert.equal(report.analysis.declaredCadenceMinutes, 5);
  assert.deepEqual(
    computeStats(
      report.input.readings,
      report.analysis.declaredCadenceMinutes!,
    ),
    report.analysis.summary,
  );
  assert.deepEqual(
    buildCgmQuality(report.input.readings, 5),
    report.analysis.quality,
  );
  assert.equal(JSON.stringify(report).includes('"NaN"'), false);
  const csv = qualityCsvRows(report.analysis.quality!);
  assert.deepEqual(csv[0].slice(-3), [
    "support_method",
    "cadence_minutes",
    "cadence_source",
  ]);
  assert.deepEqual(csv[1].slice(-3), [CGM_SUPPORT_METHOD, 5, "declared"]);
  const main = createReport({ cgm: input, genome: null, bloodwork: null });
  assert.equal(main.cgm!.summary!.cadenceSource, "inferred");
  assert.equal(main.cgm!.summary!.coverage, 100);
});
test("bounded 30-day reference retains exact five-minute support under systematic sample loss", () => {
  const n = 30 * 144,
    rows = Array.from({ length: n }, (_, i) => reading(i * 10, i % 2 ? 12 : 6)),
    start = performance.now();
  const stats = computeStats(rows, 5)!;
  close(stats.observedMinutes, n * 5);
  close(stats.elapsedMinutes, (n - 1) * 10 + 5);
  close(stats.tir, 50);
  console.log(
    `CGM declared-cadence 30-day reference: ${n} readings, ${(performance.now() - start).toFixed(1)} ms (local descriptive timing).`,
  );
});
