import type { CgmStored } from "./cgm";
import { auditCgmTimestamps } from "./cgm-timestamp-provenance";
import { createWallTimeResolver } from "./wall-time";
export { createWallTimeResolver } from "./wall-time";

export const CGM_LOCAL_TIME_AUDIT = "symphony-cgm-local-time-audit-v1";
export const MAX_LOCAL_TIME_EXAMPLES = 100;

type LocalIssue = {
  sourceRecord: number;
  timestampExcerpt: string;
  timestampTextTruncated: boolean;
  recordedTimestamp: string;
  classification: "repeated" | "skipped" | "ordinary-mismatch" | "unassessed";
  candidateInstants: string[];
  recordedCandidate: "only" | "earlier" | "later" | "neither" | null;
};
const SCOPE =
  "Retained offset-free timestamp candidates in the recorded import zone (user-declared zone when present, otherwise device zone), under the current report runtime's Intl rules. Not a confirmed source zone, clock synchronization, import-time tzdb reproduction or source authentication. Uses offsets one day before/after the nominal UTC wall time; assumes no hidden offset excursion between equal endpoint offsets, as in the referenced polyfill strategy. Repeated times remain unresolved without source evidence. No readings are rewritten or statistics recomputed.";

export function auditCgmLocalTimes(
  source: CgmStored,
  timestampAudit = auditCgmTimestamps(source),
  onRepeated?: (
    readingIndex: number,
    candidates: readonly [string, string],
  ) => void,
) {
  const base = {
    method: CGM_LOCAL_TIME_AUDIT,
    scope: SCOPE,
    rules:
      "Host Intl time-zone data at report generation; import-time rule version was not recorded.",
    recordedImportZone:
      timestampAudit.provenance?.localTimeInterpretation?.timeZone ??
      timestampAudit.provenance?.deviceTimeZone ??
      null,
    resolvedRuleZone: null as string | null,
    exampleLimit: MAX_LOCAL_TIME_EXAMPLES,
    timestampExcerptLimitCodePoints: 80,
  };
  const p = timestampAudit.provenance;
  if (timestampAudit.status !== "internally-consistent" || !p)
    return {
      ...base,
      status: "unassessed" as const,
      review: "needs-source-review" as const,
      counts: null,
      examples: [] as LocalIssue[],
      omittedExamples: null,
      issues: [
        "Internally consistent import timestamp provenance is required; no local-zone assumptions were reconstructed.",
      ],
    };
  const counts = {
    retainedReadings: source.readings.length,
    explicitOffsetReadings: 0,
    deviceLocalReadings: 0,
    ordinaryLocalReadings: 0,
    repeatedLocalReadings: 0,
    skippedLocalReadings: 0,
    unassessedLocalReadings: 0,
    recordedInstantMismatches: 0,
  };
  const examples: LocalIssue[] = [],
    issues: string[] = [];
  let resolver: ReturnType<typeof createWallTimeResolver> | undefined;
  const localCount = p.retained.timestampTexts.filter(
    (text) => !/(Z|[+-]\d{2}:?\d{2})$/.test(text),
  ).length;
  if (localCount) {
    try {
      const zone = p.localTimeInterpretation?.timeZone ?? p.deviceTimeZone;
      if (!zone) throw new Error("No import device zone was recorded.");
      resolver = createWallTimeResolver(zone);
    } catch {
      issues.push(
        "The recorded import zone is absent or unsupported by this runtime; local candidates were not inferred from the current device zone.",
      );
    }
  }
  let issueRecords = 0;
  for (let i = 0; i < source.readings.length; i++) {
    const text = p.retained.timestampTexts[i],
      recorded = source.readings[i].t;
    if (/(Z|[+-]\d{2}:?\d{2})$/.test(text)) {
      counts.explicitOffsetReadings++;
      continue;
    }
    counts.deviceLocalReadings++;
    let candidates: string[] | null = null;
    try {
      if (resolver) candidates = resolver.candidates(text);
    } catch {
      issues.push(
        "Some local candidates could not be assessed with this runtime.",
      );
    }
    const match = candidates?.indexOf(recorded) ?? -1;
    let classification: LocalIssue["classification"] | null;
    if (candidates === null) {
      counts.unassessedLocalReadings++;
      classification = "unassessed";
    } else {
      if (match < 0) counts.recordedInstantMismatches++;
      if (candidates.length === 0) {
        counts.skippedLocalReadings++;
        classification = "skipped";
      } else if (candidates.length === 2) {
        counts.repeatedLocalReadings++;
        classification = "repeated";
        onRepeated?.(i, [candidates[0], candidates[1]]);
      } else {
        counts.ordinaryLocalReadings++;
        classification = match < 0 ? "ordinary-mismatch" : null;
      }
    }
    if (classification) {
      issueRecords++;
      if (examples.length < MAX_LOCAL_TIME_EXAMPLES) {
        // Text is already retained in provenance; examples remain explicitly bounded.
        let excerpt = "",
          points = 0;
        for (const point of text) {
          if (points === 80) break;
          excerpt += point;
          points++;
        }
        examples.push({
          sourceRecord: p.retained.sourceRecords[i],
          timestampExcerpt: excerpt,
          timestampTextTruncated: excerpt.length < text.length,
          recordedTimestamp: recorded,
          classification,
          candidateInstants: candidates || [],
          recordedCandidate:
            candidates === null
              ? null
              : match < 0
                ? "neither"
                : candidates.length === 1
                  ? "only"
                  : match === 0
                    ? "earlier"
                    : "later",
        });
      }
    }
  }
  const requiresReview =
    counts.repeatedLocalReadings > 0 ||
    counts.recordedInstantMismatches > 0 ||
    counts.unassessedLocalReadings > 0;
  return {
    ...base,
    resolvedRuleZone: resolver?.resolvedZone ?? null,
    status: counts.unassessedLocalReadings
      ? counts.unassessedLocalReadings === counts.deviceLocalReadings
        ? ("unassessed" as const)
        : ("partially-assessed" as const)
      : ("assessed" as const),
    review: requiresReview
      ? ("needs-source-review" as const)
      : ("no-local-ambiguity-detected" as const),
    counts,
    examples,
    omittedExamples: issueRecords - examples.length,
    issues: [...new Set(issues)],
  };
}
