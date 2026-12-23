# Changelog

## 1.1.0 — Complete web app
- Audit: `docs/REQUIREMENTS_REVIEW.md` (PRD requirement-by-requirement matrix).
- Diary: custom foods, favourites + recent foods, high-oil/high-sugar flags with lighter alternatives.
- Scanner: explicit AI-consent gate, per-item flags/alternatives, remaining-target comparison.
- Activity: date history, active minutes, water history, browser reminders (opt-in),
  sleep consistency/history/rest days, habit weekly stats + missed-yesterday + delete.
- Progress: monthly report, BMI history, 30-day CSV export, print/PDF report, progress photos (local).
- Coach: keyword Q&A, weekly review, full-day meal plan, grocery list download,
  weekly workout plan, Bangladeshi recipes.
- Profile: JSON export/import, delete-all-data (+ account in Supabase mode), password reset.
- i18n: English/Bengali toggle for navigation + key headings (extensible dictionary).
- Platform: PWA (manifest, icons, service worker offline shell), SEO (OpenGraph/Twitter,
  robots, sitemap), error/not-found/loading pages, privacy + terms pages,
  auth callback page, security headers, standalone output + Dockerfile, GitHub CI.
- Backend: migration `0002_complete_web_app.sql` (custom foods, favourites, settings,
  sleep rest_day, progress photos, private photo bucket, delete-my-account RPC).
- Quality: pure maths extracted to `lib/calc.mjs` with 10 `node:test` unit tests;
  ESLint (next/core-web-vitals) + typecheck scripts; sync errors now surface instead of
  silently claiming success.

## 1.0.0 — Initial deployable web app
- Next.js + Supabase, demo/localStorage mode by default, multi-user Supabase mode,
  dashboard/diary/scanner/activity/progress/coach/profile, 49 Bangladeshi foods.
