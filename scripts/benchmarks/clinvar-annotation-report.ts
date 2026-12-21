import { writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import {
  CLINVAR_SUBSET as source,
  queryForSource,
  queriesToCsv,
  parseAnnotationCsv,
  annotateClinvarRows,
  annotationReport,
  annotationCsv,
} from "../../src/lib/clinvar-annotation";
import { toCsv } from "../../src/lib/tabular";
async function run() {
  const first = queryForSource(source.records[0]),
    lpl = source.records.find((r) => r.variationId === "1549")!,
    gnat = source.records.find((r) => r.variationId === "15925")!;
  const csv = queriesToCsv([
    first,
    queryForSource(lpl, lpl.rcvs[0]),
    queryForSource(gnat),
    { ...first, ref: "A" },
    { ...first, condition_id: "" },
    { ...first, position: "1" },
  ]);
  writeFileSync("docs/examples/clinvar-source-queries-public.csv", csv + "\n");
  const rows = parseAnnotationCsv(csv),
    report = await annotationReport(
      rows,
      "public source examples and intentionally altered negative cases",
    );
  report.generatedAt = "2026-12-22T05:30:00+08:00";
  writeFileSync(
    "docs/validation/clinvar-source-example-2026-12-22.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  writeFileSync(
    "docs/validation/clinvar-source-example-2026-12-22.csv",
    toCsv(annotationCsv(report.results)),
  );
  const many = parseAnnotationCsv(queriesToCsv(Array(1000).fill(first))),
    start = performance.now(),
    results = annotateClinvarRows(many),
    ms = performance.now() - start;
  writeFileSync(
    "docs/validation/clinvar-source-performance-2026-12-22.json",
    JSON.stringify(
      {
        date: "2026-12-22",
        node: process.version,
        rows: results.length,
        matched: results.filter((r) => r.status === "matched").length,
        elapsedMs: ms,
        scope:
          "One local indexed lookup run of repeated public queries, not clinical accuracy, independent samples or browser latency",
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    report.results.map((r) => ({
      row: r.row,
      status: r.status,
      class: r.matches.flatMap((m) => m.rcv.descriptions.map((d) => d.value)),
    })),
  );
}
run();
