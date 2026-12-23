// Pure health/nutrition maths — no React/Next imports, unit-tested with node:test.
// All outputs are ESTIMATES (Mifflin-St Jeor BMR, activity-multiplier TDEE).
export const ACTIVITY_LEVELS = {
  Sedentary: 1.2, "Lightly active": 1.375, "Moderately active": 1.55,
  "Very active": 1.725, Athlete: 1.9,
};
export const GOALS = ["Lose body fat", "Maintain weight", "Gain muscle", "Improve overall health"];

export function bmi(weightKg, heightCm) {
  const m = heightCm / 100;
  return m > 0 ? weightKg / (m * m) : 0;
}
export function bmiLabel(v) {
  return v < 18.5 ? "Underweight" : v < 25 ? "Healthy range" : v < 30 ? "Overweight" : "Obese range";
}
export function bmr(p) {
  const sexOffset = p.gender === "male" ? 5 : p.gender === "female" ? -161 : -78;
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + sexOffset;
}
export function assess(p) {
  const b = bmi(p.weightKg, p.heightCm);
  const base = bmr(p);
  const tdee = base * (ACTIVITY_LEVELS[p.activityLevel] ?? 1.2);
  let target = tdee;
  if (p.goal === "Lose body fat") target = tdee - 400; // gentle deficit, never crash dieting
  if (p.goal === "Gain muscle") target = tdee + 250;
  const floor = p.gender === "female" ? 1200 : 1500; // safe calorie floor
  const calorieTarget = Math.round(Math.max(floor, target));
  const proteinTarget = Math.round(Math.max(1.6 * p.targetWeightKg, (calorieTarget * 0.25) / 4));
  const fatTarget = Math.round((calorieTarget * 0.28) / 9);
  const carbsTarget = Math.max(0, Math.round((calorieTarget - proteinTarget * 4 - fatTarget * 9) / 4));
  const diff = Math.abs(p.weightKg - p.targetWeightKg);
  const weeklyRate = p.goal === "Lose body fat" ? 0.4 : p.goal === "Gain muscle" ? 0.2 : 0;
  return {
    bmi: b, bmiLabel: bmiLabel(b), bmr: Math.round(base), tdee: Math.round(tdee),
    calorieTarget, proteinTarget, carbsTarget, fatTarget,
    fibreTarget: Math.round((calorieTarget / 1000) * 14),
    weeksToGoal: weeklyRate > 0 && diff > 0 ? Math.ceil(diff / weeklyRate) : null,
  };
}
/** Scale per-100g nutrition to a portion. */
export function nutritionFor(food, grams) {
  const k = grams / 100;
  return {
    calories: Math.round(food.calories * k),
    protein: +(food.protein * k).toFixed(1),
    carbs: +(food.carbs * k).toFixed(1),
    fat: +(food.fat * k).toFixed(1),
    fibre: +(food.fibre * k).toFixed(1),
  };
}
export function totalsFor(entries, date) {
  const t = { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 };
  for (const e of entries) if (e.date === date) {
    t.calories += e.calories; t.protein += e.protein; t.carbs += e.carbs;
    t.fat += e.fat; t.fibre += e.fibre;
  }
  return t;
}
const OILY = /paratha|singara|samosa|puri|bhuna|biryani|fried|pakora|beguni|aloo chop|burger|pizza/i;
const SWEET = /mishti|sweet|soft drink|cola|juice|cha \(with|sugar|jalebi|payesh|firni|ice cream|cake|biscuit/i;
/** Heuristic flags from per-100g values + known preparation styles. Estimates. */
export function foodFlags(food) {
  const flags = [];
  if (food.fat >= 14 || OILY.test(food.name)) flags.push("high-oil");
  if (SWEET.test(food.name) || (food.category === "Drinks" && food.carbs >= 8)) flags.push("high-sugar");
  if (food.protein >= 15) flags.push("high-protein");
  if (food.fibre >= 4) flags.push("high-fibre");
  return flags;
}
export function sleepHours(bedtime, wakeTime) {
  const [bh, bm] = String(bedtime).split(":").map(Number);
  const [wh, wm] = String(wakeTime).split(":").map(Number);
  let mins = wh * 60 + wm - (bh * 60 + bm);
  if (mins <= 0) mins += 1440;
  return mins / 60;
}
/** Aggregate a date range for daily/weekly/monthly reports. */
export function reportRange(state, dates) {
  const logged = dates.filter((d) => state.entries.some((e) => e.date === d));
  const sum = (fn) => dates.reduce((s, d) => s + fn(d), 0);
  const avgLogged = (key) => logged.length
    ? logged.reduce((s, d) => s + totalsFor(state.entries, d)[key], 0) / logged.length : 0;
  return {
    days: dates.length, loggedDays: logged.length,
    avgCalories: Math.round(avgLogged("calories")),
    avgProtein: Math.round(avgLogged("protein")),
    avgCarbs: Math.round(avgLogged("carbs")),
    avgFat: Math.round(avgLogged("fat")),
    avgFibre: Math.round(avgLogged("fibre")),
    avgSteps: Math.round(sum((d) => state.days[d]?.steps ?? 0) / Math.max(1, dates.length)),
    avgWaterMl: Math.round(sum((d) => state.days[d]?.waterMl ?? 0) / Math.max(1, dates.length)),
    exerciseMinutes: state.exercises.filter((e) => dates.includes(e.date))
      .reduce((s, e) => s + e.minutes, 0),
    exerciseSessions: state.exercises.filter((e) => dates.includes(e.date)).length,
    habitPct: Math.round((sum((d) => state.completions[d]?.length ?? 0)
      / Math.max(1, dates.length * Math.max(1, state.habits.length))) * 100),
    avgSleepHours: state.sleeps.filter((x) => dates.includes(x.date)).length
      ? +(state.sleeps.filter((x) => dates.includes(x.date))
        .reduce((s, x) => s + sleepHours(x.bedtime, x.wakeTime), 0)
        / state.sleeps.filter((x) => dates.includes(x.date)).length).toFixed(1) : 0,
  };
}
export function toCsv(rows) {
  const esc = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(esc).join(",")).join("\n") + "\n";
}
