import type { createReport } from "./report";

export type CgmReport = NonNullable<ReturnType<typeof createReport>["cgm"]>;

// Presentation priority: incomplete evidence must never look like a clear check.
export function cgmSourceReviewState(report: CgmReport | null) {
  if (!report) return "empty" as const;
  if (
    report.timestampAudit.status === "inconsistent" ||
    report.rowDiagnostics.status === "inconsistent"
  )
    return "inconsistent" as const;
  if (
    report.timestampAudit.status !== "internally-consistent" ||
    report.rowDiagnostics.status !== "internally-consistent" ||
    report.localTimeAudit.status !== "assessed"
  )
    return "incomplete" as const;
  if (report.localTimeAudit.review === "needs-source-review")
    return "clock-review" as const;
  if (report.rowDiagnostics.diagnostics?.rejectedRecords)
    return "excluded" as const;
  if (report.timestampAudit.provenance?.counts.duplicateRecords)
    return "duplicates" as const;
  return "clear" as const;
}
