import { writeFileSync } from "node:fs";
import {
  CLINVAR_SUBSET,
  queryForSource,
  queriesToCsv,
  parseAnnotationCsv,
  annotateClinvarRows,
  annotationCsv,
} from "../../src/lib/clinvar-annotation";
import { annotationReadableReport } from "../../src/lib/clinvar-readable-report";
import { toCsv } from "../../src/lib/tabular";

const pairs = [
  ["30250", "CN078925"],
  ["30110", "CN078919"],
  ["31112", "CN078037"],
];
const inputs = pairs.map(([id, previous]) => ({
  ...queryForSource(CLINVAR_SUBSET.records.find((r) => r.variationId === id)!),
  condition_id: `MedGen:${previous}`,
  reviewed_condition_id: "",
}));
inputs.push({ ...inputs[0], condition_id: "MedGen:CN043601" });
inputs[0].reviewed_condition_id = "MedGen:C3280203";
const csv = queriesToCsv(inputs),
  results = annotateClinvarRows(parseAnnotationCsv(csv));
writeFileSync(
  "docs/examples/clinvar-historical-conditions-public.csv",
  csv + "\n",
);
writeFileSync(
  "docs/validation/clinvar-historical-results-2026-12-22.csv",
  toCsv(annotationCsv(results)).replace(/\r\n/g, "\n") + "\n", // Repository fixture uses LF.
);
writeFileSync(
  "docs/examples/clinvar-historical-evidence-public.html",
  annotationReadableReport(
    results,
    "Public QA queries combining current pinned alleles with historical condition IDs. First replacement explicitly selected; final row deliberately discontinued. Not patient findings.",
    "2026-12-22T17:20:00Z",
  ).replace(/[ \t]+$/gm, ""), // Normalize insignificant HTML line-end whitespace.
);
console.log(
  results.map((r) => ({
    row: r.row,
    submitted: r.input.condition_id,
    used: r.effectiveConditionId,
    status: r.status,
  })),
);
