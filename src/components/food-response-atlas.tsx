"use client";
import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from "recharts";
import { Card } from "./ui/card";
import { glucoseDisplay } from "@/lib/glucose-view";
import { responseGroups, type MealResponse } from "@/lib/meal-response";
import styles from "./meal-response-workbench.module.css";
const PALETTE = ["#8A644B", "#637B8E", "#6A8061", "#9B7644", "#876B84"];
export default function FoodResponseAtlas({
  events,
  selectedId,
  timeZone,
  onSelect,
}: {
  events: MealResponse[];
  selectedId: string;
  timeZone: string;
  onSelect: (id: string) => void;
}) {
  const [nutrient, setNutrient] = useState<"carbs" | "protein" | "fat">(
      "carbs",
    ),
    [quantity, setQuantity] = useState<"iAuc" | "peakRise">("iAuc");
  const groups = useMemo(
    () => responseGroups(events, timeZone),
    [events, timeZone],
  );
  const clock = glucoseDisplay(timeZone),
    points = groups.flatMap((group, index) =>
      group.rows.map((event) => ({
        x: event.nutrients[nutrient],
        y: event.metrics![quantity],
        color: PALETTE[index % PALETTE.length],
        event,
      })),
    ),
    selected = events.find((e) => e.meal.id === selectedId),
    xLabel = {
      carbs: "Recorded carbohydrate",
      protein: "Recorded protein",
      fat: "Recorded fat",
    }[nutrient],
    unit = quantity === "iAuc" ? "mmol·min/L" : "mmol/L";
  return (
    <Card className={`!p-4 sm:!p-5 min-w-0 ${styles.anchor}`}>
      <span id="food-response-atlas" className={styles.anchor} />
      <p className="text-micro uppercase tracking-widest text-copper-700">
        Nutrition meets glucose
      </p>
      <h3 className="font-serif text-[25px] mt-1">Food & response atlas</h3>
      <p className="text-caption text-stone-500 mt-2">
        One dot per eligible occasion. Select a dot or recipe to inspect its
        curve.
      </p>
      <div className={styles.atlasControls}>
        <label className="text-micro text-stone-600 flex-1 min-w-0">
          Recorded nutrient
          <select
            aria-label="Atlas nutrient"
            value={nutrient}
            onChange={(e) => setNutrient(e.target.value as typeof nutrient)}
            className="block w-full rounded-xl border-cream-300 text-caption mt-1"
          >
            <option value="carbs">Carbohydrate · g</option>
            <option value="protein">Protein · g</option>
            <option value="fat">Fat · g</option>
          </select>
        </label>
        <label className="text-micro text-stone-600 flex-1 min-w-0">
          Observed response
          <select
            aria-label="Atlas response"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value as typeof quantity)}
            className="block w-full rounded-xl border-cream-300 text-caption mt-1"
          >
            <option value="iAuc">Positive area · 2h</option>
            <option value="peakRise">Peak rise</option>
          </select>
        </label>
      </div>
      {points.length ? (
        <>
          <p className="text-micro text-stone-500 mt-4">
            {quantity === "iAuc" ? "Positive iAUC" : "Peak rise"} · {unit}
          </p>
          <div
            className={styles.atlasChart}
            role="img"
            aria-label={`${points.length} eligible meal occasions. Horizontal axis ${xLabel} in grams; vertical axis ${quantity === "iAuc" ? "positive two-hour area" : "peak rise"} in ${unit}. The table below provides every plotted value and selection.`}
          >
            <ResponsiveContainer>
              <ScatterChart
                margin={{ top: 15, right: 20, left: -14, bottom: 5 }}
              >
                <CartesianGrid stroke="#E8E0D4" strokeDasharray="3 4" />
                <XAxis
                  dataKey="x"
                  type="number"
                  domain={[0, "auto"]}
                  tick={{ fontSize: 11, fill: "#716C66" }}
                />
                <YAxis
                  dataKey="y"
                  type="number"
                  domain={["auto", "auto"]}
                  tick={{ fontSize: 11, fill: "#716C66" }}
                  width={54}
                />
                <Tooltip
                  cursor={{ strokeDasharray: "3 4" }}
                  content={({ active, payload }) => {
                    const point = payload?.[0]?.payload;
                    return active && point ? (
                      <div className="rounded-xl border border-cream-300 bg-white p-3 text-micro shadow-card max-w-[220px]">
                        <strong>{point.event.meal.name}</strong>
                        <p>{clock.localIso(point.event.meal.at)}</p>
                        <p>
                          {xLabel}: {point.x.toFixed(1)} g
                        </p>
                        <p>
                          Response: {point.y.toFixed(2)} {unit}
                        </p>
                      </div>
                    ) : null;
                  }}
                />
                <Scatter
                  data={points}
                  isAnimationActive={false}
                  onClick={(p) => onSelect(p.event.meal.id)}
                >
                  {points.map((point) => (
                    <Cell
                      key={point.event.meal.id}
                      fill={point.color}
                      fillOpacity={
                        point.event.meal.id === selectedId ? 1 : 0.58
                      }
                      stroke={
                        point.event.meal.id === selectedId ? "#2D2A26" : "white"
                      }
                      strokeWidth={point.event.meal.id === selectedId ? 2.5 : 1}
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <p className="text-center text-micro text-stone-500">{xLabel} · g</p>
          <div className="mt-4 space-y-2" aria-label="Recipes in this view">
            {groups.map((group, i) => (
              <button
                key={group.key}
                className={`w-full flex items-center gap-3 text-left rounded-xl border p-3 ${group.key === selected?.recipeKey ? "border-copper/40 bg-copper-50" : "border-cream-300 bg-cream-50"}`}
                aria-label={`Select recipe: ${group.name}, ${group.carbs.toFixed(0)} grams carbs`}
                aria-pressed={group.key === selected?.recipeKey}
                onClick={() => onSelect(group.rows.at(-1)!.meal.id)}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: PALETTE[i % PALETTE.length] }}
                />
                <span className="flex-1 min-w-0">
                  <span className="block text-caption font-medium text-stone-700">
                    {group.name}
                  </span>
                  <span className="text-micro text-stone-500">
                    {group.carbs.toFixed(0)} g carbs · {group.n} eligible{" "}
                    {group.n === 1 ? "occasion" : "occasions"}
                  </span>
                </span>
                <span className="text-right text-copper-700 font-serif text-[22px]">
                  {group.median.toFixed(0)}
                  <span className="block font-sans text-[10px] text-stone-500">
                    median iAUC
                  </span>
                </span>
              </button>
            ))}
          </div>
          <details className="mt-4 text-micro text-stone-500">
            <summary className="cursor-pointer text-copper-700">
              Accessible data & occasion picker
            </summary>
            <div
              className="overflow-x-auto mt-2"
              role="region"
              tabIndex={0}
              aria-label="Atlas data table"
            >
              <table className="w-full text-left">
                <thead>
                  <tr>
                    <th className="p-2">Occasion</th>
                    <th className="p-2">{xLabel} (g)</th>
                    <th className="p-2">Response ({unit})</th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((p) => (
                    <tr
                      key={p.event.meal.id}
                      className="border-t border-cream-300"
                    >
                      <td className="p-2">
                        <button
                          className="text-copper-700 underline text-left"
                          onClick={() => onSelect(p.event.meal.id)}
                        >
                          {p.event.meal.name} ·{" "}
                          {clock.localIso(p.event.meal.at)}
                        </button>
                      </td>
                      <td className="p-2">{p.x.toFixed(1)}</td>
                      <td className="p-2">{p.y.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : (
        <p
          role="status"
          className="my-8 p-4 rounded-xl bg-cream-100 text-caption text-stone-600"
        >
          No eligible responses in this view. Held meals remain available in
          Meal responses; missing results are not plotted as zero.
        </p>
      )}
      <p className="mt-4 text-micro text-stone-500">
        {events.filter((e) => e.status !== "ready").length} non-eligible records
        are not plotted. Colours identify declared recipes, not health scores.
        Nutrients are recorded label estimates; this plot does not isolate a
        nutrient effect.
      </p>
    </Card>
  );
}
