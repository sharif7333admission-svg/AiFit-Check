import { test } from "node:test";
import assert from "node:assert/strict";
import {
  VIEWS, parseHashRoute, hashForView, validateProfile,
  isProfileComplete, entryStep, aiStatus,
} from "../lib/entry.mjs";

const profile = {
  name: "Shariful", age: 30, gender: "male", heightCm: 170,
  weightKg: 80, targetWeightKg: 72, waistCm: 94,
  activityLevel: "Lightly active", goal: "Lose body fat",
  dietaryPreferences: "", allergies: "", waterTargetMl: 2500, stepGoal: 8000,
};

test("hash routing: parses every nav page", () => {
  for (const v of VIEWS) {
    assert.equal(parseHashRoute(`#/${v}`), v);
    assert.equal(hashForView(v), `#/${v}`);
    assert.equal(parseHashRoute(hashForView(v)), v);
  }
  assert.equal(parseHashRoute("#scanner"), "scanner");
  assert.equal(parseHashRoute("#/SCANNER"), "scanner");
  assert.equal(parseHashRoute("#/diary?date=2026-12-23"), "diary");
});

test("hash routing: unknown/empty hashes are null, bad view -> home", () => {
  assert.equal(parseHashRoute(""), null);
  assert.equal(parseHashRoute("#"), null);
  assert.equal(parseHashRoute("#/nope"), null);
  assert.equal(parseHashRoute(null), null);
  assert.equal(hashForView("nope"), "#/home");
});

test("entry: no entry -> login, even with a saved profile (exit demo)", () => {
  assert.equal(entryStep({}), "login");
  assert.equal(entryStep({ entered: false, signedIn: false, profile }), "login");
  assert.equal(entryStep({ entered: false, signedIn: false, profile: null }), "login");
});

test("entry: entered/signed-in without complete profile -> setup", () => {
  assert.equal(entryStep({ entered: true, profile: null }), "setup");
  assert.equal(entryStep({ signedIn: true, profile: null }), "setup");
  assert.equal(entryStep({ entered: true, profile: { ...profile, heightCm: 0 } }), "setup");
  assert.equal(entryStep({ entered: true, profile: { ...profile, name: " " } }), "setup");
});

test("entry: entered/signed-in with complete profile -> app", () => {
  assert.equal(entryStep({ entered: true, profile }), "app");
  assert.equal(entryStep({ signedIn: true, profile }), "app");
  // waist is optional
  assert.equal(entryStep({ entered: true, profile: { ...profile, waistCm: null } }), "app");
});

test("profile validation: required health fields and ranges", () => {
  assert.deepEqual(validateProfile(profile), {});
  assert.ok(isProfileComplete(profile));
  assert.ok(!isProfileComplete(null));
  const bad = validateProfile({
    ...profile, name: "", age: 2, heightCm: 90, weightKg: 0,
    targetWeightKg: 999, waistCm: 10,
  });
  for (const k of ["name", "age", "heightCm", "weightKg", "targetWeightKg", "waistCm"])
    assert.ok(bad[k], `expected error for ${k}`);
  // string form values validate too
  assert.deepEqual(validateProfile({ ...profile, age: "30", heightCm: "170", waistCm: "" }), {});
});

test("scanner AI status: demo / needs-sign-in / connected", () => {
  assert.equal(aiStatus({ mode: "demo", signedIn: false }), "demo");
  assert.equal(aiStatus({ mode: "demo", signedIn: true }), "demo");
  assert.equal(aiStatus({ mode: "supabase", signedIn: false }), "needs-sign-in");
  assert.equal(aiStatus({ mode: "supabase", signedIn: true }), "connected");
});
