import type { Profile } from "./types";

export const ACTIVITY_LEVELS: Record<string, number> = {
  Sedentary: 1.2, "Lightly active": 1.375, "Moderately active": 1.55,
  "Very active": 1.725, Athlete: 1.9,
};
export const GOALS = ["Lose body fat", "Maintain weight", "Gain muscle", "Improve overall health"];

export interface Assessment {
  bmi: number; bmiLabel: string; bmr: number; tdee: number;
  calorieTarget: number; proteinTarget: number; carbsTarget: number;
  fatTarget: number; fibreTarget: number; weeksToGoal: number | null;
}

/** Estimates only — Mifflin-St Jeor BMR, activity-multiplier TDEE,
 *  gentle deficit/surplus with a safe calorie floor. */
export function assess(p: Profile): Assessment {
  const heightM = p.heightCm / 100;
  const bmi = p.weightKg / (heightM * heightM);
  const bmiLabel = bmi < 18.5 ? "Underweight" : bmi < 25 ? "Healthy range" : bmi < 30 ? "Overweight" : "Obese range";
  const sexOffset = p.gender === "male" ? 5 : p.gender === "female" ? -161 : -78;
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + sexOffset;
  const tdee = bmr * (ACTIVITY_LEVELS[p.activityLevel] ?? 1.2);
  let target = tdee;
  if (p.goal === "Lose body fat") target = tdee - 400;
  if (p.goal === "Gain muscle") target = tdee + 250;
  const floor = p.gender === "female" ? 1200 : 1500;
  const calorieTarget = Math.round(Math.max(floor, target));
  const proteinTarget = Math.round(Math.max(1.6 * p.targetWeightKg, (calorieTarget * 0.25) / 4));
  const fatTarget = Math.round((calorieTarget * 0.28) / 9);
  const carbsTarget = Math.max(0, Math.round((calorieTarget - proteinTarget * 4 - fatTarget * 9) / 4));
  const diff = Math.abs(p.weightKg - p.targetWeightKg);
  const weeklyRate = p.goal === "Lose body fat" ? 0.4 : p.goal === "Gain muscle" ? 0.2 : 0;
  return {
    bmi, bmiLabel, bmr: Math.round(bmr), tdee: Math.round(tdee),
    calorieTarget, proteinTarget, carbsTarget, fatTarget,
    fibreTarget: Math.round((calorieTarget / 1000) * 14),
    weeksToGoal: weeklyRate > 0 && diff > 0 ? Math.ceil(diff / weeklyRate) : null,
  };
}

export const EXERCISE_TYPES: Record<string, number> = {
  Walking: 4, Running: 10, Cycling: 8, "Strength training": 6,
  "Home workout": 6, Stretching: 3, Other: 5,
}; // rough kcal per minute for an average adult — estimate only
