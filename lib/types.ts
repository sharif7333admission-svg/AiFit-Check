export type Gender = "male" | "female" | "other";
export type Meal = "Breakfast" | "Morning snacks" | "Lunch" | "Afternoon snacks" | "Dinner" | "Additional";
export const MEALS: Meal[] = ["Breakfast", "Morning snacks", "Lunch", "Afternoon snacks", "Dinner", "Additional"];

export interface Profile {
  name: string; age: number; gender: Gender; heightCm: number;
  weightKg: number; targetWeightKg: number; waistCm: number | null;
  activityLevel: string; goal: string; dietaryPreferences: string;
  allergies: string; waterTargetMl: number; stepGoal: number;
}
export interface FoodEntry {
  id: string; date: string; meal: Meal; foodName: string; grams: number;
  calories: number; protein: number; carbs: number; fat: number; fibre: number;
  source: "manual" | "scanner";
}
export interface Measurement { id: string; date: string; weightKg: number; waistCm: number | null }
export interface DayLog { date: string; steps: number; walkingMinutes: number; waterMl: number }
export interface Exercise { id: string; date: string; type: string; minutes: number; calories: number }
export interface SleepLog { id: string; date: string; bedtime: string; wakeTime: string; quality: number }
export interface Habit { id: string; name: string }

export interface AppState {
  profile: Profile | null;
  entries: FoodEntry[];
  measurements: Measurement[];
  days: Record<string, DayLog>;
  exercises: Exercise[];
  sleeps: SleepLog[];
  habits: Habit[];
  completions: Record<string, string[]>; // date -> habit ids
}

export const DEFAULT_HABITS: Habit[] = [
  "Morning water", "Healthy breakfast", "Daily walking", "Exercise",
  "Eat fruit", "Stay hydrated", "Healthy dinner", "Sleep on time",
].map((name, i) => ({ id: `habit-${i}`, name }));

export const EMPTY_STATE: AppState = {
  profile: null, entries: [], measurements: [], days: {},
  exercises: [], sleeps: [], habits: DEFAULT_HABITS, completions: {},
};

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
