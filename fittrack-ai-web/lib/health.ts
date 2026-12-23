import type { Profile } from "./types";
// Pure maths live in calc.mjs so they are unit-tested with node:test.
import { assess as assessCalc, ACTIVITY_LEVELS as AL, GOALS as G } from "./calc.mjs";
export const ACTIVITY_LEVELS: Record<string, number> = AL;
export const GOALS: string[] = G;
export interface Assessment {
  bmi: number; bmiLabel: string; bmr: number; tdee: number;
  calorieTarget: number; proteinTarget: number; carbsTarget: number;
  fatTarget: number; fibreTarget: number; weeksToGoal: number | null;
}
/** Estimates only — Mifflin-St Jeor BMR, activity-multiplier TDEE,
 *  gentle deficit/surplus with a safe calorie floor. */
export function assess(p: Profile): Assessment { return assessCalc(p); }
export const EXERCISE_TYPES: Record<string, number> = {
  Walking: 4, Running: 10, Cycling: 8, "Strength training": 6,
  "Home workout": 6, Stretching: 3, Other: 5,
}; // rough kcal per minute for an average adult — estimate only
