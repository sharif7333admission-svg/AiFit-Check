import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppState, FoodEntry, Meal, Profile } from "./types";
import { DEFAULT_HABITS, EMPTY_STATE, uid } from "./types";

/**
 * Supabase sync (v1): whole-state pull on login, debounced whole-state push
 * on change (replace rows for this user). Simple and correct for a personal
 * health app; row-level security in the schema guarantees per-user isolation.
 * Entities synced: profile, food diary, measurements, daily steps/walking,
 * exercise, water, sleep, habits + completions.
 */

const num = (v: unknown) => (v == null ? 0 : Number(v));

export async function pullState(sb: SupabaseClient, userId: string): Promise<AppState> {
  const [profileRes, healthRes, mealsRes, measRes, actRes, exRes, waterRes, sleepRes, habitsRes, compRes] =
    await Promise.all([
      sb.from("profiles").select("*").eq("id", userId).maybeSingle(),
      sb.from("health_profiles").select("*").eq("user_id", userId).maybeSingle(),
      sb.from("meal_records")
        .select("meal_date, meal_category, source, meal_food_items(custom_name, quantity_grams, calories, protein_g, carbs_g, fat_g, fibre_g, food_items(name))")
        .eq("user_id", userId),
      sb.from("health_measurements").select("*").eq("user_id", userId).order("measured_on"),
      sb.from("daily_activity").select("*").eq("user_id", userId),
      sb.from("exercise_records").select("*").eq("user_id", userId),
      sb.from("water_intake").select("*").eq("user_id", userId),
      sb.from("sleep_records").select("*").eq("user_id", userId),
      sb.from("daily_habits").select("*").eq("user_id", userId).order("sort_order"),
      sb.from("habit_completions").select("*").eq("user_id", userId),
    ]);

  const state: AppState = { ...EMPTY_STATE, habits: DEFAULT_HABITS };
  const h = healthRes.data;
  if (h) {
    state.profile = {
      name: profileRes.data?.display_name ?? "",
      age: h.age, gender: h.gender, heightCm: num(h.height_cm),
      weightKg: num(h.current_weight_kg), targetWeightKg: num(h.target_weight_kg),
      waistCm: h.waist_cm == null ? null : num(h.waist_cm),
      activityLevel: h.activity_level, goal: h.fitness_goal,
      dietaryPreferences: (h.dietary_preferences ?? []).join(", "),
      allergies: (h.allergies ?? []).join(", "),
      waterTargetMl: h.water_target_ml, stepGoal: h.step_goal,
    };
  }
  state.entries = (mealsRes.data ?? []).flatMap((m: any) =>
    (m.meal_food_items ?? []).map((i: any): FoodEntry => ({
      id: uid(), date: m.meal_date, meal: m.meal_category as Meal,
      foodName: i.food_items?.name ?? i.custom_name ?? "Food",
      grams: num(i.quantity_grams), calories: num(i.calories),
      protein: num(i.protein_g), carbs: num(i.carbs_g),
      fat: num(i.fat_g), fibre: num(i.fibre_g),
      source: m.source === "scanner" ? "scanner" : "manual",
    })),
  );
  state.measurements = (measRes.data ?? []).map((m: any) => ({
    id: uid(), date: m.measured_on, weightKg: num(m.weight_kg),
    waistCm: m.waist_cm == null ? null : num(m.waist_cm),
  }));
  for (const a of actRes.data ?? []) {
    state.days[a.activity_date] = {
      date: a.activity_date, steps: a.steps,
      walkingMinutes: a.walking_minutes, waterMl: 0,
    };
  }
  for (const w of waterRes.data ?? []) {
    const d = state.days[w.intake_date] ??
      { date: w.intake_date, steps: 0, walkingMinutes: 0, waterMl: 0 };
    d.waterMl += w.amount_ml;
    state.days[w.intake_date] = d;
  }
  state.exercises = (exRes.data ?? []).map((e: any) => ({
    id: uid(), date: e.exercise_date, type: e.exercise_type,
    minutes: e.duration_minutes, calories: num(e.estimated_calories),
  }));
  state.sleeps = (sleepRes.data ?? []).map((s: any) => ({
    id: uid(), date: s.sleep_date,
    bedtime: String(s.bedtime).slice(11, 16), wakeTime: String(s.wake_time).slice(11, 16),
    quality: s.quality ?? 3,
  }));
  if ((habitsRes.data ?? []).length > 0) {
    state.habits = (habitsRes.data ?? []).map((x: any) => ({ id: x.id, name: x.name }));
    const valid = new Set(state.habits.map((x) => x.id));
    for (const c of compRes.data ?? []) {
      if (!valid.has(c.habit_id)) continue;
      (state.completions[c.completed_on] ??= []).push(c.habit_id);
    }
  }
  return state;
}

export async function pushState(sb: SupabaseClient, userId: string, s: AppState): Promise<void> {
  const p: Profile | null = s.profile;
  if (p) {
    await sb.from("profiles").upsert({ id: userId, display_name: p.name });
    await sb.from("health_profiles").upsert({
      user_id: userId, age: p.age, gender: p.gender, height_cm: p.heightCm,
      current_weight_kg: p.weightKg, target_weight_kg: p.targetWeightKg,
      waist_cm: p.waistCm, activity_level: p.activityLevel, fitness_goal: p.goal,
      dietary_preferences: p.dietaryPreferences.split(",").map((x) => x.trim()).filter(Boolean),
      allergies: p.allergies.split(",").map((x) => x.trim()).filter(Boolean),
      water_target_ml: p.waterTargetMl, step_goal: p.stepGoal,
    });
  }

  // Diary: one meal_record per entry (simple, lossless).
  const { data: foodRows } = await sb.from("food_items").select("id, name");
  const foodIdByName = new Map((foodRows ?? []).map((f: any) => [f.name, f.id]));
  await sb.from("meal_records").delete().eq("user_id", userId);
  for (const e of s.entries) {
    const { data: meal } = await sb.from("meal_records").insert({
      user_id: userId, meal_date: e.date, meal_category: e.meal, source: e.source,
    }).select("id").single();
    if (meal) {
      await sb.from("meal_food_items").insert({
        meal_record_id: meal.id,
        food_item_id: foodIdByName.get(e.foodName) ?? null,
        custom_name: foodIdByName.has(e.foodName) ? null : e.foodName,
        quantity_grams: e.grams, calories: e.calories, protein_g: e.protein,
        carbs_g: e.carbs, fat_g: e.fat, fibre_g: e.fibre,
      });
    }
  }

  await sb.from("health_measurements").delete().eq("user_id", userId);
  if (s.measurements.length) {
    const byDate = new Map(s.measurements.map((m) => [m.date, m]));
    await sb.from("health_measurements").insert([...byDate.values()].map((m) => ({
      user_id: userId, measured_on: m.date, weight_kg: m.weightKg, waist_cm: m.waistCm,
    })));
  }

  const days = Object.values(s.days);
  if (days.length) {
    await sb.from("daily_activity").upsert(days.map((d) => ({
      user_id: userId, activity_date: d.date, steps: d.steps,
      walking_minutes: d.walkingMinutes,
      distance_km: Math.round(d.steps * 0.00075 * 100) / 100,
      active_minutes: d.walkingMinutes,
    })), { onConflict: "user_id,activity_date" });
  }
  await sb.from("water_intake").delete().eq("user_id", userId);
  const waterRows = days.filter((d) => d.waterMl > 0)
    .map((d) => ({ user_id: userId, intake_date: d.date, amount_ml: d.waterMl }));
  if (waterRows.length) await sb.from("water_intake").insert(waterRows);

  await sb.from("exercise_records").delete().eq("user_id", userId);
  if (s.exercises.length) {
    await sb.from("exercise_records").insert(s.exercises.map((e) => ({
      user_id: userId, exercise_date: e.date, exercise_type: e.type,
      duration_minutes: e.minutes, estimated_calories: e.calories,
    })));
  }

  await sb.from("sleep_records").delete().eq("user_id", userId);
  if (s.sleeps.length) {
    const byDate = new Map(s.sleeps.map((x) => [x.date, x]));
    await sb.from("sleep_records").insert([...byDate.values()].map((x) => {
      const bed = new Date(`${x.date}T${x.bedtime}:00`);
      let wake = new Date(`${x.date}T${x.wakeTime}:00`);
      if (wake <= bed) wake = new Date(wake.getTime() + 86400000);
      return {
        user_id: userId, sleep_date: x.date,
        bedtime: bed.toISOString(), wake_time: wake.toISOString(),
        duration_minutes: Math.round((wake.getTime() - bed.getTime()) / 60000),
        quality: x.quality,
      };
    }));
  }

  await sb.from("daily_habits").delete().eq("user_id", userId);
  if (s.habits.length) {
    const { data: inserted } = await sb.from("daily_habits").insert(
      s.habits.map((h, i) => ({ user_id: userId, name: h.name, sort_order: i })),
    ).select("id, name");
    const idByName = new Map((inserted ?? []).map((x: any) => [x.name, x.id]));
    const nameByLocalId = new Map(s.habits.map((h) => [h.id, h.name]));
    const comps: any[] = [];
    for (const [date, ids] of Object.entries(s.completions)) {
      for (const localId of ids) {
        const remoteId = idByName.get(nameByLocalId.get(localId) ?? "");
        if (remoteId) comps.push({ habit_id: remoteId, user_id: userId, completed_on: date });
      }
    }
    if (comps.length) await sb.from("habit_completions").insert(comps);
  }
}
