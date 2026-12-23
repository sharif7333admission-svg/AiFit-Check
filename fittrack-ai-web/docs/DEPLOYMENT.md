# Deployment guide — FitTrack AI web

## 0. Updating an existing Vercel deployment (e.g. v1.1 → v1.2)
Push the new code to the same GitHub repo Vercel is connected to —
Vercel auto-redeploys production. No env-var changes are needed for the
entry-flow/navigation fix itself. To turn on **real login + AI scanner**
on that deployment, add the Supabase env vars in §2 and the Edge
Function + vision secret in §3, then redeploy. Existing demo users keep
their browser data and enter the app directly after updating.

## 1. Fastest shareable link (demo mode, zero config)
1. Push this folder to GitHub.
2. vercel.com → **Add New → Project** → import repo (Next.js auto-detected).
3. Deploy with **no env vars**. You get a public `*.vercel.app` link;
   each visitor's data stays in their own browser.
   CLI alternative: `npm i -g vercel && vercel --prod`.

## 2. Multi-user mode (Supabase)
1. Create a free project at supabase.com.
2. SQL Editor → run in order:
   - `supabase/migrations/0001_init.sql`
   - `supabase/migrations/0002_complete_web_app.sql`
   - `supabase/seed.sql`
3. Project Settings → API: copy **Project URL** + **anon public key**
   (safe in browser; RLS protects rows. Never expose `service_role`).
4. Vercel → Project → Settings → Environment Variables:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   NEXT_PUBLIC_SITE_URL=https://your-app.vercel.app
   ```
5. Supabase → Authentication → URL Configuration: set Site URL to your
   deployed URL and add `https://your-app.vercel.app/auth/callback`
   to Redirect URLs (needed for email confirmation + password reset).
6. Redeploy. Sign-up/in, password reset, per-user sync, export/delete now live.

## 3. AI food scanning (optional)
```bash
npm i -g supabase
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy analyze-food-photo
supabase secrets set VISION_AI_API_KEY=your-vision-api-key
supabase secrets set VISION_AI_MODEL=gpt-4o-mini   # optional, OpenAI-compatible
```
Photos are sent to the provider only after the user ticks consent in the Scanner.
The Scanner page shows its AI status: **connected** (Supabase + signed in),
**sign-in needed** (Supabase set up, guest entry), or **demo** (no Supabase
env vars — manual confirmation, with setup steps shown in-app).

## 4. Docker (self-host)
```bash
docker build -t fittrack-ai-web .
docker run -p 3000:3000 fittrack-ai-web
# Supabase mode: pass public vars at build time (they are inlined):
docker build --build-arg NEXT_PUBLIC_SUPABASE_URL=... \
             --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=... -t fittrack-ai-web .
```

## 5. Pre-launch checklist
- [ ] `npm test && npm run typecheck && npm run lint && npm run build` green (CI does this)
- [ ] Migrations 0001 + 0002 + seed run; RLS verified with two test accounts
- [ ] Auth redirect URLs set; test sign-up, reset password, delete account
- [ ] `NEXT_PUBLIC_SITE_URL` set to the real domain (SEO/sitemap/manifest)
- [ ] Privacy/terms reviewed for your jurisdiction; support email added
- [ ] Vision key in Supabase secrets only; test scanner consent flow
- [ ] Custom domain + HTTPS on Vercel; PWA install tested on Android/iOS
