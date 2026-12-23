export const metadata = { title: "Terms & medical disclaimer — FitTrack AI" };
export default function Terms() {
  return (<main className="wrap">
    <h1>Terms &amp; medical disclaimer</h1>
    <p className="muted">Last updated: 2026-12-23 · FitTrack AI v1.1.0</p>
    <section className="card">
      <h2>Not medical advice</h2>
      <p>FitTrack AI provides general nutrition, activity and lifestyle tracking.
      Calorie, BMR/TDEE, portion and nutrition values are <strong>estimates</strong>.
      The app does not diagnose, treat or prevent any disease and does not replace
      a doctor or registered dietitian. Consult a qualified professional before
      major diet/exercise changes, especially if you are pregnant, under 18, or
      have diabetes, kidney, heart or eating-disorder history.</p>
      <h2>Safe use</h2>
      <p>Calorie targets include a safety floor and gentle deficits by design.
      Do not use the app to pursue extreme restriction. Stop and seek care if
      you feel unwell.</p>
      <h2>Accounts &amp; data</h2>
      <p>You are responsible for your account credentials. You can export or
      delete your data at any time from Profile &amp; settings. Demo-mode data
      lives in your browser and may be lost if browser storage is cleared.</p>
      <h2>AI scanner</h2>
      <p>Photo analysis is approximate: it cannot reliably determine exact
      weight, cooking oil or hidden ingredients. Always confirm items and
      portions before saving. Photos are sent to a vision provider only with
      your explicit consent (see Privacy).</p>
      <h2>Availability</h2>
      <p>The service is provided “as is” without warranties. Features marked
      future-phase in the documentation are not part of this version.</p>
      <p><a href="/">← Back to FitTrack AI</a> · <a href="/privacy">Privacy</a></p>
    </section>
  </main>);
}
