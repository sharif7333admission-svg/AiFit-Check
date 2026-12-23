# FitTrack AI web — PRD requirements review

Audit of v1.0.0 against PRD v1.0, verified by reading the code
(`app/page.tsx`, `lib/{types,health,foods,store,sync,sample}.ts(x)`,
`supabase/migrations/0001_init.sql`, `supabase/seed.sql`,
`supabase/functions/analyze-food-photo/index.ts`) — not by trusting the README.
**Before** = v1.0.0 as found. **After** = v1.1.0; **v1.2.0** adds the
entry-flow/navigation rows 54–57 below (live-user feedback fix).
Status: ✅ Done · 🟡 Partial · ❌ Missing · 🔮 Future phase (external service/hardware).

## Matrix

| # | PRD requirement | Before | After | Evidence / notes |
|---|---|---|---|---|
| 1 | Registration/login | ✅ | ✅ | v1.2: login-first entry screen (`LoginScreen`); Supabase email/password + forgot password; demo mode = labelled “Continue in demo mode”, no fake auth |
| 2 | Password reset + auth callback | ❌ | ✅ | `resetPassword` in store, `/auth/callback` page (recovery + confirmation) |
| 3 | Profile fields (age/gender/height/weight/target/waist/activity/diet/allergies/goal) | ✅ | ✅ | `ProfileForm` in `app/page.tsx` |
| 4 | BMI/BMR/TDEE/calorie target/timeline, estimates labelled | ✅ | ✅ | `lib/calc.mjs` (was `health.ts`), unit-tested, safe floor |
| 5 | Scanner: photo upload/camera + preview | ✅ | ✅ | `Scanner`, `capture="environment"` |
| 6 | Scanner: AI identify items + portions + confidence | 🟡 | 🟡 | Edge Function exists; needs user's Supabase + vision key. Manual fallback never fakes it |
| 7 | Scanner: nutrition + meal category + confirm/edit + save | ✅ | ✅ | `Scanner` confirm list |
| 8 | Scanner: uncertainty range + portion recommendation | ✅ | ✅ | 0.8–1.25× range, remaining-target comparison |
| 9 | Scanner: high-oil/high-sugar flags | ❌ | ✅ | `foodFlags` heuristics + tags in picker/scanner |
| 10 | Scanner: compare vs daily target + alternatives | 🟡 | ✅ | Remaining comparison existed; lighter alternatives added (`alternativeFor`) |
| 11 | Consent before external AI sharing | ❌ | ✅ | Consent checkbox gates Analyze; persisted in settings |
| 12 | Diary: 6 meal categories, manual + scan add, search, quantity, macros, edit/delete | ✅ | ✅ | `Diary`, `FoodPicker` |
| 13 | Diary: history by date | ✅ | ✅ | Date picker already present in v1.0 |
| 14 | Custom foods | ❌ | ✅ | `CustomFoodForm`, syncs via `user_custom_foods` (0002) |
| 15 | Favourites / recent foods | ❌ | ✅ | ★ toggle + quick chips; `user_favourites` (0002) |
| 16 | Daily dashboard: consumed/remaining/macros/meal distribution | ✅ | ✅ | Dashboard + diary daily total |
| 17 | Recommendations by meal type / high-protein / lower-calorie / portions | 🟡 | ✅ | Coach suggestions + swaps + portion guide + alternatives |
| 18 | Full-day meal plan + grocery list | ❌ | ✅ | `mealPlan`/`groceryList`, allergy-aware, downloadable |
| 19 | Recommendations consider remaining/protein/prefs/allergies/goal, non-restrictive | 🟡 | ✅ | Remaining/protein/allergy-aware; safe floor retained |
| 20 | Weight/waist logging, history, chart, goal, change, weekly avg | ✅ | ✅ | `Progress` SVG chart |
| 21 | BMI history | ❌ | ✅ | BMI shown per measurement row |
| 22 | Progress photos | ❌ | 🟡 | Local upload/preview/delete; cloud via private `health-photos` bucket (0002) not yet wired in UI |
| 23 | Activity: steps/walking/distance/exercise/active min/calories/goals/categories, manual | 🟡 | ✅ | Active minutes + exercise calories surfaced; date history added |
| 24 | Water: adjustable target, glass/ml, progress, history | 🟡 | ✅ | 7-day history added |
| 25 | Water/habit reminders | ❌ | 🟡 | Opt-in Notification API while app open; true push = future |
| 26 | Sleep: duration, bed/wake, quality, history | 🟡 | ✅ | History list added |
| 27 | Sleep consistency + rest days | ❌ | ✅ | Bedtime spread, avg, rest-day flag (syncs via 0002) |
| 28 | Coach Q&A (nutrition, calories, alternatives, consistency) | ❌ | ✅ | Keyword-based `coachAnswer`; no diagnosis |
| 29 | Coach weekly review / habit analysis | 🟡 | ✅ | Weekly review from `reportRange` |
| 30 | Habits: checklist, custom, completion %, streaks | ✅ | ✅ | Dashboard + Activity |
| 31 | Habits: weekly stats, missed notifications, delete | ❌ | ✅ | Per-habit 7-day, missed-yesterday, delete |
| 32 | Reports: daily + weekly | ✅ | ✅ | Dashboard/diary + weekly report |
| 33 | Reports: monthly + export/print | ❌ | ✅ | Monthly report, 30-day CSV, print/PDF stylesheet |
| 34 | Dashboard + 7-section navigation | ✅ | ✅ | Home/Scanner/Diary/Activity/Progress/Coach/Profile |
| 35 | Security: auth + RLS access control | ✅ | ✅ | 0001 RLS all tables; 0002 extends |
| 36 | Protected image storage | ❌ | 🟡 | Private bucket + per-user policies in 0002; UI upload-to-bucket pending |
| 37 | User-controlled data deletion | 🟡 | ✅ | Reset existed (local only); now export/import + delete data & account RPC |
| 38 | Data export/import | ❌ | ✅ | JSON export/import in Profile; CSV report export |
| 39 | Privacy policy + terms/medical disclaimer | ❌ | ✅ | `/privacy`, `/terms` |
| 40 | Bengali + English | ❌ | 🟡 | EN/বাংলা toggle: nav + key headings, extensible dictionary (`lib/features.ts`) |
| 41 | Offline diary | 🟡 | 🟡 | localStorage worked offline; now + PWA service-worker shell. Supabase sync needs network |
| 42 | PWA installable | ❌ | ✅ | `app/manifest.ts`, icons, `public/sw.js` |
| 43 | SEO/metadata, robots, sitemap | 🟡 | ✅ | OpenGraph/Twitter, `robots.ts`, `sitemap.ts` |
| 44 | Error/loading/not-found pages | ❌ | ✅ | `error.tsx`, `loading.tsx`, `not-found.tsx` |
| 45 | Security headers | ❌ | ✅ | `next.config.mjs` headers + standalone output |
| 46 | Tests / lint / typecheck / CI / Docker | ❌ | ✅ | 10 unit tests, ESLint, tsc, GitHub CI, Dockerfile |
| 47 | Barcode scanning | 🔮 | 🔮 | Needs barcode DB (e.g. Open Food Facts) — integration point: custom-food form |
| 48 | Restaurant meal estimation | 🔮 | 🔮 | Scanner + DB covers home meals; restaurant DB is a data project |
| 49 | Health Connect / wearables / smartwatch | 🔮 | 🔮 | Manual entry remains; native/Flutter path |
| 50 | Push notifications (FCM, app closed) | 🔮 | 🔮 | Browser reminders shipped; FCM needs Firebase project |
| 51 | Family profiles | 🔮 | 🔮 | Schema is per-user; needs household model + invites |
| 52 | Conversational LLM coach | 🔮 | 🔮 | Rule/keyword coach shipped; LLM needs provider key + guardrails |
| 53 | Recipe generation / meal-prep planning | 🟡 | 🟡 | Curated Bangladeshi recipes + meal plan shipped; generated recipes = LLM phase |
| 54 | Entry flow: login → health profile → enter app | ❌ | ✅ | v1.2 `lib/entry.mjs` state machine + `LoginScreen`/`SetupScreen`, step indicator, validated health fields, returning users skip to app, logout/exit-demo keeps data |
| 55 | Navigation: each section loads its own page | 🟡 | ✅ | v1.2 root-cause fix: onboarding no longer overrides every view; nav hidden during login/setup; each page has its own heading |
| 56 | Hash routing / deep links / refresh / back button | ❌ | ✅ | v1.2 `#/home`…`#/profile`, synced both ways, deep links route through login→setup→intended page |
| 57 | Scanner page shows AI integration status | 🟡 | ✅ | v1.2 status panel: connected / sign-in needed / demo setup steps; big upload area, Analyze-with-AI + consent, manual fallback, never fakes recognition |

## Counts (rows 1–46, excluding future-phase 47–53)

- **Before (v1.0.0):** ✅ 14 · 🟡 11 · ❌ 21
- **After (v1.1.0):** ✅ 40 · 🟡 6 · ❌ 0
- Remaining 🟡 are honest externals: AI scanner needs the owner's Supabase +
  vision key (#6), progress-photo cloud upload UI (#22/#36), reminders/push
  limits (#25), partial Bengali coverage (#40), offline sync limits (#41).

## Bugs / inconsistencies found in audit (fixed in v1.1.0)

1. **Silent sync failures:** `pushState` ignored most Supabase errors, so the UI
   could claim "Synced with Supabase" after a failed write. Key writes now throw
   via `must()` and the store surfaces "Sync failed — saved in this browser".
2. **No defensive state migration:** older/imported localStorage shapes were
   shallow-merged; new fields would be `undefined`. `normalizeState()` now
   validates every collection and merges settings defaults.
3. **Reset ≠ deletion:** "Reset all data" only cleared local state; in Supabase
   mode the next push/pull could resurrect account data. Replaced with real
   export/import + delete-data-and-account flow.
4. **Sleep push assumed `rest_day`** did not exist — added in migration 0002;
   optional-entity sync degrades gracefully on a pre-0002 database.
5. **README overclaim risk:** "all entities sync" was true for v1.0 entities;
   v1.1 entities (custom foods/favourites/settings) sync only after migration
   0002 — documented in README/DEPLOYMENT.
6. Known v1 limits kept and documented: whole-state replace sync (no real-time
   multi-device merge), entry IDs regenerated on pull, habit identity by name
   on push, nutrition values are estimates.
