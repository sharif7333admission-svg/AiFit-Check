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
export interface SleepLog { id: string; date: string; bedtime: string; wakeTime: string; quality: number; restDay?: boolean }
export interface Habit { id: string; name: string }
export interface CustomFood { id: string; name: string; category: string; calories: number; protein: number; carbs: number; fat: number; fibre: number; servingGrams: number; servingLabel: string }
export interface ProgressPhoto { id: string; date: string; dataUrl: string; note: string }
export type Language = "en" | "bn";
export interface Settings { language: Language; aiConsent: boolean; reminders: boolean; waterReminderHours: number }

export interface AppState {
  profile: Profile | null;
  entries: FoodEntry[];
  measurements: Measurement[];
  days: Record<string, DayLog>;
  exercises: Exercise[];
  sleeps: SleepLog[];
  habits: Habit[];
  completions: Record<string, string[]>; // date -> habit ids
  customFoods: CustomFood[];
  favourites: string[]; // food names
  settings: Settings;
  progressPhotos: ProgressPhoto[];
}

export const DEFAULT_HABITS: Habit[] = [
  "Morning water", "Healthy breakfast", "Daily walking", "Exercise",
  "Eat fruit", "Stay hydrated", "Healthy dinner", "Sleep on time",
].map((name, i) => ({ id: `habit-${i}`, name }));

export const DEFAULT_SETTINGS: Settings = { language: "en", aiConsent: false, reminders: false, waterReminderHours: 2 };
export const EMPTY_STATE: AppState = {
  profile: null, entries: [], measurements: [], days: {},
  exercises: [], sleeps: [], habits: DEFAULT_HABITS, completions: {},
  customFoods: [], favourites: [], settings: DEFAULT_SETTINGS, progressPhotos: [],
};
/** Defensive migration for older localStorage / imported JSON shapes. */
export function normalizeState(raw: unknown): AppState {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<AppState>;
  return {
    ...EMPTY_STATE, ...r,
    habits: Array.isArray(r.habits) && r.habits.length ? r.habits : DEFAULT_HABITS,
    entries: Array.isArray(r.entries) ? r.entries : [],
    measurements: Array.isArray(r.measurements) ? r.measurements : [],
    days: r.days && typeof r.days === "object" ? r.days : {},
    exercises: Array.isArray(r.exercises) ? r.exercises : [],
    sleeps: Array.isArray(r.sleeps) ? r.sleeps : [],
    completions: r.completions && typeof r.completions === "object" ? r.completions : {},
    customFoods: Array.isArray(r.customFoods) ? r.customFoods : [],
    favourites: Array.isArray(r.favourites) ? r.favourites : [],
    progressPhotos: Array.isArray(r.progressPhotos) ? r.progressPhotos : [],
    settings: { ...DEFAULT_SETTINGS, ...(r.settings ?? {}) },
  };
}

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
