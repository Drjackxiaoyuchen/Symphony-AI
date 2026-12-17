import type { Meal } from "@/lib/personal-ledgers";
import type { CgmStored } from "@/lib/cgm";
// Deliberately invented curves and label values: UI/calculation examples, never personal results.
export function mealResponseExample() {
  const readings: { t: string; v: number }[] = [],
    meals: Meal[] = [];
  const recipes = [
    {
      name: "Oat & berry bowl",
      carbs: 42,
      protein: 15,
      fat: 12,
      amplitudes: [2, 2.6, 1.8],
      peak: 40,
      emoji: "🫐",
    },
    {
      name: "Rice & chicken",
      carbs: 65,
      protein: 32,
      fat: 14,
      amplitudes: [3.2, 2.8, 3.7],
      peak: 35,
      emoji: "🍚",
    },
    {
      name: "Lentil salad",
      carbs: 32,
      protein: 18,
      fat: 16,
      amplitudes: [1.3, 1.6, 1.2],
      peak: 50,
      emoji: "🥗",
    },
  ];
  function add(
    day: number,
    hour: number,
    recipe: (typeof recipes)[number],
    amplitude: number,
    id: string,
    gap = false,
  ) {
    const at = Date.UTC(2026, 11, day, hour - 8),
      base = 5.2 + (day - 1) * 0.15;
    meals.push({
      id,
      name: recipe.name,
      at: new Date(at).toISOString(),
      status: "eaten",
      foods: [
        {
          name: recipe.name + " · invented label",
          grams: 100,
          portionBasis: "weighed",
          kcal100: recipe.carbs * 4 + recipe.protein * 4 + recipe.fat * 9,
          protein100: recipe.protein,
          carbs100: recipe.carbs,
          fat100: recipe.fat,
          fiber100: null,
          source: "Invented example label",
          sourceUrl: "",
        },
      ],
      notes: "Simulated example; not a measured food response.",
    });
    for (let m = -30; m <= 120; m += 5) {
      if (gap && m > 45 && m < 85) continue;
      const rise =
        m <= 0
          ? 0
          : m <= recipe.peak
            ? (amplitude * m) / recipe.peak
            : (amplitude * (120 - m)) / (120 - recipe.peak);
      readings.push({
        t: new Date(at + m * 60000).toISOString(),
        v: Math.round((base + rise) * 1000) / 1000,
      });
    }
  }
  for (let d = 1; d <= 3; d++)
    recipes.forEach((r, i) =>
      add(d, 8 + i * 5, r, r.amplitudes[d - 1], `example-${d}-${i}`),
    );
  add(4, 8, recipes[0], 2.1, "example-overlap");
  meals.push({
    ...meals[0],
    id: "example-snack",
    name: "Mid-morning snack",
    at: new Date(Date.UTC(2026, 11, 4, 1)).toISOString(),
    notes: "Simulated overlap example.",
  });
  add(4, 13, recipes[1], 3.1, "example-gap", true);
  meals.push({
    ...meals[0],
    id: "example-planned",
    at: new Date(Date.UTC(2026, 11, 5, 0)).toISOString(),
    status: "planned",
    notes: "Planned example, excluded from observed responses.",
  });
  const cgm: CgmStored = {
    uploadedAt: "2026-12-17T00:00:00Z",
    sourceFile: "Simulated meal-response example",
    count: readings.length,
    unit: "mmol/L",
    readings: readings.sort((a, b) => a.t.localeCompare(b.t)),
  };
  return { cgm, meals };
}
