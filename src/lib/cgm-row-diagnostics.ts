import { z } from "zod";
import type { CgmStored, GlucoseUnit } from "./cgm";
import { auditCgmTimestamps } from "./cgm-timestamp-provenance";
import type { TimestampIssueCode } from "./tabular";

export const CGM_ROW_DIAGNOSTICS = "symphony-cgm-row-diagnostics-v1";
export const MAX_CGM_ROW_ISSUES = 200;
export const CGM_EXCERPT_LIMITS = { timestamp: 80, glucose: 32 } as const;
export const CGM_ROW_REASONS = {
  "timestamp-missing": "Timestamp field is empty or absent.",
  "timestamp-clock-required": "A date alone cannot locate a CGM observation.",
  "timestamp-format-invalid":
    "Timestamp does not match the supported ISO-like input grammar.",
  "timestamp-calendar-invalid":
    "Calendar fields fail the UTC calendar round-trip guard.",
  "timestamp-clock-invalid":
    "Hour, minute or second exceeds the supported clock bounds.",
  "timestamp-offset-invalid":
    "Numeric offset hour or minute exceeds the supported bounds.",
  "timestamp-unparseable":
    "The runtime cannot construct a finite date from this input.",
  "timestamp-local-gap":
    "Offset-free wall time is skipped in the interpreted import zone.",
  "timestamp-local-repeated":
    "Local clock time has two possible instants and the selected policy excludes repeated times.",
  "glucose-missing": "Glucose field is empty or absent.",
  "glucose-not-numeric": "Glucose does not parse as a finite number.",
  "glucose-out-of-bounds":
    "Normalized glucose is outside the application's inclusive 1–40 mmol/L input bounds; this is not a clinical diagnosis.",
} as const satisfies Record<TimestampIssueCode, string> &
  Record<string, string>;
export type CgmRowIssueCode = keyof typeof CGM_ROW_REASONS;
const codes = Object.keys(CGM_ROW_REASONS) as [
  CgmRowIssueCode,
  ...CgmRowIssueCode[],
];
const count = z.number().int().nonnegative().safe();
const excerpt = (limit: number) =>
  z
    .string()
    .max(limit * 2)
    .refine((v) => [...v].length <= limit)
    .nullable();
const schema = z.object({
  method: z.literal(CGM_ROW_DIAGNOSTICS),
  inputRepresentation: z.enum(["delimited-text", "worksheet-projection"]),
  originalUnit: z.enum(["mmol/L", "mg/dL"]),
  headerRecord: z.number().int().positive().safe(),
  inputRecords: count,
  rejectedRecords: count,
  reasonCounts: z
    .object(
      Object.fromEntries(codes.map((code) => [code, count])) as Record<
        CgmRowIssueCode,
        typeof count
      >,
    )
    .extend({ "timestamp-local-repeated": count.default(0) })
    .strict(),
  omittedRecords: count,
  sample: z
    .array(
      z.object({
        sourceRecord: z.number().int().positive().safe(),
        code: z.enum(codes),
        timestampText: excerpt(CGM_EXCERPT_LIMITS.timestamp),
        glucoseText: excerpt(CGM_EXCERPT_LIMITS.glucose),
        timestampTextTruncated: z.boolean(),
        glucoseTextTruncated: z.boolean(),
      }),
    )
    .max(MAX_CGM_ROW_ISSUES),
});
export type CgmRowDiagnostics = z.infer<typeof schema>;

export function emptyCgmRowDiagnostics(
  headerRecord: number,
  inputRecords: number,
  originalUnit: GlucoseUnit,
): CgmRowDiagnostics {
  return {
    method: CGM_ROW_DIAGNOSTICS,
    inputRepresentation: "delimited-text",
    originalUnit,
    headerRecord,
    inputRecords,
    rejectedRecords: 0,
    reasonCounts: Object.fromEntries(codes.map((code) => [code, 0])) as Record<
      CgmRowIssueCode,
      number
    >,
    omittedRecords: 0,
    sample: [],
  };
}

// Stop at the cap without splitting surrogate pairs or copying a huge bad cell.
function boundedText(text: string | undefined, limit: number) {
  if (text === undefined) return { text: null, truncated: false };
  let result = "",
    length = 0;
  for (const point of text) {
    if (length === limit) return { text: result, truncated: true };
    result += point;
    length++;
  }
  return { text: result, truncated: false };
}

export function recordCgmRowIssue(
  diagnostics: CgmRowDiagnostics,
  sourceRecord: number,
  code: CgmRowIssueCode,
  timestamp: string | undefined,
  glucose: string | undefined,
) {
  diagnostics.rejectedRecords++;
  diagnostics.reasonCounts[code]++;
  if (diagnostics.sample.length === MAX_CGM_ROW_ISSUES) {
    diagnostics.omittedRecords++;
    return;
  }
  const t = boundedText(timestamp, CGM_EXCERPT_LIMITS.timestamp);
  const g = boundedText(glucose, CGM_EXCERPT_LIMITS.glucose);
  diagnostics.sample.push({
    sourceRecord,
    code,
    timestampText: t.text,
    glucoseText: g.text,
    timestampTextTruncated: t.truncated,
    glucoseTextTruncated: g.truncated,
  });
}

const SCOPE =
  "Internal counts, positions and excerpt bounds only; not original-file authentication or independent verification of the recorded rejection reasons. First 200 rejected parsed records, not a random sample. Text is trimmed/unescaped parser output (Excel: formatted worksheet projection), not original bytes or physical line numbers. Excerpts may contain private data; truncation is not anonymization. Missing source intervals and rejected values are not imputed or bias-corrected.";

export function auditCgmRowDiagnostics(
  source: CgmStored,
  timestampAudit = auditCgmTimestamps(source),
) {
  const base = {
    scope: SCOPE,
    reasons: CGM_ROW_REASONS,
    excerptLimitsCodePoints: CGM_EXCERPT_LIMITS,
  };
  if (source.rowDiagnostics === undefined)
    return {
      ...base,
      status: "unrecorded" as const,
      diagnostics: null,
      issues: [
        "No import-time row diagnostics were recorded; rejected text and reasons cannot be reconstructed from counts.",
      ],
    };
  const parsed = schema.safeParse(source.rowDiagnostics);
  if (!parsed.success)
    return {
      ...base,
      status: "inconsistent" as const,
      diagnostics: null,
      issues: ["Unsupported or malformed row diagnostics."],
    };
  const p = parsed.data,
    issues: string[] = [];
  const timestampRejected = codes
    .filter((c) => c.startsWith("timestamp-"))
    .reduce((sum, c) => sum + p.reasonCounts[c], 0);
  const glucoseRejected = codes
    .filter((c) => c.startsWith("glucose-"))
    .reduce((sum, c) => sum + p.reasonCounts[c], 0);
  if (
    timestampRejected + glucoseRejected !== p.rejectedRecords ||
    p.rejectedRecords > p.inputRecords ||
    p.sample.length !== Math.min(MAX_CGM_ROW_ISSUES, p.rejectedRecords) ||
    p.omittedRecords !== p.rejectedRecords - p.sample.length ||
    !Number.isSafeInteger(p.headerRecord + p.inputRecords)
  )
    issues.push(
      "Row counts, bounded sample and omission totals do not conserve input records.",
    );
  const provenance = timestampAudit.provenance;
  if (
    timestampAudit.status !== "internally-consistent" ||
    !provenance ||
    p.inputRepresentation !== provenance.inputRepresentation ||
    p.headerRecord !== provenance.headerRecord ||
    p.inputRecords !== provenance.counts.inputRecords ||
    timestampRejected !== provenance.counts.rejectedTimestampRecords ||
    glucoseRejected !== provenance.counts.rejectedGlucoseRecords ||
    p.originalUnit !== source.unit
  )
    issues.push(
      "Row diagnostics do not align with internally consistent timestamp provenance and input units.",
    );
  const retainedRecords = new Set(provenance?.retained.sourceRecords || []);
  const sampledCounts = Object.fromEntries(
    codes.map((code) => [code, 0]),
  ) as Record<CgmRowIssueCode, number>;
  for (const [index, row] of p.sample.entries()) {
    sampledCounts[row.code]++;
    if (
      row.sourceRecord <= p.headerRecord ||
      row.sourceRecord > p.headerRecord + p.inputRecords ||
      (index > 0 && row.sourceRecord <= p.sample[index - 1].sourceRecord) ||
      retainedRecords.has(row.sourceRecord)
    )
      issues.push(
        "Rejected sample positions are out of range, unordered, duplicated or overlap retained readings.",
      );
    if (
      (row.timestampTextTruncated &&
        [...(row.timestampText || "")].length !==
          CGM_EXCERPT_LIMITS.timestamp) ||
      (row.glucoseTextTruncated &&
        [...(row.glucoseText || "")].length !== CGM_EXCERPT_LIMITS.glucose) ||
      (row.code === "timestamp-missing" &&
        (row.timestampText || row.timestampTextTruncated)) ||
      (row.code === "glucose-missing" &&
        (row.glucoseText || row.glucoseTextTruncated))
    )
      issues.push(
        "Excerpt truncation or missing-field flags are inconsistent.",
      );
  }
  if (codes.some((code) => sampledCounts[code] > p.reasonCounts[code]))
    issues.push("Sampled reason counts exceed full rejection counts.");
  return {
    ...base,
    status: issues.length
      ? ("inconsistent" as const)
      : ("internally-consistent" as const),
    diagnostics: issues.length ? null : p,
    issues: [...new Set(issues)],
  };
}
