import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cgmImportData, parseCgmCsv, type CgmStored } from "../src/lib/cgm";
import { createReport } from "../src/lib/report";
import { cgmSourceReviewState } from "../src/lib/cgm-source-review";

function stored(csv = "timestamp,glucose_mmol_l\n2026-12-01T00:00Z,6") {
  const p = parseCgmCsv(csv);
  if (!p.ok) throw Error(p.error);
  return cgmImportData(p, "invented-ui-review.csv", "2026-12-13T00:00:00Z");
}
function state(source: CgmStored | null) {
  return cgmSourceReviewState(
    createReport({ cgm: source, genome: null, bloodwork: null }).cgm,
  );
}
test("absent personal CGM stays empty", () =>
  assert.equal(state(null), "empty"));
test("complete zero-issue import has a narrowly scoped clear state", () =>
  assert.equal(state(stored()), "clear"));
test("legacy audit absence cannot be presented as no issues", () => {
  const s = stored();
  delete s.timestampProvenance;
  delete s.rowDiagnostics;
  assert.equal(state(s), "incomplete");
});
test("internally inconsistent metadata has priority over available summary values", () => {
  const s = stored();
  s.timestampProvenance!.counts.inputRecords++;
  assert.equal(state(s), "inconsistent");
});
test("excluded input records get a visible review state", () =>
  assert.equal(
    state(stored("timestamp,glucose_mmol_l\nbad,6\n2026-12-01T00:00Z,6")),
    "excluded",
  ));
test("duplicate replacement cannot receive a no-conflicts label", () =>
  assert.equal(
    state(
      stored(
        "timestamp,glucose_mmol_l\n2026-12-01T00:00Z,6\n2026-12-01T00:00Z,8",
      ),
    ),
    "duplicates",
  ));
test("recorded repeated-time example remains a clock review even when comparisons are computed", () => {
  const c = JSON.parse(
    readFileSync("docs/validation/cgm-fold-example-2026-12-12.json", "utf8"),
  ).cgm;
  const s: CgmStored = {
    uploadedAt: c.source.uploadedAt,
    sourceFile: c.source.filename,
    unit: c.source.originalUnit,
    count: c.readings.length,
    readings: c.readings,
    warnings: c.warnings,
    timestampProvenance: c.timestampAudit.provenance,
    rowDiagnostics: c.rowDiagnostics.diagnostics,
  };
  assert.equal(state(s), "clock-review");
  s.timestampProvenance!.deviceTimeZone = "Not/AZone";
  assert.equal(state(s), "incomplete");
});
