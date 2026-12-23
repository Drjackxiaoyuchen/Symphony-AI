import { test } from "node:test";
import assert from "node:assert/strict";
import expanded from "../docs/validation/clinvar-coverage-reference-2026-12-23.json";
import {
  CLINVAR_SUBSET,
  annotateClinvarRows,
  parseAnnotationCsv,
  queriesToCsv,
  annotationReport,
  annotationCsv,
  updateAnnotationQuery,
} from "../src/lib/clinvar-annotation";
import { PUBLIC_VCF_EXAMPLE, parseVcfSites } from "../src/lib/clinvar-vcf";
import { annotationReadableReport } from "../src/lib/clinvar-readable-report";
import { projectionDigest } from "../src/lib/record-ownership";

test("all 7,727 original-XML reference contexts agree across expanded coverage", () => {
  assert.equal(CLINVAR_SUBSET.source.prefixBytes, 16777216);
  assert.equal(expanded.summary.supportedSnvs, 3458);
  assert.equal(expanded.cases.length, 7727);
  const counts: Record<string, number> = {};
  for (const c of expanded.cases) {
    const r = annotateClinvarRows(
      parseAnnotationCsv(queriesToCsv([c.query])),
    )[0];
    assert.equal(
      r.status,
      c.status,
      `${c.vcv}/${c.query.accession}/${c.query.assembly}`,
    );
    const m = (r.matches.length ? r.matches : r.candidates).find(
      (m) => m.rcv.accession === c.query.accession,
    )!;
    assert.ok(m);
    assert.equal(m.record.vcv, c.vcv);
    assert.equal(m.record.sourceRecordSha256, c.sourceRecordSha256);
    assert.deepEqual(m.rcv.conditions, c.conditions);
    assert.deepEqual(m.rcv.descriptions, c.descriptions);
    assert.equal(m.rcv.reviewStatus, c.reviewStatus);
    assert.ok(
      m.record.locations.some(
        (l) =>
          l.assembly === c.query.assembly &&
          l.position === +c.query.position &&
          l.ref === c.query.ref &&
          l.alt === c.query.alt &&
          l.accession === c.sequenceAccession,
      ),
    );
    counts[r.status] = (counts[r.status] || 0) + 1;
  }
  assert.deepEqual(counts, expanded.summary.statuses);
});

test("constructed VCF retains all nine records, holds filters/shapes, then assigns only chosen exact conditions", () => {
  const p = parseVcfSites(PUBLIC_VCF_EXAMPLE, "GRCh38");
  assert.equal(p.rows.length, 9);
  assert.deepEqual(
    annotateClinvarRows(p.rows).map((r) => r.status),
    [
      "condition-required",
      "condition-required",
      "condition-required",
      "input-held",
      "input-held",
      "input-held",
      "reference-mismatch",
      "not-covered",
      "invalid",
    ],
  );
  assert.deepEqual(p.rows[0].vcf?.normalizations, [
    "chr2 → 2",
    "t → T",
    "a → A",
  ]);
  let rows = p.rows;
  for (const [i, accession, classification] of [
    [0, "RCV000074993.4", "Pathogenic"],
    [1, "RCV000074819.4", "Likely benign"],
    [2, "RCV000076861.3", "Likely pathogenic"],
  ] as const) {
    rows = updateAnnotationQuery(rows, p.rows[i].row, {
      condition_id: "MedGen:C4552100",
      accession,
    });
    const r = annotateClinvarRows(rows)[i];
    assert.equal(r.status, "matched");
    assert.equal(r.matches[0].rcv.descriptions[0].value, classification);
    assert.equal(r.matches[0].rcv.reviewStatus, "reviewed by expert panel");
  }
  assert.deepEqual(rows.slice(3), p.rows.slice(3));
  assert.equal(p.rows[0].input.condition_id, "");
  rows = updateAnnotationQuery(rows, p.rows[3].row, {
    condition_id: "MedGen:C4552100",
    accession: "RCV000074993.4",
  });
  assert.equal(annotateClinvarRows(rows)[3].status, "input-held");
  assert.equal(
    annotateClinvarRows(parseVcfSites(PUBLIC_VCF_EXAMPLE, "GRCh38").rows)[0]
      .status,
    "condition-required",
  );
});

const header =
  "##fileformat=VCFv4.3\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\n";
const one = "2\t47791125\t.\tT\tA\t60\tPASS\t.";
test("VCF projection checks version, explicit build/reference disagreement, tabs, counts and numeric fields", () => {
  assert.throws(() => parseVcfSites(header + one, ""), /Declare/);
  assert.throws(() => parseVcfSites(PUBLIC_VCF_EXAMPLE, "GRCh37"), /conflicts/);
  assert.throws(
    () => parseVcfSites(PUBLIC_VCF_EXAMPLE.replace("GRCh38", "hg18"), "GRCh38"),
    /unsupported assembly/,
  );
  assert.throws(
    () => parseVcfSites((header + one).replace("4.3", "4.1"), "GRCh38"),
    /Begin/,
  );
  assert.throws(
    () => parseVcfSites((header + one).replaceAll("\t", " "), "GRCh38"),
    /header/,
  );
  assert.throws(
    () => parseVcfSites(header + Array(1001).fill(one).join("\n"), "GRCh38"),
    /1–1,000/,
  );
  for (const row of [
    one + "\textra",
    one.replace("\t60\t", "\tNaN\t"),
    one.replace("\t60\t", "\t-5\t"),
    one.replace("\tPASS\t", "\tPASS;q10\t"),
    one.replace("\tPASS\t", "\t0\t"),
    one.replace("\tPASS\t", "\tq10;q10\t"),
    one.replace("47791125", "0"),
    one.replace("2\t", "constructor\t"),
  ]) {
    assert.equal(
      annotateClinvarRows(parseVcfSites(header + row, "GRCh38").rows)[0].status,
      "invalid",
    );
  }
  const accepted = parseVcfSites(
    (header + one).replaceAll("\n", "\r\n"),
    "GRCh38",
  );
  assert.equal(accepted.rows[0].error, null);
  for (const version of ["4.2", "4.4", "4.5"])
    assert.equal(
      parseVcfSites((header + one).replace("4.3", version), "GRCh38").rows[0]
        .error,
      null,
    );
  assert.equal(
    parseVcfSites(header + one.replace(/^2\t/, "NC_000002.12\t"), "GRCh38")
      .rows[0].input.chromosome,
    "2",
  );
  assert.equal(
    annotateClinvarRows(
      parseVcfSites(header + one.replace(/^2\t/, "NC_000002.11\t"), "GRCh38")
        .rows,
    )[0].status,
    "invalid",
  );
});

test("sample/FORMAT values are excluded from the projection and INFO never becomes a classification", async () => {
  const raw =
    header.replace("\tINFO\n", "\tINFO\tFORMAT\tSECRET_SAMPLE\n") +
    one.replace(/\t\.$/, "\tCLNSIG=Pathogenic\tGT:DP\t0/0:SECRET_VALUE");
  const p = parseVcfSites(raw, "GRCh38");
  assert.equal(p.context.ignoredSampleColumns, 1);
  assert.equal(p.rows[0].vcf?.columns.length, 8);
  assert.ok(!JSON.stringify(p).includes("SECRET_"));
  const report = await annotationReport(
    p.rows,
    "constructed site-only projection QA",
    p.context,
  );
  assert.ok(!JSON.stringify(report).includes("SECRET_"));
  assert.equal(report.results[0].status, "condition-required");
  assert.equal(report.results[0].matches.length, 0);
  assert.ok(report.inputContext?.siteProjection.includes("CLNSIG=Pathogenic"));
});

test("VCF report freezes context and row gates; CSV/HTML retain reasons and scoped source output", async () => {
  const p = parseVcfSites(PUBLIC_VCF_EXAMPLE, "GRCh38"),
    rows = updateAnnotationQuery(p.rows, 5, {
      condition_id: "MedGen:C4552100",
      accession: "RCV000074993.4",
    });
  const pending = annotationReport(
    rows,
    "public constructed VCF QA",
    p.context,
  );
  p.context.declaredAssembly = "GRCh37";
  rows[0].vcf!.columns[0] = "CHANGED";
  const r = await pending;
  assert.equal(r.format, "symphony-clinvar-annotation-v3");
  assert.equal(r.inputContext?.declaredAssembly, "GRCh38");
  assert.equal(r.input[0].vcf?.columns[0], "chr2");
  assert.equal(r.inputContextSha256, await projectionDigest(r.inputContext));
  assert.deepEqual(annotateClinvarRows(r.input), r.results);
  const csv = annotationCsv(r.results),
    h = csv[0];
  assert.equal(csv.length, 10);
  assert.equal(csv[1][h.indexOf("vcf_line")], 5);
  assert.equal(
    csv[1][h.indexOf("source_germline_classification")],
    "Pathogenic",
  );
  assert.equal(csv[4][h.indexOf("source_germline_classification")], null);
  const html = annotationReadableReport(
    r.results,
    "public QA",
    "2026-12-23T17:30:00Z",
    r.inputContext ?? undefined,
  );
  assert.ok(html.includes("VCF line 5"));
  assert.ok(html.includes("eight-field VCF projection"));
  assert.ok(html.includes("Pathogenic"));
  assert.ok(html.includes("VCF FILTER q10 did not pass"));
});
