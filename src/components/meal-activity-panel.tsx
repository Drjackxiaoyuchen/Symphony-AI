"use client";
import { useState } from "react";
import Link from "next/link";
import { Plus, Footprints } from "lucide-react";
import { Card } from "./ui/card";
import {
  actionClass,
  primaryClass,
  fieldClass,
  messageOf,
} from "./ui/ledger-tools";
import { workoutSchema, type Workout } from "@/lib/personal-ledgers";
import { glucoseDisplay } from "@/lib/glucose-view";
import type { MealActivityContext } from "@/lib/meal-activity";
import styles from "./meal-response-workbench.module.css";
const num = (v: number | null) =>
  v === null ? "Unrecorded" : v.toFixed(1).replace(/\.0$/, "");
const signed = (n: number) => (n > 0 ? "+" : "") + num(n);
export default function MealActivityPanel({
  context,
  reference,
  timeZone,
  onSave,
  disabled,
  reason,
  demonstration = false,
}: {
  context: MealActivityContext;
  reference?: MealActivityContext;
  timeZone: string;
  onSave?: (w: Workout) => void;
  disabled?: boolean;
  reason?: string;
  demonstration?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [name, setName] = useState(""),
    [offset, setOffset] = useState("15"),
    [duration, setDuration] = useState(""),
    [kind, setKind] = useState<Workout["type"]>("Cardio"),
    [status, setStatus] = useState<Workout["status"]>("completed"),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const clock = glucoseDisplay(timeZone),
    time = Number(offset),
    start =
      offset.trim() && Number.isFinite(time) && Math.abs(time) <= 1440
        ? new Date(Date.parse(context.mealAt) + time * 60000).toISOString()
        : null;
  return (
    <Card className="!p-4 sm:!p-5">
      <div className="flex flex-wrap justify-between gap-3 items-start">
        <div>
          <p className="text-micro uppercase tracking-widest text-copper-700 inline-flex gap-2 items-center">
            <Footprints size={14} /> Food, glucose & movement
          </p>
          <h3 className="font-serif text-[25px] mt-1">
            Activity alongside this meal
          </h3>
          <p className="text-caption text-stone-500 mt-2">
            Logged sessions aligned to {clock.time(context.mealAt)} ·{" "}
            {clock.day(context.mealAt)}.
          </p>
        </div>
        {onSave ? (
          <button
            className={actionClass}
            disabled={disabled}
            onClick={() => {
              setOpen(!open);
              setError("");
              setMessage("");
            }}
          >
            <Plus size={14} /> Log activity here
          </button>
        ) : (
          <span className="text-micro text-stone-500">
            {demonstration
              ? "Simulated activity records"
              : "Saved activity context"}
          </span>
        )}
      </div>
      <div className={`${styles.activityStats} mt-4`}>
        {[
          ["Before meal · −30–0 min", context.baselineMinutes],
          ["First hour · 0–60 min", context.firstHourMinutes],
          ["Second hour · 60–120 min", context.secondHourMinutes],
        ].map(([label, value]) => (
          <div
            className="rounded-xl bg-cream-50 border border-cream-300 p-3"
            key={String(label)}
          >
            <p className="text-micro text-stone-500">{label}</p>
            <p className="font-serif text-[26px] text-sage-dark mt-2">
              {num(value as number | null)}
              <span className="font-sans text-micro text-stone-500 ml-2">
                {value === null ? "" : "logged min"}
              </span>
            </p>
          </div>
        ))}
      </div>
      <p className="text-micro text-stone-500 mt-3">
        {context.postMealMinutes === null
          ? reason ||
            "Activity source not recorded. Context is unknown; no zero or inactivity is assigned."
          : `${num(context.postMealMinutes)} unique logged minutes during the two-hour window · ${context.completedCount} completed / ${context.plannedCount} planned sessions overlap the displayed −30 to +120 min window. Overlapping completed records count once.`}
      </p>
      {reference && (
        <p className="rounded-xl border border-cream-300 bg-cream-100 p-3 text-caption text-stone-600 mt-4">
          Two occasions: selected {num(context.postMealMinutes)} / reference{" "}
          {num(reference.postMealMinutes)} logged post-meal min. This describes
          recorded context; no activity effect is estimated.
        </p>
      )}
      {context.sessions.length > 0 && (
        <div className="mt-5 space-y-3" aria-label="Activity interval timeline">
          <div className="relative h-4 mx-3 text-[10px] text-stone-500">
            <span className="absolute left-0">−30 min</span>
            <span className="absolute -translate-x-1/2" style={{ left: "20%" }}>
              Meal
            </span>
            <span className="absolute -translate-x-1/2" style={{ left: "60%" }}>
              +60 min
            </span>
            <span className="absolute right-0">+120 min</span>
          </div>
          {context.sessions.slice(0, 25).map((s) => (
            <div key={s.id} className="rounded-xl border border-cream-300 p-3">
              <div className="flex flex-wrap justify-between gap-2">
                <p className="text-caption font-medium text-stone-700">
                  {s.name}
                </p>
                <span
                  className={`text-micro rounded-full px-2 py-1 ${s.status === "completed" ? "bg-sage-light text-sage-dark" : "bg-cream-100 text-stone-500"}`}
                >
                  {s.status} · {s.type}
                </span>
              </div>
              <div
                className="relative h-3 bg-cream-100 rounded-full mt-3 overflow-hidden"
                aria-hidden="true"
              >
                <span
                  style={{
                    position: "absolute",
                    left: `${((Math.max(-30, s.startMinute) + 30) / 150) * 100}%`,
                    width: `${((Math.min(120, s.endMinute) - Math.max(-30, s.startMinute)) / 150) * 100}%`,
                    height: "100%",
                    background:
                      s.status === "completed" ? "#6A8061" : "transparent",
                    border:
                      s.status === "planned" ? "1px dashed #8A644B" : "none",
                    borderRadius: 10,
                  }}
                />
              </div>
              <p className="text-micro text-stone-500 mt-2">
                {clock.time(s.start)}–{clock.time(s.end)} ·{" "}
                {signed(s.startMinute)} to {signed(s.endMinute)} min from meal ·{" "}
                {num(s.durationMin)} min recorded duration
              </p>
            </div>
          ))}
          {context.sessions.length > 25 && (
            <p className="text-micro text-stone-500">
              Showing 25 of {context.sessions.length} overlapping sessions. Full
              timing rows are included in Activity CSV / JSON.
            </p>
          )}
        </div>
      )}
      {context.sourceState === "recorded" && !context.sessions.length && (
        <p className="mt-4 p-3 bg-cream-100 rounded-xl text-caption text-stone-600">
          No session is recorded in this window. This does not establish that
          you were inactive.
        </p>
      )}
      {open && onSave && (
        <form
          className="mt-5 rounded-xl bg-cream-50 border border-cream-300 p-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              if (!start || !offset.trim())
                throw Error(
                  "Enter a finite start offset between −1440 and +1440 minutes.",
                );
              if (!duration.trim())
                throw Error("Enter the recorded activity duration.");
              onSave(
                workoutSchema.parse({
                  id: crypto.randomUUID(),
                  name,
                  at: start,
                  status,
                  type: kind,
                  durationMin: Number(duration),
                  sets: [],
                  notes: "",
                }),
              );
              setOpen(false);
              setName("");
              setDuration("");
              setError("");
              setMessage(
                "Activity saved to your training log. Timing context and reports updated.",
              );
            } catch (e) {
              setError(messageOf(e));
            }
          }}
        >
          <p className="text-caption font-medium text-stone-700">
            Record an activity interval
          </p>
          <label className="block text-micro text-stone-600">
            Activity name
            <input
              aria-label="Activity name"
              required
              className={fieldClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. After-lunch walk"
            />
          </label>
          <div className={styles.activityFormFields}>
            <label className="text-micro text-stone-600">
              Start relative to meal · min
              <input
                aria-label="Activity start offset minutes"
                className={fieldClass}
                required
                type="number"
                min={-1440}
                max={1440}
                step="any"
                value={offset}
                onChange={(e) => setOffset(e.target.value)}
              />
            </label>
            <label className="text-micro text-stone-600">
              Recorded duration · min
              <input
                aria-label="Activity duration minutes"
                className={fieldClass}
                required
                type="number"
                min="0.001"
                max={1440}
                step="any"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
            </label>
            <label className="text-micro text-stone-600">
              Type as recorded
              <select
                aria-label="Activity type"
                className={fieldClass}
                value={kind}
                onChange={(e) => setKind(e.target.value as Workout["type"])}
              >
                {["Cardio", "Resistance", "Mobility", "Other"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label className="text-micro text-stone-600">
              Session status
              <select
                aria-label="Activity completion status"
                className={fieldClass}
                value={status}
                onChange={(e) => setStatus(e.target.value as Workout["status"])}
              >
                <option value="completed">Completed</option>
                <option value="planned">Planned</option>
              </select>
            </label>
          </div>
          <p className="text-micro text-stone-500">
            {start
              ? `Start: ${clock.localIso(start)} · ${timeZone}.`
              : "Enter a valid offset."}{" "}
            Negative minutes mean before the meal. The saved start is an
            absolute instant; duration is elapsed minutes. Type does not
            establish measured intensity.
          </p>
          {error && (
            <p role="alert" className="text-caption text-rose-dark">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button className={primaryClass} disabled={disabled}>
              Save activity
            </button>
            <button
              type="button"
              className={actionClass}
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {message && (
        <p role="status" className="text-caption text-sage-dark mt-3">
          {message}
        </p>
      )}
      <div className="flex flex-wrap justify-between gap-3 items-start border-t border-cream-300 pt-4 mt-5">
        <p className="text-micro text-stone-500 max-w-2xl">
          Intervals describe recorded start + duration. They do not measure
          continuous movement, intensity or logging completeness. Glucose
          metrics and eligibility are unchanged; activity and meal effects are
          not separated.
        </p>
        <Link
          className="text-caption underline text-copper-700"
          href="/fitness"
        >
          Edit training log ↗
        </Link>
        <a
          className="text-micro underline text-copper-700"
          href="https://github.com/Drjackxiaoyuchen/Symphony-AI/blob/main/docs/methods/meal-activity-v1.md"
          target="_blank"
          rel="noreferrer"
        >
          Methods & sources ↗
        </a>
      </div>
    </Card>
  );
}
