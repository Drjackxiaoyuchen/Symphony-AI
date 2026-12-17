import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import {
  positiveArea,
  analyzeMealResponses,
  curveValue,
  responseGroups,
  responseChartRows,
  mealRecipeKey,
  prepareMealResponseReport,
  mealResponseCsvRows,
} from "../src/lib/meal-response";
import {
  mealResponseHtml,
  mealResponseReportCsvRows,
} from "../src/lib/meal-response-report";
import { mealResponseExample } from "../src/data/meal-response-example";
import { toCsv } from "../src/lib/tabular";
import type { Meal } from "../src/lib/personal-ledgers";
import type { CgmReading } from "../src/lib/cgm";
const ref = JSON.parse(
  readFileSync(
    "docs/validation/meal-response-reference-2026-12-17.json",
    "utf8",
  ),
);
const at = "2026-12-01T23:55:00Z",
  minute = (m: number) => new Date(Date.parse(at) + m * 60000).toISOString();
const meal = (patch: Partial<Meal> = {}): Meal => ({
  id: "one",
  name: "Test bowl",
  at,
  status: "eaten",
  foods: [
    {
      name: "QA ingredient",
      grams: 100,
      portionBasis: "weighed",
      kcal100: 200,
      carbs100: 30,
      protein100: 10,
      fat100: 5,
      fiber100: null,
      source: "Invented QA label",
      sourceUrl: "",
    },
  ],
  notes: "Invented only",
  ...patch,
});
const rows = (fn: (m: number) => number = () => 5) =>
  Array.from({ length: 31 }, (_, i) => ({
    t: minute(i * 5 - 30),
    v: fn(i * 5 - 30),
  }));
const near = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);
test("published positive-area illustration and five crossing cases match independent exact-rational expectations", () => {
  for (const c of ref.mathCases) {
    const a = positiveArea(c.points, c.baseline);
    near(a.positive, c.expected.positive);
    near(a.net, c.expected.net);
  }
  assert.ok(
    Math.abs(positiveArea(ref.mathCases[0].points, 3.67).positive - 86) < 0.1,
  );
  assert.equal(
    positiveArea(
      [
        { minute: 0, glucose: -1 },
        { minute: 10, glucose: 1 },
      ],
      0,
    ).positive,
    2.5,
  );
});
test("60 irregular full meal windows reproduce independent area, signed area, peak, earliest time and 120-min change", () => {
  for (const c of ref.pipelineCases) {
    const e = analyzeMealResponses(c.readings, [meal({ at: c.at })]).events[0];
    assert.equal(e.status, "ready");
    near(e.metrics!.iAuc, c.expected.positive);
    near(e.metrics!.netAuc, c.expected.net);
    near(e.metrics!.peak, c.expected.peak);
    near(e.metrics!.peakRise, c.expected.peakRise);
    near(e.metrics!.timeToPeak, c.expected.timeToPeak);
    near(e.metrics!.delta120, c.expected.delta120);
    near(e.supportMinutes, 120);
  }
});
test("positive, negative and flat responses have explicit areas; plateau peak uses the first time", () => {
  let e = analyzeMealResponses(
    rows((m) => (m < 0 ? 5 : 7)),
    [meal()],
  ).events[0];
  near(e.metrics!.iAuc, 240);
  near(e.metrics!.timeToPeak, 0);
  near(e.metrics!.peakRise, 2);
  e = analyzeMealResponses(
    rows((m) => (m < 0 ? 5 : 4)),
    [meal()],
  ).events[0];
  near(e.metrics!.iAuc, 0);
  near(e.metrics!.netAuc, -120);
  near(e.metrics!.peakRise, -1);
  e = analyzeMealResponses(rows(), [meal()]).events[0];
  near(e.metrics!.iAuc, 0);
  near(e.metrics!.timeToPeak, 0);
});
test("short endpoint interpolation is bounded, long gaps and extrapolation withhold complete-window metrics", () => {
  const original = rows((m) =>
    m < 0 ? 5 : 5 + Math.max(0, 2 * (1 - Math.abs(m - 60) / 60)),
  );
  for (const changed of [
    original.filter(
      (r) => ![-0, 5, 10].includes((Date.parse(r.t) - Date.parse(at)) / 60000),
    ),
    original.filter((r) => (Date.parse(r.t) - Date.parse(at)) / 60000 <= 115),
    original.filter((r) => {
      const m = (Date.parse(r.t) - Date.parse(at)) / 60000;
      return m < 40 || m > 65;
    }),
  ]) {
    const e = analyzeMealResponses(changed, [meal()]).events[0];
    assert.equal(e.status, "incomplete");
    assert.equal(e.metrics, null);
    assert.ok(e.coverage < 100 || curveValue(e.curve, 0) === null);
  }
  const offgrid = Array.from({ length: 34 }, (_, i) => ({
    t: minute(i * 5 - 32),
    v: 6,
  }));
  const e = analyzeMealResponses(offgrid, [meal()]).events[0];
  assert.equal(e.status, "ready");
  near(e.supportMinutes, 120);
  assert.equal(
    curveValue(
      [
        { minute: 0, glucose: 5 },
        { minute: 20, glucose: 8 },
      ],
      10,
    ),
    null,
  );
});
test("baseline validity and median-versus-mean sensitivity are independently visible", () => {
  for (const pre of [[-30, -16], [-30, -5], [-5], []]) {
    const input = [
      ...pre.map((m) => ({ t: minute(m), v: 5 })),
      ...rows().filter((r) => Date.parse(r.t) >= Date.parse(at)),
    ];
    assert.equal(
      analyzeMealResponses(input, [meal()]).events[0].status,
      "baseline",
    );
  }
  const input = rows((m) => (m < 0 ? (m >= -10 ? 9 : 5) : 7)),
    e = analyzeMealResponses(input, [meal()]).events[0];
  near(e.baseline!, 5);
  near(e.baselineMean!, 38 / 6);
  near(e.metrics!.iAuc, 240);
  near(e.metrics!.meanBaselineIAuc, 80);
  assert.deepEqual(e.baselineRange, [5, 9]);
});
test("planned meals do not enter responses or overlap; eaten overlap holds both and retains reasons", () => {
  const input = rows(),
    plan = meal({ id: "planned", at: minute(60), status: "planned" });
  let a = analyzeMealResponses(input, [meal(), plan]);
  assert.equal(a.events[0].status, "ready");
  assert.equal(a.events[1].status, "planned");
  assert.equal(a.counts.planned, 1);
  a = analyzeMealResponses(input, [meal(), { ...plan, status: "eaten" }]);
  assert.ok(
    a.events.every((e) => e.status === "overlap" && e.metrics === null),
  );
  assert.equal(a.events[0].overlapCount, 1);
  const endpoint = analyzeMealResponses(
    Array.from({ length: 34 }, (_, i) => ({ t: minute(i * 5 - 32), v: 6 })),
    [meal(), meal({ id: "next", at: minute(121) })],
  );
  assert.equal(endpoint.events[0].status, "overlap");
});
test("same recipe grouping is order-insensitive but respects labels, portions, nutrient values and portion basis", () => {
  const a = meal(),
    b = meal({
      id: "two",
      name: "  TEST   BOWL ",
      foods: [{ ...a.foods[0], name: " qa INGREDIENT " }],
    });
  assert.equal(mealRecipeKey(a), mealRecipeKey(b));
  for (const patch of [
    { grams: 101 },
    { carbs100: 31 },
    { portionBasis: "estimated" as const },
  ])
    assert.notEqual(
      mealRecipeKey(a),
      mealRecipeKey({ ...a, foods: [{ ...a.foods[0], ...patch }] }),
    );
  const two = { ...a, foods: [a.foods[0], { ...a.foods[0], name: "Second" }] };
  assert.equal(
    mealRecipeKey(two),
    mealRecipeKey({ ...two, foods: [...two.foods].reverse() }),
  );
});
test("paired example has nine eligible meals, explicit exclusions and three real repeat distributions", () => {
  const d = mealResponseExample(),
    before = JSON.stringify(d),
    a = analyzeMealResponses(d.cgm.readings, d.meals),
    groups = responseGroups(a.events, "Asia/Shanghai");
  assert.deepEqual(a.counts, { eaten: 12, planned: 1, ready: 9, held: 3 });
  assert.equal(groups.length, 3);
  assert.ok(groups.every((g) => g.n === 3 && g.days === 3));
  near(groups.find((g) => g.name === "Oat & berry bowl")!.median, 120);
  assert.equal(JSON.stringify(d), before);
  const group = groups[0],
    one = responseGroups([group.rows[0]], "UTC")[0];
  assert.equal(one.n, 1);
  near(one.min, one.max);
});
test("comparison curves retain selected observations and leave long gaps empty; bands require three eligible repeats", () => {
  const d = mealResponseExample(),
    a = analyzeMealResponses(d.cgm.readings, d.meals),
    g = responseGroups(a.events, "UTC")[0],
    selected = g.rows[0];
  let chart = responseChartRows(selected, g.rows, true);
  assert.ok(chart.some((r) => r.band !== null));
  assert.ok(chart.some((r) => r.observed));
  assert.ok(chart.every((r, i) => !i || r.minute > chart[i - 1].minute));
  chart = responseChartRows(selected, g.rows.slice(0, 2), true);
  assert.ok(chart.every((r) => r.band === null));
  assert.ok(chart.some((r) => r.median !== null));
  const gap = a.events.find((e) => e.meal.id === "example-gap")!;
  chart = responseChartRows(gap, [], true);
  assert.equal(chart.find((r) => r.minute === 60)!.value, null);
  assert.equal(chart.find((r) => r.minute === 85)!.observed, true);
});
test("absolute instants and cross-midnight meal windows are invariant across device clocks", () => {
  const input = JSON.stringify({
    readings: rows((m) => (m < 0 ? 5 : 7)),
    meals: [meal()],
  });
  const results = ["Asia/Shanghai", "America/New_York"].map((TZ) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        [
          "--import",
          "tsx",
          "-e",
          `const fs=require('fs'),{analyzeMealResponses}=require('./src/lib/meal-response.ts');const d=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify(analyzeMealResponses(d.readings,d.meals).events[0].metrics));`,
        ],
        { input, encoding: "utf8", env: { ...process.env, TZ } },
      ),
    ),
  );
  assert.deepEqual(results[0], results[1]);
  near(results[0].iAuc, 240);
});
test("invalid and duplicate CGM rows are accounted for; conflicting duplicates block meal summaries", () => {
  const input = rows(),
    identical = analyzeMealResponses(
      [...input, input[0], { t: "bad", v: 6 }],
      [meal()],
    );
  assert.equal(identical.inputAudit.duplicateRows, 1);
  assert.equal(identical.inputAudit.invalidReadings, 1);
  assert.equal(identical.events[0].status, "ready");
  const conflict = analyzeMealResponses(
    [...input, { ...input[0], v: 7 }],
    [meal()],
  );
  assert.equal(conflict.inputAudit.conflictingDuplicates, 1);
  assert.equal(conflict.events[0].metrics, null);
  assert.match(conflict.events[0].reason, /Conflicting/);
  assert.throws(() => analyzeMealResponses(input, [meal(), meal()]));
  assert.throws(() =>
    positiveArea(
      [
        { minute: 0, glucose: 1 },
        { minute: 0, glucose: 2 },
      ],
      0,
    ),
  );
  assert.throws(() => positiveArea([{ minute: 0, glucose: NaN }], 0));
});
test("full-input reports are immutable snapshots, preserve scope and reproduce filtered metrics", async () => {
  const d = mealResponseExample(),
    a = analyzeMealResponses(d.cgm.readings, d.meals),
    scope = a.events.filter((e) => e.meal.name === "Rice & chicken"),
    context = {
      origin: "demonstration" as const,
      timeZone: "Asia/Shanghai",
      selectedMealId: scope[0].meal.id,
      filters: { date: "all", search: "Rice", status: "eaten" },
      eventIds: scope.map((e) => e.meal.id),
    };
  const pending = prepareMealResponseReport(
    a,
    context,
    d.cgm,
    "2026-12-17T00:00:00Z",
  );
  d.cgm.readings[0].v = 20;
  d.meals[0].notes = "Changed later";
  context.filters.search = "Changed later";
  context.timeZone = "Invalid/ChangedLater";
  const report = await pending;
  assert.equal(report.events.length, 4);
  assert.equal(report.inputMeals.length, 13);
  assert.equal(report.context.filters.search, "Rice");
  assert.equal(report.context.timeZone, "Asia/Shanghai");
  assert.notEqual(report.source.readings[0].v, 20);
  assert.ok(report.inputSha256.length === 64);
  const replay = analyzeMealResponses(
    report.source.readings,
    report.inputMeals,
  ).events.filter((e) => report.context.eventIds.includes(e.meal.id));
  assert.deepEqual(replay, report.events);
});
test("CSV/HTML preserve held outcomes, units, demonstration labels and escape user text without active content", async () => {
  const d = mealResponseExample();
  d.meals[0].name = "=SUM(1,2)<script>alert(1)</script>";
  const a = analyzeMealResponses(d.cgm.readings, d.meals),
    csv = toCsv(mealResponseCsvRows(a.events, "demonstration", "UTC"));
  assert.ok(csv.includes("'=SUM"));
  assert.ok(csv.includes("positive_iauc_mmol_min_l"));
  assert.ok(csv.includes("incomplete"));
  const c = {
      origin: "demonstration" as const,
      timeZone: "UTC",
      selectedMealId: a.events[0].meal.id,
      filters: { date: "all", search: "<script>", status: "eaten" },
      eventIds: a.events.map((e) => e.meal.id),
    },
    r = await prepareMealResponseReport(a, c, d.cgm),
    html = mealResponseHtml(r);
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("SIMULATED EXAMPLE"));
  assert.ok(html.includes("<svg"));
  assert.ok(html.includes(r.inputSha256));
  assert.ok(toCsv(mealResponseReportCsvRows(r)).includes(r.inputSha256));
  assert.ok(mealResponseReportCsvRows(r)[0].includes("cgm_source_file"));
  assert.ok(html.includes("incomplete"));
  assert.ok(!html.includes('src="http'));
});
test("repeat grouping is input-order invariant and raw conflicting inputs remain reproducible in reports", async () => {
  const d = mealResponseExample(),
    a = analyzeMealResponses(d.cgm.readings, d.meals);
  assert.deepEqual(
    responseGroups(a.events, "UTC"),
    responseGroups([...a.events].reverse(), "UTC"),
  );
  const readings = [...rows(), { ...rows()[0], v: 7 }],
    source = {
      uploadedAt: "2026-12-17T00:00:00Z",
      sourceFile: "Invented conflict",
      count: readings.length,
      unit: "mmol/L" as const,
      readings,
    },
    bad = analyzeMealResponses(readings, [meal()]);
  const r = await prepareMealResponseReport(
    bad,
    {
      origin: "demonstration",
      timeZone: "UTC",
      selectedMealId: "one",
      eventIds: ["one"],
      filters: { date: "all", search: "", status: "eaten" },
    },
    source,
  );
  assert.equal(r.normalizedReadings.length, rows().length);
  assert.equal(r.source.readings.length, rows().length + 1);
  assert.deepEqual(
    analyzeMealResponses(r.source.readings, r.inputMeals).events,
    r.events,
  );
});
