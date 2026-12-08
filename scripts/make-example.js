import { mkdirSync, writeFileSync } from "node:fs";
import { seededRandom } from "../src/stats.js";

const OUT = new URL("../data/example/", import.meta.url);
const random = seededRandom(2027);
const between = (low, high) => low + random() * (high - low);
const pick = (options) => options[Math.floor(random() * options.length)];
const gaussian = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

const HOUR = 3600000;
const DAY = 24 * HOUR;
const TERM_START = Date.UTC(2025, 0, 13);
const RHYTHM_DAYS = [null, null, 2.5, 3.5, 3.5, 4.5, 5.5, 5.5, 7, 7];
const LEARNERS_PER_GROUP = 130;

function makeCourse(itemCount) {
  const items = [];
  for (let k = 0; k < itemCount; k++) {
    const week = 1 + Math.floor((k * 8) / itemCount);
    const graded = random() < 0.12;
    items.push({ id: `item-${String(k + 1).padStart(3, "0")}`, week, minutes: Math.round(between(graded ? 20 : 2, graded ? 60 : 18) * 10) / 10 });
  }
  return { weeks: 8, items };
}

const courses = { "course-a": makeCourse(72), "course-b": makeCourse(60) };

function sittingTimes(start, spanDays, habit) {
  const times = [];
  for (let day = 0; day < spanDays; day++) {
    const rhythm = habit.period ? 0.5 + 0.5 * Math.cos((2 * Math.PI * (day - habit.phase)) / habit.period) : 0.5;
    const chance = habit.period ? habit.base * 0.25 + habit.strength * Math.pow(rhythm, 4) : habit.base;
    if (random() < chance) times.push(start + day * DAY + (habit.hour + gaussian() * habit.jitter) * HOUR);
    if (random() < 0.06) times.push(start + day * DAY + between(7, 23) * HOUR);
  }
  return times.filter((t) => t >= start).sort((a, b) => a - b);
}

function makeLearner(id, group) {
  const course = pick(Object.keys(courses));
  const items = courses[course].items;
  const start = group === "degree" ? TERM_START + Math.floor(between(0, 4)) * DAY : TERM_START + Math.floor(between(-60, 120)) * DAY;
  const spanDays = Math.round(group === "degree" ? between(48, 70) : between(28, 60));
  const habit = {
    period: pick(RHYTHM_DAYS),
    phase: between(0, 7),
    base: between(0.15, 0.6),
    strength: between(0.75, 0.98),
    hour: Math.min(22, Math.max(7, 19 + gaussian() * 3)),
    jitter: between(0.5, 3.5),
  };
  let sittings = sittingTimes(start, spanDays, habit);
  while (sittings.length < 12) sittings = sittingTimes(start, spanDays, { ...habit, base: 0.7, period: null });
  const effort = sittings.map(() => Math.pow(random(), 2) + 0.05);
  const totalEffort = effort.reduce((a, b) => a + b, 0);
  const events = [];
  let done = 0;
  let cumulative = 0;
  sittings.forEach((sitting, k) => {
    cumulative += effort[k];
    const target = k === sittings.length - 1 ? items.length : Math.floor((items.length * cumulative) / totalEffort);
    let t = sitting;
    events.push({ t, item: "" });
    while (done < target) {
      t += between(3, 16) * 60000;
      events.push({ t, item: items[done].id });
      done++;
    }
    if (random() < 0.5) events.push({ t: t + between(4, 20) * 60000, item: "" });
  });
  return { id, group, course, planStart: group === "degree" ? TERM_START : null, events };
}

const stamp = (ms) => new Date(ms).toISOString().slice(0, 19);
const learners = [];
for (const group of ["degree", "non-degree"]) {
  for (let k = 0; k < LEARNERS_PER_GROUP; k++) learners.push(makeLearner(`${group === "degree" ? "D" : "N"}${String(k + 1).padStart(3, "0")}`, group));
}

mkdirSync(OUT, { recursive: true });
writeFileSync(new URL("courses.json", OUT), JSON.stringify(courses, null, 1));
writeFileSync(new URL("learners.csv", OUT), ["learner,group,course,plan_start",
  ...learners.map((l) => `${l.id},${l.group},${l.course},${l.planStart === null ? "" : stamp(l.planStart)}`)].join("\n") + "\n");
writeFileSync(new URL("events.csv", OUT), ["learner,timestamp,item",
  ...learners.flatMap((l) => l.events.map((e) => `${l.id},${stamp(e.t)},${e.item}`))].join("\n") + "\n");
console.log(`${learners.length} learners, ${learners.reduce((n, l) => n + l.events.length, 0)} events`);
