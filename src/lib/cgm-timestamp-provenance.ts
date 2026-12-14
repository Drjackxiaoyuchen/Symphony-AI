import { z } from "zod";
import { parseTimestamp } from "./tabular";
import type { CgmStored } from "./cgm";

export const CGM_TIMESTAMP_PROVENANCE = "symphony-cgm-timestamp-provenance-v1";
const modes = [
  "z-designator",
  "numeric-offset",
  "negative-zero-offset",
  "device-local",
] as const;
type Mode = (typeof modes)[number];
const count = z.number().int().nonnegative().safe();
const modeCounts = z.object({
  "z-designator": count,
  "numeric-offset": count,
  "negative-zero-offset": count,
  "device-local": count,
});
const sourceRecord = z.number().int().positive().safe();
const effectiveOffset = z.number().int().min(-86400000).max(86400000);
const schema = z.object({
  method: z.literal(CGM_TIMESTAMP_PROVENANCE),
  inputRepresentation: z.enum(["delimited-text", "worksheet-projection"]),
  deviceTimeZone: z.string().min(1).max(100).nullable(),
  localTimeInterpretation: z
    .object({
      origin: z.literal("user-declared"),
      timeZone: z.string().min(1).max(100),
      repeatedTimePolicy: z.enum(["reject", "earlier", "later"]),
    })
    .optional(),
  headerRecord: z.number().int().positive().safe(),
  counts: z.object({
    inputRecords: count,
    rejectedTimestampRecords: count,
    rejectedGlucoseRecords: count,
    eligibleRecords: count,
    duplicateRecords: count,
    retainedReadings: count,
  }),
  eligibleModes: modeCounts,
  // Aligned one-to-one with the canonical, sorted normalized readings.
  // Columnar storage avoids repeating long field names and normalized instants.
  retained: z.object({
    timestampTexts: z.array(z.string().min(1)),
    sourceRecords: z.array(sourceRecord),
    effectiveOffsetsMilliseconds: z.array(effectiveOffset),
  }),
});
export type CgmTimestampProvenance = z.infer<typeof schema>;
export type CgmTimestampReceipt = {
  normalizedTimestamp: string;
  timestampText: string;
  sourceRecord: number;
  mode: Mode;
  // Text wall clock minus UTC instant; positive is east of UTC. Integer ms
  // also preserve historical offsets that were not whole minutes.
  effectiveOffsetMilliseconds: number;
};
export const emptyTimestampModes = (): Record<Mode, number> => ({
  "z-designator": 0,
  "numeric-offset": 0,
  "negative-zero-offset": 0,
  "device-local": 0,
});

function timestampForm(text: string) {
  const suffix = text.match(/(Z|[+-]\d{2}:?\d{2})$/)?.[1];
  const wallText = suffix ? text.slice(0, -suffix.length) : text;
  const wall = parseTimestamp(wallText.replace(" ", "T") + "Z");
  if (!wall) return null;
  const mode: Mode =
    suffix === "Z"
      ? "z-designator"
      : suffix === "-00:00" || suffix === "-0000"
        ? "negative-zero-offset"
        : suffix
          ? "numeric-offset"
          : "device-local";
  return { mode, wall, suffix };
}

export function timestampReceipt(
  text: string,
  normalized: Date,
  sourceRecord: number,
): CgmTimestampReceipt {
  const form = timestampForm(text);
  if (!form) throw new Error("Cannot record an invalid observation timestamp.");
  return {
    normalizedTimestamp: normalized.toISOString(),
    timestampText: text,
    sourceRecord,
    mode: form.mode,
    effectiveOffsetMilliseconds: form.wall.getTime() - normalized.getTime(),
  };
}

const SCOPE =
  "Internal timestamp/count consistency only; not a signature, original-file hash, source-zone authentication or verification of device clock accuracy. Local times use a recorded user-declared interpretation when present; older imports retain their captured device-zone interpretation. Policy claims are not authenticated.";

// Reproduce recorded instants from timestamp text + captured effective offset,
// without reinterpreting naive timestamps in the current report device zone.
export function auditCgmTimestamps(source: CgmStored) {
  if (source.timestampProvenance === undefined)
    return {
      status: "unrecorded" as const,
      scope: SCOPE,
      provenance: null,
      issues: [
        "No import-time timestamp provenance was recorded. Do not infer it from the report's current time zone.",
      ],
    };
  const parsed = schema.safeParse(source.timestampProvenance);
  if (!parsed.success)
    return {
      status: "inconsistent" as const,
      scope: SCOPE,
      provenance: null,
      issues: ["Unsupported or malformed timestamp provenance."],
    };
  if (
    !Array.isArray(source.readings) ||
    source.readings.some((r) => {
      const time = r && typeof r.t === "string" ? Date.parse(r.t) : NaN;
      return (
        !Number.isFinite(time) ||
        new Date(time).toISOString() !== r.t ||
        !Number.isFinite(r.v) ||
        r.v < 1 ||
        r.v > 40
      );
    })
  )
    return {
      status: "inconsistent" as const,
      scope: SCOPE,
      provenance: null,
      issues: [
        "Stored readings do not contain valid canonical normalized observations.",
      ],
    };
  const p = parsed.data,
    c = p.counts,
    issues: string[] = [];
  if (
    c.inputRecords !==
      c.rejectedTimestampRecords +
        c.rejectedGlucoseRecords +
        c.eligibleRecords ||
    c.eligibleRecords !== c.retainedReadings + c.duplicateRecords ||
    Object.values(p.eligibleModes).reduce((a, b) => a + b, 0) !==
      c.eligibleRecords
  )
    issues.push(
      "Timestamp record counts do not conserve input/eligible/duplicate totals.",
    );
  if (
    source.count !== source.readings.length ||
    c.retainedReadings !== source.readings.length ||
    Object.values(p.retained).some(
      (column) => column.length !== source.readings.length,
    )
  )
    return {
      status: "inconsistent" as const,
      scope: SCOPE,
      provenance: null,
      issues: [
        "Retained timestamp columns/counts do not align with the stored readings.",
      ],
    };
  if (source.readings.some((r, i) => i > 0 && r.t <= source.readings[i - 1].t))
    issues.push(
      "Stored reading timestamps are not unique and chronologically sorted.",
    );
  const records = new Set<number>(),
    retainedModes = emptyTimestampModes();
  for (let i = 0; i < source.readings.length; i++) {
    const instant = Date.parse(source.readings[i].t),
      text = p.retained.timestampTexts[i],
      record = p.retained.sourceRecords[i],
      offset = p.retained.effectiveOffsetsMilliseconds[i],
      form = timestampForm(text);
    if (
      record <= p.headerRecord ||
      record > p.headerRecord + c.inputRecords ||
      records.has(record)
    )
      issues.push("Timestamp source-record positions are inconsistent.");
    if (
      !form ||
      form.wall.getTime() - offset !== instant ||
      (form.suffix && parseTimestamp(text)?.getTime() !== instant)
    )
      issues.push(
        "Timestamp text and applied offset do not reproduce the aligned normalized instant.",
      );
    records.add(record);
    if (form) retainedModes[form.mode]++;
  }
  if (modes.some((mode) => retainedModes[mode] > p.eligibleModes[mode]))
    issues.push(
      "Retained timestamp modes exceed eligible source-record modes.",
    );
  return {
    status: issues.length
      ? ("inconsistent" as const)
      : ("internally-consistent" as const),
    scope: SCOPE,
    provenance: issues.length ? null : p,
    issues: [...new Set(issues)],
  };
}
