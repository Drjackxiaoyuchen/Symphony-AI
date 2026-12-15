const HOUR = 3_600_000;
const DAY = 24 * HOUR;
export const ZONED_CALENDAR_METHOD = "symphony-zoned-calendar-v1";

export function createZonedClock(timeZone: string) {
  const zone = timeZone.trim();
  if (!zone || zone.length > 100 || /^[+-]/.test(zone))
    throw Error(
      "Use a supported named timezone such as America/New_York or UTC.",
    );
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("en-US-u-ca-iso8601-nu-latn", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      era: "short",
      hourCycle: "h23",
    });
  } catch {
    throw Error(
      "Unsupported timezone. Use a name such as America/New_York or UTC.",
    );
  }
  return {
    timeZone: formatter.resolvedOptions().timeZone,
    at(instant: number) {
      const p = Object.fromEntries(
        formatter.formatToParts(instant).map((p) => [p.type, p.value]),
      );
      const year = p.era === "BC" ? 1 - Number(p.year) : Number(p.year);
      const day = new Date(0);
      day.setUTCFullYear(year, Number(p.month) - 1, Number(p.day));
      day.setUTCHours(0, 0, 0, 0);
      const dayNumber = day.getTime() / DAY;
      const hour = Number(p.hour);
      const wall =
        day.getTime() +
        hour * HOUR +
        Number(p.minute) * 60_000 +
        Number(p.second) * 1000;
      const offset = wall - Math.floor(instant / 1000) * 1000;
      if (!Number.isFinite(offset) || Math.abs(offset) >= DAY)
        throw Error("Unsupported timezone offset representation.");
      return { day: dayKey(dayNumber), dayNumber, hour, offset };
    },
  };
}
function dayKey(dayNumber: number) {
  const d = new Date(dayNumber * DAY);
  return `${String(d.getUTCFullYear()).padStart(4, "0")}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** Partition absolute time into named-zone civil hours. Probe offsets hourly,
 * bisect changed intervals to milliseconds, then split constant-offset segments
 * at local hour boundaries. Assumes at most one offset transition per probe hour;
 * equal-endpoint hidden excursions are not detected. No bundled tzdb is used.
 */
export function zonedHourSlices(
  start: number,
  end: number,
  zone: string,
  maxDays: number,
) {
  const clock = createZonedClock(zone);
  // An offset is strictly less than 24 h. UTC padding covers complete civil
  // dates even across a date-line change; keep only the latest maxDays labels.
  const endDay = Math.floor((end - 1) / DAY);
  const scanStart =
    Math.max(Math.floor(start / DAY) - 1, endDay - maxDays - 2) * DAY;
  const scanEnd = (endDay + 2) * DAY;
  const byDay = new Map<
    number,
    {
      day: string;
      hours: {
        hour: number;
        calendarMinutes: number;
        slices: { start: number; end: number }[];
      }[];
    }
  >();
  const getDay = (n: number) => {
    if (!byDay.has(n))
      byDay.set(n, {
        day: dayKey(n),
        hours: Array.from({ length: 24 }, (_, hour) => ({
          hour,
          calendarMinutes: 0,
          slices: [],
        })),
      });
    return byDay.get(n)!;
  };
  let actualFirst = Infinity,
    actualLast = -Infinity;
  const segments: { start: number; end: number; offset: number }[] = [];
  let segmentStart = scanStart,
    offset = clock.at(scanStart).offset;
  for (let t = scanStart; t < scanEnd; ) {
    const next = Math.min(t + HOUR, scanEnd),
      after = clock.at(next).offset;
    if (after !== offset) {
      let lo = t,
        hi = next;
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (clock.at(mid).offset === offset) lo = mid;
        else hi = mid;
      }
      segments.push({ start: segmentStart, end: hi, offset });
      segmentStart = hi;
      offset = after;
    }
    t = next;
  }
  segments.push({ start: segmentStart, end: scanEnd, offset });
  for (const segment of segments) {
    for (let cursor = segment.start; cursor < segment.end; ) {
      const stop = Math.min(
        segment.end,
        (Math.floor((cursor + segment.offset) / HOUR) + 1) * HOUR -
          segment.offset,
      );
      const wall = clock.at(cursor);
      const cell = getDay(wall.dayNumber).hours[wall.hour];
      cell.calendarMinutes += (stop - cursor) / 60_000;
      const a = Math.max(cursor, start),
        b = Math.min(stop, end);
      if (b > a) {
        cell.slices.push({ start: a, end: b });
        actualFirst = Math.min(actualFirst, wall.dayNumber);
        actualLast = Math.max(actualLast, wall.dayNumber);
      }
      cursor = stop;
    }
  }
  const detailFirst = Math.max(actualFirst, actualLast - maxDays + 1);
  return {
    timeZone: clock.timeZone,
    days: Array.from({ length: actualLast - detailFirst + 1 }, (_, i) =>
      getDay(detailFirst + i),
    ),
    detailTruncated: start < scanStart || detailFirst > actualFirst,
  };
}
