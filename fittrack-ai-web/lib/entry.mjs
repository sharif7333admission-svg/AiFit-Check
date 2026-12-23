// Pure entry-flow + hash-routing logic for FitTrack AI.
// Kept dependency-free (.mjs) so it is unit-tested with node:test,
// exactly like lib/calc.mjs. The UI in app/page.tsx is a thin shell
// over these decisions — this is what prevents the v1.1 bug where
// nav tabs highlighted but the homepage/onboarding always rendered.

export const VIEWS = [
  "home", "scanner", "diary", "activity", "progress", "coach", "profile",
];

/** "#/scanner" -> "scanner"; anything unknown/empty -> null. */
export function parseHashRoute(hash) {
  if (!hash || typeof hash !== "string") return null;
  const clean = hash.replace(/^#\/?/, "").split(/[/?]/)[0].trim().toLowerCase();
  return VIEWS.includes(clean) ? clean : null;
}

/** "scanner" -> "#/scanner" (unknown views fall back to home). */
export function hashForView(view) {
  return `#/${VIEWS.includes(view) ? view : "home"}`;
}

const num = (v) => (v === "" || v == null ? NaN : Number(v));
const inRange = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;

/**
 * Validate the health-profile form. Returns an errors object keyed by
 * field name; empty object = valid. Waist is optional.
 */
export function validateProfile(f) {
  const errors = {};
  if (!f || typeof f !== "object") return { form: "Profile is missing." };
  if (!String(f.name ?? "").trim()) errors.name = "Please enter your name.";
  if (!["male", "female", "other"].includes(f.gender))
    errors.gender = "Please choose an option.";
  if (!inRange(num(f.age), 5, 120))
    errors.age = "Age must be between 5 and 120 years.";
  if (!inRange(num(f.heightCm), 100, 250))
    errors.heightCm = "Height must be between 100 and 250 cm.";
  if (!inRange(num(f.weightKg), 25, 400))
    errors.weightKg = "Current weight must be between 25 and 400 kg.";
  if (!inRange(num(f.targetWeightKg), 25, 400))
    errors.targetWeightKg = "Target weight must be between 25 and 400 kg.";
  if (f.waistCm !== "" && f.waistCm != null && !inRange(num(f.waistCm), 40, 250))
    errors.waistCm = "Waist must be between 40 and 250 cm, or left blank.";
  if (!String(f.activityLevel ?? "").trim())
    errors.activityLevel = "Please choose your activity level.";
  if (!String(f.goal ?? "").trim()) errors.goal = "Please choose your goal.";
  if (f.waterTargetMl != null && f.waterTargetMl !== "" &&
      !inRange(num(f.waterTargetMl), 500, 6000))
    errors.waterTargetMl = "Water target must be between 500 and 6000 ml.";
  if (f.stepGoal != null && f.stepGoal !== "" &&
      !inRange(num(f.stepGoal), 1000, 50000))
    errors.stepGoal = "Step goal must be between 1,000 and 50,000.";
  return errors;
}

/** A saved profile only counts if its required health fields are valid. */
export function isProfileComplete(profile) {
  return Boolean(profile) && Object.keys(validateProfile(profile)).length === 0;
}

/**
 * The entry state machine. Exactly one screen is shown:
 *   "login" — not entered yet (no demo entry, not signed in)
 *   "setup" — entered/signed in, but health profile incomplete
 *   "app"   — entered/signed in AND health profile complete
 * Existing demo users (profile saved, no entry record) are migrated
 * by the UI passing entered=true for them; an explicit exit records
 * entered=false, which lands back on "login" without deleting data.
 */
export function entryStep({ entered = false, signedIn = false, profile = null } = {}) {
  if (!entered && !signedIn) return "login";
  return isProfileComplete(profile) ? "app" : "setup";
}

/**
 * Scanner AI integration status — never fakes recognition:
 *   "connected"      Supabase configured + signed in -> Edge Function
 *   "needs-sign-in"  Supabase configured, guest -> sign in to enable
 *   "demo"           no Supabase env vars -> manual confirmation only
 */
export function aiStatus({ mode = "demo", signedIn = false } = {}) {
  if (mode !== "supabase") return "demo";
  return signedIn ? "connected" : "needs-sign-in";
}
