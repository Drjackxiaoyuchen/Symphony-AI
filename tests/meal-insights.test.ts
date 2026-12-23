import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import {
  analyzeMealResponses,
  analyzeMealTimings,
  mealPhaseSummary,
  mealTimingSensitivity,
  prepareMealResponseReport,
} from "../src/lib/meal-response";
import {
  mealResponseHtml,
  mealResponseReportCsvRows,
  mealTimingReportCsvRows,
} from "../src/lib/meal-response-report";
import { mealResponseExample } from "../src/data/meal-response-example";
import {
  analyzePublicMealStudy,
  publicStudyReport,
} from "../src/lib/public-meal-study-core";
const referencePath = "docs/validation/meal-insights-reference-2026-12-23.json";
const fixture = JSON.parse(readFileSync(referencePath, "utf8"));
const example = mealResponseExample(),
  template = example.meals[0];
const at = Date.parse("2026-11-01T08:55:00Z"); // cross-midnight/DST-safe absolute onset
const instant = (m: number) => new Date(at + m * 60000).toISOString();
const near = (a: number | null | undefined, b: number) =>
  assert.ok(a != null && Math.abs(a - b) < 1e-8, `${a} != ${b}`);
test("independent rational fixtures reproduce 105 timing outcomes and partitioned areas", () => {
  assert.deepEqual(
    JSON.parse(
      execFileSync(
        "python3",
        ["scripts/benchmarks/meal-insights-reference.py"],
        { encoding: "utf8" },
      ),
    ),
    fixture,
  );
  for (const c of fixture.cases) {
    const readings = c.readings.map(([m, v]: number[]) => ({
      t: instant(m),
      v,
    }));
    const meals = [
      { ...template, id: "one", at: instant(0) },
      ...c.otherMinutes.map((m: number, i: number) => ({
        ...template,
        id: `other-${i}`,
        at: instant(m),
      })),
    ];
    const analysis = analyzeMealResponses(readings, meals),
      result = mealTimingSensitivity(analysis, "one")!;
    for (let i = 0; i < 5; i++) {
      const actual = result.scenarios[i],
        expected = c.scenarios[i];
      assert.equal(actual.status, expected.status, c.id);
      assert.equal(actual.overlapCount, expected.overlapCount, c.id);
      near(actual.supportMinutes, expected.support);
      if (expected.baseline === null) assert.equal(actual.baseline, null);
      else near(actual.baseline, expected.baseline);
      if (expected.area === null) assert.equal(actual.metrics, null, c.id);
      else {
        near(actual.metrics?.iAuc, expected.area);
        const row = analyzeMealTimings(
          readings,
          meals.map((m) => ({
            ...m,
            at: m.id === "one" ? instant(actual.offsetMinutes) : m.at,
          })),
        ).events.find((e) => e.meal.id === "one")!;
        const phases = mealPhaseSummary(row)!;
        near(phases.earlyIAuc, expected.early);
        near(phases.lateIAuc, expected.late);
        near(phases.earlyIAuc + phases.lateIAuc, actual.metrics!.iAuc);
        if (expected.lateShare === null) assert.equal(phases.lateShare, null);
        else near(phases.lateShare, expected.lateShare);
        near(phases.at60, expected.at60);
      }
    }
  }
});
test("bounded neighborhoods agree with full source on every example shift; sources remain unchanged", () => {
  const before = JSON.stringify(example),
    a = analyzeMealResponses(example.cgm.readings, example.meals);
  for (const e of a.events)
    for (const s of mealTimingSensitivity(a, e.meal.id)!.scenarios) {
      const full = analyzeMealTimings(
        example.cgm.readings,
        example.meals.map((m) => ({
          ...m,
          at: m.id === e.meal.id ? s.mealAt : m.at,
        })),
      ).events.find((row) => row.meal.id === e.meal.id)!;
      assert.equal(s.status, full.status);
      assert.deepEqual(s.metrics, full.metrics);
      assert.equal(s.reason, full.reason);
      near(s.supportMinutes, full.supportMinutes);
    }
  assert.equal(JSON.stringify(example), before);
});
test("120 public-record timing outcomes and eligible phase areas match independent projection arithmetic", async () => {
  const packet = JSON.parse(
    readFileSync("src/data/public-meal-cohort/016.json", "utf8"),
  );
  const ref = JSON.parse(
    readFileSync(
      "docs/validation/meal-insights-public-016-2026-12-23.json",
      "utf8",
    ),
  );
  assert.deepEqual(
    JSON.parse(
      execFileSync(
        "python3",
        ["scripts/benchmarks/meal-insights-reference.py", "--public"],
        { encoding: "utf8" },
      ),
    ),
    ref,
  );
  const analysis = analyzePublicMealStudy(packet.study, packet.reference);
  for (const expected of ref.expected) {
    const timing = mealTimingSensitivity(analysis, expected.id)!;
    for (let i = 0; i < 5; i++) {
      const s = timing.scenarios[i],
        e = expected.scenarios[i];
      assert.equal(s.status, e.status, expected.id);
      near(s.supportMinutes, e.support);
      if (e.area === null) assert.equal(s.metrics, null);
      else near(s.metrics?.iAuc, e.area);
      if (i === 2 && e.area !== null) {
        const p = mealPhaseSummary(
          analysis.events.find((e) => e.meal.id === expected.id)!,
        )!;
        near(p.earlyIAuc, e.early);
        near(p.lateIAuc, e.late);
      }
    }
  }
  const selected = analysis.events.find((e) => e.status === "ready")!;
  const report = await publicStudyReport(
    selected.meal.id,
    analysis.events.map((e) => e.meal.id),
    packet.study,
    packet.reference,
  );
  assert.deepEqual(
    report.selectedInsights.timing,
    mealTimingSensitivity(analysis, selected.meal.id),
  );
  assert.equal(
    report.selectedInsights.clockConvention,
    packet.study.clockConvention,
  );
});
test("a remote source conflict cannot disappear during local timing sensitivity", () => {
  const conflict = [
    { t: instant(-10000), v: 4 },
    { t: instant(-10000), v: 7 },
  ];
  const a = analyzeMealResponses(
    [...example.cgm.readings, ...conflict],
    example.meals,
  );
  const t = mealTimingSensitivity(a, "example-1-0")!;
  assert.equal(t.eligibleScenarios, 0);
  assert.ok(
    t.scenarios.every(
      (s) =>
        s.status === "source-conflict" &&
        s.metrics === null &&
        s.areaDifference === null,
    ),
  );
  assert.equal(mealPhaseSummary(a.events[0]), null);
});
test("planned/held cases stay explicit; absent IDs and zero positive area do not manufacture results", () => {
  const a = analyzeMealResponses(example.cgm.readings, example.meals);
  assert.equal(mealTimingSensitivity(a, "missing"), null);
  assert.ok(
    mealTimingSensitivity(a, "example-planned")!.scenarios.every(
      (s) => s.status === "planned" && s.metrics === null,
    ),
  );
  assert.equal(
    mealPhaseSummary(a.events.find((e) => e.meal.id === "example-gap")!),
    null,
  );
  assert.ok(
    mealTimingSensitivity(a, "example-3-0")!.scenarios.some(
      (s) => s.status === "incomplete" && !s.metrics,
    ),
  );
});
test("frozen report includes reproducible timing/phase outputs and all CSV/HTML gates", async () => {
  const source = structuredClone(example.cgm),
    meals = structuredClone(example.meals),
    a = analyzeMealResponses(source.readings, meals);
  meals[0].name = "<script>alert(1)</script>";
  const promise = prepareMealResponseReport(
    a,
    {
      origin: "demonstration",
      timeZone: "UTC",
      selectedMealId: "example-1-0",
      filters: { date: "all", search: "", status: "eaten" },
      eventIds: a.events.map((e) => e.meal.id),
    },
    source,
    "2026-12-23T18:00:00Z",
  );
  source.readings[0].v = 40;
  const report = await promise,
    replay = analyzeMealResponses(report.source.readings, report.inputMeals);
  assert.deepEqual(
    report.selectedInsights.timing,
    mealTimingSensitivity(replay, "example-1-0"),
  );
  assert.deepEqual(
    report.selectedInsights.phases,
    mealPhaseSummary(replay.events.find((e) => e.meal.id === "example-1-0")!),
  );
  const csv = mealTimingReportCsvRows(report),
    area = csv[0].indexOf("positive_iauc_mmol_min_l");
  assert.equal(csv.length, 6);
  assert.equal(csv[4][area], null);
  assert.equal(csv[5][area], null);
  assert.ok(csv.slice(1).every((row) => row.length === csv[0].length));
  const base = mealResponseReportCsvRows(report),
    col = base[0].indexOf("first_hour_positive_iauc_mmol_min_l");
  assert.equal(base.find((row) => row[0] === "example-gap")![col], null);
  assert.ok(base.slice(1).every((row) => row.length === base[0].length));
  const html = mealResponseHtml(report);
  assert.ok(html.includes("Response anatomy & meal-time sensitivity"));
  assert.ok(html.includes("not confidence bounds"));
  assert.ok(!html.includes("<script>"));
});
