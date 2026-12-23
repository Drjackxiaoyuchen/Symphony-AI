import { test } from "node:test";
import assert from "node:assert/strict";
import reference from "../docs/validation/clinvar-annotation-reference-2026-12-22.json";
import baseline from "../src/data/clinvar-release-subset.json";
import {
  CLINVAR_SUBSET as source,
  parseAnnotationCsv,
  queriesToCsv,
  annotateClinvarRows,
  annotationCsv,
  annotationReport,
  queryForSource,
  sourceNeedsReview,
  sourceReviewStars,
  createClinvarAnnotator,
  type AnnotationInput,
} from "../src/lib/clinvar-annotation";
import { projectionDigest } from "../src/lib/record-ownership";
const q = queryForSource(source.records[0]);
const analyze = (overrides: Partial<AnnotationInput> = {}) =>
  annotateClinvarRows(
    parseAnnotationCsv(queriesToCsv([{ ...q, ...overrides }])),
  )[0];
test("380 build/RCV contexts reproduce the independent original-XML oracle, including unresolved conditions", () => {
  assert.equal(source.source.completeArchivesInPrefix, 17766);
  assert.equal(source.records.length, 3458);
  assert.deepEqual(source.records.slice(0, baseline.records.length), baseline.records);
  assert.equal(
    source.records.reduce((n, r) => n + r.rcvs.length, 0),
    3862,
  );
  assert.equal(reference.cases.length, 380);
  let matched = 0;
  for (const c of reference.cases) {
    const r = annotateClinvarRows(
      parseAnnotationCsv(queriesToCsv([c.query])),
    )[0];
    assert.equal(
      r.status,
      c.status,
      `${c.vcv}/${c.query.accession}/${c.query.assembly}`,
    );
    const e = (r.matches.length ? r.matches : r.candidates).find(
      (m) => m.rcv.accession === c.query.accession,
    )!;
    assert.ok(e);
    assert.equal(e.record.vcv, c.vcv);
    assert.deepEqual(
      e.rcv.descriptions.map((d) => d.value),
      c.classifications,
    );
    assert.deepEqual(
      e.rcv.descriptions.map((d) => d.evaluatedOn),
      c.evaluatedOn,
    );
    assert.equal(e.rcv.reviewStatus, c.reviewStatus);
    assert.equal(e.rcv.conditions[0].name, c.conditionName);
    assert.ok(
      e.record.locations.some(
        (l) =>
          l.assembly === c.query.assembly &&
          l.position === +c.query.position &&
          l.ref === c.query.ref &&
          l.alt === c.query.alt &&
          l.accession === c.sequenceAccession,
      ),
    );
    if (r.status === "matched") matched++;
    else assert.equal(r.matches.length, 0);
  }
  assert.equal(matched, 180);
});
test("hand-inspected LPL condition class and GNAT2 conflict are retained without VCV aggregate substitution", () => {
  const lpl = source.records.find((r) => r.variationId === "1549")!,
    query = queryForSource(lpl, lpl.rcvs[0]);
  const r = annotateClinvarRows(parseAnnotationCsv(queriesToCsv([query])))[0];
  assert.equal(r.matches[0].rcv.accession, "RCV000001614.4");
  assert.equal(r.matches[0].rcv.descriptions[0].value, "risk factor");
  assert.equal(r.matches[0].rcv.descriptions[0].evaluatedOn, "1995-05-09"); // Raw VCV overall class: Uncertain significance.
  const nonspecific = annotateClinvarRows(
    parseAnnotationCsv(queriesToCsv([queryForSource(lpl, lpl.rcvs[1])])),
  )[0];
  assert.equal(nonspecific.status, "condition-unresolved");
  assert.equal(nonspecific.matches.length, 0);
  const gnat = source.records.find((r) => r.variationId === "15925")!,
    conflict = annotateClinvarRows(
      parseAnnotationCsv(queriesToCsv([queryForSource(gnat)])),
    )[0];
  assert.equal(conflict.matches[0].rcv.accession, "RCV000017276.34");
  assert.equal(
    conflict.matches[0].rcv.descriptions[0].value,
    "Conflicting classifications of pathogenicity",
  );
  assert.equal(sourceReviewStars(conflict.matches[0].rcv.reviewStatus), 0);
  assert.ok(sourceNeedsReview(conflict.matches[0]));
  assert.equal(
    sourceReviewStars("no classifications from unflagged records"),
    null,
  );
  assert.equal(sourceReviewStars("reviewed by expert panel"), 3);
});
test("build, exact allele, condition and requested versions gate assignment without alias guesses", () => {
  assert.equal(analyze().status, "matched");
  assert.equal(analyze({ assembly: "GRCh37" }).status, "not-covered");
  assert.equal(analyze({ ref: "A" }).status, "reference-mismatch");
  assert.equal(analyze({ alt: "C" }).status, "alternate-not-covered");
  assert.equal(analyze({ condition_id: "" }).status, "condition-required");
  assert.equal(
    analyze({ condition_id: "MedGen:C0000001" }).status,
    "condition-not-covered",
  );
  assert.equal(
    analyze({ accession: q.accession.split(".")[0] + ".99999" }).status,
    "version-mismatch",
  );
  assert.equal(
    analyze({ accession: "RCV999999999" }).status,
    "accession-unresolved",
  );
  assert.match(
    analyze({ accession: "RCV999999999" }).reason,
    /Merged\/deleted/,
  );
  assert.equal(
    analyze({ accession: q.accession.split(".")[0] }).status,
    "matched",
  );
});
test("mixed CSV retains all rows and checks chromosome lengths, SNVs, identifiers and explicit headers", () => {
  const invalid: Partial<AnnotationInput>[] = [
    { assembly: "hg38" },
    { chromosome: "constructor" },
    { chromosome: "chr10" },
    { position: "0" },
    { position: "1e3" },
    { position: "249999999" },
    { ref: "t" },
    { ref: q.alt },
    { alt: "GG" },
    { alt: "N" },
    { condition_id: "disease name" },
    { accession: "VCV000001807.1" },
  ];
  const results = annotateClinvarRows(
    parseAnnotationCsv(
      queriesToCsv([q, ...invalid.map((x) => ({ ...q, ...x })), q]),
    ),
  );
  assert.equal(results.length, 14);
  assert.equal(results[0].status, "matched");
  assert.equal(results[13].status, "matched");
  assert.ok(results.slice(1, -1).every((r) => r.status === "invalid"));
  assert.throws(
    () => parseAnnotationCsv("assembly,assembly\nGRCh38,GRCh38"),
    /headers/,
  );
  assert.throws(
    () => parseAnnotationCsv(queriesToCsv(Array(1001).fill(q))),
    /1–1,000/,
  );
  assert.equal(
    annotateClinvarRows(parseAnnotationCsv(queriesToCsv([q]) + ",extra"))[0]
      .status,
    "invalid",
  );
  assert.equal(
    analyze({ condition_id: "MedGen:CN042980" }).status,
    "condition-history-unresolved", // Official action 2026-12-15 is after the 2026-11-29 XML date.
  );
});
test("multi-condition or noncurrent sources cannot be flattened into a disease-specific result", () => {
  const clone = structuredClone(source.records[0]);
  clone.rcvs[0].conditions.push({
    db: "MedGen",
    id: "C0000001",
    name: "Another condition",
  });
  const row = parseAnnotationCsv(queriesToCsv([q]))[0];
  const held = createClinvarAnnotator([clone])(row);
  assert.equal(held.status, "condition-unresolved");
  assert.equal(held.matches.length, 0);
  clone.status = "replaced";
  assert.equal(createClinvarAnnotator([clone])(row).status, "not-covered");
});
test("exports freeze source/input snapshots, replay results and keep unresolved class fields blank", async () => {
  const rows = parseAnnotationCsv(
    queriesToCsv([q, { ...q, condition_id: "" }, { ...q, ref: "A" }]),
  );
  const pending = annotationReport(rows, "public QA queries");
  rows[0].input.ref = "A";
  const report = await pending;
  assert.equal(report.input[0].input.ref, q.ref);
  assert.equal(report.inputSha256, await projectionDigest(report.input));
  assert.equal(report.sourceSha256, await projectionDigest(report.source));
  assert.deepEqual(annotateClinvarRows(report.input), report.results);
  const csv = annotationCsv(report.results),
    classification = csv[0].indexOf("source_germline_classification");
  assert.equal(csv[1][classification], "Pathogenic");
  assert.equal(csv[2][classification], null);
  assert.equal(csv[3][classification], null);
  assert.equal(report.source.source.completeArchiveVerified, false);
  assert.equal(report.origin, "public QA queries");
  assert.ok(!JSON.stringify(report.source).includes("ObservedInList"));
});
