"use client";
import React, { useMemo, useRef, useState } from "react";
import { FOODS, type Food } from "@/lib/foods";
import { ACTIVITY_LEVELS, EXERCISE_TYPES, GOALS, assess } from "@/lib/health";
import { sampleState } from "@/lib/sample";
import { useStore } from "@/lib/store";
import { getSupabase } from "@/lib/supabase";
import type { AppState, FoodEntry, Meal, Profile } from "@/lib/types";
import { EMPTY_STATE, MEALS, today, uid } from "@/lib/types";

type View = "home" | "scanner" | "diary" | "activity" | "progress" | "coach" | "profile";
const NAV: { id: View; label: string; icon: string }[] = [
  { id: "home", label: "Home", icon: "⌂" },
  { id: "scanner", label: "Scanner", icon: "◎" },
  { id: "diary", label: "Diary", icon: "☰" },
  { id: "activity", label: "Activity", icon: "↟" },
  { id: "progress", label: "Progress", icon: "↗" },
  { id: "coach", label: "Coach", icon: "✦" },
  { id: "profile", label: "Profile", icon: "◉" },
];
const r0 = (n: number) => Math.round(n).toLocaleString();
const r1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString();

function totals(entries: FoodEntry[], date: string) {
  const t = { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 };
  for (const e of entries) if (e.date === date) {
    t.calories += e.calories; t.protein += e.protein; t.carbs += e.carbs;
    t.fat += e.fat; t.fibre += e.fibre;
  }
  return t;
}
function makeEntry(meal: Meal, food: Food, grams: number, source: "manual" | "scanner", date = today()): FoodEntry {
  const k = grams / 100;
  return {
    id: uid(), date, meal, foodName: food.name, grams, source,
    calories: Math.round(food.calories * k), protein: +(food.protein * k).toFixed(1),
    carbs: +(food.carbs * k).toFixed(1), fat: +(food.fat * k).toFixed(1),
    fibre: +(food.fibre * k).toFixed(1),
  };
}
function Bar({ value, target, label, unit }: { value: number; target: number; label: string; unit: string }) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  const cls = value > target * 1.1 ? "bar red" : value > target ? "bar amber" : "bar";
  return (
    <div style={{ marginBottom: ".7rem" }}>
      <div className="spread"><strong>{label}</strong>
        <span className="muted">{r1(value)} / {r0(target)} {unit}</span></div>
      <div className={cls} role="progressbar" aria-valuenow={Math.round(pct)} aria-label={label}>
        <div style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function Page() {
  const { state, ready, mode, syncStatus } = useStore();
  const [view, setView] = useState<View>("home");
  if (!ready) return <main className="wrap"><p>Loading FitTrack AI…</p></main>;
  return (
    <>
      <header className="topbar">
        <div className="topbar-in">
          <div className="logo">FitTrack <span>AI</span></div>
          <nav className="topnav" aria-label="Main">
            {NAV.map((n) => (
              <button key={n.id} className={view === n.id ? "active" : ""}
                onClick={() => setView(n.id)}>{n.label}</button>
            ))}
          </nav>
          <span className="mode-pill" title={syncStatus}>
            {mode === "demo" ? "Demo mode" : "Supabase mode"}
          </span>
        </div>
      </header>
      <main className="wrap">
        {!state.profile ? (
          <Landing />
        ) : view === "home" ? <Dashboard go={setView} />
        : view === "diary" ? <Diary />
        : view === "scanner" ? <Scanner go={setView} />
        : view === "activity" ? <Activity />
        : view === "progress" ? <Progress />
        : view === "coach" ? <Coach />
        : <ProfilePage />}
      </main>
      <nav className="bottomnav" aria-label="Main">
        {NAV.map((n) => (
          <button key={n.id} className={view === n.id ? "active" : ""}
            onClick={() => setView(n.id)} aria-label={n.label}>
            <span className="ic" aria-hidden>{n.icon}</span>{n.label}
          </button>
        ))}
      </nav>
    </>
  );
}

function AuthBox() {
  const { mode, userEmail, signIn, signUp, signOut, syncStatus } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (mode === "demo") {
    return (
      <div className="notice">
        <strong>Demo mode — data saved in this browser.</strong> No account needed.
        Connect Supabase (see README) to enable sign-in and sync across devices.
      </div>
    );
  }
  if (userEmail) {
    return (
      <div className="card spread">
        <span>Signed in as <strong>{userEmail}</strong><br />
          <span className="muted">{syncStatus}</span></span>
        <button className="btn secondary small" onClick={() => signOut()}>Sign out</button>
      </div>
    );
  }
  const act = async (fn: typeof signIn) => {
    setBusy(true); setMsg(await fn(email, password)); setBusy(false);
  };
  return (
    <div className="card">
      <h2>Sign in to sync</h2>
      <p className="muted">Your health data is private to your account (row-level security).</p>
      <div className="form-grid">
        <div><label htmlFor="email">Email</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label htmlFor="password">Password</label>
          <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
      </div>
      {msg && <p className="muted" role="status">{msg}</p>}
      <div className="row" style={{ marginTop: ".7rem" }}>
        <button className="btn" disabled={busy || !email || !password} onClick={() => act(signIn)}>Sign in</button>
        <button className="btn secondary" disabled={busy || !email || !password} onClick={() => act(signUp)}>Create account</button>
      </div>
    </div>
  );
}

function Landing() {
  const { replaceState } = useStore();
  return (
    <>
      <section className="hero">
        <h1>Track your food.<br />Understand your body.</h1>
        <p>FitTrack AI helps you manage calories, weight, activity, water, sleep
          and habits — built around Bangladeshi food, from rui fish curry and dal
          to khichuri and tok doi.</p>
        <div>
          <span className="chip">49 Bangladeshi foods</span>
          <span className="chip">Photo food scanner</span>
          <span className="chip">Weight &amp; waist trends</span>
          <span className="chip">Daily coach tips</span>
        </div>
      </section>
      <AuthBox />
      <div className="card">
        <h2>Set up your health profile</h2>
        <p className="muted">We estimate your BMI, BMR, daily energy needs and a safe
          calorie target. Estimates only — not medical advice.</p>
        <ProfileForm />
        <hr style={{ border: 0, borderTop: "1px solid var(--line)", margin: "1rem 0" }} />
        <div className="spread">
          <span className="muted">Just want to look around first?</span>
          <button className="btn ghost" onClick={() => replaceState(sampleState())}>
            Load sample data
          </button>
        </div>
      </div>
    </>
  );
}

function ProfileForm() {
  const { state, setState } = useStore();
  const p = state.profile;
  const [f, setF] = useState({
    name: p?.name ?? "", age: p?.age ?? 30, gender: p?.gender ?? "male",
    heightCm: p?.heightCm ?? 170, weightKg: p?.weightKg ?? 75,
    targetWeightKg: p?.targetWeightKg ?? 70, waistCm: p?.waistCm ?? "",
    activityLevel: p?.activityLevel ?? "Lightly active",
    goal: p?.goal ?? "Lose body fat",
    dietaryPreferences: p?.dietaryPreferences ?? "", allergies: p?.allergies ?? "",
    waterTargetMl: p?.waterTargetMl ?? 2500, stepGoal: p?.stepGoal ?? 8000,
  });
  const set = (k: string, v: string | number) => setF((s) => ({ ...s, [k]: v }));
  const profile: Profile = {
    name: f.name || "Friend", age: Number(f.age), gender: f.gender as Profile["gender"],
    heightCm: Number(f.heightCm), weightKg: Number(f.weightKg),
    targetWeightKg: Number(f.targetWeightKg),
    waistCm: f.waistCm === "" ? null : Number(f.waistCm),
    activityLevel: f.activityLevel, goal: f.goal,
    dietaryPreferences: f.dietaryPreferences, allergies: f.allergies,
    waterTargetMl: Number(f.waterTargetMl), stepGoal: Number(f.stepGoal),
  };
  const a = assess(profile);
  const num = (label: string, k: keyof typeof f, step = "1") => (
    <div><label htmlFor={`pf-${k}`}>{label}</label>
      <input id={`pf-${k}`} type="number" step={step} value={f[k] as number}
        onChange={(e) => set(k, e.target.value)} /></div>
  );
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      setState((s) => ({
        ...s, profile,
        measurements: s.measurements.length ? s.measurements
          : [{ id: uid(), date: today(), weightKg: profile.weightKg, waistCm: profile.waistCm }],
      }));
    }}>
      <div className="form-grid">
        <div><label htmlFor="pf-name">Your name</label>
          <input id="pf-name" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Shariful" /></div>
        {num("Age (years)", "age")}
        <div><label htmlFor="pf-gender">Gender</label>
          <select id="pf-gender" value={f.gender} onChange={(e) => set("gender", e.target.value)}>
            <option value="male">Male</option><option value="female">Female</option>
            <option value="other">Other</option>
          </select></div>
        {num("Height (cm)", "heightCm")}
        {num("Current weight (kg)", "weightKg", "0.1")}
        {num("Target weight (kg)", "targetWeightKg", "0.1")}
        {num("Waist (cm, optional)", "waistCm", "0.1")}
        <div><label htmlFor="pf-activity">Activity level</label>
          <select id="pf-activity" value={f.activityLevel} onChange={(e) => set("activityLevel", e.target.value)}>
            {Object.keys(ACTIVITY_LEVELS).map((x) => <option key={x}>{x}</option>)}
          </select></div>
        <div><label htmlFor="pf-goal">Goal</label>
          <select id="pf-goal" value={f.goal} onChange={(e) => set("goal", e.target.value)}>
            {GOALS.map((x) => <option key={x}>{x}</option>)}
          </select></div>
        <div><label htmlFor="pf-diet">Dietary preferences</label>
          <input id="pf-diet" value={f.dietaryPreferences} onChange={(e) => set("dietaryPreferences", e.target.value)} placeholder="e.g. less spicy, no beef" /></div>
        <div><label htmlFor="pf-allergies">Allergies / restrictions</label>
          <input id="pf-allergies" value={f.allergies} onChange={(e) => set("allergies", e.target.value)} placeholder="e.g. prawn, lactose" /></div>
        {num("Daily water target (ml)", "waterTargetMl", "100")}
        {num("Daily step goal", "stepGoal", "500")}
      </div>
      <div className="grid grid3" style={{ margin: "1rem 0" }}>
        <div className="stat"><div className="v">{r1(a.bmi)}</div><div className="l">BMI · {a.bmiLabel}</div></div>
        <div className="stat"><div className="v">{r0(a.tdee)}</div><div className="l">Est. TDEE (kcal/day)</div></div>
        <div className="stat"><div className="v">{r0(a.calorieTarget)}</div><div className="l">Calorie target (kcal)</div></div>
      </div>
      <p className="muted">
        Estimated BMR {r0(a.bmr)} kcal · Protein {a.proteinTarget}g · Carbs {a.carbsTarget}g ·
        Fat {a.fatTarget}g · Fibre {a.fibreTarget}g
        {a.weeksToGoal ? ` · At a gentle pace, your goal is roughly ${a.weeksToGoal} weeks away.` : ""}
        {" "}All values are estimates.
      </p>
      <button className="btn" type="submit">{p ? "Save profile" : "Start tracking"}</button>
    </form>
  );
}

const TIPS = [
  "Fill half your plate with vegetables or shak, a quarter with protein, a quarter with rice.",
  "A bowl of masoor dal adds protein and fibre that keeps you full longer.",
  "Swap one sweet cha for unsweetened tea and save roughly 60-70 kcal.",
  "A 15-minute walk after lunch helps digestion and your step goal.",
  "Tok doi or a boiled egg makes a high-protein snack that beats singara.",
  "Drink a glass of water before meals — thirst often feels like hunger.",
  "Weigh yourself weekly, same time of day. Daily swings are mostly water.",
];

function Dashboard({ go }: { go: (v: View) => void }) {
  const { state, setState, mode } = useStore();
  const p = state.profile!;
  const a = assess(p);
  const t = totals(state.entries, today());
  const day = state.days[today()] ?? { date: today(), steps: 0, walkingMinutes: 0, waterMl: 0 };
  const exerciseMin = state.exercises.filter((e) => e.date === today())
    .reduce((s, e) => s + e.minutes, 0);
  const remaining = a.calorieTarget - t.calories;
  const pct = Math.min(100, (t.calories / a.calorieTarget) * 100);
  const C = 2 * Math.PI * 54;
  const done = state.completions[today()] ?? [];
  const tip = TIPS[new Date().getDate() % TIPS.length];
  const toggleHabit = (id: string) => setState((s) => {
    const cur = s.completions[today()] ?? [];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    return { ...s, completions: { ...s.completions, [today()]: next } };
  });
  return (
    <>
      <h1>Assalamu alaikum, {p.name.split(" ")[0]} 👋</h1>
      <p className="muted">{new Date().toLocaleDateString(undefined,
        { weekday: "long", day: "numeric", month: "long" })} · Goal: {p.goal} ·
        {" "}{r1(p.weightKg)} kg → {r1(p.targetWeightKg)} kg
        {mode === "demo" ? " · Demo mode" : ""}</p>
      <div className="grid grid2">
        <section className="card">
          <h2>Today&apos;s calories</h2>
          <div className="ring-wrap">
            <svg width="140" height="140" viewBox="0 0 140 140" role="img"
              aria-label={`${r0(t.calories)} of ${r0(a.calorieTarget)} calories`}>
              <circle cx="70" cy="70" r="54" fill="none" stroke="#e7f2e9" strokeWidth="14" />
              <circle cx="70" cy="70" r="54" fill="none"
                stroke={remaining < 0 ? "#dc2626" : "#15803d"} strokeWidth="14"
                strokeLinecap="round" strokeDasharray={C}
                strokeDashoffset={C - (C * pct) / 100}
                transform="rotate(-90 70 70)" />
              <text x="70" y="66" textAnchor="middle" fontSize="24" fontWeight="800">{r0(t.calories)}</text>
              <text x="70" y="86" textAnchor="middle" fontSize="12" fill="#5b6f61">
                of {r0(a.calorieTarget)} kcal</text>
            </svg>
            <div>
              <div className="big">{remaining >= 0 ? r0(remaining) : r0(-remaining)} kcal</div>
              <div className="muted">{remaining >= 0 ? "remaining today" : "over target — one day won't ruin progress"}</div>
              <div className="row" style={{ marginTop: ".8rem" }}>
                <button className="btn small" onClick={() => go("scanner")}>📷 Scan meal</button>
                <button className="btn secondary small" onClick={() => go("diary")}>Add food</button>
              </div>
            </div>
          </div>
          <div style={{ marginTop: "1rem" }}>
            <Bar label="Protein" value={t.protein} target={a.proteinTarget} unit="g" />
            <Bar label="Carbohydrates" value={t.carbs} target={a.carbsTarget} unit="g" />
            <Bar label="Fat" value={t.fat} target={a.fatTarget} unit="g" />
            <Bar label="Fibre" value={t.fibre} target={a.fibreTarget} unit="g" />
          </div>
        </section>
        <div>
          <section className="card">
            <h2>Movement &amp; water</h2>
            <Bar label="Steps" value={day.steps} target={p.stepGoal} unit="" />
            <Bar label="Water" value={day.waterMl} target={p.waterTargetMl} unit="ml" />
            <p className="muted">Exercise today: {exerciseMin} min · Walking: {day.walkingMinutes} min</p>
            <button className="btn ghost small" onClick={() => go("activity")}>Log activity</button>
          </section>
          <section className="card">
            <h2>💡 Today&apos;s tip</h2>
            <p style={{ margin: 0 }}>{tip}</p>
          </section>
        </div>
      </div>
      <section className="card">
        <div className="spread"><h2>Daily habits</h2>
          <span className="tag">{done.length}/{state.habits.length} done</span></div>
        <div className="grid grid2">
          {state.habits.map((h) => (
            <label className="check" key={h.id} style={{ color: "var(--ink)", fontSize: "1rem" }}>
              <input type="checkbox" checked={done.includes(h.id)}
                onChange={() => toggleHabit(h.id)} /> {h.name}
            </label>
          ))}
        </div>
      </section>
    </>
  );
}

function FoodPicker({ onAdd, addLabel = "Add" }:
  { onAdd: (food: Food, grams: number) => void; addLabel?: string }) {
  const [q, setQ] = useState("");
  const [food, setFood] = useState<Food | null>(null);
  const [grams, setGrams] = useState(100);
  const [servings, setServings] = useState(1);
  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    return FOODS.filter((f) => f.name.toLowerCase().includes(needle)
      || f.category.toLowerCase().includes(needle)).slice(0, 12);
  }, [q]);
  return (
    <div>
      <label htmlFor="food-search">Search Bangladeshi foods</label>
      <input id="food-search" value={q} placeholder="e.g. rui, dal, ruti, khichuri…"
        onChange={(e) => { setQ(e.target.value); setFood(null); }} />
      {results.length > 0 && !food && (
        <div className="search-results">
          {results.map((f) => (
            <button key={f.name} type="button" onClick={() => {
              setFood(f); setGrams(f.servingGrams); setServings(1);
            }}>
              <span>{f.name} <span className="muted">· {f.category}</span></span>
              <span className="muted">{r0(f.calories)} kcal/100g</span>
            </button>
          ))}
        </div>
      )}
      {food && (
        <div style={{ marginTop: ".7rem" }}>
          <p style={{ margin: ".2rem 0" }}><strong>{food.name}</strong>{" "}
            <span className="muted">({food.servingLabel} ≈ {food.servingGrams}g ·{" "}
              {r0(food.calories)} kcal, {r1(food.protein)}g protein per 100g)</span></p>
          <div className="row">
            <div style={{ width: 130 }}><label>Servings</label>
              <input type="number" step="0.5" min="0" value={servings}
                onChange={(e) => { const v = Number(e.target.value); setServings(v); setGrams(Math.round(v * food.servingGrams)); }} /></div>
            <div style={{ width: 130 }}><label>Grams</label>
              <input type="number" min="1" value={grams}
                onChange={(e) => setGrams(Number(e.target.value))} /></div>
            <div style={{ alignSelf: "flex-end" }}>
              <button className="btn" disabled={!(grams > 0)}
                onClick={() => { onAdd(food, grams); setFood(null); setQ(""); }}>
                {addLabel} · {r0((food.calories * grams) / 100)} kcal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Diary() {
  const { state, setState } = useStore();
  const [date, setDate] = useState(today());
  const [meal, setMeal] = useState<Meal>("Lunch");
  const a = assess(state.profile!);
  const t = totals(state.entries, date);
  const add = (food: Food, grams: number) =>
    setState((s) => ({ ...s, entries: [...s.entries, makeEntry(meal, food, grams, "manual", date)] }));
  const remove = (id: string) =>
    setState((s) => ({ ...s, entries: s.entries.filter((e) => e.id !== id) }));
  const editGrams = (e: FoodEntry, grams: number) => {
    if (!(grams > 0)) return;
    const k = grams / e.grams;
    setState((s) => ({
      ...s, entries: s.entries.map((x) => x.id === e.id ? {
        ...x, grams, calories: Math.round(x.calories * k),
        protein: +(x.protein * k).toFixed(1), carbs: +(x.carbs * k).toFixed(1),
        fat: +(x.fat * k).toFixed(1), fibre: +(x.fibre * k).toFixed(1),
      } : x),
    }));
  };
  return (
    <>
      <h1>Food diary</h1>
      <div className="card">
        <div className="form-grid">
          <div><label htmlFor="diary-date">Date</label>
            <input id="diary-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div><label htmlFor="diary-meal">Meal</label>
            <select id="diary-meal" value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>
              {MEALS.map((m) => <option key={m}>{m}</option>)}
            </select></div>
        </div>
        <div style={{ marginTop: ".8rem" }}><FoodPicker onAdd={add} /></div>
      </div>
      <section className="card">
        <div className="spread"><h2>Daily total</h2>
          <strong>{r0(t.calories)} / {r0(a.calorieTarget)} kcal</strong></div>
        <p className="muted" style={{ margin: 0 }}>
          Protein {r1(t.protein)}g · Carbs {r1(t.carbs)}g · Fat {r1(t.fat)}g · Fibre {r1(t.fibre)}g ·
          {" "}{a.calorieTarget - t.calories >= 0
            ? `${r0(a.calorieTarget - t.calories)} kcal remaining`
            : `${r0(t.calories - a.calorieTarget)} kcal over`}
        </p>
      </section>
      {MEALS.map((m) => {
        const items = state.entries.filter((e) => e.date === date && e.meal === m);
        if (!items.length) return null;
        return (
          <section className="card" key={m}>
            <div className="spread"><h2>{m}</h2>
              <span className="tag">{r0(items.reduce((s, e) => s + e.calories, 0))} kcal</span></div>
            <ul className="list">
              {items.map((e) => (
                <li key={e.id}>
                  <span><strong>{e.foodName}</strong>
                    {e.source === "scanner" && <> <span className="tag">scanned</span></>}
                    <br /><span className="muted">{r0(e.calories)} kcal · P {r1(e.protein)}g ·
                      C {r1(e.carbs)}g · F {r1(e.fat)}g</span></span>
                  <span className="row">
                    <input aria-label={`Grams of ${e.foodName}`} type="number" min="1"
                      style={{ width: 84 }} value={e.grams}
                      onChange={(ev) => editGrams(e, Number(ev.target.value))} />
                    <span className="muted">g</span>
                    <button className="btn danger small" onClick={() => remove(e.id)}
                      aria-label={`Delete ${e.foodName}`}>✕</button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {state.entries.filter((e) => e.date === date).length === 0 && (
        <div className="card"><p className="muted" style={{ margin: 0 }}>
          Nothing logged for this day yet. Search a food above — try “rice”, “dal” or “egg”.</p></div>
      )}
    </>
  );
}

interface ScanItem { food: Food; grams: number; confidence: number | null }

function Scanner({ go }: { go: (v: View) => void }) {
  const { state, setState, mode, userEmail } = useStore();
  const [meal, setMeal] = useState<Meal>("Lunch");
  const [preview, setPreview] = useState<string | null>(null);
  const [items, setItems] = useState<ScanItem[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const fileData = useRef<string>("");
  const a = assess(state.profile!);
  const t = totals(state.entries, today());
  const scanCalories = items.reduce((s, i) => s + (i.food.calories * i.grams) / 100, 0);

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      setPreview(url);
      fileData.current = url.split(",")[1] ?? "";
      setStatus(mode === "supabase" && userEmail
        ? "Photo ready. Tap “Analyze with AI”, or add the items manually below."
        : "Photo ready. AI analysis needs Supabase mode — confirm the items manually below (we never fake recognition).");
    };
    reader.readAsDataURL(file);
  };

  const analyze = async () => {
    const sb = getSupabase();
    if (!sb || !fileData.current) return;
    setBusy(true); setStatus("Analyzing your meal photo…");
    try {
      const { data, error } = await sb.functions.invoke("analyze-food-photo", {
        body: { image_base64: fileData.current, meal_category: meal },
      });
      if (error) throw error;
      const found: ScanItem[] = [];
      for (const d of data?.items ?? []) {
        const food = FOODS.find((f) => f.name === d.name)
          ?? FOODS.find((f) => f.name.toLowerCase().includes(String(d.name).toLowerCase()));
        if (food) found.push({
          food, grams: Math.round(d.estimated_grams) || food.servingGrams,
          confidence: d.confidence ?? null,
        });
      }
      setItems(found);
      setStatus(found.length
        ? "AI suggestions below — please check items and portions before saving."
        : "AI couldn't match items to the food database. Add them manually below.");
    } catch {
      setStatus("AI analysis unavailable (Edge Function or vision key not set up yet). Confirm items manually below.");
    } finally { setBusy(false); }
  };

  const save = () => {
    setState((s) => ({
      ...s,
      entries: [...s.entries, ...items.map((i) => makeEntry(meal, i.food, i.grams, "scanner"))],
    }));
    setItems([]); setPreview(null); fileData.current = "";
    go("diary");
  };

  return (
    <>
      <h1>Food scanner</h1>
      <p className="muted">Photograph your meal, confirm what&apos;s on the plate, and save it to your diary.</p>
      <section className="card">
        <div className="form-grid">
          <div><label htmlFor="scan-meal">Meal</label>
            <select id="scan-meal" value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>
              {MEALS.map((m) => <option key={m}>{m}</option>)}
            </select></div>
          <div><label htmlFor="scan-photo">Meal photo</label>
            <input id="scan-photo" ref={fileRef} type="file" accept="image/*" capture="environment"
              onChange={(e) => onFile(e.target.files?.[0])} /></div>
        </div>
        {preview && (
          <div style={{ marginTop: "1rem" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="preview" src={preview} alt="Your meal" />
          </div>
        )}
        {status && <p className="muted" role="status">{status}</p>}
        {mode === "supabase" && userEmail && preview && (
          <button className="btn" disabled={busy} onClick={analyze}>
            {busy ? "Analyzing…" : "✦ Analyze with AI"}
          </button>
        )}
        <div className="notice" style={{ marginTop: "1rem", marginBottom: 0 }}>
          Estimates only: a photo cannot reliably determine exact weight, cooking oil,
          or hidden ingredients. Always confirm portions before saving.
        </div>
      </section>

      <section className="card">
        <h2>Confirm items</h2>
        <FoodPicker addLabel="Add item"
          onAdd={(food, grams) => setItems((s) => [...s, { food, grams, confidence: null }])} />
        {items.length > 0 && (
          <>
            <ul className="list" style={{ marginTop: "1rem" }}>
              {items.map((i, idx) => (
                <li key={idx}>
                  <span><strong>{i.food.name}</strong>
                    {i.confidence != null && <> <span className="tag">
                      AI {Math.round(i.confidence * 100)}% sure</span></>}
                    <br /><span className="muted">
                      ≈{r0((i.food.calories * i.grams) / 100)} kcal
                      (likely {r0((i.food.calories * i.grams) / 100 * 0.8)}–
                      {r0((i.food.calories * i.grams) / 100 * 1.25)} kcal)</span></span>
                  <span className="row">
                    <input aria-label={`Grams of ${i.food.name}`} type="number" min="1"
                      style={{ width: 84 }} value={i.grams}
                      onChange={(e) => setItems((s) => s.map((x, j) =>
                        j === idx ? { ...x, grams: Number(e.target.value) } : x))} />
                    <span className="muted">g</span>
                    <button className="btn danger small" aria-label={`Remove ${i.food.name}`}
                      onClick={() => setItems((s) => s.filter((_, j) => j !== idx))}>✕</button>
                  </span>
                </li>
              ))}
            </ul>
            <p><strong>Estimated total: ≈{r0(scanCalories)} kcal</strong>{" "}
              <span className="muted">(range {r0(scanCalories * 0.8)}–{r0(scanCalories * 1.25)} kcal).
              You have {r0(Math.max(0, a.calorieTarget - t.calories))} kcal remaining today
              {scanCalories > a.calorieTarget - t.calories
                ? " — consider a smaller rice portion or saving part for later."
                : " — this fits your day."}</span></p>
            <button className="btn" onClick={save}>Save to {meal}</button>
          </>
        )}
      </section>
    </>
  );
}

function Activity() {
  const { state, setState } = useStore();
  const p = state.profile!;
  const day = state.days[today()] ?? { date: today(), steps: 0, walkingMinutes: 0, waterMl: 0 };
  const [exType, setExType] = useState("Walking");
  const [exMin, setExMin] = useState(30);
  const [bed, setBed] = useState("23:00");
  const [wake, setWake] = useState("06:30");
  const [quality, setQuality] = useState(4);
  const [newHabit, setNewHabit] = useState("");
  const setDay = (patch: Partial<typeof day>) => setState((s) => ({
    ...s, days: { ...s.days, [today()]: { ...day, ...patch, date: today() } },
  }));
  const todaysExercise = state.exercises.filter((e) => e.date === today());
  const lastSleep = state.sleeps[state.sleeps.length - 1];
  const sleepHours = (b: string, w: string) => {
    const [bh, bm] = b.split(":").map(Number); const [wh, wm] = w.split(":").map(Number);
    let mins = wh * 60 + wm - (bh * 60 + bm); if (mins <= 0) mins += 1440;
    return mins / 60;
  };
  const streak = (habitId: string) => {
    let n = 0; const d = new Date();
    if (!(state.completions[today()] ?? []).includes(habitId)) d.setDate(d.getDate() - 1);
    for (;;) {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if ((state.completions[key] ?? []).includes(habitId)) { n++; d.setDate(d.getDate() - 1); }
      else break;
    }
    return n;
  };
  return (
    <>
      <h1>Activity</h1>
      <div className="grid grid2">
        <section className="card">
          <h2>Steps &amp; walking</h2>
          <Bar label="Steps" value={day.steps} target={p.stepGoal} unit="" />
          <div className="form-grid">
            <div><label>Steps today</label>
              <input type="number" min="0" value={day.steps}
                onChange={(e) => setDay({ steps: Number(e.target.value) })} /></div>
            <div><label>Walking (minutes)</label>
              <input type="number" min="0" value={day.walkingMinutes}
                onChange={(e) => setDay({ walkingMinutes: Number(e.target.value) })} /></div>
          </div>
          <p className="muted">≈{r1(day.steps * 0.00075)} km · {day.steps >= p.stepGoal
            ? "Step goal reached — great work!" : `${r0(p.stepGoal - day.steps)} steps to your goal.`}</p>
          <h3>Log exercise</h3>
          <div className="row">
            <div style={{ flex: 1, minWidth: 150 }}><label>Type</label>
              <select value={exType} onChange={(e) => setExType(e.target.value)}>
                {Object.keys(EXERCISE_TYPES).map((x) => <option key={x}>{x}</option>)}
              </select></div>
            <div style={{ width: 110 }}><label>Minutes</label>
              <input type="number" min="1" value={exMin} onChange={(e) => setExMin(Number(e.target.value))} /></div>
            <button className="btn" style={{ alignSelf: "flex-end" }} disabled={!(exMin > 0)}
              onClick={() => setState((s) => ({
                ...s, exercises: [...s.exercises, {
                  id: uid(), date: today(), type: exType, minutes: exMin,
                  calories: Math.round(EXERCISE_TYPES[exType] * exMin),
                }],
              }))}>Add</button>
          </div>
          {todaysExercise.length > 0 && (
            <ul className="list">{todaysExercise.map((e) => (
              <li key={e.id}><span>{e.type} · {e.minutes} min</span>
                <span className="muted">≈{r0(e.calories)} kcal</span></li>
            ))}</ul>
          )}
        </section>
        <div>
          <section className="card">
            <h2>Water</h2>
            <Bar label="Hydration" value={day.waterMl} target={p.waterTargetMl} unit="ml" />
            <div className="row">
              {[150, 250, 500].map((ml) => (
                <button key={ml} className="btn ghost small"
                  onClick={() => setDay({ waterMl: day.waterMl + ml })}>+{ml} ml</button>
              ))}
              <button className="btn secondary small"
                onClick={() => setDay({ waterMl: Math.max(0, day.waterMl - 250) })}>−250 ml</button>
            </div>
            <p className="muted">Target {r0(p.waterTargetMl)} ml — adjust it in Profile to suit you.</p>
          </section>
          <section className="card">
            <h2>Sleep</h2>
            {lastSleep && <p className="muted">Last logged: {lastSleep.bedtime} → {lastSleep.wakeTime}
              {" "}({r1(sleepHours(lastSleep.bedtime, lastSleep.wakeTime))}h, quality {lastSleep.quality}/5)</p>}
            <div className="form-grid">
              <div><label>Bedtime</label>
                <input type="time" value={bed} onChange={(e) => setBed(e.target.value)} /></div>
              <div><label>Wake-up time</label>
                <input type="time" value={wake} onChange={(e) => setWake(e.target.value)} /></div>
              <div><label>Quality (1–5)</label>
                <input type="number" min="1" max="5" value={quality}
                  onChange={(e) => setQuality(Math.min(5, Math.max(1, Number(e.target.value))))} /></div>
            </div>
            <p className="muted">That&apos;s {r1(sleepHours(bed, wake))} hours.</p>
            <button className="btn" onClick={() => setState((s) => ({
              ...s, sleeps: [...s.sleeps.filter((x) => x.date !== today()),
                { id: uid(), date: today(), bedtime: bed, wakeTime: wake, quality }],
            }))}>Save sleep</button>
          </section>
        </div>
      </div>
      <section className="card">
        <h2>Habits &amp; streaks</h2>
        <ul className="list">
          {state.habits.map((h) => {
            const doneToday = (state.completions[today()] ?? []).includes(h.id);
            return (
              <li key={h.id}>
                <label className="check" style={{ color: "var(--ink)", fontSize: "1rem", padding: 0 }}>
                  <input type="checkbox" checked={doneToday} onChange={() => setState((s) => {
                    const cur = s.completions[today()] ?? [];
                    const next = cur.includes(h.id) ? cur.filter((x) => x !== h.id) : [...cur, h.id];
                    return { ...s, completions: { ...s.completions, [today()]: next } };
                  })} /> {h.name}
                </label>
                <span className="tag">🔥 {streak(h.id)} day{streak(h.id) === 1 ? "" : "s"}</span>
              </li>
            );
          })}
        </ul>
        <div className="row" style={{ marginTop: ".8rem" }}>
          <div style={{ flex: 1, minWidth: 180 }}>
            <input aria-label="New habit" placeholder="Add a custom habit…" value={newHabit}
              onChange={(e) => setNewHabit(e.target.value)} /></div>
          <button className="btn secondary" disabled={!newHabit.trim()}
            onClick={() => {
              setState((s) => ({ ...s, habits: [...s.habits, { id: uid(), name: newHabit.trim() }] }));
              setNewHabit("");
            }}>Add habit</button>
        </div>
      </section>
    </>
  );
}

function Progress() {
  const { state, setState } = useStore();
  const p = state.profile!;
  const [weight, setWeight] = useState(p.weightKg);
  const [waist, setWaist] = useState("");
  const ms = [...state.measurements].sort((x, y) => x.date.localeCompare(y.date));
  const start = ms[0]; const current = ms[ms.length - 1];
  const week = ms.filter((m) => Date.now() - new Date(m.date).getTime() < 7 * 86400000);
  const weeklyAvg = week.length ? week.reduce((s, m) => s + m.weightKg, 0) / week.length : null;
  // Weekly report
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - i);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const loggedDays = last7.filter((d) => state.entries.some((e) => e.date === d));
  const avgCal = loggedDays.length
    ? loggedDays.reduce((s, d) => s + totals(state.entries, d).calories, 0) / loggedDays.length : 0;
  const avgSteps = last7.reduce((s, d) => s + (state.days[d]?.steps ?? 0), 0) / 7;
  const avgWater = last7.reduce((s, d) => s + (state.days[d]?.waterMl ?? 0), 0) / 7;
  const habitPct = Math.round(
    (last7.reduce((s, d) => s + (state.completions[d]?.length ?? 0), 0)
      / Math.max(1, 7 * state.habits.length)) * 100);
  // Chart geometry
  const W = 640, H = 220, PAD = 36;
  const weights = ms.map((m) => m.weightKg);
  const minW = Math.min(...weights, p.targetWeightKg) - 1;
  const maxW = Math.max(...weights, p.targetWeightKg) + 1;
  const x = (i: number) => PAD + (ms.length <= 1 ? (W - 2 * PAD) / 2 : (i * (W - 2 * PAD)) / (ms.length - 1));
  const y = (w: number) => H - PAD - ((w - minW) / (maxW - minW)) * (H - 2 * PAD);
  const points = ms.map((m, i) => `${x(i)},${y(m.weightKg)}`).join(" ");
  return (
    <>
      <h1>Progress</h1>
      <section className="card">
        <div className="grid grid3">
          <div className="stat"><div className="v">{start ? r1(start.weightKg) : "—"} kg</div><div className="l">Starting</div></div>
          <div className="stat"><div className="v">{current ? r1(current.weightKg) : "—"} kg</div><div className="l">Current</div></div>
          <div className="stat"><div className="v">{r1(p.targetWeightKg)} kg</div><div className="l">Target</div></div>
        </div>
        {start && current && (
          <p className="muted" style={{ textAlign: "center" }}>
            Total change: {r1(current.weightKg - start.weightKg)} kg
            {weeklyAvg ? ` · 7-day average ${r1(weeklyAvg)} kg` : ""}
            {current.waistCm && start.waistCm
              ? ` · Waist ${r1(start.waistCm)} → ${r1(current.waistCm)} cm` : ""}
            <br />Focus on the weekly trend — daily weight swings are mostly water.
          </p>
        )}
        {ms.length > 0 && (
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }}
            role="img" aria-label="Weight trend chart">
            <line x1={PAD} x2={W - PAD} y1={y(p.targetWeightKg)} y2={y(p.targetWeightKg)}
              stroke="#65a30d" strokeDasharray="6 5" strokeWidth="2" />
            <text x={W - PAD} y={y(p.targetWeightKg) - 6} textAnchor="end"
              fontSize="13" fill="#65a30d">Target {r1(p.targetWeightKg)} kg</text>
            {ms.length > 1 && <polyline points={points} fill="none" stroke="#15803d" strokeWidth="3" />}
            {ms.map((m, i) => (
              <g key={m.id}>
                <circle cx={x(i)} cy={y(m.weightKg)} r="5" fill="#15803d" />
                <text x={x(i)} y={y(m.weightKg) - 10} textAnchor="middle" fontSize="12">{r1(m.weightKg)}</text>
                <text x={x(i)} y={H - 10} textAnchor="middle" fontSize="11" fill="#5b6f61">
                  {m.date.slice(5)}</text>
              </g>
            ))}
          </svg>
        )}
      </section>
      <div className="grid grid2">
        <section className="card">
          <h2>Log measurement</h2>
          <div className="form-grid">
            <div><label>Weight (kg)</label>
              <input type="number" step="0.1" value={weight} onChange={(e) => setWeight(Number(e.target.value))} /></div>
            <div><label>Waist (cm, optional)</label>
              <input type="number" step="0.1" value={waist} onChange={(e) => setWaist(e.target.value)} /></div>
          </div>
          <button className="btn" style={{ marginTop: ".8rem" }} disabled={!(weight > 0)}
            onClick={() => setState((s) => ({
              ...s,
              profile: s.profile ? { ...s.profile, weightKg: weight } : s.profile,
              measurements: [...s.measurements.filter((m) => m.date !== today()),
                { id: uid(), date: today(), weightKg: weight, waistCm: waist === "" ? null : Number(waist) }],
            }))}>Save measurement</button>
          {ms.length > 0 && (
            <ul className="list" style={{ marginTop: ".6rem" }}>
              {[...ms].reverse().slice(0, 8).map((m) => (
                <li key={m.id}><span>{m.date}</span>
                  <span>{r1(m.weightKg)} kg{m.waistCm ? ` · waist ${r1(m.waistCm)} cm` : ""}</span></li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <h2>Weekly report</h2>
          <table>
            <tbody>
              <tr><td>Days with food logged</td><td><strong>{loggedDays.length} / 7</strong></td></tr>
              <tr><td>Average calories (logged days)</td><td><strong>{r0(avgCal)} kcal</strong></td></tr>
              <tr><td>Average steps</td><td><strong>{r0(avgSteps)}</strong></td></tr>
              <tr><td>Average water</td><td><strong>{r0(avgWater)} ml</strong></td></tr>
              <tr><td>Habit completion</td><td><strong>{habitPct}%</strong></td></tr>
              <tr><td>Exercise sessions</td><td><strong>
                {state.exercises.filter((e) => last7.includes(e.date)).length}</strong></td></tr>
            </tbody>
          </table>
          <p className="muted">Measurements are yours; calorie and activity figures are estimates.
            {loggedDays.length < 4
              ? " Log food on more days for a sharper picture."
              : " Consistent logging — that's the habit that drives results."}</p>
        </section>
      </div>
    </>
  );
}

function Coach() {
  const { state } = useStore();
  const p = state.profile!;
  const a = assess(p);
  const t = totals(state.entries, today());
  const remaining = a.calorieTarget - t.calories;
  const proteinLeft = Math.max(0, a.proteinTarget - t.protein);
  const ideas = [
    { name: "Rui fish curry + 1 cup rice + sabzi", kcal: 520, protein: 28, when: remaining >= 450 },
    { name: "Grilled chicken breast + dal + salad", kcal: 430, protein: 42, when: proteinLeft >= 25 },
    { name: "2 ruti + masoor dal + boiled egg", kcal: 480, protein: 24, when: remaining >= 400 },
    { name: "Tok doi + guava", kcal: 160, protein: 7, when: remaining < 450 },
    { name: "Boiled egg + cucumber salad + unsweetened tea", kcal: 120, protein: 13, when: remaining < 300 },
    { name: "Khichuri (small plate) + palong shak", kcal: 320, protein: 12, when: remaining >= 300 },
  ].filter((i) => i.when);
  return (
    <>
      <h1>Your coach</h1>
      <section className="card">
        <h2>Where you stand today</h2>
        <p style={{ margin: 0 }}>
          You&apos;ve had <strong>{r0(t.calories)} kcal</strong> of your {r0(a.calorieTarget)} kcal target
          {remaining >= 0
            ? <> — <strong>{r0(remaining)} kcal remaining</strong></>
            : <> — <strong>{r0(-remaining)} kcal over</strong>. One day won&apos;t ruin your progress;
              keep dinner light and resume tomorrow.</>}
          {proteinLeft > 0
            ? <> You still need about <strong>{r0(proteinLeft)}g protein</strong> — make your next meal protein-first.</>
            : <> Protein target reached — excellent.</>}
        </p>
      </section>
      <section className="card">
        <h2>Suggested next meals</h2>
        <ul className="list">
          {ideas.map((i) => (
            <li key={i.name}><span>{i.name}</span>
              <span className="muted">≈{i.kcal} kcal · {i.protein}g protein</span></li>
          ))}
        </ul>
        {p.allergies && <p className="muted">Remember your restrictions: {p.allergies}.</p>}
      </section>
      <div className="grid grid2">
        <section className="card">
          <h2>Smart swaps</h2>
          <ul className="list">
            <li><span>Paratha → ruti</span><span className="muted">save ≈110 kcal</span></li>
            <li><span>Sweet cha → unsweetened tea</span><span className="muted">save ≈65 kcal</span></li>
            <li><span>Beef bhuna → chicken curry</span><span className="muted">save ≈140 kcal</span></li>
            <li><span>Singara → roasted chickpeas</span><span className="muted">more fibre, less oil</span></li>
            <li><span>Soft drink → coconut water</span><span className="muted">save ≈55 kcal</span></li>
          </ul>
        </section>
        <section className="card">
          <h2>Portion guide</h2>
          <ul className="list">
            <li><span>Rice</span><span className="muted">1 fist ≈ 150g cooked</span></li>
            <li><span>Fish / chicken</span><span className="muted">1 palm ≈ 100–120g</span></li>
            <li><span>Dal</span><span className="muted">1 cupped hand ≈ 150g</span></li>
            <li><span>Vegetables</span><span className="muted">2 handfuls — go generous</span></li>
            <li><span>Oil</span><span className="muted">1 thumb ≈ 1 tbsp ≈ 120 kcal</span></li>
          </ul>
        </section>
      </div>
      <div className="notice">
        FitTrack AI gives general nutrition and lifestyle guidance. It does not diagnose
        medical conditions or replace professional medical advice. Talk to a doctor or
        registered dietitian for personal medical guidance.
      </div>
    </>
  );
}

function ProfilePage() {
  const { state, replaceState, mode, syncStatus } = useStore();
  const p = state.profile!;
  const a = assess(p);
  return (
    <>
      <h1>Profile &amp; settings</h1>
      <AuthBox />
      <section className="card">
        <h2>Your targets (estimates)</h2>
        <div className="grid grid3">
          <div className="stat"><div className="v">{r1(a.bmi)}</div><div className="l">BMI · {a.bmiLabel}</div></div>
          <div className="stat"><div className="v">{r0(a.calorieTarget)}</div><div className="l">kcal / day</div></div>
          <div className="stat"><div className="v">{a.proteinTarget}g</div><div className="l">Protein / day</div></div>
        </div>
        <p className="muted">Mode: {mode === "demo" ? "Demo (this browser)" : "Supabase"} · {syncStatus}</p>
      </section>
      <section className="card">
        <h2>Edit profile</h2>
        <ProfileForm key={JSON.stringify(p)} />
      </section>
      <section className="card">
        <h2>Data</h2>
        <div className="row">
          <button className="btn ghost" onClick={() => replaceState(sampleState())}>
            Load sample data</button>
          <button className="btn danger" onClick={() => {
            if (confirm("Reset all FitTrack AI data? This cannot be undone."))
              replaceState(EMPTY_STATE);
          }}>Reset all data</button>
        </div>
        <p className="muted">
          {mode === "demo"
            ? "Demo data lives only in this browser (localStorage)."
            : "Your data syncs to your Supabase account and is protected by row-level security."}
        </p>
      </section>
    </>
  );
}
