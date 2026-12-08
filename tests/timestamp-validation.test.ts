import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseCgmCsv } from "../src/lib/cgm";
import { parseBloodworkCsv } from "../src/lib/bloodwork";

// Expectations come from actual Python/ZoneInfo output, not the stored Node
// observations. Each child has a fixed zone without changing the test runner.
const reference = JSON.parse(
  readFileSync("docs/validation/timestamp-zoneinfo-2026-12-08.json", "utf8"),
);
function inZone(zone: string, code: string) {
  return JSON.parse(
    execFileSync(
      process.execPath,
      [
        "-e",
        `require('tsx/cjs');
const {parseTimestamp}=require('./src/lib/tabular.ts');
const {parseCgmCsv,computeStats}=require('./src/lib/cgm.ts');
${code}`,
      ],
      { encoding: "utf8", env: { ...process.env, TZ: zone } },
    ),
  );
}
for (const group of reference.groups) {
  test(`timestamp reference: ${group.zone}`, () => {
    const values = group.cases.map((row: { input: string }) => row.input);
    const actual = inZone(
      group.zone,
      `console.log(JSON.stringify(${JSON.stringify(values)}.map(v=>parseTimestamp(v)?.toISOString()??null)));`,
    );
    assert.deepEqual(
      actual,
      group.cases.map((row: { expectedISO: string | null }) => row.expectedISO),
    );
    // Repeated local times intentionally retain the earlier Date-compatible
    // instant. A clock-field round trip alone does not reject this ambiguity.
    for (const row of group.cases)
      if (row.kind === "repeated") {
        assert.equal(row.possibleInstants.length, 2);
        assert.equal(row.expectedISO, row.possibleInstants[0]);
      }
  });
}

test("CGM needs a clock time while date-only laboratory collection remains a date", () => {
  assert.equal(parseCgmCsv("timestamp,glucose_mmol_l\n2026-03-08,6").ok, false);
  const mixed = parseCgmCsv(
    "timestamp,glucose_mmol_l\n2026-03-08,12\n2026-03-08T00:00:00Z,6",
  );
  assert.equal(mixed.ok, true);
  if (!mixed.ok) return;
  assert.deepEqual(mixed.readings, [{ t: "2026-03-08T00:00:00.000Z", v: 6 }]);
  assert.ok(mixed.warnings.some((w) => w.includes("1 rows excluded")));
  assert.ok(!mixed.warnings.some((w) => w.includes("duplicate")));
  const lab = parseBloodworkCsv(
    "marker,value,unit,collected_at\nHbA1c,5,%,2026-03-08",
  );
  assert.equal(lab.ok, true);
  if (lab.ok) assert.equal(lab.observations[0].collectedAt, "2026-03-08");
});

test("a skipped local CGM time is excluded instead of colliding with a real reading", () => {
  const csv =
    "timestamp,glucose_mmol_l\n2026-03-08T01:55:00,6\n2026-03-08T02:00:00,12\n2026-03-08T03:00:00,8";
  const result = inZone(
    "America/New_York",
    `const parsed=parseCgmCsv(${JSON.stringify(csv)}); console.log(JSON.stringify({parsed,stats:parsed.ok?computeStats(parsed.readings):null}));`,
  );
  assert.equal(result.parsed.ok, true);
  assert.deepEqual(result.parsed.readings, [
    { t: "2026-03-08T06:55:00.000Z", v: 6 },
    { t: "2026-03-08T07:00:00.000Z", v: 8 },
  ]);
  assert.ok(
    result.parsed.warnings.some((w: string) => w.includes("1 rows excluded")),
  );
  assert.ok(
    !result.parsed.warnings.some((w: string) => w.includes("duplicate")),
  );
  assert.equal(result.stats.avg, 7);
  assert.equal(result.stats.observedMinutes, 10);
  assert.equal(result.stats.elapsedMinutes, 10);
});

test("explicit offsets retain both repeated-hour instants with missing time preserved", () => {
  const csv =
    "timestamp,glucose_mmol_l\n2026-11-01T01:30:00-04:00,6\n2026-11-01T01:30:00-05:00,8";
  const result = inZone(
    "America/New_York",
    `const parsed=parseCgmCsv(${JSON.stringify(csv)}); console.log(JSON.stringify({parsed,stats:parsed.ok?computeStats(parsed.readings):null}));`,
  );
  assert.equal(result.parsed.ok, true);
  assert.deepEqual(
    result.parsed.readings.map((r: { t: string }) => r.t),
    ["2026-11-01T05:30:00.000Z", "2026-11-01T06:30:00.000Z"],
  );
  assert.ok(
    !result.parsed.warnings.some((w: string) => /excluded|duplicate/.test(w)),
  );
  assert.equal(result.stats.observedMinutes, 10);
  assert.equal(result.stats.elapsedMinutes, 65);
});

test("local ledger conversion holds skipped times while calendar-only validation stays stable", () => {
  const result = inZone(
    "America/New_York",
    `const {inputInstant}=require('./src/lib/personal-ledgers.ts');
let held=false; try {inputInstant('2026-03-08T02:30');} catch {held=true;}
console.log(JSON.stringify({held,calendar:parseTimestamp('2026-03-08')?.toISOString(),valid:inputInstant('2026-03-08T03:30')}));`,
  );
  assert.equal(result.held, true);
  assert.equal(result.calendar, "2026-03-08T00:00:00.000Z");
  assert.equal(result.valid, "2026-03-08T07:30:00.000Z");
});
