import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import {
  buildGlucoseView,
  createGlucoseDataset,
  selectGlucoseDay,
  glucoseViewCsvRows,
  glucoseDisplay,
} from "../src/lib/glucose-view";
import { createMealContextAnalyzer } from "../src/lib/meal-context";
import type { Meal } from "../src/lib/personal-ledgers";
const ref = JSON.parse(
  readFileSync(
    "docs/validation/glucose-view-reference-2026-12-16.json",
    "utf8",
  ),
);
const meal = (
  id: string,
  at: string,
  status: "eaten" | "planned" = "eaten",
): Meal => ({
  id,
  name: id,
  at,
  status,
  foods: [
    {
      name: "Invented food",
      grams: 100,
      portionBasis: "estimated",
      kcal100: 100,
      protein100: 2,
      carbs100: 20,
      fat100: 1,
      fiber100: null,
      source: "Synthetic label",
      sourceUrl: "",
    },
  ],
  notes: "Synthetic only",
});
for (const device of ["Asia/Shanghai", "America/New_York"])
  test(`day/meal membership and offset exports match Python on ${device}`, () => {
    const actual = JSON.parse(
      execFileSync(
        process.execPath,
        [
          "--import",
          "tsx",
          "-e",
          `
const fs=require('node:fs');const {buildGlucoseView,glucoseViewCsvRows}=require('./src/lib/glucose-view.ts');const rows=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify(rows.map(c=>{const v=buildGlucoseView(c.readings,c.meals,{timeZone:c.zone,selectedDay:c.day});return {selectedUtc:v.rows.map(r=>r.t),selectedLocal:glucoseViewCsvRows(v,{filename:'invented.csv',uploadedAt:'2026-12-16T00:00:00Z',personal:true},'selected-day').slice(1).map(r=>r[2]),allLocal:v.readings.map(r=>v.display.localIso(r.t)),representedDates:[...v.groups.keys()],datedMealIds:v.datedMeals.map(m=>m.id),markerIds:v.markers.map(m=>m.id)};})));
 `,
        ],
        {
          input: JSON.stringify(ref.cases),
          encoding: "utf8",
          env: { ...process.env, TZ: device },
        },
      ),
    );
    ref.cases.forEach((c: any, i: number) =>
      assert.deepEqual(actual[i], c.expected),
    );
  });
test("calendar choices preserve source inputs and full-upload duration estimates", () => {
  const c = ref.cases[0],
    before = JSON.stringify(c.readings),
    ny = buildGlucoseView(c.readings, [], { timeZone: "America/New_York" }),
    utc = buildGlucoseView(c.readings, [], { timeZone: "UTC" });
  const { days: nd, ...ns } = ny.stats!,
    { days: ud, ...us } = utc.stats!;
  assert.equal(nd, 1);
  assert.equal(ud, 2);
  assert.deepEqual(ns, us);
  assert.equal(JSON.stringify(c.readings), before);
  assert.equal(ny.quality!.timeZone, ny.timeZone);
  assert.equal(ny.profile[1].n, 2);
  assert.equal(ny.day, "2026-11-01");
});
test("repeated clock labels include distinct offsets and trace positions stay strictly chronological", () => {
  const c = ref.cases[0],
    v = buildGlucoseView(c.readings, [], {
      timeZone: c.zone,
      selectedDay: c.day,
    });
  assert.equal(
    v.display.localIso(c.readings[0].t),
    "2026-11-01T01:30:00.123-04:00",
  );
  assert.equal(
    v.display.localIso(c.readings[1].t),
    "2026-11-01T01:30:00.123-05:00",
  );
  assert.notEqual(
    v.display.time(c.readings[0].t),
    v.display.time(c.readings[1].t),
  );
  assert.ok(v.trace.every((r, i) => !i || r.time > v.trace[i - 1].time));
  assert.equal(v.trace[1].v, null);
  assert.equal(v.trace.filter((r) => r.v !== null).length, 4);
});
test("planned meals are omitted and out-of-span eaten meals remain cards without extending trace markers", () => {
  const c = ref.cases[0],
    meals = c.meals.map((m: any) => meal(m.id, m.at, m.status));
  const before = JSON.stringify(meals),
    v = buildGlucoseView(c.readings, meals, {
      timeZone: c.zone,
      selectedDay: c.day,
    });
  assert.deepEqual(
    v.datedMeals.map((m) => m.id),
    ["first-fold", "second-fold", "late", "after-span"],
  );
  assert.deepEqual(
    v.markers.map((m) => m.id),
    ["first-fold", "second-fold", "late"],
  );
  assert.equal(JSON.stringify(meals), before);
});
test("selected-day CSV keeps UTC identity, local offset, scope, source and demo origin explicit", () => {
  const c = ref.cases[1],
    v = buildGlucoseView(c.readings, [], {
      timeZone: c.zone,
      selectedDay: c.day,
    });
  const source = {
    filename: "invented.csv",
    uploadedAt: "2026-12-16T00:00:00Z",
    personal: true,
  };
  const day = glucoseViewCsvRows(v, source, "selected-day"),
    full = glucoseViewCsvRows(v, { ...source, personal: false }, "full-upload");
  assert.equal(day.length, 2);
  assert.equal(day[1][0], "2026-11-02T00:05:00.000Z");
  assert.equal(day[1][3], "UTC");
  assert.equal(day[1][4], "2026-11-02");
  assert.equal(day[1][5], "selected-day");
  assert.equal(day[1][6], "personal-import");
  assert.equal(full.length, 5);
  assert.ok(
    full.slice(1).every((r) => r[4] === null && r[6] === "demonstration"),
  );
});
test("skipped dates, empty inputs and stale dates remain explicit without invented readings", () => {
  const c = ref.cases.find((c: any) => c.zone === "Pacific/Apia"),
    v = buildGlucoseView(c.readings, [], {
      timeZone: c.zone,
      selectedDay: c.day,
    });
  assert.equal(v.rows.length, 0);
  assert.equal(v.dayAudit!.calendarMinutes, 0);
  assert.equal(v.dayAudit!.calendarCoverage, null);
  assert.equal(v.markers.length, 0);
  assert.equal(
    glucoseViewCsvRows(
      v,
      { filename: "x", uploadedAt: "x", personal: true },
      "selected-day",
    ).length,
    1,
  );
  const empty = buildGlucoseView([], [], { timeZone: "UTC" });
  assert.equal(empty.stats, null);
  assert.equal(empty.day, "");
  assert.equal(empty.trace.length, 0);
  const fallback = buildGlucoseView(c.readings, [], {
    timeZone: c.zone,
    selectedDay: "1900-01-01",
  });
  assert.equal(fallback.day, "2011-12-31");
});
test("meal context keeps baseline and overlap windows across calendar midnight", () => {
  const at = "2026-12-01T00:05:00Z",
    m = meal("cross-midnight", at);
  const rows = Array.from({ length: 31 }, (_, i) => ({
    t: new Date(Date.parse(at) + (i - 6) * 300000).toISOString(),
    v: i < 6 ? 5 : i === 12 ? 8 : 6,
  }));
  const analyzer = createMealContextAnalyzer(rows);
  for (const zone of ["UTC", "America/New_York"]) {
    const v = buildGlucoseView(rows, [m], {
      timeZone: zone,
      selectedDay: glucoseDisplay(zone).day(at),
    });
    const result = analyzer(v.datedMeals[0], [m]);
    assert.equal(result.status, "available");
    assert.equal(result.baseline, 5);
    assert.equal(result.delta, 3);
    assert.equal(result.coverage, 100);
  }
  const utc = buildGlucoseView(rows, [m], {
    timeZone: "UTC",
    selectedDay: "2026-12-01",
  });
  assert.equal(
    createMealContextAnalyzer(utc.rows)(m, [m]).status,
    "insufficient",
  );
  const other = meal("previous-date", "2026-11-30T23:55:00Z");
  assert.equal(analyzer(m, [m, other]).status, "overlap");
});
test("date navigation reuses the dataset analysis and invalid zones never silently fall back", () => {
  const dataset = createGlucoseDataset(ref.cases[0].readings, {
      timeZone: "UTC",
    }),
    a = selectGlucoseDay(dataset, [], "2026-11-01"),
    b = selectGlucoseDay(dataset, [], "2026-11-02");
  assert.equal(a.stats, b.stats);
  assert.equal(a.quality, b.quality);
  assert.equal(a.profile, b.profile);
  assert.notEqual(a.rows, b.rows);
  for (const zone of ["Not/AZone", "+08:00", ""])
    assert.throws(() => createGlucoseDataset([], { timeZone: zone }));
  assert.equal(createGlucoseDataset([]).selection, "device-default");
});
