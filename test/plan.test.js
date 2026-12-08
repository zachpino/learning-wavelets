import assert from "node:assert/strict";
import { test } from "node:test";
import { coursePlan, daysOffPlan } from "../src/plan.js";

const items = [];
for (let week = 1; week <= 8; week++) for (let k = 0; k < 5; k++) items.push({ id: `${week}-${k}`, week, minutes: 12 });
const plan = coursePlan(items, 8);

test("the plan spreads each week's minutes evenly and ends on day 56", () => {
  assert.equal(plan.total, 480);
  assert.equal(plan.minutesAt(0), 0);
  assert.equal(plan.minutesAt(84), 30);
  assert.equal(plan.minutesAt(56 * 24), 480);
  assert.equal(plan.hoursToReach(480), 56 * 24);
  assert.equal(plan.biggestWeekShare, 1 / 8);
});

test("the time to reach a point inverts the plan", () => {
  for (const minutes of [1, 59, 60, 61, 240, 479]) assert.ok(Math.abs(plan.minutesAt(plan.hoursToReach(minutes)) - minutes) < 1e-9);
});

test("a learner who completes each item when the plan reaches it is zero days off", () => {
  let reached = 0;
  const completions = items.map((item) => { reached += item.minutes; return { t: 1000 + plan.hoursToReach(reached), minutes: item.minutes }; });
  const learner = { completions, sittings: completions.map((c) => c.t), plan, planStart: 1000 };
  const result = daysOffPlan(learner);
  assert.ok(result.own < 1e-9);
  assert.ok(result.copy < 1e-9);
});

test("days off the plan counts days ahead and days behind alike", () => {
  const completions = items.map((item, k) => ({ t: 1000 + 24 * k, minutes: item.minutes }));
  const early = { completions, sittings: completions.map((c) => c.t), plan, planStart: 1000 + 7 * 24 };
  const late = { completions, sittings: completions.map((c) => c.t), plan, planStart: 1000 - 7 * 24 };
  assert.ok(daysOffPlan(early).own > 0);
  assert.ok(daysOffPlan(late).own > 0);
});

test("the plan-following copy is never further from the plan than its sittings force", () => {
  const completions = items.map((item, k) => ({ t: 1000 + 30 * 24 + k, minutes: item.minutes }));
  const sittings = Array.from({ length: 56 }, (_, day) => 1000 + day * 24 + 20);
  const result = daysOffPlan({ completions, sittings, plan, planStart: 1000 });
  assert.ok(result.copy < result.own);
});
