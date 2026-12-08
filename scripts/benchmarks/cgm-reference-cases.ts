// Synthetic inputs only. Emit real Symphony results for the external comparator.
import { computeStats, CGM_SUPPORT_METHOD } from "../../src/lib/cgm";
import { buildCgmQuality } from "../../src/lib/cgm-quality";
const epoch = Date.parse("2026-12-01T00:00:00Z");
function example(
  id: string,
  values: number[],
  minutes: number[],
  cadence: number,
) {
  const readings = values.map((v, i) => ({
    t: new Date(epoch + minutes[i] * 60000).toISOString(),
    v,
  }));
  const stats = computeStats(readings, cadence)!;
  return {
    id,
    cadenceMinutes: cadence,
    readings,
    symphony: {
      meanMmolL: stats.avg,
      observedTirPct: stats.tir,
      cvPopulationPct: stats.cv,
      coveragePct: stats.coverage,
      observedMinutes: stats.observedMinutes,
      windowMinutes: stats.elapsedMinutes,
      bounds: buildCgmQuality(readings, cadence)!.bounds,
    },
  };
}
const cases = [
  example(
    "regular_thresholds",
    [2.9, 3, 3.9, 10, 13.9, 14],
    [0, 5, 10, 15, 20, 25],
    5,
  ),
  example("systematic_sample_loss", [6, 12, 6], [0, 10, 20], 5),
  ...[1, 5, 15, 30].map((c) =>
    example(`irregular_${c}min`, [3, 14, 3.9, 10], [0, 1, 12, 80], c),
  ),
  example("constant", [6, 6, 6], [0, 5, 10], 5),
  example("single_reading", [6], [0], 1),
];
console.log(
  JSON.stringify({ method: CGM_SUPPORT_METHOD, syntheticOnly: true, cases }),
);
