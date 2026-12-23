export const metadata = { title: "Privacy — FitTrack AI" };
export default function Privacy() {
  return (<main className="wrap">
    <h1>Privacy policy</h1>
    <p className="muted">Last updated: 2026-12-23 · FitTrack AI v1.1.0</p>
    <section className="card">
      <h2>What we store</h2>
      <p>Your health profile (age, gender, height, weight, waist, goals, dietary
      preferences/allergies), food diary, measurements, activity, water, sleep,
      habits, custom foods and settings. Meal/progress photos only if you upload them.</p>
      <h2>Demo mode</h2>
      <p>Without an account, everything is stored only in your browser
      (localStorage). Nothing is sent to us. Clearing browser data deletes it;
      use Export (Profile) for a backup.</p>
      <h2>Account mode (Supabase)</h2>
      <p>Data syncs to a PostgreSQL database protected by row-level security:
      only your authenticated account can read or write your rows. Transport is
      encrypted (HTTPS). Photos, if uploaded to cloud storage, go to a private
      per-user bucket.</p>
      <h2>AI food scanning &amp; consent</h2>
      <p>A meal photo is sent to a third-party vision AI provider <strong>only</strong>
      after you tick the consent box in the Scanner, and only to identify foods
      in that meal. You can use manual confirmation instead at any time.</p>
      <h2>Your rights</h2>
      <p>Export all your data as JSON, or delete all data (and, in account mode,
      your account) from Profile &amp; settings at any time. Deletion is permanent.</p>
      <h2>What we never do</h2>
      <p>We do not sell health data, show ads based on it, or diagnose medical
      conditions. Nutrition and calorie figures are estimates, not medical advice.</p>
      <p><a href="/">← Back to FitTrack AI</a> · <a href="/terms">Terms</a></p>
    </section>
  </main>);
}
