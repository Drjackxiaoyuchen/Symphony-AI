import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { computeStats, CGM_SUPPORT_METHOD } from "../src/lib/cgm";
import { buildCgmQuality } from "../src/lib/cgm-quality";

// Frozen results produced by the actual external package, not a second copy of
// Symphony's implementation. Python/package installation is optional, not CI.
const reference = JSON.parse(
  readFileSync("docs/validation/cgm-pyagata-reference-2026-12-04.json", "utf8"),
);
const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
for (const row of reference.cases) {
  test(`external py-agata 0.0.8 reference: ${row.id}`, () => {
    assert.equal(reference.reference.version, "0.0.8");
    assert.equal(reference.symphonySupportMethod, CGM_SUPPORT_METHOD);
    const stats = computeStats(row.readings, row.cadenceMinutes)!,
      quality = buildCgmQuality(row.readings, row.cadenceMinutes)!;
    close(stats.avg, row.pyAgata.meanMmolL);
    close(stats.tir, row.pyAgata.observedTirPct);
    close(stats.coverage, row.pyAgata.coveragePct);
    close(stats.observedMinutes, row.grid.observed);
    close(stats.elapsedMinutes, row.grid.observed + row.grid.missing);
    close(quality.observedMinutes, row.grid.observed);
    if (row.pyAgata.populationAdjustedCvPct === null) {
      assert.equal(row.grid.observed, 1);
      assert.equal(row.pyAgata.rawSampleCvPct, null);
      assert.equal(stats.cv, 0);
    } else close(stats.cv, row.pyAgata.populationAdjustedCvPct);
    if (row.id === "regular_thresholds")
      assert.notEqual(stats.tir, row.pyAgata.defaultTargetTirPct);
  });
}
