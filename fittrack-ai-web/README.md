# FitTrack AI — Web App (v1.2.0)

AI-powered health & fitness tracking built around **Bangladeshi food**:
calories, weight, activity, water, sleep and habits, with a photo food
scanner and a rule-based coach.

**Track your food. Understand your body. Improve your habits. Build a healthier life.**

## Two modes — works today, scales tomorrow

| | Demo mode (default) | Supabase mode |
|---|---|---|
| Setup | None | Create a free Supabase project + set 2 env vars |
| Accounts | Login screen first, then “Continue in demo mode” (no password, clearly labelled — accounts need Supabase) | Email/password login & sign-up, forgot password |
| Data | Saved in the visitor's browser (localStorage) | Synced per user to PostgreSQL, protected by row-level security |
| Scanner | Photo preview + manual item confirmation | + AI analysis via Edge Function (needs vision API key) |
| Best for | Sharing a link today, personal use | Real multi-user product |

**Entry flow (v1.2):** opening the app shows **1) Login** (or continue in
demo mode) → **2) Health profile** (name, age, gender, height, current
weight, target weight, waist, activity, goal — with live BMI/BMR/TDEE/
calorie-target preview and validation) → **3) Enter app**. Returning users
go straight in. Every section has its own page and shareable hash link:
`#/home`, `#/scanner`, `#/diary`, `#/activity`, `#/progress`, `#/coach`,
`#/profile` (refresh/back-button safe; deep links route through login +
setup first). Log out / exit demo from Profile without deleting data.

The app detects the mode automatically: if `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY` are set, it's in Supabase mode; otherwise
demo mode. The current mode is always shown in the header.

## Quick start (local)

```bash
npm install
npm run dev        # http://localhost:3000
```

Production build + quality checks:

```bash
npm test           # unit tests (health maths + entry flow/routing)
npm run typecheck
npm run lint
npm run build
npm start
```

## Deploy to Vercel (shareable link)

**Option A — GitHub (recommended):**
1. Push this folder to a GitHub repository.
2. Go to [vercel.com](https://vercel.com) → **Add New → Project** → import the repo.
3. Framework preset: **Next.js** (auto-detected). No build settings to change.
4. (Optional, for Supabase mode) Add the two environment variables below.
5. Click **Deploy**. You get a public `https://your-app.vercel.app` link to share.

**Option B — Vercel CLI:**
```bash
npm i -g vercel
vercel          # first deploy (preview)
vercel --prod   # production link
```

Deploying with **no env vars** gives you the demo-mode app immediately —
anyone with the link can use it, with data kept in their own browser.

## Enable Supabase mode (multi-user)

1. Create a free project at [supabase.com](https://supabase.com).
2. In the Supabase dashboard → **SQL Editor**, run:
   - `supabase/migrations/0001_init.sql` (tables + row-level security)
   - `supabase/migrations/0002_complete_web_app.sql` (custom foods, favourites,
     settings, private photo bucket, delete-account RPC)
   - `supabase/seed.sql` (49 Bangladeshi foods)
3. In **Project Settings → API**, copy the **Project URL** and **anon public key**.
4. Set environment variables (locally in `.env.local`, or in Vercel →
   Project → Settings → Environment Variables):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```
5. Supabase → Authentication → URL Configuration: add
   `https://your-app.vercel.app/auth/callback` to Redirect URLs
   (email confirmation + password reset).
6. Redeploy. The app now shows sign-in; each user's profile, diary,
   measurements, activity, water, sleep, habits, custom foods, favourites
   and settings sync to their account.
   If a visitor already has demo data in their browser, it is kept and
   pushed to their new account on first sign-in.

> The anon key is safe to expose in the browser — row-level security in the
> schema ensures users can only read/write their own rows. Never expose the
> `service_role` key.

### Enable AI food scanning

The scanner calls a Supabase Edge Function that talks to a vision AI provider
server-side, so your AI key never reaches the browser.

```bash
npm i -g supabase            # or use the dashboard
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy analyze-food-photo
supabase secrets set VISION_AI_API_KEY=your-vision-api-key
# Optional: choose the vision model (default gpt-4o-mini, OpenAI-compatible API):
supabase secrets set VISION_AI_MODEL=gpt-4o-mini
```

Until this is set up, the scanner still works with manual item confirmation —
it never fakes AI recognition.

## Features (v1.2.0 — see `docs/REQUIREMENTS_REVIEW.md` for the PRD audit)

- **Entry flow** — login → health profile → app, hash-routed pages,
  logout/exit-demo, returning-user fast entry
- **Onboarding/profile** — BMI, BMR (Mifflin-St Jeor), TDEE, safe calorie &
  macro targets, goal timeline (all labelled as estimates)
- **Dashboard** — calorie ring, macro bars, steps, water, habits, daily tip
- **Food diary** — 6 meal categories, searchable 49-item Bangladeshi food
  database, servings/grams portions, edit/delete, daily totals
- **Scanner** — dedicated page with big photo upload/camera area,
  AI-integration status panel (connected / sign-in needed / demo setup
  steps), “Analyze with AI” with consent gate, AI suggestions with
  confidence (Supabase mode), macros, uncertainty range, flags,
  alternatives, confirm-before-save; manual confirmation in demo mode
- **Activity** — steps/walking, exercise log, water tracker, sleep log,
  habits with streaks
- **Progress** — weight/waist logging, SVG trend chart, weekly report
- **Coach** — meal suggestions from remaining calories/protein, smart swaps,
  portion guide, medical disclaimer
- **Diary extras** — custom foods, ★ favourites + recent foods,
  high-oil/high-sugar flags with lighter alternatives
- **Coach extras** — Q&A, weekly review, full-day meal plan + grocery list,
  weekly workout plan, Bangladeshi recipes
- **Reports** — daily/weekly/monthly, 30-day CSV export, print/PDF,
  BMI history, progress photos (local)
- **Settings & privacy** — edit profile/targets, EN/বাংলা toggle, JSON
  export/import, delete data & account, password reset, AI-consent gate,
  opt-in browser reminders, privacy/terms pages
- **PWA** — installable, offline app shell (service worker), SEO/OpenGraph,
  security headers, Docker + GitHub CI

## Architecture

```
app/page.tsx        All screens (Home, Scanner, Diary, Activity, Progress, Coach, Profile)
app/privacy|terms   Privacy policy + terms/medical disclaimer
app/auth/callback   Email confirmation + password-recovery handler
app/manifest.ts     PWA manifest (service worker: public/sw.js)
lib/calc.mjs        Pure health/nutrition maths (unit-tested, tests/calc.test.mjs)
lib/entry.mjs       Entry state machine + hash routing + AI status (tests/entry.test.mjs)
lib/features.ts     Meal plan, grocery, workout, recipes, coach Q&A, i18n (EN/বাংলা)
app/globals.css     Hand-rolled CSS design system (mobile-first, no UI library)
lib/types.ts        Domain types + app state shape
lib/foods.ts        Bundled Bangladeshi food database (from supabase/seed.sql)
lib/health.ts       BMI / BMR / TDEE / target calculations
lib/store.tsx       State provider: localStorage persistence + Supabase auth/sync
lib/sync.ts         Supabase pull/push mapping to the SQL schema
lib/supabase.ts     Client factory + mode detection
lib/sample.ts       Clearly-labelled sample data
supabase/           Migration (16 tables + RLS), food seed, analyze-food-photo Edge Function
```

Stack: Next.js 14 (App Router) + React 18 + TypeScript + `@supabase/supabase-js`.
No chart/UI libraries — SVG ring/chart and CSS are hand-rolled, so the bundle
stays small (~172 kB first load).

**Sync model (v1):** on sign-in the app pulls the user's full state; changes
are pushed back debounced (replace-rows per user). Simple and correct for a
personal health app. All entities sync: profile, diary, measurements, daily
steps/walking, exercise, water, sleep, habits and completions.

## Honest limitations / next steps

- Nutrition values are **estimates** for typical preparations; refine with
  USDA FoodData Central + local data.
- Photo scanning estimates portions — it cannot see oil or hidden ingredients;
  the app shows a calorie range and asks users to confirm.
- Sync is whole-state replace, not real-time multi-device merging; editing on
  two devices simultaneously can overwrite. Fine for v1.
- Future phase (needs external services/hardware): barcode database,
  Health Connect/wearables, FCM push (app closed), family profiles,
  conversational LLM coach, social login. Browser reminders and a
  rule/keyword coach ship today; progress photos are local-only in the UI
  (private cloud bucket + policies are ready in migration 0002).
- Bengali covers navigation + key headings via an extensible dictionary;
  full translation is ongoing.
- Coach suggestions are rule-based and never replace medical advice.
- Full audit: `docs/REQUIREMENTS_REVIEW.md` · Deploy: `docs/DEPLOYMENT.md` ·
  Changes: `CHANGELOG.md`
