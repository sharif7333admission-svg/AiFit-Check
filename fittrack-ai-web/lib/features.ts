import { FOODS, type Food } from "./foods";
import type { Assessment } from "./health";
import type { AppState, Language, Profile } from "./types";
import { foodFlags, reportRange, toCsv, totalsFor } from "./calc.mjs";

export { foodFlags, reportRange, toCsv, totalsFor };

/* ---------------- i18n (extensible dictionary; key UI strings) ---------------- */
export const STRINGS = {
  en: {
    home: "Home", scanner: "Scanner", diary: "Diary", activity: "Activity",
    progress: "Progress", coach: "Coach", profile: "Profile",
    todaysCalories: "Today's calories", remaining: "remaining today",
    dailyHabits: "Daily habits", movementWater: "Movement & water",
    foodDiary: "Food diary", greeting: "Assalamu alaikum",
    demoMode: "Demo mode", supabaseMode: "Supabase mode",
  },
  bn: {
    home: "হোম", scanner: "স্ক্যানার", diary: "খাবারের ডায়েরি", activity: "কার্যকলাপ",
    progress: "অগ্রগতি", coach: "কোচ", profile: "প্রোফাইল",
    todaysCalories: "আজকের ক্যালোরি", remaining: "আজ বাকি আছে",
    dailyHabits: "দৈনিক অভ্যাস", movementWater: "হাঁটাচলা ও পানি",
    foodDiary: "খাবারের ডায়েরি", greeting: "আসসালামু আলাইকুম",
    demoMode: "ডেমো মোড", supabaseMode: "সুপাবেস মোড",
  },
} as const;
export const t = (lang: Language, key: keyof typeof STRINGS.en) =>
  STRINGS[lang]?.[key] ?? STRINGS.en[key];

export const allFoods = (s: AppState): Food[] => [
  ...FOODS,
  ...s.customFoods.map((c) => ({ ...c })),
];
export const findFood = (s: AppState, name: string) =>
  allFoods(s).find((f) => f.name === name);

/** Lower-calorie / healthier alternative for a flagged food, if known. */
const ALTERNATIVES: Record<string, string> = {
  "Paratha": "Ruti / chapati", "Puri": "Ruti / chapati", "Singara": "Roasted chickpeas",
  "Samosa": "Roasted chickpeas", "Beef bhuna": "Chicken curry", "Beef curry": "Grilled chicken breast",
  "Sweet tea (cha with sugar)": "Unsweetened tea", "Soft drink (cola)": "Coconut water",
  "Sweet yogurt (mishti doi)": "Tok doi (plain yogurt)", "Begun bhaja (fried eggplant)": "Mixed vegetables (sabzi)",
  "Fried egg": "Boiled egg", "Biryani (chicken)": "Khichuri", "Ilish (hilsa) fry": "Rui fish curry",
};
export function alternativeFor(food: Food): Food | null {
  const name = ALTERNATIVES[food.name];
  return name ? FOODS.find((f) => f.name === name) ?? null : null;
}
export const flagLabel = (f: string) =>
  ({ "high-oil": "⚠ likely high-oil", "high-sugar": "⚠ likely high-sugar",
     "high-protein": "high-protein", "high-fibre": "high-fibre" } as Record<string, string>)[f] ?? f;

/* ---------------- meal plan / grocery / workout / recipes ---------------- */
export interface PlanMeal { meal: string; items: { food: string; grams: number }[]; note: string }
const avoids = (p: Profile, name: string) => {
  const text = `${p.allergies} ${p.dietaryPreferences}`.toLowerCase();
  if (/prawn|chingri|shrimp/.test(text) && /chingri|prawn/i.test(name)) return true;
  if (/no beef|avoid beef/.test(text) && /beef/i.test(name)) return true;
  if (/vegetarian|no meat|no fish/.test(text) && /chicken|beef|fish|rui|ilish|pabda|chingri|tuna/i.test(name)) return true;
  if (/lactose|no milk|no dairy/.test(text) && /milk|doi|paneer/i.test(name)) return true;
  if (/egg/.test(text) && /egg/i.test(name)) return true;
  return false;
};
/** Full-day Bangladeshi meal plan scaled to the calorie target. Rule-based. */
export function mealPlan(p: Profile, a: Assessment): PlanMeal[] {
  const scale = a.calorieTarget / 2000;
  const g = (n: number) => Math.max(30, Math.round((n * scale) / 10) * 10);
  const proteinLunch = avoids(p, "Rui fish curry") ? "Masoor dal (cooked)" : "Rui fish curry";
  const proteinDinner = avoids(p, "Grilled chicken breast") ? "Chola / chickpeas (cooked)" : "Grilled chicken breast";
  const breakfastProtein = avoids(p, "Boiled egg") ? "Tok doi (plain yogurt)" : "Boiled egg";
  return [
    { meal: "Breakfast", note: "Protein first keeps you full till lunch.",
      items: [{ food: "Ruti / chapati", grams: g(80) }, { food: breakfastProtein, grams: g(100) },
              { food: "Unsweetened tea", grams: 150 }] },
    { meal: "Morning snack", note: "Seasonal fruit instead of fried snacks.",
      items: [{ food: "Guava (peyara)", grams: g(120) }] },
    { meal: "Lunch", note: "Half plate vegetables/shak, quarter protein, quarter rice.",
      items: [{ food: "Cooked white rice", grams: g(170) }, { food: proteinLunch, grams: g(120) },
              { food: "Masoor dal (cooked)", grams: g(130) }, { food: "Mixed vegetables (sabzi)", grams: g(150) }] },
    { meal: "Afternoon snack", note: "Light, high-protein, no added sugar.",
      items: [{ food: avoids(p, "Tok doi (plain yogurt)") ? "Roasted chickpeas" : "Tok doi (plain yogurt)", grams: g(120) }] },
    { meal: "Dinner", note: "Lighter carbs at night, generous vegetables.",
      items: [{ food: proteinDinner, grams: g(130) }, { food: "Palong shak (spinach)", grams: g(150) },
              { food: "Ruti / chapati", grams: g(60) }] },
  ];
}
export function planTotals(plan: PlanMeal[]) {
  let kcal = 0, protein = 0;
  for (const m of plan) for (const i of m.items) {
    const f = FOODS.find((x) => x.name === i.food);
    if (f) { kcal += (f.calories * i.grams) / 100; protein += (f.protein * i.grams) / 100; }
  }
  return { kcal: Math.round(kcal), protein: Math.round(protein) };
}
export function groceryList(plan: PlanMeal[]): string[] {
  const map: Record<string, string> = {
    "Ruti / chapati": "Whole-wheat flour (atta)", "Boiled egg": "Eggs",
    "Cooked white rice": "Rice", "Rui fish curry": "Rui fish, onion, turmeric, mustard oil (small amount)",
    "Masoor dal (cooked)": "Masoor dal", "Mixed vegetables (sabzi)": "Seasonal mixed vegetables",
    "Guava (peyara)": "Guava / seasonal fruit", "Tok doi (plain yogurt)": "Plain yogurt (tok doi)",
    "Grilled chicken breast": "Chicken breast", "Palong shak (spinach)": "Palong shak (spinach)",
    "Unsweetened tea": "Tea leaves", "Chola / chickpeas (cooked)": "Chickpeas (chola)",
    "Roasted chickpeas": "Chickpeas for roasting",
  };
  return [...new Set(plan.flatMap((m) => m.items.map((i) => map[i.food] ?? i.food)))];
}
export function workoutPlan(p: Profile): { day: string; plan: string }[] {
  const gentle = p.activityLevel === "Sedentary" || p.activityLevel === "Lightly active";
  return [
    { day: "Mon", plan: gentle ? "30 min brisk walk + 10 min stretching" : "40 min walk/run intervals + core" },
    { day: "Tue", plan: "Home strength: squats, wall push-ups, glute bridges — 3 rounds" },
    { day: "Wed", plan: "30–45 min walk (aim for your step goal)" },
    { day: "Thu", plan: "Home strength: lunges, chair dips, plank — 3 rounds" },
    { day: "Fri", plan: "Light walk + mobility/stretching (active recovery)" },
    { day: "Sat", plan: gentle ? "45 min walk with family/friends" : "Cycling or longer run, easy pace" },
    { day: "Sun", plan: "Rest day — sleep well, plan the week's meals" },
  ];
}
export const RECIPES = [
  { name: "Light rui fish curry", kcal: "≈180 kcal/100g", steps: "Marinate rui with turmeric & salt. Lightly sear in 1 tsp mustard oil, simmer with onion-tomato gravy and green chilli. Serve with measured rice and sabzi." },
  { name: "Masoor dal, low-oil tarka", kcal: "≈110 kcal/100g", steps: "Boil dal with turmeric. Tarka: 1 tsp oil, garlic, dried chilli, panch phoron. Finish with coriander and lemon." },
  { name: "Vegetable khichuri", kcal: "≈140 kcal/100g", steps: "Rice:dal 2:1 with carrots, beans, peas and cauliflower. Minimal oil, whole spices. Pair with salad and tok doi." },
  { name: "Grilled chicken, desi marinade", kcal: "≈165 kcal/100g", steps: "Marinate in tok doi, ginger-garlic, chilli and garam masala. Grill/air-fry until cooked through. Rest 5 minutes." },
];

/* ---------------- coach Q&A (keyword-based, no diagnosis) ---------------- */
export function coachAnswer(qRaw: string, ctx: { remaining: number; proteinLeft: number; target: number; allergies: string }): string {
  const q = qRaw.toLowerCase();
  const base = `You have about ${Math.round(Math.max(0, ctx.remaining))} kcal and ${Math.round(ctx.proteinLeft)}g protein left today (target ${ctx.target} kcal). `;
  if (/diagnos|diabetes|blood pressure|medicine|disease|pain|doctor/.test(q))
    return "I can't diagnose or treat medical conditions. Please talk to a doctor or registered dietitian — I can still help with general food, activity and habit tracking.";
  if (/dinner|night/.test(q)) return base + "For dinner keep carbs lighter: grilled chicken or fish curry, a big portion of shak/sabzi, and 1–2 ruti or a small rice portion.";
  if (/breakfast|morning/.test(q)) return base + "Try 2 ruti + boiled egg + unsweetened tea, or oats with tok doi and banana. Protein at breakfast reduces mid-morning snacking.";
  if (/lunch|rice/.test(q)) return base + "Use the plate method: half vegetables/shak, quarter fish/chicken/dal, quarter rice (about 1 fist, ~150g cooked). Measure rice for a week to learn your portion.";
  if (/snack|hungry/.test(q)) return base + "Good snacks: tok doi, guava, roasted chickpeas, a boiled egg, or cucumber salad with unsweetened tea. Avoid singara/samosa most days — small but very oily.";
  if (/protein/.test(q)) return base + "Best Bangladeshi protein sources: fish, chicken breast, eggs, dal, chola, tok doi and paneer. Spread protein across meals rather than one big dinner.";
  if (/walk|step|exercise|workout|gym/.test(q)) return "Aim for your daily step goal first — a 15-minute walk after meals adds up fast. Add 2–3 short home strength sessions a week; see the weekly workout plan below. One missed day won't ruin progress.";
  if (/water|hydrat/.test(q)) return "Keep a bottle visible and drink a glass before meals. Your target is adjustable in Profile — more on hot/active days, and follow medical advice if you have kidney/heart conditions.";
  if (/sleep/.test(q)) return "Aim for a consistent bed/wake time and 7–9 hours. Poor sleep increases hunger the next day, so sleep is part of weight management.";
  if (/weight|lose|fat|plateau/.test(q)) return base + "Sustainable loss is roughly 0.3–0.5 kg/week. Judge by the 7-day average and waist, not daily swings. If the trend is flat for 3+ weeks, trim ~150 kcal (often oil/sugar) or add 2,000 steps.";
  if (/calorie|tdee|bmr/.test(q)) return `Your target (${ctx.target} kcal) comes from estimated BMR (Mifflin-St Jeor) × activity level, with a gentle adjustment for your goal and a safe floor. It is an estimate — adjust by your actual 2–3 week weight trend.`;
  if (/oil|sugar|cha|tea|drink/.test(q)) return "Oil is ~120 kcal per tablespoon and sweet cha ~65 kcal a cup — the two easiest places to save calories without eating less food. Measure oil for a week; switch to unsweetened tea gradually.";
  return base + "I can help with breakfast/lunch/dinner ideas, protein, snacks, walking/exercise, water, sleep, portions and plateaus. Try asking: “What should I eat for dinner?”" + (ctx.allergies ? ` I'll keep in mind your restrictions: ${ctx.allergies}.` : "");
}

export function datesBack(n: number, end = new Date()): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(end); d.setDate(d.getDate() - (n - 1 - i));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
}
export function download(filename: string, content: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
