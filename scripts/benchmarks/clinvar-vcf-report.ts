import { writeFileSync } from "node:fs";
import { parseVcfSites, PUBLIC_VCF_EXAMPLE } from "../../src/lib/clinvar-vcf";
import {
  annotateClinvarRows,
  updateAnnotationQuery,
  annotationReport,
  annotationCsv,
} from "../../src/lib/clinvar-annotation";
import { annotationReadableReport } from "../../src/lib/clinvar-readable-report";
import { toCsv } from "../../src/lib/tabular";

async function run() {
  const p = parseVcfSites(PUBLIC_VCF_EXAMPLE, "GRCh38");
  let rows = p.rows;
  for (const [line, accession] of [
    [5, "RCV000074993.4"],
    [6, "RCV000074819.4"],
    [7, "RCV000076861.3"],
  ] as const)
    rows = updateAnnotationQuery(rows, line, {
      condition_id: "MedGen:C4552100",
      accession,
    });
  const origin =
    "Public constructed VCF sites: invented QUAL/FILTER values and deliberate held/invalid records. Three explicit source-condition selections; not patient findings.";
  const report = await annotationReport(rows, origin, p.context);
  writeFileSync(
    "docs/examples/clinvar-sites-public.vcf",
    PUBLIC_VCF_EXAMPLE + "\n",
  );
  writeFileSync(
    "docs/examples/clinvar-vcf-evidence-public.html",
    annotationReadableReport(
      report.results,
      origin,
      "2026-12-23T17:00:00Z",
      p.context,
    ).replace(/[ \t]+$/gm, ""),
  );
  writeFileSync(
    "docs/validation/clinvar-vcf-results-2026-12-23.csv",
    toCsv(annotationCsv(report.results)).replace(/\r\n/g, "\n") + "\n",
  );
  writeFileSync(
    "docs/validation/clinvar-vcf-results-2026-12-23.json",
    JSON.stringify(
      {
        context: report.inputContext,
        method: report.format,
        source: report.source.source,
        rows: report.results.map((r) => ({
          line: r.row,
          status: r.status,
          reason: r.reason,
          query: r.input,
          sourceClasses: r.matches.map((m) => ({
            vcv: m.record.vcv,
            rcv: m.rcv.accession,
            descriptions: m.rcv.descriptions,
            review: m.rcv.reviewStatus,
          })),
        })),
        scope:
          "Compact public QA artifact, not the complete-source app JSON. Source/QUAL/filter examples do not establish patient carriage or clinical accuracy.",
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    annotateClinvarRows(rows).map((r) => ({
      line: r.row,
      status: r.status,
      classes: r.matches.flatMap((m) => m.rcv.descriptions.map((d) => d.value)),
    })),
  );
}
run();
