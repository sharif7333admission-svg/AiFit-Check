import { FOODS } from "./foods";
import type { AppState, FoodEntry, Meal } from "./types";
import { DEFAULT_HABITS, DEFAULT_SETTINGS, today, uid } from "./types";

/** Clearly-labelled sample data so the dashboard can be previewed. */
export function sampleState(): AppState {
  const t = today();
  const day = (offset: number) => {
    const d = new Date(); d.setDate(d.getDate() - offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const entry = (meal: Meal, name: string, grams: number, date = t): FoodEntry => {
    const f = FOODS.find((x) => x.name === name)!;
    const k = grams / 100;
    return {
      id: uid(), date, meal, foodName: name, grams, source: "manual",
      calories: Math.round(f.calories * k), protein: +(f.protein * k).toFixed(1),
      carbs: +(f.carbs * k).toFixed(1), fat: +(f.fat * k).toFixed(1),
      fibre: +(f.fibre * k).toFixed(1),
    };
  };
  return {
    profile: {
      name: "Sample User", age: 32, gender: "male", heightCm: 170,
      weightKg: 80, targetWeightKg: 72, waistCm: 94,
      activityLevel: "Lightly active", goal: "Lose body fat",
      dietaryPreferences: "", allergies: "", waterTargetMl: 2500, stepGoal: 8000,
    },
    entries: [
      entry("Breakfast", "Ruti / chapati", 80),
      entry("Breakfast", "Boiled egg", 100),
      entry("Lunch", "Cooked white rice", 180),
      entry("Lunch", "Rui fish curry", 120),
      entry("Lunch", "Masoor dal (cooked)", 150),
      entry("Lunch", "Mixed vegetables (sabzi)", 150),
      entry("Afternoon snacks", "Guava (peyara)", 100),
    ],
    measurements: [28, 21, 14, 7, 0].map((o, i) => ({
      id: uid(), date: day(o), weightKg: 82 - i * 0.5, waistCm: 97 - i * 0.75,
    })),
    days: {
      [t]: { date: t, steps: 6200, walkingMinutes: 45, waterMl: 1500 },
      [day(1)]: { date: day(1), steps: 8100, walkingMinutes: 60, waterMl: 2200 },
      [day(2)]: { date: day(2), steps: 5400, walkingMinutes: 35, waterMl: 1800 },
    },
    exercises: [{ id: uid(), date: t, type: "Walking", minutes: 45, calories: 180 }],
    sleeps: [{ id: uid(), date: t, bedtime: "23:15", wakeTime: "06:45", quality: 4 }],
    habits: DEFAULT_HABITS,
    completions: { [t]: DEFAULT_HABITS.slice(0, 5).map((h) => h.id) },
    customFoods: [], favourites: ["Rui fish curry", "Masoor dal (cooked)"],
    settings: DEFAULT_SETTINGS, progressPhotos: [],
  };
}
