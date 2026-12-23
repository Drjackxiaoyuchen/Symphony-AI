import {
  mealPhaseSummary,
  mealTimingSensitivity,
  type analyzeMealTimings,
  type GlucoseWindow,
} from "@/lib/meal-response";
import { useMemo } from "react";
import { Card } from "./ui/card";
import styles from "./meal-response-workbench.module.css";
const fmt = (n: number | null | undefined, digits = 1) =>
  n == null ? "—" : n.toFixed(digits);
export default function MealResponseInsights({
  analysis,
  event,
  mealName,
  clockNote,
}: {
  analysis: ReturnType<typeof analyzeMealTimings>;
  event: GlucoseWindow;
  mealName: string;
  clockNote?: string;
}) {
  const phase = useMemo(() => mealPhaseSummary(event), [event]),
    timing = useMemo(
      () => mealTimingSensitivity(analysis, event.meal.id),
      [analysis, event.meal.id],
    );
  return (
    <Card className="!p-4 sm:!p-5">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <p className="text-micro uppercase tracking-widest text-copper-700">
            Look beyond the peak
          </p>
          <h3 className="font-serif text-[25px] mt-1">Response anatomy</h3>
          <p className="text-caption text-stone-500 mt-2">
            {mealName} · the same baseline, two parts of the curve.
          </p>
        </div>
        <a
          href="https://github.com/Drjackxiaoyuchen/Symphony-AI/blob/main/docs/methods/meal-insights-v1.md"
          target="_blank"
          rel="noreferrer"
          className="text-micro text-copper-700 underline self-start"
        >
          Method & validation ↗
        </a>
      </div>
      {phase ? (
        <>
          <div className={styles.phaseGrid}>
            {[
              ["First hour · 0–60 min", phase.earlyIAuc, "#8A644B"],
              ["Second hour · 60–120 min", phase.lateIAuc, "#637B8E"],
            ].map(([label, value, color]) => (
              <div
                className="rounded-xl bg-cream-50 border border-cream-300 p-4"
                key={String(label)}
              >
                <p className="text-micro text-stone-500">{label}</p>
                <p
                  className="font-serif text-[28px] mt-2"
                  style={{ color: String(color) }}
                >
                  {fmt(Number(value))}
                  <span className="font-sans text-micro text-stone-500 ml-2">
                    mmol·min/L
                  </span>
                </p>
              </div>
            ))}
          </div>
          <div
            className="flex h-3 rounded-full overflow-hidden mt-4 bg-cream-200"
            aria-hidden="true"
          >
            <div
              style={{
                width: `${phase.lateShare === null ? 0 : 100 - phase.lateShare}%`,
                background: "#8A644B",
              }}
            />
            <div
              style={{
                width: `${phase.lateShare ?? 0}%`,
                background: "#637B8E",
              }}
            />
          </div>
          <p className="text-micro text-stone-500 mt-2">
            {phase.lateShare === null
              ? "Zero positive area; the late-area share is undefined."
              : `${fmt(phase.lateShare, 0)}% of positive area occurs in the second hour.`}{" "}
            At 60 min: {fmt(phase.at60, 2)} mmol/L (
            {phase.delta60 >= 0 ? "+" : ""}
            {fmt(phase.delta60, 2)} from baseline). This partition does not
            identify digestion speed or metabolic health.
          </p>
        </>
      ) : (
        <p className="mt-4 rounded-xl bg-amber-light p-4 text-caption text-stone-600">
          Partitioned areas are withheld: {event.reason}
        </p>
      )}
      <div className="mt-6 pt-5 border-t border-cream-300">
        {clockNote && (
          <p className="text-micro text-stone-500 mb-3">{clockNote}</p>
        )}
        <div className="flex flex-wrap justify-between gap-3">
          <div>
            <h4 className="font-serif text-[22px]">
              If the meal time was off?
            </h4>
            <p className="text-micro text-stone-500 mt-1">
              Recompute at −15, −5, 0, +5 and +15 minutes. Only the selected
              meal moves.
            </p>
          </div>
          <span className="text-micro text-copper-700">
            {timing?.eligibleScenarios ?? 0} / 5 assessable
          </span>
        </div>
        <div className={styles.timingGrid} aria-label="Meal timing sensitivity">
          {timing?.scenarios.map((s) => (
            <div
              key={s.offsetMinutes}
              className={`rounded-xl border p-3 min-w-0 ${s.offsetMinutes === 0 ? "bg-copper-50 border-copper/40" : "bg-cream-50 border-cream-300"}`}
            >
              <p className="text-micro font-medium text-stone-600">
                {s.offsetMinutes === 0
                  ? "Recorded"
                  : `${s.offsetMinutes > 0 ? "+" : ""}${s.offsetMinutes} min`}
              </p>
              <p
                className={`font-serif text-[24px] mt-2 ${s.metrics ? "text-copper-700" : "text-stone-400"}`}
              >
                {fmt(s.metrics?.iAuc, 0)}
              </p>
              <p className="text-[10px] text-stone-500">
                {s.metrics ? "mmol·min/L" : "Withheld"}
              </p>
              <p className="text-[10px] text-stone-500 mt-2">
                {s.metrics
                  ? `Baseline ${fmt(s.baseline, 2)}`
                  : s.status.replaceAll("-", " ")}
              </p>
            </div>
          ))}
        </div>
        <p className="text-micro text-stone-500 mt-3">
          Discrete sensitivity cases, not confidence bounds or a sensor-lag
          correction. A valid shifted case never replaces the recorded result.
          Full support and intake gates apply to every case.
        </p>
        <details className="mt-3 text-micro text-stone-500">
          <summary className="cursor-pointer text-copper-700">
            Inspect eligibility & assumptions
          </summary>
          <ul className="space-y-2 mt-3">
            {timing?.scenarios.map((s) => (
              <li key={s.offsetMinutes}>
                <strong>
                  {s.offsetMinutes > 0 ? "+" : ""}
                  {s.offsetMinutes} min
                </strong>{" "}
                · {s.mealAt} · {fmt(s.supportMinutes, 0)}/120 supported min ·{" "}
                {s.baselineCount} baseline samples · {s.overlapCount} other
                intake. {s.reason}
              </li>
            ))}
          </ul>
        </details>
      </div>
    </Card>
  );
}
