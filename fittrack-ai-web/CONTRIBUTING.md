# Contributing to FitTrack AI (web)

## Setup
```bash
nvm use          # Node 20 (see .nvmrc)
npm ci
npm run dev      # demo mode; add .env.local for Supabase mode (see .env.example)
```

## Before opening a PR
```bash
npm test && npm run typecheck && npm run lint && npm run build
```
CI (`.github/workflows/ci.yml`) runs the same checks.

## Conventions
- Keep dependencies minimal; hand-rolled CSS/SVG over UI libraries.
- Pure calculations go in `lib/calc.mjs` with a test in `tests/`.
- New user data must work in **both** demo (localStorage) and Supabase modes:
  extend `lib/types.ts` (+ `normalizeState`), `lib/sync.ts`, and add a numbered
  SQL migration with RLS. Never break older localStorage shapes.
- Health figures are estimates — label them. Never add diagnosis/medical claims.
- No secrets in the repo. Vision AI keys live in Supabase Edge Function secrets only.
- Nutrition values are estimates; cite sources when changing the food database.
