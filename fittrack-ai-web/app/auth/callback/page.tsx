"use client";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

/** Handles Supabase email-confirmation and password-recovery redirects.
 *  Add <your-site>/auth/callback to Supabase Auth → Redirect URLs. */
export default function AuthCallback() {
  const [msg, setMsg] = useState("Completing sign-in…");
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) { setMsg("Supabase is not configured on this deployment."); return; }
    const params = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const isRecovery = params.get("type") === "recovery" || hash.get("type") === "recovery";
    (async () => {
      const code = params.get("code");
      if (code) {
        const { error } = await sb.auth.exchangeCodeForSession(code);
        if (error) { setMsg(`Sign-in link problem: ${error.message}`); return; }
      }
      const { data } = await sb.auth.getSession();
      if (isRecovery && data.session) { setRecovery(true); setMsg("Set a new password for your account."); }
      else if (data.session) { setMsg("Signed in — taking you to FitTrack AI…"); setTimeout(() => { window.location.href = "/"; }, 800); }
      else setMsg("No active session from that link. It may have expired — request a new one from the sign-in box.");
    })();
  }, []);
  return (<main className="wrap"><section className="card">
    <h1>FitTrack AI account</h1>
    <p role="status">{msg}</p>
    {recovery && (
      <form onSubmit={async (e) => {
        e.preventDefault();
        const sb = getSupabase();
        const { error } = await sb!.auth.updateUser({ password });
        setMsg(error ? error.message : "Password updated — taking you to FitTrack AI…");
        if (!error) setTimeout(() => { window.location.href = "/"; }, 800);
      }}>
        <label htmlFor="new-password">New password</label>
        <input id="new-password" type="password" required minLength={8} value={password}
          onChange={(e) => setPassword(e.target.value)} />
        <button className="btn" type="submit" style={{ marginTop: ".8rem" }}>Set new password</button>
      </form>
    )}
    <p><a href="/">← Back to FitTrack AI</a></p>
  </section></main>);
}
