"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { FOODS, type Food } from "@/lib/foods";
import { ACTIVITY_LEVELS, EXERCISE_TYPES, GOALS, assess } from "@/lib/health";
import { sampleState } from "@/lib/sample";
import { useStore } from "@/lib/store";
import { getSupabase } from "@/lib/supabase";
import { aiStatus, entryStep, hashForView, isProfileComplete, parseHashRoute, validateProfile, type View } from "@/lib/entry.mjs";
import type { AppState, FoodEntry, Meal, Profile } from "@/lib/types";
import { EMPTY_STATE, MEALS, normalizeState, today, uid } from "@/lib/types";
import {
  RECIPES, allFoods, alternativeFor, coachAnswer, datesBack, download,
  flagLabel, foodFlags, groceryList, mealPlan, planTotals, reportRange,
  t as tr, toCsv, totalsFor, workoutPlan,
} from "@/lib/features";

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

function totals(entries: FoodEntry[], date: string) { return totalsFor(entries, date); }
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

const ENTRY_KEY = "fittrack-ai-entry-v1";
interface EntryRecord { entered: boolean; demoName: string; demoEmail: string }

export default function Page() {
  const { state, ready, authReady, remoteReady, mode, syncStatus, setState, userEmail, signOut } = useStore();
  const lang = state.settings.language;
  const [view, setView] = useState<View>("home");
  const [entry, setEntry] = useState<EntryRecord>({ entered: false, demoName: "", demoEmail: "" });
  const [entryReady, setEntryReady] = useState(false);
  const signedIn = Boolean(userEmail);
  const step = entryStep({ entered: entry.entered, signedIn, profile: state.profile });
  const loading = !ready || !authReady || !entryReady || (signedIn && !remoteReady);

  const saveEntry = (next: EntryRecord) => {
    setEntry(next);
    try { localStorage.setItem(ENTRY_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };

  // Restore entry state. Migration: existing users who already saved a
  // health profile (v1.1 demo) enter the app directly; an explicit
  // exit/login record is respected so "exit demo" returns to login.
  useEffect(() => {
    if (!ready || entryReady) return;
    let record: EntryRecord | null = null;
    try {
      const raw = localStorage.getItem(ENTRY_KEY);
      if (raw) record = JSON.parse(raw) as EntryRecord;
    } catch { /* corrupted -> treat as new */ }
    if (record && typeof record.entered === "boolean") {
      setEntry({ entered: record.entered, demoName: record.demoName ?? "", demoEmail: record.demoEmail ?? "" });
    } else if (isProfileComplete(state.profile)) {
      saveEntry({ entered: true, demoName: state.profile?.name ?? "", demoEmail: "" });
    }
    setEntryReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, entryReady]);

  // A real Supabase sign-in counts as entering the app.
  useEffect(() => {
    if (signedIn && entryReady && !entry.entered)
      saveEntry({ ...entry, entered: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, entryReady]);

  // Hash routing (#/home, #/scanner, ...): deep links, refresh and the
  // back button land on the right page; before entry the intended
  // page is remembered and opened after login + health setup.
  useEffect(() => {
    const fromHash = () => {
      const v = parseHashRoute(window.location.hash);
      if (v) { setView(v); window.scrollTo({ top: 0 }); }
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  const go = (v: View) => {
    setView(v);
    if (window.location.hash !== hashForView(v)) window.location.hash = hashForView(v);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    const titles: Record<string, string> = {
      login: "Login", setup: "Health profile", home: "Home", scanner: "Food scanner",
      diary: "Food diary", activity: "Activity", progress: "Progress",
      coach: "Coach", profile: "Profile",
    };
    document.title = `${titles[step === "app" ? view : step]} · FitTrack AI`;
  }, [step, view]);

  const enterDemo = (demoName: string, demoEmail: string) =>
    saveEntry({ entered: true, demoName, demoEmail });
  const exitToLogin = async () => {
    saveEntry({ ...entry, entered: false });
    if (signedIn) await signOut();
    setView("home");
    if (window.location.hash !== "#/home") window.location.hash = "#/home";
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <header className="topbar">
        <div className="topbar-in">
          <div className="logo">FitTrack <span>AI</span></div>
          {step === "app" && !loading && (
            <nav className="topnav" aria-label="Main">
              {NAV.map((n) => (
                <button key={n.id} className={view === n.id ? "active" : ""}
                  aria-current={view === n.id ? "page" : undefined}
                  onClick={() => go(n.id)}>{tr(lang, n.id)}</button>
              ))}
            </nav>
          )}
          <button className="btn ghost small" aria-label="Switch language / ভাষা বদলান"
            onClick={() => setState((st) => ({ ...st, settings: { ...st.settings, language: lang === "en" ? "bn" : "en" } }))}>
            {lang === "en" ? "বাংলা" : "English"}</button>
          <span className="mode-pill" title={syncStatus}>
            {mode === "demo" ? tr(lang, "demoMode") : tr(lang, "supabaseMode")}
          </span>
        </div>
      </header>
      <main className="wrap">
        {loading ? <EntryLoading />
        : step === "login" ? (
          <LoginScreen entry={entry} onEnterDemo={enterDemo}
            onAuthenticated={() => saveEntry({ ...entry, entered: true })} />
        ) : step === "setup" ? (
          <SetupScreen demoName={entry.demoName} onExit={exitToLogin}
            onDone={() => go(view)} />
        ) : view === "home" ? <Dashboard go={go} />
        : view === "diary" ? <Diary />
        : view === "scanner" ? <Scanner go={go} />
        : view === "activity" ? <Activity />
        : view === "progress" ? <Progress />
        : view === "coach" ? <Coach />
        : <ProfilePage onExit={exitToLogin} />}
        <footer className="muted" style={{ textAlign: "center", marginTop: "2rem" }}>
          <a href="/privacy">Privacy</a> · <a href="/terms">Terms &amp; medical disclaimer</a>
          <br />Estimates only — not medical advice.
        </footer>
      </main>
      {step === "app" && !loading && (
        <nav className="bottomnav" aria-label="Main">
          {NAV.map((n) => (
            <button key={n.id} className={view === n.id ? "active" : ""}
              aria-current={view === n.id ? "page" : undefined}
              onClick={() => go(n.id)} aria-label={n.label}>
              <span className="ic" aria-hidden>{n.icon}</span>{tr(lang, n.id)}
            </button>
          ))}
        </nav>
      )}
    </>
  );
}

function StepIndicator({ current }: { current: 1 | 2 | 3 }) {
  const steps = ["Login", "Health profile", "Enter app"];
  return (
    <ol className="steps" aria-label="Getting started">
      {steps.map((label, i) => (
        <li key={label} className={i + 1 === current ? "active" : i + 1 < current ? "done" : ""}
          aria-current={i + 1 === current ? "step" : undefined}>
          <span className="step-dot">{i + 1 < current ? "✓" : i + 1}</span> {label}
        </li>
      ))}
    </ol>
  );
}

function EntryLoading() {
  return (
    <section className="entry-shell" aria-busy="true">
      <div className="hero">
        <h1>FitTrack AI</h1>
        <p>Track your food. Understand your body.</p>
      </div>
      <StepIndicator current={1} />
      <div className="card" role="status">
        <h2>Welcome to FitTrack AI</h2>
        <p className="muted">Loading your login and health profile…</p>
      </div>
    </section>
  );
}

function LoginScreen({ entry, onEnterDemo, onAuthenticated }:
  { entry: EntryRecord; onEnterDemo: (name: string, email: string) => void;
    onAuthenticated: () => void }) {
  const { state, mode, signIn, signUp, resetPassword, replaceState } = useStore();
  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState(entry.demoName || state.profile?.name || "");
  const [email, setEmail] = useState(entry.demoEmail);
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const demo = mode === "demo";
  const returning = isProfileComplete(state.profile);

  const submitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null); setMsg(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) { setErr("Please enter a valid email address."); return; }
    if (password.length < 6) { setErr("Password must be at least 6 characters."); return; }
    setBusy(true);
    const result = tab === "signin" ? await signIn(email, password) : await signUp(email, password);
    setBusy(false);
    if (!result) { onAuthenticated(); return; }
    // signUp may succeed but need email confirmation (message, not error)
    if (/check your email/i.test(result)) setMsg(result); else setErr(result);
  };
  const forgot = async () => {
    setErr(null); setMsg(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) { setErr("Enter your email above first, then tap Forgot password."); return; }
    setBusy(true); const result = await resetPassword(email); setBusy(false);
    if (result && /sent/i.test(result)) setMsg(result); else setErr(result);
  };

  return (
    <section className="entry-shell">
      <div className="grid entry-grid">
        <div className="hero" style={{ marginBottom: 0 }}>
          <h1>Track your food.<br />Understand your body.</h1>
          <p>FitTrack AI helps you manage calories, weight, activity, water, sleep
            and habits — built around Bangladeshi food, from rui fish curry and dal
            to khichuri and tok doi.</p>
          <div>
            <span className="chip">49 Bangladeshi foods</span>
            <span className="chip">📷 AI photo food scanner</span>
            <span className="chip">Weight &amp; waist trends</span>
            <span className="chip">Daily coach tips</span>
          </div>
          <p style={{ marginBottom: 0 }}>
            {demo
              ? "You're in demo mode: explore everything now, your data stays in this browser."
              : "Sign in to sync your health data securely across devices."}
          </p>
        </div>

        <div className="card auth-card">
          <StepIndicator current={1} />
          <h2>{returning ? `Welcome back${name ? `, ${name.split(" ")[0]}` : ""}` : "Login to FitTrack AI"}</h2>

          <div className="tabs" role="tablist" aria-label="Login or sign up">
            <button role="tab" aria-selected={tab === "signin"}
              className={tab === "signin" ? "active" : ""} onClick={() => setTab("signin")}>Login</button>
            <button role="tab" aria-selected={tab === "signup"}
              className={tab === "signup" ? "active" : ""} onClick={() => setTab("signup")}>Sign up</button>
          </div>

          {demo && (
            <div className="notice" style={{ marginTop: ".8rem" }}>
              <strong>Demo mode — accounts are not connected yet.</strong> Real
              email/password login switches on when Supabase is connected
              (see <code>docs/DEPLOYMENT.md</code>). Until then, continue in
              demo mode below — no password needed, and nothing is faked:
              your data is saved only in this browser.
            </div>
          )}

          <form onSubmit={demo ? (e) => { e.preventDefault(); onEnterDemo(name.trim(), email.trim()); } : submitAuth}>
            <div style={{ display: "grid", gap: ".7rem" }}>
              <div><label htmlFor="login-name">Your name{demo ? " (for demo profile)" : ""}</label>
                <input id="login-name" autoComplete="name" value={name}
                  onChange={(e) => setName(e.target.value)} placeholder="e.g. Shariful" /></div>
              <div><label htmlFor="login-email">Email{demo ? " (optional, demo only)" : ""}</label>
                <input id="login-email" type="email" autoComplete="email" value={email}
                  onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
              <div><label htmlFor="login-password">Password</label>
                <input id="login-password" type="password"
                  autoComplete={tab === "signin" ? "current-password" : "new-password"}
                  value={password} disabled={demo}
                  placeholder={demo ? "Not needed in demo mode" : "At least 6 characters"}
                  onChange={(e) => setPassword(e.target.value)} /></div>
            </div>
            {err && <p className="field-error" role="alert">{err}</p>}
            {msg && <p className="muted" role="status">{msg}</p>}
            {demo ? (
              <button className="btn auth-primary" type="submit">
                {returning ? "Continue to FitTrack AI →" : "Continue in demo mode →"}
              </button>
            ) : (
              <>
                <button className="btn auth-primary" type="submit" disabled={busy}>
                  {busy ? "Please wait…" : tab === "signin" ? "Login →" : "Create account →"}
                </button>
                {tab === "signin" && (
                  <button className="btn ghost" type="button" disabled={busy} onClick={forgot}
                    style={{ width: "100%", marginTop: ".5rem" }}>Forgot password?</button>
                )}
              </>
            )}
          </form>

          {!demo && (
            <button className="btn secondary auth-primary" type="button"
              onClick={() => onEnterDemo(name.trim(), email.trim())}>
              Continue as guest (demo mode)
            </button>
          )}
          <p className="muted" style={{ textAlign: "center", margin: ".8rem 0 0" }}>
            Next step: your health profile (height, weight, target weight),
            then you enter the app.
          </p>
          <div className="spread" style={{ marginTop: ".6rem" }}>
            <span className="muted">Just want to look around?</span>
            <button className="btn ghost small" onClick={() => {
              replaceState(sampleState()); onEnterDemo("Sample User", "");
            }}>Preview with sample data</button>
          </div>
        </div>
      </div>
    </section>
  );
}

function SetupScreen({ demoName, onExit, onDone }:
  { demoName: string; onExit: () => void; onDone: () => void }) {
  const { mode, userEmail } = useStore();
  return (
    <section className="entry-shell">
      <StepIndicator current={2} />
      <div className="card">
        <h1>Set up your health profile</h1>
        <p className="muted">
          {mode === "supabase" && userEmail
            ? <>Signed in as <strong>{userEmail}</strong>. </>
            : <>Demo mode — saved in this browser. </>}
          Tell us your height, current weight and target weight and we&apos;ll
          estimate your BMI, BMR, daily energy needs (TDEE) and a safe calorie
          target. Estimates only — not medical advice.
        </p>
        <ProfileForm initialName={demoName} submitLabel="Enter FitTrack AI →" onSaved={onDone} />
        <button className="btn ghost small" style={{ marginTop: ".8rem" }} onClick={onExit}>
          ← Back to login
        </button>
      </div>
    </section>
  );
}

function ProfileForm({ initialName = "", submitLabel, onSaved }:
  { initialName?: string; submitLabel?: string; onSaved?: () => void }) {
  const { state, setState } = useStore();
  const p = state.profile;
  const [f, setF] = useState({
    name: p?.name ?? initialName, age: p?.age ?? 30, gender: p?.gender ?? "male",
    heightCm: p?.heightCm ?? 170, weightKg: p?.weightKg ?? 75,
    targetWeightKg: p?.targetWeightKg ?? 70, waistCm: p?.waistCm ?? "",
    activityLevel: p?.activityLevel ?? "Lightly active",
    goal: p?.goal ?? "Lose body fat",
    dietaryPreferences: p?.dietaryPreferences ?? "", allergies: p?.allergies ?? "",
    waterTargetMl: p?.waterTargetMl ?? 2500, stepGoal: p?.stepGoal ?? 8000,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const set = (k: string, v: string | number) => {
    setF((s) => ({ ...s, [k]: v })); setSaved(false);
    setErrors((e) => ({ ...e, [k]: "" }));
  };
  const profile: Profile = {
    name: f.name.trim(), age: Number(f.age), gender: f.gender as Profile["gender"],
    heightCm: Number(f.heightCm), weightKg: Number(f.weightKg),
    targetWeightKg: Number(f.targetWeightKg),
    waistCm: f.waistCm === "" ? null : Number(f.waistCm),
    activityLevel: f.activityLevel, goal: f.goal,
    dietaryPreferences: f.dietaryPreferences, allergies: f.allergies,
    waterTargetMl: Number(f.waterTargetMl), stepGoal: Number(f.stepGoal),
  };
  const previewOk = Number(f.heightCm) > 0 && Number(f.weightKg) > 0 && Number(f.age) > 0;
  const a = previewOk ? assess({ ...profile, name: profile.name || "Friend" }) : null;
  const err = (k: string) => errors[k]
    ? <p className="field-error" role="alert">{errors[k]}</p> : null;
  const num = (label: string, k: keyof typeof f, step = "1") => (
    <div><label htmlFor={`pf-${k}`}>{label}</label>
      <input id={`pf-${k}`} type="number" step={step} value={f[k] as number}
        aria-invalid={Boolean(errors[k])}
        onChange={(e) => set(k, e.target.value)} />{err(k)}</div>
  );
  return (
    <form noValidate onSubmit={(e) => {
      e.preventDefault();
      const found = validateProfile(f);
      setErrors(found);
      if (Object.keys(found).length) {
        document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
        return;
      }
      setState((s) => ({
        ...s, profile,
        measurements: s.measurements.length ? s.measurements
          : [{ id: uid(), date: today(), weightKg: profile.weightKg, waistCm: profile.waistCm }],
      }));
      setSaved(true);
      onSaved?.();
    }}>
      <div className="form-grid">
        <div><label htmlFor="pf-name">Your name *</label>
          <input id="pf-name" value={f.name} aria-invalid={Boolean(errors.name)}
            onChange={(e) => set("name", e.target.value)} placeholder="e.g. Shariful" />{err("name")}</div>
        {num("Age (years) *", "age")}
        <div><label htmlFor="pf-gender">Gender *</label>
          <select id="pf-gender" value={f.gender} onChange={(e) => set("gender", e.target.value)}>
            <option value="male">Male</option><option value="female">Female</option>
            <option value="other">Other</option>
          </select>{err("gender")}</div>
        {num("Height (cm) *", "heightCm")}
        {num("Current weight (kg) *", "weightKg", "0.1")}
        {num("Target weight (kg) *", "targetWeightKg", "0.1")}
        {num("Waist (cm, optional)", "waistCm", "0.1")}
        <div><label htmlFor="pf-activity">Activity level *</label>
          <select id="pf-activity" value={f.activityLevel} onChange={(e) => set("activityLevel", e.target.value)}>
            {Object.keys(ACTIVITY_LEVELS).map((x) => <option key={x}>{x}</option>)}
          </select>{err("activityLevel")}</div>
        <div><label htmlFor="pf-goal">Goal *</label>
          <select id="pf-goal" value={f.goal} onChange={(e) => set("goal", e.target.value)}>
            {GOALS.map((x) => <option key={x}>{x}</option>)}
          </select>{err("goal")}</div>
        <div><label htmlFor="pf-diet">Dietary preferences</label>
          <input id="pf-diet" value={f.dietaryPreferences} onChange={(e) => set("dietaryPreferences", e.target.value)} placeholder="e.g. less spicy, no beef" /></div>
        <div><label htmlFor="pf-allergies">Allergies / restrictions</label>
          <input id="pf-allergies" value={f.allergies} onChange={(e) => set("allergies", e.target.value)} placeholder="e.g. prawn, lactose" /></div>
        {num("Daily water target (ml)", "waterTargetMl", "100")}
        {num("Daily step goal", "stepGoal", "500")}
      </div>
      {a ? (
        <>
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
        </>
      ) : (
        <p className="muted" style={{ marginTop: "1rem" }}>
          Enter your age, height and weight to preview BMI, TDEE and your calorie target.
        </p>
      )}
      <button className="btn" type="submit">
        {submitLabel ?? (p ? "Save profile" : "Start tracking")}</button>
      {saved && !onSaved && <span className="muted" role="status" style={{ marginLeft: ".6rem" }}>Saved ✓</span>}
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
      <p className="eyebrow">Home · Dashboard</p>
      <h1>{tr(state.settings.language, "greeting")}, {p.name.split(" ")[0]} 👋</h1>
      <p className="muted">{new Date().toLocaleDateString(undefined,
        { weekday: "long", day: "numeric", month: "long" })} · Goal: {p.goal} ·
        {" "}{r1(p.weightKg)} kg → {r1(p.targetWeightKg)} kg
        {mode === "demo" ? " · Demo mode" : ""}</p>
      <div className="grid grid2">
        <section className="card">
          <h2>{tr(state.settings.language, "todaysCalories")}</h2>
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
              <div className="muted">{remaining >= 0 ? tr(state.settings.language, "remaining") : "over target — one day won't ruin progress"}</div>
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
            <h2>{tr(state.settings.language, "movementWater")}</h2>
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
        <div className="spread"><h2>{tr(state.settings.language, "dailyHabits")}</h2>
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
  const { state, setState } = useStore();
  const foods = allFoods(state);
  const [q, setQ] = useState("");
  const [food, setFood] = useState<Food | null>(null);
  const [grams, setGrams] = useState(100);
  const [servings, setServings] = useState(1);
  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    return foods.filter((f) => f.name.toLowerCase().includes(needle)
      || f.category.toLowerCase().includes(needle)).slice(0, 12);
  }, [q, foods]);
  const recentNames = [...new Set([...state.entries].reverse().map((e) => e.foodName))].slice(0, 5);
  const pick = (f: Food) => { setFood(f); setGrams(f.servingGrams); setServings(1); };
  const toggleFav = (name: string) => setState((st) => ({
    ...st, favourites: st.favourites.includes(name)
      ? st.favourites.filter((x) => x !== name) : [...st.favourites, name],
  }));
  const quick = [...new Set([...state.favourites, ...recentNames])]
    .map((n) => foods.find((f) => f.name === n)).filter(Boolean) as Food[];
  return (
    <div>
      {quick.length > 0 && !food && (
        <div style={{ marginBottom: ".5rem" }}>
          <span className="muted">★ Favourites &amp; recent: </span>
          {quick.slice(0, 8).map((f) => (
            <button key={f.name} type="button" className="btn ghost small" style={{ margin: ".15rem" }}
              onClick={() => pick(f)}>{state.favourites.includes(f.name) ? "★ " : ""}{f.name}</button>
          ))}
        </div>
      )}
      <label htmlFor="food-search">Search Bangladeshi foods (incl. your custom foods)</label>
      <input id="food-search" value={q} placeholder="e.g. rui, dal, ruti, khichuri…"
        onChange={(e) => { setQ(e.target.value); setFood(null); }} />
      {results.length > 0 && !food && (
        <div className="search-results">
          {results.map((f) => (
            <button key={f.name} type="button" onClick={() => pick(f)}>
              <span>{f.name} <span className="muted">· {f.category}</span>
                {foodFlags(f).map((fl) => <> <span key={fl} className="tag">{flagLabel(fl)}</span></>)}</span>
              <span className="muted">{r0(f.calories)} kcal/100g</span>
            </button>
          ))}
        </div>
      )}
      {food && (
        <div style={{ marginTop: ".7rem" }}>
          <p style={{ margin: ".2rem 0" }}><strong>{food.name}</strong>{" "}
            <button type="button" className="btn ghost small" onClick={() => toggleFav(food.name)}
              aria-label="Toggle favourite">{state.favourites.includes(food.name) ? "★ Favourite" : "☆ Favourite"}</button>{" "}
            <span className="muted">({food.servingLabel} ≈ {food.servingGrams}g ·{" "}
              {r0(food.calories)} kcal, {r1(food.protein)}g protein per 100g)</span>
            {foodFlags(food).map((fl) => <> <span key={fl} className="tag">{flagLabel(fl)}</span></>)}
          </p>
          {alternativeFor(food) && (
            <p className="muted">Lighter alternative: <strong>{alternativeFor(food)!.name}</strong>
              {" "}({r0(alternativeFor(food)!.calories)} vs {r0(food.calories)} kcal/100g){" "}
              <button type="button" className="btn ghost small" onClick={() => pick(alternativeFor(food)!)}>Use instead</button></p>
          )}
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

function CustomFoodForm() {
  const { state, setState } = useStore();
  const [f, setF] = useState({ name: "", calories: 150, protein: 5, carbs: 20, fat: 5, fibre: 2, servingGrams: 100 });
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }));
  return (
    <details style={{ marginTop: "1rem" }}>
      <summary style={{ cursor: "pointer", fontWeight: 700 }}>+ Add a custom food (per 100g)</summary>
      <div className="form-grid" style={{ marginTop: ".7rem" }}>
        <div><label>Food name</label><input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Ammu's chicken curry" /></div>
        {(["calories", "protein", "carbs", "fat", "fibre", "servingGrams"] as const).map((k) => (
          <div key={k}><label>{k === "servingGrams" ? "Typical serving (g)" : `${k[0].toUpperCase()}${k.slice(1)} per 100g`}</label>
            <input type="number" min="0" step="0.1" value={f[k]} onChange={(e) => set(k, e.target.value)} /></div>
        ))}
      </div>
      <button className="btn secondary" style={{ marginTop: ".7rem" }} disabled={!f.name.trim()}
        onClick={() => {
          const food = { id: uid(), name: f.name.trim(), category: "Custom",
            calories: Number(f.calories), protein: Number(f.protein), carbs: Number(f.carbs),
            fat: Number(f.fat), fibre: Number(f.fibre),
            servingGrams: Number(f.servingGrams) || 100, servingLabel: "1 serving" };
          setState((st) => ({ ...st, customFoods: [...st.customFoods.filter((c) => c.name !== food.name), food] }));
          setF({ ...f, name: "" });
        }}>Save custom food</button>
      {state.customFoods.length > 0 && (
        <ul className="list">{state.customFoods.map((c) => (
          <li key={c.id}><span>{c.name} <span className="muted">· {r0(c.calories)} kcal/100g</span></span>
            <button className="btn danger small" aria-label={`Delete ${c.name}`}
              onClick={() => setState((st) => ({ ...st, customFoods: st.customFoods.filter((x) => x.id !== c.id) }))}>✕</button></li>
        ))}</ul>
      )}
    </details>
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
      <p className="eyebrow">Diary</p>
      <h1>{tr(state.settings.language, "foodDiary")}</h1>
      <div className="card">
        <div className="form-grid">
          <div><label htmlFor="diary-date">Date</label>
            <input id="diary-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div><label htmlFor="diary-meal">Meal</label>
            <select id="diary-meal" value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>
              {MEALS.map((m) => <option key={m}>{m}</option>)}
            </select></div>
        </div>
        <div style={{ marginTop: ".8rem" }}><FoodPicker onAdd={add} /><CustomFoodForm /></div>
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
  const ai = aiStatus({ mode, signedIn: Boolean(userEmail) });
  const scanCalories = items.reduce((s, i) => s + (i.food.calories * i.grams) / 100, 0);

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      setPreview(url);
      fileData.current = url.split(",")[1] ?? "";
      setStatus(ai === "connected"
        ? "Photo ready. Tick consent, then tap “Analyze with AI” — or add the items manually below."
        : "Photo ready. AI recognition is not connected in this deployment — confirm the items manually below (we never fake recognition).");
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
      if (data?.error) throw new Error(String(data.error));
      const found: ScanItem[] = [];
      for (const d of data?.items ?? []) {
        const food = allFoods(state).find((f) => f.name === d.name)
          ?? allFoods(state).find((f) => f.name.toLowerCase().includes(String(d.name).toLowerCase()));
        if (food) found.push({
          food, grams: Math.round(d.estimated_grams) || food.servingGrams,
          confidence: d.confidence ?? null,
        });
      }
      setItems(found);
      setStatus(found.length
        ? "AI suggestions below — please check items and portions before saving."
        : "AI couldn't match items to the food database. Add them manually below.");
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setStatus(code === "vision_ai_not_configured"
        ? "AI is connected to Supabase but the vision key is not set yet (VISION_AI_API_KEY secret). Confirm items manually below."
        : "AI analysis unavailable right now (Edge Function not deployed, or the vision service failed). Confirm items manually below — nothing is lost.");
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
      <p className="eyebrow">Scanner · AI food recognition</p>
      <h1>Food scanner</h1>
      <p className="muted">Photograph your meal, let AI suggest what&apos;s on the plate,
        confirm the portions, and save it to your diary.</p>

      {ai === "connected" ? (
        <div className="notice ok" role="status">
          <strong>✦ AI scanner connected.</strong> Signed in as {userEmail} — photos
          are analyzed by the <code>analyze-food-photo</code> Edge Function after
          you tick consent. Results are suggestions: always confirm portions.
        </div>
      ) : ai === "needs-sign-in" ? (
        <div className="notice" role="status">
          <strong>AI scanner is set up but needs your account.</strong> You entered
          as a guest, so automatic recognition is off. Exit guest mode in
          Profile and log in with your account to enable AI analysis — or
          confirm items manually below.
        </div>
      ) : (
        <div className="notice" role="status">
          <strong>AI scanner not connected in demo mode.</strong> This deployment
          has no Supabase backend yet, so automatic food recognition is off and
          we never fake it. You can still use the scanner fully with manual
          item confirmation below.
          <br /><strong>To enable AI:</strong> 1) create a Supabase project and run
          the SQL migrations, 2) set <code>NEXT_PUBLIC_SUPABASE_URL</code> +{" "}
          <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in Vercel, 3) deploy the{" "}
          <code>analyze-food-photo</code> Edge Function and set the{" "}
          <code>VISION_AI_API_KEY</code> secret. Full steps:{" "}
          <code>docs/DEPLOYMENT.md</code> in the project.
        </div>
      )}

      <section className="card">
        <div className="form-grid">
          <div><label htmlFor="scan-meal">Meal</label>
            <select id="scan-meal" value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>
              {MEALS.map((m) => <option key={m}>{m}</option>)}
            </select></div>
          <div><label>Remaining today</label>
            <p style={{ margin: ".35rem 0" }}><strong>
              {r0(Math.max(0, a.calorieTarget - t.calories))} kcal</strong>{" "}
              <span className="muted">of {r0(a.calorieTarget)} kcal target</span></p></div>
        </div>

        <label className="dropzone" htmlFor="scan-photo"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files?.[0]); }}>
          {preview ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img className="preview" src={preview} alt="Your meal" />
          ) : (
            <>
              <span className="dropzone-icon" aria-hidden>📷</span>
              <strong>Tap to take / upload a meal photo</strong>
              <span className="muted">or drag &amp; drop it here — rice, fish curry,
                dal, sabzi, anything on your plate</span>
            </>
          )}
        </label>
        <input id="scan-photo" ref={fileRef} type="file" accept="image/*"
          capture="environment" style={{ display: "none" }}
          onChange={(e) => onFile(e.target.files?.[0])} />
        {preview && (
          <button className="btn ghost small" style={{ marginTop: ".5rem" }}
            onClick={() => fileRef.current?.click()}>Use a different photo</button>
        )}
        {status && <p className="muted" role="status">{status}</p>}

        <label className="check" style={{ color: "var(--ink)", fontSize: ".95rem" }}>
          <input type="checkbox" disabled={ai !== "connected"}
            checked={state.settings.aiConsent}
            onChange={(e) => setState((st) => ({ ...st, settings: { ...st.settings, aiConsent: e.target.checked } }))} />
          I consent to sending this photo to the AI vision service for analysis.
          It is used only to identify foods in this meal.
        </label>
        <button className="btn auth-primary" disabled={busy || ai !== "connected" || !preview || !state.settings.aiConsent}
          onClick={analyze}>
          {busy ? "Analyzing your meal…" : "✦ Analyze with AI"}
        </button>
        <p className="muted" style={{ marginBottom: 0 }}>
          {ai !== "connected"
            ? "Analyze with AI activates once Supabase + the vision key are connected (see above). Manual confirmation below always works."
            : !preview ? "Add a meal photo first, then analyze."
            : !state.settings.aiConsent ? "Tick consent above to enable AI analysis, or confirm items manually below."
            : "AI will suggest items, portions and confidence — you confirm before anything is saved."}
        </p>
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
                    {foodFlags(i.food).map((fl) => <> <span key={fl} className="tag">{flagLabel(fl)}</span></>)}
                    {alternativeFor(i.food) && <><br /><span className="muted">
                      Lighter alternative: {alternativeFor(i.food)!.name}
                      {" "}({r0(alternativeFor(i.food)!.calories)} vs {r0(i.food.calories)} kcal/100g)</span></>}
                    <br /><span className="muted">
                      P {r1((i.food.protein * i.grams) / 100)}g · C {r1((i.food.carbs * i.grams) / 100)}g ·
                      F {r1((i.food.fat * i.grams) / 100)}g · Fibre {r1((i.food.fibre * i.grams) / 100)}g
                      <br />≈{r0((i.food.calories * i.grams) / 100)} kcal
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
            <button className="btn" onClick={save}>Save to diary ({meal})</button>
          </>
        )}
      </section>
    </>
  );
}


function Reminders() {
  const { state, setState } = useStore();
  const [msg, setMsg] = useState<string | null>(null);
  const enabled = state.settings.reminders;
  const toggle = async () => {
    if (!enabled) {
      if (!("Notification" in window)) { setMsg("Notifications are not supported in this browser."); return; }
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setMsg("Notification permission was not granted."); return; }
      new Notification("FitTrack AI reminders on", { body: "We'll nudge you to drink water and log habits while the app is open." });
    }
    setState((st) => ({ ...st, settings: { ...st.settings, reminders: !enabled } }));
    setMsg(!enabled ? "Reminders on (while the app is open in this browser)." : "Reminders off.");
  };
  React.useEffect(() => {
    if (!enabled || !("Notification" in window) || Notification.permission !== "granted") return;
    const hours = Math.max(1, state.settings.waterReminderHours);
    const id = setInterval(() => {
      new Notification("💧 Water check", { body: "Have a glass of water and tick off a habit in FitTrack AI." });
    }, hours * 3600000);
    return () => clearInterval(id);
  }, [enabled, state.settings.waterReminderHours]);
  return (
    <div style={{ marginTop: ".6rem" }}>
      <div className="row">
        <button className="btn ghost small" onClick={toggle}>
          {enabled ? "🔔 Reminders on — turn off" : "🔕 Enable water/habit reminders"}</button>
        <label style={{ margin: 0 }}>Every
          <input aria-label="Water reminder interval hours" type="number" min="1" max="12"
            style={{ width: 64, margin: "0 .4rem" }} value={state.settings.waterReminderHours}
            onChange={(e) => setState((st) => ({ ...st, settings: { ...st.settings, waterReminderHours: Math.min(12, Math.max(1, Number(e.target.value) || 2)) } }))} />
          hours</label>
      </div>
      {msg && <p className="muted" role="status">{msg}</p>}
      <p className="muted">Browser reminders work while the app is open. True push notifications (app closed) need a push service — see roadmap in README.</p>
    </div>
  );
}

function Activity() {
  const { state, setState } = useStore();
  const p = state.profile!;
  const [date, setDate] = useState(today());
  const day = state.days[date] ?? { date, steps: 0, walkingMinutes: 0, waterMl: 0 };
  const [exType, setExType] = useState("Walking");
  const [exMin, setExMin] = useState(30);
  const [bed, setBed] = useState("23:00");
  const [wake, setWake] = useState("06:30");
  const [quality, setQuality] = useState(4);
  const [newHabit, setNewHabit] = useState("");
  const [restDay, setRestDay] = useState(false);
  const sleepWeek = state.sleeps.filter((x) => datesBack(7).includes(x.date));
  const avgSleep = sleepWeek.length ? sleepWeek.reduce((x, y) => x + sleepHours(y.bedtime, y.wakeTime), 0) / sleepWeek.length : 0;
  const bedtimes = sleepWeek.map((x) => { const [h, m] = x.bedtime.split(":").map(Number); return (h * 60 + m + 720) % 1440; });
  const bedSpread = bedtimes.length > 1 ? Math.max(...bedtimes) - Math.min(...bedtimes) : 0;
  const yesterday = datesBack(2)[0];
  const missedYesterday = state.habits.filter((h) => !(state.completions[yesterday] ?? []).includes(h.id));
  const setDay = (patch: Partial<typeof day>) => setState((s) => ({
    ...s, days: { ...s.days, [date]: { ...day, ...patch, date } },
  }));
  const todaysExercise = state.exercises.filter((e) => e.date === date);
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
      <p className="eyebrow">Activity</p>
      <h1>Activity</h1>
      <div className="card"><label htmlFor="activity-date">Date (history)</label>
        <input id="activity-date" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
        <p className="muted" style={{ marginBottom: 0 }}>Active minutes: {day.walkingMinutes + todaysExercise.reduce((x, e) => x + e.minutes, 0)} (walking + exercise) ·
          Exercise calories: ≈{r0(todaysExercise.reduce((x, e) => x + e.calories, 0))} kcal (estimate)</p></div>
      <div className="grid grid2">
        <section className="card">
          <h2>Steps &amp; walking</h2>
          <Bar label="Steps" value={day.steps} target={p.stepGoal} unit="" />
          <div className="form-grid">
            <div><label>Steps</label>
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
                  id: uid(), date, type: exType, minutes: exMin,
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
            <p className="muted">Target {r0(p.waterTargetMl)} ml — adjust it in Profile to suit you.
              Last 7 days: {datesBack(7).map((d) => `${d.slice(5)}: ${state.days[d]?.waterMl ?? 0}ml`).join(" · ")}</p>
            <Reminders />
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
            <label className="check" style={{ color: "var(--ink)", fontSize: ".95rem" }}>
              <input type="checkbox" checked={restDay} onChange={(e) => setRestDay(e.target.checked)} />
              Rest day (no exercise planned)</label>
            <button className="btn" onClick={() => setState((s) => ({
              ...s, sleeps: [...s.sleeps.filter((x) => x.date !== date),
                { id: uid(), date, bedtime: bed, wakeTime: wake, quality, restDay }],
            }))}>Save sleep</button>
            {sleepWeek.length > 0 && <p className="muted">7-day average {r1(avgSleep)}h ·
              bedtime consistency: within {bedSpread} min {bedSpread <= 60 ? "(consistent ✓)" : "(try a steadier bedtime)"} ·
              rest days this week: {sleepWeek.filter((x) => x.restDay).length}</p>}
            {state.sleeps.length > 0 && (
              <ul className="list">{[...state.sleeps].reverse().slice(0, 5).map((x) => (
                <li key={x.id}><span>{x.date}{x.restDay ? " · rest day" : ""}</span>
                  <span className="muted">{x.bedtime} → {x.wakeTime} ({r1(sleepHours(x.bedtime, x.wakeTime))}h, {x.quality}/5)</span></li>
              ))}</ul>
            )}
          </section>
        </div>
      </div>
      <section className="card">
        <h2>Habits &amp; streaks</h2>
        <p className="muted">This week: {Math.round((datesBack(7).reduce((x, d) => x + (state.completions[d]?.length ?? 0), 0) / Math.max(1, 7 * state.habits.length)) * 100)}% completed
          {missedYesterday.length ? ` · Missed yesterday: ${missedYesterday.map((h) => h.name).join(", ")}` : " · All habits done yesterday ✓"}</p>
        <ul className="list">
          {state.habits.map((h) => {
            const doneToday = (state.completions[date] ?? []).includes(h.id);
            return (
              <li key={h.id}>
                <label className="check" style={{ color: "var(--ink)", fontSize: "1rem", padding: 0 }}>
                  <input type="checkbox" checked={doneToday} onChange={() => setState((s) => {
                    const cur = s.completions[date] ?? [];
                    const next = cur.includes(h.id) ? cur.filter((x) => x !== h.id) : [...cur, h.id];
                    return { ...s, completions: { ...s.completions, [date]: next } };
                  })} /> {h.name}
                </label>
                <span className="row"><span className="tag">🔥 {streak(h.id)} day{streak(h.id) === 1 ? "" : "s"}</span>
                <span className="tag">{datesBack(7).filter((d) => (state.completions[d] ?? []).includes(h.id)).length}/7 this week</span>
                <button className="btn danger small" aria-label={`Delete habit ${h.name}`}
                  onClick={() => setState((s) => ({ ...s, habits: s.habits.filter((x) => x.id !== h.id) }))}>✕</button></span>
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
      <p className="eyebrow">Progress</p>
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
                  <span>{r1(m.weightKg)} kg · BMI {r1(m.weightKg / Math.pow(p.heightCm / 100, 2))}{m.waistCm ? ` · waist ${r1(m.waistCm)} cm` : ""}</span></li>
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
          <MonthlyReport />
          <p className="muted">Measurements are yours; calorie and activity figures are estimates.
            {loggedDays.length < 4
              ? " Log food on more days for a sharper picture."
              : " Consistent logging — that's the habit that drives results."}</p>
        </section>
      </div>
    </>
  );
}


function MonthlyReport() {
  const { state } = useStore();
  const p = state.profile!;
  const dates = datesBack(30);
  const r = reportRange(state, dates) as Record<string, number>;
  const ms = [...state.measurements].sort((x, y) => x.date.localeCompare(y.date));
  const inMonth = ms.filter((m) => dates.includes(m.date));
  const weightChange = inMonth.length > 1 ? inMonth[inMonth.length - 1].weightKg - inMonth[0].weightKg : null;
  const waistRows = inMonth.filter((m) => m.waistCm);
  const waistChange = waistRows.length > 1 ? (waistRows[waistRows.length - 1].waistCm! - waistRows[0].waistCm!) : null;
  const exportCsv = () => {
    const rows: unknown[][] = [["date", "calories_kcal", "protein_g", "carbs_g", "fat_g", "fibre_g", "steps", "water_ml", "weight_kg", "waist_cm"]];
    for (const d of dates) {
      const t = totals(state.entries, d);
      const m = state.measurements.find((x) => x.date === d);
      rows.push([d, t.calories, t.protein, t.carbs, t.fat, t.fibre,
        state.days[d]?.steps ?? 0, state.days[d]?.waterMl ?? 0, m?.weightKg ?? "", m?.waistCm ?? ""]);
    }
    download("fittrack-report-30-days.csv", toCsv(rows), "text/csv");
  };
  return (
    <div style={{ marginTop: "1rem" }}>
      <h3>Monthly report (last 30 days)</h3>
      <table><tbody>
        <tr><td>Days food logged</td><td><strong>{r.loggedDays} / 30</strong></td></tr>
        <tr><td>Avg calories / protein</td><td><strong>{r.avgCalories} kcal · {r.avgProtein}g</strong></td></tr>
        <tr><td>Avg steps / water / sleep</td><td><strong>{r0(r.avgSteps)} · {r0(r.avgWaterMl)} ml · {r.avgSleepHours}h</strong></td></tr>
        <tr><td>Exercise</td><td><strong>{r.exerciseSessions} sessions · {r.exerciseMinutes} min</strong></td></tr>
        <tr><td>Habit completion</td><td><strong>{r.habitPct}%</strong></td></tr>
        <tr><td>Weight change (measured)</td><td><strong>{weightChange == null ? "log more measurements" : `${r1(weightChange)} kg`}</strong></td></tr>
        <tr><td>Waist change (measured)</td><td><strong>{waistChange == null ? "—" : `${r1(waistChange)} cm`}</strong></td></tr>
      </tbody></table>
      <p className="muted">{r.loggedDays >= 20 ? "Excellent consistency — trends here are trustworthy."
        : r.loggedDays >= 10 ? "Good start. More logged days = sharper suggestions."
        : "Log food more days to unlock meaningful monthly trends."}
        {" "}Goal: {p.goal} · {r1(p.weightKg)} → {r1(p.targetWeightKg)} kg.</p>
      <div className="row no-print">
        <button className="btn ghost small" onClick={exportCsv}>⬇ Export 30-day CSV</button>
        <button className="btn ghost small" onClick={() => window.print()}>🖨 Print / save PDF report</button>
      </div>
      <ProgressPhotos />
    </div>
  );
}

function ProgressPhotos() {
  const { state, setState } = useStore();
  const onFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setState((st) => ({
      ...st, progressPhotos: [...st.progressPhotos,
        { id: uid(), date: today(), dataUrl: String(reader.result), note: "" }],
    }));
    reader.readAsDataURL(file);
  };
  return (
    <div style={{ marginTop: "1rem" }}>
      <h3>Progress photos (monthly)</h3>
      <p className="muted">Stored only in this browser for privacy in v1.1. In Supabase mode,
        use the private <code>health-photos</code> bucket from migration 0002 for cloud storage.</p>
      <input type="file" accept="image/*" aria-label="Upload progress photo"
        onChange={(e) => onFile(e.target.files?.[0])} />
      {state.progressPhotos.length > 0 && (
        <div className="row" style={{ marginTop: ".7rem" }}>
          {state.progressPhotos.map((ph) => (
            <figure key={ph.id} style={{ margin: 0, width: 120 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ph.dataUrl} alt={`Progress on ${ph.date}`}
                style={{ width: 120, height: 150, objectFit: "cover", borderRadius: 12 }} />
              <figcaption className="muted">{ph.date}{" "}
                <button className="btn danger small" aria-label="Delete photo"
                  onClick={() => setState((st) => ({ ...st, progressPhotos: st.progressPhotos.filter((x) => x.id !== ph.id) }))}>✕</button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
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
      <p className="eyebrow">Coach</p>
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
      <CoachExtras remaining={remaining} proteinLeft={proteinLeft} />
      <div className="notice">
        FitTrack AI gives general nutrition and lifestyle guidance. It does not diagnose
        medical conditions or replace professional medical advice. Talk to a doctor or
        registered dietitian for personal medical guidance.
      </div>
    </>
  );
}


function CoachExtras({ remaining, proteinLeft }: { remaining: number; proteinLeft: number }) {
  const { state } = useStore();
  const p = state.profile!;
  const a = assess(p);
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const plan = mealPlan(p, a);
  const totalsPlan = planTotals(plan);
  const week = reportRange(state, datesBack(7)) as Record<string, number>;
  return (
    <>
      <section className="card">
        <h2>Ask your coach</h2>
        <div className="row">
          <div style={{ flex: 1, minWidth: 220 }}>
            <input aria-label="Ask the coach" placeholder="e.g. What should I eat for dinner?"
              value={q} onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && q.trim()) setAnswer(coachAnswer(q, { remaining, proteinLeft, target: a.calorieTarget, allergies: p.allergies })); }} />
          </div>
          <button className="btn" disabled={!q.trim()}
            onClick={() => setAnswer(coachAnswer(q, { remaining, proteinLeft, target: a.calorieTarget, allergies: p.allergies }))}>Ask</button>
        </div>
        <div className="row" style={{ marginTop: ".5rem" }}>
          {["Dinner ideas?", "How much protein?", "I can't walk today", "Why is my weight stuck?"].map((x) => (
            <button key={x} className="btn ghost small"
              onClick={() => { setQ(x); setAnswer(coachAnswer(x, { remaining, proteinLeft, target: a.calorieTarget, allergies: p.allergies })); }}>{x}</button>
          ))}
        </div>
        {answer && <p role="status" style={{ marginBottom: 0 }}>{answer}</p>}
        <h3>Weekly review</h3>
        <p className="muted" style={{ margin: 0 }}>
          Logged {week.loggedDays}/7 days · avg {week.avgCalories} kcal · {week.avgProtein}g protein ·
          {" "}{r0(week.avgSteps)} steps · habits {week.habitPct}% · sleep {week.avgSleepHours}h.
          {week.habitPct >= 70 ? " Strong consistency — keep the same routine."
            : week.loggedDays < 4 ? " Focus next week on logging every day; accuracy beats perfection."
            : " Pick one habit to improve next week, not five."}
        </p>
      </section>
      <section className="card">
        <div className="spread"><h2>Full-day meal plan</h2>
          <span className="tag">≈{r0(totalsPlan.kcal)} kcal · {totalsPlan.protein}g protein</span></div>
        <p className="muted">Scaled to your {r0(a.calorieTarget)} kcal target
          {p.allergies ? `, respecting: ${p.allergies}` : ""}. Never a crash diet — adjust portions to hunger.</p>
        {plan.map((m) => (
          <div key={m.meal} style={{ marginBottom: ".6rem" }}>
            <strong>{m.meal}:</strong>{" "}
            {m.items.map((i) => `${i.food} ${i.grams}g`).join(" + ")}
            <br /><span className="muted">{m.note}</span>
          </div>
        ))}
        <h3>Grocery list</h3>
        <p style={{ margin: 0 }}>{groceryList(plan).join(" · ")}</p>
        <button className="btn ghost small" style={{ marginTop: ".6rem" }}
          onClick={() => download("fittrack-grocery-list.txt",
            "FitTrack AI grocery list\n" + groceryList(plan).map((x) => `- ${x}`).join("\n"))}>
          ⬇ Download grocery list</button>
      </section>
      <div className="grid grid2">
        <section className="card">
          <h2>Weekly workout plan</h2>
          <ul className="list">{workoutPlan(p).map((d) => (
            <li key={d.day}><span><strong>{d.day}</strong></span><span className="muted">{d.plan}</span></li>
          ))}</ul>
        </section>
        <section className="card">
          <h2>Bangladeshi recipe ideas</h2>
          {RECIPES.map((r) => (
            <details key={r.name} style={{ marginBottom: ".5rem" }}>
              <summary style={{ cursor: "pointer", fontWeight: 700 }}>{r.name} <span className="muted">· {r.kcal}</span></summary>
              <p className="muted">{r.steps}</p>
            </details>
          ))}
        </section>
      </div>
    </>
  );
}

function ProfilePage({ onExit }: { onExit: () => void }) {
  const { state, replaceState, mode, syncStatus, deleteAllData, userEmail } = useStore();
  const p = state.profile!;
  const a = assess(p);
  const [dataMsg, setDataMsg] = useState<string | null>(null);
  const importFile = (file: File | undefined) => {
    if (!file) return;
    file.text().then((text) => {
      try {
        const parsed = JSON.parse(text);
        replaceState(normalizeState(parsed.state ?? parsed));
        setDataMsg("Data imported successfully.");
      } catch { setDataMsg("Import failed — that file is not a FitTrack AI JSON export."); }
    });
  };
  return (
    <>
      <p className="eyebrow">Profile</p>
      <h1>Profile &amp; settings</h1>
      <section className="card spread">
        <span>
          {mode === "supabase" && userEmail
            ? <>Signed in as <strong>{userEmail}</strong></>
            : <><strong>Demo mode</strong> — you entered as a guest; data is saved in this browser.</>}
          <br /><span className="muted">{syncStatus}</span>
        </span>
        <button className="btn secondary small" onClick={onExit}>
          {mode === "supabase" && userEmail ? "Log out" : "Exit demo / switch account"}
        </button>
      </section>
      <p className="muted">Logging out returns you to the login screen. Your
        {mode === "demo" ? " demo data stays saved in this browser" : " account data stays saved in Supabase"}
        {" "}— log back in any time to continue.</p>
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
          <button className="btn ghost" onClick={() => download("fittrack-export.json",
            JSON.stringify({ app: "FitTrack AI", version: "1.2.0", exportedAt: new Date().toISOString(), state }, null, 2),
            "application/json")}>⬇ Export my data (JSON)</button>
          <label className="btn ghost" style={{ cursor: "pointer" }}>
            ⬆ Import JSON
            <input type="file" accept="application/json" style={{ display: "none" }}
              onChange={(e) => importFile(e.target.files?.[0])} />
          </label>
          <button className="btn ghost" onClick={() => replaceState(sampleState())}>
            Load sample data</button>
          <button className="btn danger" onClick={() => {
            if (confirm("Reset all FitTrack AI data? This cannot be undone.")) {
              replaceState(EMPTY_STATE); onExit();
            }
          }}>Reset all data</button>
          <button className="btn danger" onClick={async () => {
            if (!confirm("Delete ALL your FitTrack AI data" + (mode === "supabase" ? " and your account" : "") + "? This cannot be undone.")) return;
            const err = await deleteAllData();
            if (err) setDataMsg(err); else onExit();
          }}>Delete my data{mode === "supabase" ? " & account" : ""}</button>
        </div>
        {dataMsg && <p className="muted" role="status">{dataMsg}</p>}
        <p className="muted">Language: use the বাংলা/English button in the header.
          AI photo consent and reminders are managed in Scanner/Activity and saved with your settings.</p>
        <p className="muted">
          {mode === "demo"
            ? "Demo data lives only in this browser (localStorage)."
            : "Your data syncs to your Supabase account and is protected by row-level security."}
        </p>
      </section>
    </>
  );
}
