export type View =
  | "home" | "scanner" | "diary" | "activity" | "progress" | "coach" | "profile";
export type EntryStep = "login" | "setup" | "app";
export type AiStatus = "connected" | "needs-sign-in" | "demo";

export const VIEWS: View[];
export function parseHashRoute(hash: string): View | null;
export function hashForView(view: string): string;
export function validateProfile(f: Record<string, unknown>): Record<string, string>;
export function isProfileComplete(profile: unknown): boolean;
export function entryStep(opts?: {
  entered?: boolean;
  signedIn?: boolean;
  profile?: unknown;
}): EntryStep;
export function aiStatus(opts?: {
  mode?: "demo" | "supabase";
  signedIn?: boolean;
}): AiStatus;
