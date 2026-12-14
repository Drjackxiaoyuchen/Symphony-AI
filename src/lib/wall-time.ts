import { parseTimestamp } from "./tabular";

const DAY_MS = 86400000;

// Candidate-offset strategy informed by js-temporal/polyfill v0.5.1
// GetNamedTimeZoneEpochNanoseconds (ISC; notice in docs/licenses).
// This millisecond-only resolver uses host Intl data, not a bundled tzdb.
export function createWallTimeResolver(zone: string) {
  const formatter = new Intl.DateTimeFormat("en-US-u-ca-iso8601-nu-latn", {
    timeZone: zone,
    timeZoneName: "longOffset",
  });
  const offsets = new Map<number, number>();
  function offsetAt(instant: number) {
    const known = offsets.get(instant);
    if (known !== undefined) return known;
    const name = formatter
      .formatToParts(instant)
      .find((p) => p.type === "timeZoneName")?.value;
    const match = name?.match(/^GMT([+-])(\d{2}):(\d{2})(?::(\d{2}))?$/);
    const offset =
      name === "GMT"
        ? 0
        : match
          ? (match[1] === "+" ? 1 : -1) *
            (+match[2] * 3600 + +match[3] * 60 + +(match[4] || 0)) *
            1000
          : NaN;
    if (!Number.isFinite(offset) || Math.abs(offset) >= DAY_MS)
      throw new Error("Unsupported Intl named-zone offset representation.");
    offsets.set(instant, offset);
    return offset;
  }
  // Exercise formatter support even when no valid local text is supplied.
  offsetAt(0);
  return {
    resolvedZone: formatter.resolvedOptions().timeZone,
    candidates(text: string): string[] {
      if (
        !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(text) ||
        /(Z|[+-]\d{2}:?\d{2})$/.test(text)
      )
        throw new Error(
          "Expected a supported offset-free observation clock time.",
        );
      const wall = parseTimestamp(text + "Z")?.getTime();
      if (wall === undefined)
        throw new Error("Invalid local calendar or clock time.");
      // With the before/after-offset assumption, inverse candidates survive
      // only if their actual zone offset maps them back to the same wall time.
      const possibleOffsets = new Set([
        offsetAt(wall - DAY_MS),
        offsetAt(wall + DAY_MS),
      ]);
      return [...possibleOffsets]
        .map((offset) => wall - offset)
        .filter((instant) => offsetAt(instant) === wall - instant)
        .sort((a, b) => a - b)
        .map((instant) => new Date(instant).toISOString());
    },
  };
}
