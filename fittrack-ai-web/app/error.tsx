"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (<main className="wrap"><section className="card">
    <h1>Something went wrong</h1>
    <p className="muted">Your saved data is not lost. Try again, or reload the page.</p>
    <button className="btn" onClick={reset}>Try again</button>
  </section></main>);
}
