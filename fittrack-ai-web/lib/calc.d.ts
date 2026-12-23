import type { Profile } from "./types";
export const ACTIVITY_LEVELS: Record<string, number>;
export const GOALS: string[];
export interface Assessment { bmi:number; bmiLabel:string; bmr:number; tdee:number; calorieTarget:number; proteinTarget:number; carbsTarget:number; fatTarget:number; fibreTarget:number; weeksToGoal:number|null }
export function bmi(weightKg:number, heightCm:number): number;
export function bmiLabel(v:number): string;
export function bmr(p:Profile): number;
export function assess(p:Profile): Assessment;
export function nutritionFor(food:{calories:number;protein:number;carbs:number;fat:number;fibre:number}, grams:number): {calories:number;protein:number;carbs:number;fat:number;fibre:number};
export function totalsFor(entries:unknown[], date:string): {calories:number;protein:number;carbs:number;fat:number;fibre:number};
export function foodFlags(food:{name:string;category:string;fat:number;carbs:number;protein:number;fibre:number}): string[];
export function sleepHours(bedtime:string, wakeTime:string): number;
export function reportRange(state:unknown, dates:string[]): Record<string, number>;
export function toCsv(rows:unknown[][]): string;
