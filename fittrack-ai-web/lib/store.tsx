"use client";
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import type { AppState } from "./types";
import { EMPTY_STATE, normalizeState } from "./types";
import { getSupabase, supabaseConfigured } from "./supabase";
import { deleteRemoteData, pullState, pushState } from "./sync";

const STORAGE_KEY = "fittrack-ai-state-v1";

interface Store {
  state: AppState;
  setState: (updater: (s: AppState) => AppState) => void;
  replaceState: (s: AppState) => void;
  ready: boolean;
  /** False until the Supabase session check resolves (true in demo). */
  authReady: boolean;
  /** False while a signed-in user's cloud data is still loading. */
  remoteReady: boolean;
  mode: "demo" | "supabase";
  userEmail: string | null;
  syncStatus: string;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<string | null>;
  deleteAllData: () => Promise<string | null>;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside provider");
  return s;
};

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setStateRaw] = useState<AppState>(EMPTY_STATE);
  const [ready, setReady] = useState(false);
  const [authReady, setAuthReady] = useState(!supabaseConfigured);
  const [remoteReady, setRemoteReady] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState(
    supabaseConfigured ? "Sign in to sync" : "Demo mode — data saved in this browser",
  );
  const hydrated = useRef(false);
  const pulledFor = useRef<string | null>(null);
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load local state first so the app works instantly in both modes.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setStateRaw(normalizeState(JSON.parse(raw)));
    } catch { /* corrupted local data -> start fresh */ }
    hydrated.current = true;
    setReady(true);
  }, []);

  // Persist locally on every change (demo mode source of truth;
  // in Supabase mode it's an offline cache).
  useEffect(() => {
    if (!hydrated.current) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* quota */ }
  }, [state]);

  // Supabase auth session tracking.
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => {
      setUserId(data.session?.user.id ?? null);
      setUserEmail(data.session?.user.email ?? null);
      setAuthReady(true);
    }).catch(() => setAuthReady(true));
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => {
      setUserId(session?.user.id ?? null);
      setUserEmail(session?.user.email ?? null);
      setAuthReady(true);
      if (!session) { pulledFor.current = null; setRemoteReady(true); setSyncStatus("Sign in to sync"); }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Pull remote state once per login.
  useEffect(() => {
    const sb = getSupabase();
    if (!sb || !userId || pulledFor.current === userId) return;
    pulledFor.current = userId;
    setRemoteReady(false);
    setSyncStatus("Loading your data…");
    pullState(sb, userId)
      .then((remote) => {
        // If the account is brand new but this browser has demo data,
        // keep the local data and push it up instead of wiping it.
        setStateRaw((local) => {
          const remoteEmpty = !remote.profile && remote.entries.length === 0;
          const localHasData = Boolean(local.profile) || local.entries.length > 0;
          return remoteEmpty && localHasData ? local : remote;
        });
        setSyncStatus("Synced with Supabase");
      })
      .catch(() => setSyncStatus("Sync failed — working locally"))
      .finally(() => setRemoteReady(true));
  }, [userId]);

  // Debounced push on change when signed in.
  useEffect(() => {
    const sb = getSupabase();
    if (!sb || !userId || pulledFor.current !== userId || !hydrated.current) return;
    if (pushTimer.current) clearTimeout(pushTimer.current);
    pushTimer.current = setTimeout(() => {
      setSyncStatus("Syncing…");
      pushState(sb, userId, state)
        .then(() => setSyncStatus("Synced with Supabase"))
        .catch(() => setSyncStatus("Sync failed — saved in this browser"));
    }, 1200);
    return () => { if (pushTimer.current) clearTimeout(pushTimer.current); };
  }, [state, userId]);

  const store: Store = {
    state, ready, authReady, remoteReady,
    mode: supabaseConfigured ? "supabase" : "demo",
    userEmail, syncStatus,
    setState: (updater) => setStateRaw((s) => updater(s)),
    replaceState: (s) => setStateRaw(normalizeState(s)),
    signIn: async (email, password) => {
      const sb = getSupabase();
      if (!sb) return "Supabase is not configured";
      const { error } = await sb.auth.signInWithPassword({ email, password });
      return error ? error.message : null;
    },
    signUp: async (email, password) => {
      const sb = getSupabase();
      if (!sb) return "Supabase is not configured";
      const { data, error } = await sb.auth.signUp({ email, password });
      if (error) return error.message;
      return data.session ? null : "Account created — check your email to confirm, then sign in.";
    },
    signOut: async () => { await getSupabase()?.auth.signOut(); },
    resetPassword: async (email) => {
      const sb = getSupabase();
      if (!sb) return "Supabase is not configured";
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?type=recovery`,
      });
      return error ? error.message : "Password reset email sent — check your inbox.";
    },
    deleteAllData: async () => {
      const sb = getSupabase();
      try {
        if (sb && userId) await deleteRemoteData(sb, userId);
      } catch { return "Could not delete cloud data. Check your connection / run migration 0002, then try again."; }
      try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
      setStateRaw(EMPTY_STATE);
      await sb?.auth.signOut().catch(() => undefined);
      return null;
    },
  };
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
