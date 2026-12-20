import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PUBLIC_STUDY_CATALOG as catalog,
  loadPublicStudyParticipant,
} from "../src/lib/public-meal-cohort";
import {
  analyzePublicMealStudy,
  publicStudyReport,
  publicStudyCsv,
} from "../src/lib/public-meal-study-core";
test("all 16 source records are accounted for and 706 individual outcomes reproduce independent rational references", async () => {
  assert.equal(catalog.records.length, 16);
  assert.deepEqual(catalog.totals, {
    sourceRecords: 16,
    assessableRecords: 15,
    unassessedRecords: 1,
    assessableOccasions: 706,
    ready: 245,
    held: 461,
  });
  let outcomes = 0,
    ready = 0,
    held = 0;
  for (const row of catalog.records) {
    const p = await loadPublicStudyParticipant(row.participant);
    assert.equal(p.status, row.status);
    if (p.status === "unassessed") continue;
    const a = analyzePublicMealStudy(p.study, p.reference);
    assert.ok(a.referenceComplete, row.participant);
    assert.ok(
      a.verification.every((v) => v.match),
      row.participant,
    );
    assert.equal(a.events.length, row.occasions);
    assert.equal(a.counts.ready, row.ready);
    assert.equal(a.counts.held, row.held);
    assert.ok(
      a.events.every((e) =>
        e.meal.id.startsWith(`big-ideas-${row.participant}-`),
      ),
    );
    outcomes += a.events.length;
    ready += a.counts.ready;
    held += a.counts.held;
  }
  assert.deepEqual(
    { outcomes, ready, held },
    { outcomes: 706, ready: 245, held: 461 },
  );
});
test("headerless participant remains unassessed with null outcome counts, never a zero-response record", async () => {
  const row = catalog.records.find((r) => r.participant === "003")!,
    p = await loadPublicStudyParticipant("003");
  assert.equal(row.status, "unassessed");
  assert.equal(row.occasions, null);
  assert.equal(row.ready, null);
  assert.equal(row.held, null);
  assert.equal(row.foodRows, 58);
  assert.equal(p.status, "unassessed");
  assert.ok(!("study" in p));
  assert.ok(!("reference" in p));
  if (p.status === "unassessed") {
    assert.ok(p.reason.includes("no named header"));
    assert.equal(p.source.participant, "003");
  }
  await assert.rejects(loadPublicStudyParticipant("constructor"), /Unknown/);
  await assert.rejects(loadPublicStudyParticipant("017"), /Unknown/);
});
test("reported date and time fallback is retained exactly without inventing a time or portion", async () => {
  const p = await loadPublicStudyParticipant("012");
  assert.equal(p.status, "available");
  if (p.status !== "available") return;
  assert.deepEqual(p.study.audit.separateDateTimeRows, [153]);
  const event = p.study.events.find((e) =>
      e.foods.some((f) => f.sourceRow === 153),
    )!,
    food = event.foods.find((f) => f.sourceRow === 153)!;
  assert.equal(event.sourceTime, "2020-05-11 07:00:00");
  assert.equal(food.sourceTimeBegin, "");
  assert.equal(food.timingBasis, "source date + time");
  assert.equal(food.sourceDate, "2020-05-11");
  assert.equal(food.sourceTimeField, "07:00:00");
  assert.equal(food.amount, "");
  assert.equal(food.unit, "");
  assert.ok(!("grams" in food));
});
test("zero eligible occasions stay held with null metrics and can be inspected without a fabricated zero", async () => {
  const p = await loadPublicStudyParticipant("015");
  assert.equal(p.status, "available");
  if (p.status !== "available") return;
  const a = analyzePublicMealStudy(p.study, p.reference);
  assert.equal(a.counts.ready, 0);
  assert.equal(a.counts.held, 48);
  assert.ok(a.events.every((e) => e.metrics === null));
  const csv = publicStudyCsv(a.events, p.study),
    area = csv[0].indexOf("positive_iauc_mmol_min_l");
  assert.ok(csv.slice(1).every((row) => row[area] === null));
});
test("reference and CSV scope reject mixed participants while exports freeze only the selected public record", async () => {
  const p = await loadPublicStudyParticipant("016"),
    other = await loadPublicStudyParticipant("008");
  assert.equal(p.status, "available");
  assert.equal(other.status, "available");
  if (p.status !== "available" || other.status !== "available") return;
  const a = analyzePublicMealStudy(p.study, p.reference),
    ids = a.events.filter((e) => e.status === "ready").map((e) => e.meal.id);
  assert.equal(
    analyzePublicMealStudy(p.study, other.reference).referenceComplete,
    false,
  );
  await assert.rejects(
    publicStudyReport(ids[0], ids, p.study, other.reference),
    /mismatch/,
  );
  await assert.rejects(
    publicStudyReport(ids[0], ids, p.study, {
      ...p.reference,
      expected: p.reference.expected.slice(1),
    }),
    /mismatch/,
  );
  assert.throws(() => publicStudyCsv(a.events, other.study), /does not belong/);
  const copied = structuredClone(p.study),
    pending = publicStudyReport(ids[0], ids, copied, p.reference);
  copied.source.participant = "008";
  copied.readings[0].v = 39;
  const report = await pending;
  assert.equal(report.input.source.participant, "016");
  assert.notEqual(report.input.readings[0].v, 39);
  assert.equal(report.input.events.length, 24);
  assert.equal(report.events.length, 13);
  assert.ok(report.events.every((e) => e.meal.id.startsWith("big-ideas-016-")));
  const csv = publicStudyCsv(report.events, report.input),
    column = csv[0].indexOf("participant_id");
  assert.ok(csv.slice(1).every((row) => row[column] === "016"));
});
