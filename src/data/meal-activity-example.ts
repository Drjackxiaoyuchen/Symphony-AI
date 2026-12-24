import type { MealActivityInput } from "@/lib/meal-activity";
import type { Workout } from "@/lib/personal-ledgers";
import type { Meal } from "@/lib/personal-ledgers";
// Invented timing/context only; never changes or explains the invented CGM values.
export function mealActivityExample(meals: Meal[]): MealActivityInput {
  const workouts: Workout[] = [];
  function add(
    mealId: string,
    name: string,
    start: number,
    durationMin: number,
    status: Workout["status"] = "completed",
    type: Workout["type"] = "Cardio",
  ) {
    const meal = meals.find((m) => m.id === mealId)!;
    workouts.push({
      id: `activity-example-${workouts.length + 1}`,
      name,
      at: new Date(Date.parse(meal.at) + start * 60000).toISOString(),
      durationMin,
      status,
      type,
      sets: [],
      notes:
        "Invented activity interval for demonstration, not measured exercise or a food-effect comparison.",
    });
  }
  add("example-1-0", "After-meal walk", 15, 20);
  add("example-3-0", "Before-meal mobility", -20, 15, "completed", "Mobility");
  add("example-3-0", "After-meal walk", 20, 15);
  add(
    "example-3-0",
    "Overlapping activity record",
    30,
    15,
    "completed",
    "Other",
  );
  add("example-3-0", "Planned walk", 60, 30, "planned");
  add("example-1-1", "Afternoon walk", 50, 30);
  return { state: "recorded", updatedAt: "2026-12-24T00:00:00Z", workouts };
}
