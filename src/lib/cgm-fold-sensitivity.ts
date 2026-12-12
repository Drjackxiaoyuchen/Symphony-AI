import { computeStats, type CgmReading, type CgmStored } from "./cgm";
import { auditCgmLocalTimes } from "./cgm-local-time-audit";
import { auditCgmTimestamps } from "./cgm-timestamp-provenance";

export const CGM_FOLD_SENSITIVITY = "symphony-cgm-fold-sensitivity-v1";
type Metrics = NonNullable<ReturnType<typeof metrics>>;
function metrics(readings: CgmReading[]) {
  const s = computeStats(readings);
  return s
    ? {
        count: s.count,
        meanMmolL: s.avg,
        tirPercent: s.tir,
        cvPercent: s.cv,
        cadenceMinutes: s.cadence,
        observedMinutes: s.observedMinutes,
        windowMinutes: s.elapsedMinutes,
        coveragePercent: s.coverage,
        startUTC: s.start,
        endUTC: s.end,
      }
    : null;
}
type Collision = {
  instant: string;
  sourceRecords: number[];
  omittedSourceRecords: number;
};
type Scenario = {
  policy: "recorded" | "all-earlier" | "all-later";
  status: "computed" | "blocked-collision";
  changedReadings: number;
  reorderedReadings: number;
  collisionGroups: number;
  collisionReadings: number;
  collisions: Collision[];
  omittedCollisionGroups: number;
  metrics: Metrics | null;
  changeFromRecorded: {
    meanMmolL: number;
    tirPercentagePoints: number;
    cvPercentagePoints: number;
    cadenceMinutes: number;
    observedMinutes: number;
    windowMinutes: number;
    coveragePercentagePoints: number;
  } | null;
};
const SCOPE =
  "Hypothetical assignments of all retained repeated local timestamps to their earlier or later candidate. Conditional on the recorded import zone, current host rules and retained data after import exclusions/deduplication. These two policies are not exhaustive mixed assignments, extrema, confidence intervals or bias correction. Each scenario re-infers cadence and its own first-to-last-plus-cadence window. Colliding assignments are blocked before statistics; no value is dropped, averaged or overwritten. Stored readings and the primary report summary are unchanged.";

export function analyzeCgmFoldSensitivity(
  source: CgmStored,
  timestampAudit = auditCgmTimestamps(source),
) {
  // Collect all repeated candidates during the same audit pass. Never use its
  // capped public examples as the assignment list.
  const repeated = new Map<number, readonly [string, string]>();
  const localTimeAudit = auditCgmLocalTimes(
    source,
    timestampAudit,
    (index, candidates) => repeated.set(index, candidates),
  );
  const base = {
    method: CGM_FOLD_SENSITIVITY,
    scope: SCOPE,
    recordedImportZone: localTimeAudit.recordedImportZone,
    rules: localTimeAudit.rules,
    collisionExampleLimit: 20,
    collisionSourceRecordLimit: 10,
    retainedReadings: source.readings.length,
    duplicateReplacedInputRecords:
      timestampAudit.provenance?.counts.duplicateRecords ?? null,
    repeatedReadings: localTimeAudit.counts?.repeatedLocalReadings ?? null,
  };
  const counts = localTimeAudit.counts;
  if (
    localTimeAudit.status !== "assessed" ||
    !counts ||
    counts.recordedInstantMismatches ||
    counts.skippedLocalReadings ||
    counts.unassessedLocalReadings ||
    !timestampAudit.provenance
  )
    return {
      localTimeAudit,
      sensitivity: {
        ...base,
        status: "unavailable" as const,
        issues: [
          "Fully assessed, internally consistent timestamps with no recorded-instant/zone-rule mismatch are required. No alternate assignments were estimated.",
        ],
        scenarios: [] as Scenario[],
      },
    };
  if (!repeated.size)
    return {
      localTimeAudit,
      sensitivity: {
        ...base,
        status: "not-needed" as const,
        issues: [] as string[],
        scenarios: [] as Scenario[],
      },
    };
  const baseline = metrics(source.readings)!;
  const scenarios: Scenario[] = [];
  for (const policy of ["recorded", "all-earlier", "all-later"] as const) {
    const rows = source.readings.map((reading, index) => ({
      ...reading,
      index,
      sourceRecord: timestampAudit.provenance!.retained.sourceRecords[index],
      t:
        policy === "recorded" || !repeated.has(index)
          ? reading.t
          : repeated.get(index)![policy === "all-earlier" ? 0 : 1],
    }));
    const changedReadings = rows.filter(
      (r, i) => r.t !== source.readings[i].t,
    ).length;
    rows.sort(
      (a, b) =>
        Date.parse(a.t) - Date.parse(b.t) || a.sourceRecord - b.sourceRecord,
    );
    const reorderedReadings = rows.filter((r, i) => r.index !== i).length;
    const collisions: Collision[] = [];
    let collisionGroups = 0,
      collisionReadings = 0;
    for (let start = 0; start < rows.length; ) {
      let end = start + 1;
      while (end < rows.length && rows[end].t === rows[start].t) end++;
      if (end - start > 1) {
        collisionGroups++;
        collisionReadings += end - start;
        if (collisions.length < 20)
          collisions.push({
            instant: rows[start].t,
            sourceRecords: rows
              .slice(start, Math.min(end, start + 10))
              .map((r) => r.sourceRecord),
            omittedSourceRecords: Math.max(0, end - start - 10),
          });
      }
      start = end;
    }
    // validReadings/computeStats resolves duplicate instants. Never invoke it
    // on a colliding scenario, even when colliding glucose values agree.
    const summary = collisionGroups
      ? null
      : policy === "recorded"
        ? baseline
        : metrics(rows);
    scenarios.push({
      policy,
      status: collisionGroups ? "blocked-collision" : "computed",
      changedReadings,
      reorderedReadings,
      collisionGroups,
      collisionReadings,
      collisions,
      omittedCollisionGroups: collisionGroups - collisions.length,
      metrics: summary,
      changeFromRecorded: summary
        ? {
            meanMmolL: summary.meanMmolL - baseline.meanMmolL,
            tirPercentagePoints: summary.tirPercent - baseline.tirPercent,
            cvPercentagePoints: summary.cvPercent - baseline.cvPercent,
            cadenceMinutes: summary.cadenceMinutes - baseline.cadenceMinutes,
            observedMinutes: summary.observedMinutes - baseline.observedMinutes,
            windowMinutes: summary.windowMinutes - baseline.windowMinutes,
            coveragePercentagePoints:
              summary.coveragePercent - baseline.coveragePercent,
          }
        : null,
    });
  }
  return {
    localTimeAudit,
    sensitivity: {
      ...base,
      status: "compared" as const,
      issues: [] as string[],
      scenarios,
    },
  };
}
