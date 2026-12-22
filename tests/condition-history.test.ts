import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import reference from "../docs/validation/clinvar-condition-reference-2026-12-22.json";
import {
  CONDITION_HISTORY,
  createConditionResolver,
  resolveConditionHistory,
  type ConditionAction,
} from "../src/lib/condition-history";
import {
  CLINVAR_SUBSET,
  parseAnnotationCsv,
  queriesToCsv,
  annotateClinvarRows,
  annotationCsv,
  annotationReport,
  queryForSource,
  createClinvarAnnotator,
} from "../src/lib/clinvar-annotation";
import { projectionDigest } from "../src/lib/record-ownership";
import { annotationReadableReport } from "../src/lib/clinvar-readable-report";
const rab = CLINVAR_SUBSET.records.find((r) => r.variationId === "30250")!;
const q = { ...queryForSource(rab), condition_id: "MedGen:CN078925" };
const rowsFor = (input = q) => parseAnnotationCsv(queriesToCsv([input]));
const analyze = (extra = {}) =>
  annotateClinvarRows(rowsFor({ ...q, ...extra }))[0];

test("all recorded old identifiers reproduce the independent full-TSV graph outcome digest", () => {
  assert.equal(CONDITION_HISTORY.source.rawRows, 50191);
  assert.equal(CONDITION_HISTORY.source.uniqueActions, 49798);
  assert.equal(CONDITION_HISTORY.source.duplicateRowsRemoved, 393);
  assert.equal(CONDITION_HISTORY.source.actionsAfterRelease, 2272);
  const keys = [...new Set(CONDITION_HISTORY.actions.map((a) => a[0]))].sort();
  assert.equal(keys.length, reference.summary.oldIdentifiers);
  const outcomes = keys.map((id) => {
    const r = resolveConditionHistory(`MedGen:${id}`);
    return [
      id,
      r.status,
      r.target,
      r.steps.map((s) => [s.from, s.to, s.dates]),
      r.ignoredFutureActions,
    ];
  });
  assert.equal(
    createHash("sha256").update(JSON.stringify(outcomes)).digest("hex"),
    reference.summary.canonicalOutcomeSha256,
  );
});

test("public allele/condition cases require review, then reproduce the raw-XML classification", () => {
  assert.ok(reference.queries.length > 0);
  for (const c of reference.queries) {
    const before = annotateClinvarRows(
      parseAnnotationCsv(queriesToCsv([c.query])),
    )[0];
    assert.equal(before.status, "condition-replacement-review");
    assert.equal(before.matches.length, 0);
    assert.equal(before.effectiveConditionId, null);
    assert.deepEqual(
      before.conditionHistory?.steps.map((s) => [s.from, s.to, s.dates]),
      c.steps,
    );
    const after = annotateClinvarRows(
      parseAnnotationCsv(
        queriesToCsv([{ ...c.query, reviewed_condition_id: c.target }]),
      ),
    )[0];
    assert.equal(after.status, "matched");
    assert.equal(after.input.condition_id, c.query.condition_id);
    assert.equal(after.effectiveConditionId, c.target);
    assert.equal(after.matches[0].record.vcv, c.vcv);
    assert.deepEqual(
      after.matches[0].rcv.descriptions.map((d) => d.value),
      c.classifications,
    );
  }
});

test("ambiguous, retired, cycles, date cutoff and long chains never select a replacement", () => {
  const graph: ConditionAction[] = [
    ["C0000001", "C0000002", "2020-01-01"],
    ["C0000001", "C0000002", "2020-01-01"], // exact duplicate
    ["C0000002", "C0000003", "2021-01-01"],
    ["C0000003", "C0000004", "2027-01-01"], // future action does not change terminal
    ["C0000005", "C0000006", "2020-01-01"],
    ["C0000005", "C0000007", "2021-01-01"], // no latest-row-wins
    ["C0000008", null, "2020-01-01"],
    ["C0000009", "C0000010", "2020-01-01"],
    ["C0000010", "C0000009", "2020-01-01"],
  ];
  const resolve = createConditionResolver(graph, "2026-11-29");
  assert.equal(resolve("MedGen:C0000001").target, "MedGen:C0000003");
  assert.equal(resolve("MedGen:C0000001").ignoredFutureActions, 1);
  assert.equal(resolve("MedGen:C0000003").status, "after-release");
  assert.equal(resolve("MedGen:C0000005").status, "ambiguous");
  assert.equal(resolve("MedGen:C0000008").status, "retired");
  assert.equal(resolve("MedGen:C0000009").status, "cycle");
  assert.equal(resolve("MedGen:C9999999").status, "unrecorded");
  assert.ok(
    !["ambiguous", "retired", "cycle", "after-release"].includes(
      resolve("MedGen:C0000001").status,
    ),
  );
  const chain: ConditionAction[] = Array.from({ length: 34 }, (_, i) => [
    `C${1000000 + i}`,
    `C${1000001 + i}`,
    "2020-01-01",
  ]);
  assert.equal(
    createConditionResolver(chain)("MedGen:C1000000").status,
    "hop-limit",
  );
  assert.equal(
    createConditionResolver([["C0000001", "C0000002", "2026-11-29"]])(
      "MedGen:C0000001",
    ).status,
    "replaced",
  );
});

test("a reviewed choice cannot bypass allele, accession, exact condition or usable classification gates", () => {
  assert.equal(analyze().status, "condition-replacement-review");
  assert.equal(
    analyze({ reviewed_condition_id: "MedGen:C3280203" }).status,
    "matched",
  );
  assert.equal(
    analyze({ reviewed_condition_id: "MedGen:C3280100" }).status,
    "invalid",
  );
  assert.equal(
    analyze({ condition_id: "", reviewed_condition_id: "MedGen:C3280203" })
      .status,
    "invalid",
  );
  assert.equal(
    analyze({
      condition_id: "MedGen:C3280203",
      reviewed_condition_id: "MedGen:C3280203",
    }).status,
    "invalid",
  );
  assert.equal(
    analyze({ condition_id: "MedGen:CN078919" }).status,
    "condition-not-covered",
  );
  assert.equal(
    analyze({ condition_id: "MedGen:CN043601" }).status,
    "condition-retired",
  );
  assert.equal(
    analyze({ condition_id: "MedGen:C6012363" }).status,
    "condition-history-unresolved",
  );
  assert.equal(
    analyze({
      ref: q.alt,
      alt: q.ref,
      reviewed_condition_id: "MedGen:C3280203",
    }).status,
    "reference-mismatch",
  );
  assert.equal(
    analyze({
      accession: "RCV999999999",
      reviewed_condition_id: "MedGen:C3280203",
    }).status,
    "accession-unresolved",
  );
  const altered = structuredClone(rab);
  altered.rcvs[0].conditions[0].name = "not specified";
  assert.equal(
    createClinvarAnnotator([altered])(rowsFor()[0]).status,
    "condition-not-covered",
  );
  assert.equal(
    createClinvarAnnotator([altered])(
      rowsFor({
        ...q,
        reviewed_condition_id: "MedGen:C3280203",
      } as typeof q)[0],
    ).status,
    "condition-unresolved",
  );
});

test("direct source-ID matches win; report preserves original, reviewed choice, history and replay", async () => {
  const original = rowsFor(),
    reviewed = rowsFor({
      ...q,
      reviewed_condition_id: "MedGen:C3280203",
    } as typeof q);
  const direct = analyze({ condition_id: "MedGen:C3280203" });
  assert.equal(direct.status, "matched");
  assert.equal(direct.conditionHistory, null);
  const pending = annotationReport(
    [...original, ...reviewed],
    "public historical-ID QA",
  );
  reviewed[0].input.condition_id = "MedGen:C0000001";
  const report = await pending;
  assert.equal(report.format, "symphony-clinvar-annotation-v2");
  assert.equal(report.input[1].input.condition_id, "MedGen:CN078925");
  assert.deepEqual(annotateClinvarRows(report.input), report.results);
  const replay = createClinvarAnnotator(
    report.source.records,
    createConditionResolver(
      report.conditionHistorySource.actions,
      report.conditionHistorySource.source.asOf,
    ),
  );
  assert.deepEqual(report.input.map(replay), report.results);
  assert.equal(
    report.conditionHistorySourceSha256,
    await projectionDigest(report.conditionHistorySource),
  );
  assert.equal(
    report.conditionHistorySource.source.rawSha256,
    reference.rawSha256,
  );
  const csv = annotationCsv(report.results),
    header = csv[0];
  assert.equal(csv[1][header.indexOf("source_germline_classification")], null);
  assert.equal(
    csv[2][header.indexOf("source_germline_classification")],
    "Pathogenic",
  );
  assert.equal(csv[2][header.indexOf("condition_id")], "MedGen:CN078925");
  assert.equal(
    csv[2][header.indexOf("reviewed_condition_id")],
    "MedGen:C3280203",
  );
  assert.equal(
    csv[2][header.indexOf("effective_condition_id")],
    "MedGen:C3280203",
  );
  const restored = rowsFor({ ...q, reviewed_condition_id: "" } as typeof q);
  assert.equal(
    annotateClinvarRows(restored)[0].status,
    "condition-replacement-review",
  );
});

test("readable report escapes inputs and withholds candidate classifications until review", () => {
  const held = analyze(),
    applied = analyze({ reviewed_condition_id: "MedGen:C3280203" });
  const preview = annotationReadableReport(
    [held],
    '<img src=x onerror="alert(1)">',
    "2026-12-22T17:20:00Z",
  );
  assert.ok(preview.includes("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;"));
  assert.ok(!preview.includes("<img"));
  assert.ok(!preview.includes("<script"));
  assert.ok(!preview.includes("Pathogenic"));
  assert.ok(preview.includes("Review required · no classification assigned"));
  const report = annotationReadableReport(
    [applied],
    "public QA",
    "2026-12-22T17:20:00Z",
  );
  assert.ok(report.includes("Pathogenic"));
  assert.ok(report.includes("MedGen:CN078925"));
  assert.ok(report.includes("MedGen:C3280203"));
  assert.ok(report.includes("2013-04-05"));
  assert.ok(report.includes("RCV000023174.7"));
  assert.ok(report.includes("not full/latest ClinVar"));
});
