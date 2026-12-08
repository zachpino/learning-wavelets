import { WEEK_HOURS } from "./series.js";
import { median, quantile, seededRandom, signTest } from "./stats.js";

export const MIN_COMPLETIONS = 5;
export const STEADY_COPIES = 100;
export const WEEKS_COUNTED = 10;

export function coursePlan(items, weeks = 8) {
  const weekly = new Float64Array(weeks);
  for (const item of items) weekly[Math.min(weeks, Math.max(1, item.week)) - 1] += item.minutes;
  const reachedBy = new Float64Array(weeks + 1);
  for (let w = 0; w < weeks; w++) reachedBy[w + 1] = reachedBy[w] + weekly[w];
  const total = reachedBy[weeks];
  const minutesAt = (hours) => {
    if (hours <= 0) return 0;
    const week = Math.floor(hours / WEEK_HOURS);
    if (week >= weeks) return total;
    return reachedBy[week] + (weekly[week] * (hours - week * WEEK_HOURS)) / WEEK_HOURS;
  };
  const hoursToReach = (minutes) => {
    if (minutes <= 0) return 0;
    for (let w = 0; w < weeks; w++) {
      if (reachedBy[w + 1] >= minutes) return (w + (minutes - reachedBy[w]) / weekly[w]) * WEEK_HOURS;
    }
    return weeks * WEEK_HOURS;
  };
  return { weeks, total, weekly, minutesAt, hoursToReach, biggestWeekShare: Math.max(...weekly) / total };
}

function meanDaysOff(times, minutes, plan, planStart) {
  let reached = 0;
  let sum = 0;
  times.forEach((t, k) => {
    reached += minutes[k];
    sum += Math.abs(t - (planStart + plan.hoursToReach(reached))) / 24;
  });
  return sum / times.length;
}

export function planFollowingTimes(sittings, minutes, plan, planStart, fallback) {
  const times = [];
  let reached = 0;
  let k = 0;
  for (let j = 0; j < sittings.length && k < minutes.length; j++) {
    const isLast = j === sittings.length - 1;
    while (k < minutes.length && (isLast || reached + minutes[k] <= plan.minutesAt(sittings[j] - planStart) + 1e-9)) {
      reached += minutes[k];
      times.push(sittings[j]);
      k++;
    }
  }
  while (times.length < minutes.length) times.push(sittings.length ? sittings[sittings.length - 1] : fallback);
  return times;
}

export function daysOffPlan(learner) {
  const completions = learner.completions.slice().sort((a, b) => a.t - b.t);
  const minutes = completions.map((c) => c.minutes);
  const times = completions.map((c) => c.t);
  const copyTimes = planFollowingTimes(learner.sittings, minutes, learner.plan, learner.planStart, times[times.length - 1]);
  return {
    own: meanDaysOff(times, minutes, learner.plan, learner.planStart),
    copy: meanDaysOff(copyTimes, minutes, learner.plan, learner.planStart),
  };
}

function evenness(days, hours) {
  const count = days.length;
  const weekOf = (day) => Math.min(WEEKS_COUNTED - 1, Math.max(0, Math.floor(day / 7)));
  const byWeek = new Float64Array(WEEKS_COUNTED);
  let total = 0;
  for (let k = 0; k < count; k++) { byWeek[weekOf(days[k])] += hours[k]; total += hours[k]; }
  let biggestWeek = 0;
  for (let w = 0; w < WEEKS_COUNTED; w++) biggestWeek = Math.max(biggestWeek, byWeek[w]);
  const span = days[count - 1] - days[0];
  let done = 0;
  let gap = 0;
  if (span > 0) {
    for (let k = 0; k < count; k++) {
      const before = done / total;
      done += hours[k];
      gap = Math.max(gap, Math.abs(days[k] - (days[0] + before * span)), Math.abs(days[k] - (days[0] + (done / total) * span)));
    }
  }
  return { biggestWeek: biggestWeek / total, gapFromSteadyLine: gap, total };
}

export function pace(learners) {
  const random = seededRandom(11);
  const rows = [];
  for (const l of learners) {
    if (!l.plan || l.completions.length < MIN_COMPLETIONS) continue;
    const completions = l.completions.slice().sort((a, b) => a.t - b.t);
    const days = Float64Array.from(completions, (c) => (c.t - l.planStart) / 24);
    const hours = Float64Array.from(completions, (c) => c.minutes / 60);
    const own = evenness(days, hours);
    const count = days.length;
    const first = days[0];
    const last = days[count - 1];
    const copyGaps = [];
    const copyDays = new Float64Array(count);
    for (let r = 0; r < STEADY_COPIES; r++) {
      copyDays[0] = first;
      copyDays[count - 1] = last;
      for (let k = 1; k < count - 1; k++) copyDays[k] = first + random() * (last - first);
      copyDays.subarray(1, count - 1).sort();
      copyGaps.push(evenness(copyDays, hours).gapFromSteadyLine);
    }
    const planDays = l.plan.weeks * 7;
    let afterPlan = 0;
    days.forEach((day, k) => { if (day >= planDays) afterPlan += hours[k]; });
    rows.push({
      learner: l,
      biggestWeek: own.biggestWeek,
      moreUneven: own.gapFromSteadyLine > quantile(copyGaps, 0.95),
      lastCompletionDay: last,
      shareAfterPlan: afterPlan / own.total,
    });
  }
  return {
    n: rows.length,
    biggestWeek: median(rows.map((r) => r.biggestWeek)),
    moreUnevenShare: rows.length ? rows.filter((r) => r.moreUneven).length / rows.length : NaN,
    lastCompletionDay: median(rows.map((r) => r.lastCompletionDay)),
    shareAfterPlan: median(rows.map((r) => r.shareAfterPlan)),
    rows,
  };
}

export function planTest(learners) {
  const rows = learners
    .filter((l) => l.plan && l.completions.length >= MIN_COMPLETIONS)
    .map((l) => ({ learner: l, ...daysOffPlan(l) }));
  let further = 0;
  let closer = 0;
  for (const row of rows) {
    if (row.own > row.copy + 1e-9) further++;
    else if (row.own < row.copy - 1e-9) closer++;
  }
  const test = signTest(further, closer);
  return {
    n: rows.length,
    share: test.share,
    p: test.p,
    daysOff: median(rows.map((r) => r.own)),
    daysOffCopy: median(rows.map((r) => r.copy)),
    rows,
  };
}
