import { test } from "node:test";
import assert from "node:assert/strict";
import { bmi, bmiLabel, bmr, assess, nutritionFor, totalsFor, foodFlags, sleepHours, reportRange, toCsv } from "../lib/calc.mjs";

const man = { name:"T", age:30, gender:"male", heightCm:170, weightKg:80, targetWeightKg:72, waistCm:94, activityLevel:"Lightly active", goal:"Lose body fat", dietaryPreferences:"", allergies:"", waterTargetMl:2500, stepGoal:8000 };
test("BMI + label", () => { assert.ok(Math.abs(bmi(80,170)-27.68)<0.01); assert.equal(bmiLabel(27.68),"Overweight"); assert.equal(bmiLabel(22),"Healthy range"); });
test("BMR Mifflin-St Jeor", () => { assert.equal(Math.round(bmr(man)), 1718); assert.equal(Math.round(bmr({...man,gender:"female"})), 1552); });
test("assessment: gentle deficit, macros, timeline", () => { const a=assess(man); assert.equal(a.tdee,2362); assert.equal(a.calorieTarget,1962); assert.ok(a.proteinTarget>=115); assert.equal(a.weeksToGoal,20); });
test("safe calorie floor never breached", () => { const a=assess({...man,gender:"female",age:60,heightCm:150,weightKg:50,targetWeightKg:45,activityLevel:"Sedentary"}); assert.ok(a.calorieTarget>=1200); });
test("nutrition scaling", () => { assert.deepEqual(nutritionFor({calories:130,protein:2.7,carbs:28,fat:0.3,fibre:0.4},150), {calories:195,protein:4.1,carbs:42,fat:0.4,fibre:0.6}); });
test("totals by date", () => { const e=[{date:"2026-01-01",calories:100,protein:5,carbs:10,fat:2,fibre:1},{date:"2026-01-02",calories:999,protein:0,carbs:0,fat:0,fibre:0}]; assert.equal(totalsFor(e,"2026-01-01").calories,100); });
test("food flags", () => { assert.ok(foodFlags({name:"Paratha",category:"Rice & Grains",fat:13,carbs:45,protein:6,fibre:3}).includes("high-oil")); assert.ok(foodFlags({name:"Soft drink (cola)",category:"Drinks",fat:0,carbs:10.6,protein:0,fibre:0}).includes("high-sugar")); assert.ok(foodFlags({name:"Chicken breast (grilled)",category:"Meat & Eggs",fat:3.6,carbs:0,protein:31,fibre:0}).includes("high-protein")); });
test("sleep across midnight", () => { assert.equal(sleepHours("23:00","06:30"),7.5); });
test("report aggregation", () => { const s={entries:[{date:"2026-01-01",calories:1800,protein:90,carbs:200,fat:60,fibre:25}],days:{"2026-01-01":{steps:8000,waterMl:2000}},exercises:[{date:"2026-01-01",minutes:30}],sleeps:[{date:"2026-01-01",bedtime:"23:00",wakeTime:"07:00"}],habits:[{id:"a"}],completions:{"2026-01-01":["a"]}}; const r=reportRange(s,["2026-01-01","2026-01-02"]); assert.equal(r.loggedDays,1); assert.equal(r.avgCalories,1800); assert.equal(r.avgSteps,4000); assert.equal(r.habitPct,50); assert.equal(r.avgSleepHours,8); });
test("csv escaping", () => { assert.equal(toCsv([["a,b",'q"x']]), '"a,b","q""x"\n'); });
