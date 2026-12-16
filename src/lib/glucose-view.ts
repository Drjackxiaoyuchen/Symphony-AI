import {
  buildAgp,
  computeStats,
  dailyReadings,
  validReadings,
  CGM_METHOD,
  type CgmReading,
} from "./cgm";
import { buildCgmQuality } from "./cgm-quality";
import { createZonedClock } from "./zoned-calendar";
import type { Meal } from "./personal-ledgers";
export const GLUCOSE_VIEW_METHOD = "symphony-glucose-view-v1";

export function glucoseDisplay(timeZone: string) {
  const clock = createZonedClock(timeZone);
  const short = new Intl.DateTimeFormat("en-GB", {
    timeZone: clock.timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "shortOffset",
  });
  function localIso(instant: string | number) {
    const t = typeof instant === "number" ? instant : Date.parse(instant),
      p = clock.at(t),
      wall = new Date(t + p.offset);
    const seconds = Math.abs(p.offset) / 1000,
      sign = p.offset < 0 ? "-" : "+";
    const two = (n: number) => String(n).padStart(2, "0");
    const offset = `${sign}${two(Math.floor(seconds / 3600))}:${two(Math.floor((seconds % 3600) / 60))}${seconds % 60 ? ":" + two(seconds % 60) : ""}`;
    return `${p.day}T${two(p.hour)}:${two(wall.getUTCMinutes())}:${two(wall.getUTCSeconds())}.${String(wall.getUTCMilliseconds()).padStart(3, "0")}${offset}`;
  }
  return {
    timeZone: clock.timeZone,
    day: (t: string | number) =>
      clock.at(typeof t === "number" ? t : Date.parse(t)).day,
    time: (t: string | number) =>
      short.format(typeof t === "number" ? t : Date.parse(t)),
    localIso,
    dateTime: (t: string | number) => `${localIso(t)} · ${clock.timeZone}`,
  };
}

export function createGlucoseDataset(
  input: CgmReading[],
  options: { timeZone?: string } = {},
) {
  const zone =
    options.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const display = glucoseDisplay(zone),
    readings = validReadings(input);
  const groups = dailyReadings(readings, options.timeZone);
  const quality = buildCgmQuality(readings, options.timeZone),
    stats = computeStats(readings, options.timeZone);
  const dates = quality?.days.map((d) => d.day) ?? [...groups.keys()];
  return {
    method: GLUCOSE_VIEW_METHOD,
    selection:
      options.timeZone === undefined ? "device-default" : "view-choice",
    timeZone: display.timeZone,
    display,
    readings,
    groups,
    quality,
    stats,
    dates,
    profile: buildAgp(readings, options.timeZone),
  };
}
export function selectGlucoseDay(
  dataset: ReturnType<typeof createGlucoseDataset>,
  meals: Meal[] = [],
  selectedDay?: string,
) {
  const { dates, groups, quality, stats, display } = dataset;
  const day =
    selectedDay && dates.includes(selectedDay)
      ? selectedDay
      : ([...groups.keys()].at(-1) ?? "");
  const rows = groups.get(day) ?? [],
    dayAudit = quality?.days.find((d) => d.day === day);
  const datedMeals = meals
    .filter(
      (m) =>
        m.status === "eaten" &&
        Number.isFinite(Date.parse(m.at)) &&
        display.day(m.at) === day,
    )
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const markers = rows.length
    ? datedMeals.filter(
        (m) =>
          Date.parse(m.at) >= Date.parse(rows[0].t) &&
          Date.parse(m.at) <= Date.parse(rows.at(-1)!.t),
      )
    : [];
  const trace: { time: number; v: number | null }[] = [];
  rows.forEach((r, i) => {
    trace.push({ time: Date.parse(r.t), v: r.v });
    if (
      stats &&
      i + 1 < rows.length &&
      Date.parse(rows[i + 1].t) - Date.parse(r.t) > stats.cadence * 60000
    )
      trace.push({ time: Date.parse(r.t) + stats.cadence * 60000, v: null });
  });
  return { ...dataset, day, rows, dayAudit, datedMeals, markers, trace };
}
export function buildGlucoseView(
  input: CgmReading[],
  meals: Meal[] = [],
  options: { timeZone?: string; selectedDay?: string } = {},
) {
  return selectGlucoseDay(
    createGlucoseDataset(input, options),
    meals,
    options.selectedDay,
  );
}

export function glucoseViewCsvRows(
  view: ReturnType<typeof buildGlucoseView>,
  source: { filename: string; uploadedAt: string; personal: boolean },
  scope: "full-upload" | "selected-day",
): unknown[][] {
  const rows = scope === "selected-day" ? view.rows : view.readings;
  return [
    [
      "timestamp_utc",
      "glucose_mmol_l",
      "timestamp_local_with_offset",
      "view_time_zone",
      "selected_date",
      "scope",
      "data_origin",
      "source_file",
      "uploaded_at",
      "view_method",
      "analysis_method",
    ],
    ...rows.map((r) => [
      r.t,
      r.v,
      view.display.localIso(r.t),
      view.timeZone,
      scope === "selected-day" ? view.day : null,
      scope,
      source.personal ? "personal-import" : "demonstration",
      source.filename,
      source.uploadedAt,
      view.method,
      CGM_METHOD,
    ]),
  ];
}
