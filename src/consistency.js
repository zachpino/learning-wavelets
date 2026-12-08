import { WEEK_HOURS } from "./series.js";
import { RESAMPLES, entropy, seededRandom, shuffle } from "./stats.js";

export const BLOCK_SIZE = 20;
export const MIN_LEARNERS_COMPARED = 10;
export const MIN_ACTIVE_HOURS = 3;

const HOUR_SPREAD = [[-2, 0.1], [-1, 0.2], [0, 0.4], [1, 0.2], [2, 0.1]];

export function ownHalvesAgainstOthers(learners, activityOf, distance, seed = 31337) {
  const n = learners.length;
  const byActivity = learners.slice().sort((a, b) => activityOf(a) - activityOf(b));
  const blocks = [];
  for (let b = 0; b < n; b += BLOCK_SIZE) blocks.push(byActivity.slice(b, b + BLOCK_SIZE));
  if (blocks.length > 1 && blocks[blocks.length - 1].length < BLOCK_SIZE / 2) blocks[blocks.length - 2].push(...blocks.pop());
  let own = 0;
  for (const l of learners) own += distance(l, l);
  own /= n;
  const random = seededRandom(seed);
  let asClose = 0;
  let othersTotal = 0;
  for (let r = 0; r < RESAMPLES; r++) {
    let total = 0;
    for (const block of blocks) {
      const partners = shuffle(block.slice(), random);
      block.forEach((l, k) => { total += distance(l, partners[k]); });
    }
    total /= n;
    othersTotal += total;
    if (total <= own) asClose++;
  }
  const others = othersTotal / RESAMPLES;
  return { n, own, others, closer: 1 - own / others, p: (1 + asClose) / (RESAMPLES + 1) };
}

function timingProfile(hours, firstWeekday) {
  const byHour = new Float64Array(24).fill(0.25);
  const byWeekday = new Float64Array(7).fill(0.5);
  for (const h of hours) {
    for (const [shift, weight] of HOUR_SPREAD) byHour[(((h + shift) % 24) + 24) % 24] += weight;
    byWeekday[(firstWeekday + Math.floor(h / 24)) % 7] += 1;
  }
  const hourTotal = byHour.reduce((x, y) => x + y, 0);
  const weekdayTotal = byWeekday.reduce((x, y) => x + y, 0);
  return { byHour: byHour.map((v) => v / hourTotal), byWeekday: byWeekday.map((v) => v / weekdayTotal) };
}

export function timingBlocks(windowHours) {
  const weeks = Math.floor((Math.floor(windowHours / 24) - 2) / 14);
  if (weeks < 1) return null;
  const firstStart = 24;
  const firstEnd = firstStart + WEEK_HOURS * weeks;
  const secondStart = firstEnd + 24;
  return { weeks, first: [firstStart, firstEnd], second: [secondStart, secondStart + WEEK_HOURS * weeks] };
}

function jensenShannonBits(p, q) {
  let d = 0;
  for (let j = 0; j < p.length; j++) {
    const m = 0.5 * (p[j] + q[j]);
    d += 0.5 * p[j] * Math.log(p[j] / m) + 0.5 * q[j] * Math.log(q[j] / m);
  }
  return d / Math.LN2;
}

export function timingConsistency(learners, windowHours) {
  const blocks = timingBlocks(windowHours);
  if (!blocks) return null;
  const profiles = new Map();
  for (const l of learners) {
    const first = [];
    const second = [];
    for (const h of l.hours) {
      if (h >= blocks.first[0] && h < blocks.first[1]) first.push(h);
      else if (h >= blocks.second[0] && h < blocks.second[1]) second.push(h);
    }
    if (first.length >= MIN_ACTIVE_HOURS && second.length >= MIN_ACTIVE_HOURS) {
      profiles.set(l, { first: timingProfile(first, l.firstWeekday), second: timingProfile(second, l.firstWeekday), activity: second.length });
    }
  }
  const included = learners.filter((l) => profiles.has(l));
  if (included.length < MIN_LEARNERS_COMPARED) return null;
  const distance = (a, b) => {
    const x = profiles.get(a).first;
    const y = profiles.get(b).second;
    return jensenShannonBits(x.byHour, y.byHour) + jensenShannonBits(x.byWeekday, y.byWeekday);
  };
  return { ...ownHalvesAgainstOthers(included, (l) => profiles.get(l).activity, distance), weeks: blocks.weeks };
}

function jensenShannon(a, b, entropyA, entropyB) {
  let mixed = 0;
  for (let j = 0; j < a.length; j++) {
    const m = 0.5 * (a[j] + b[j]);
    if (m > 0) mixed -= m * Math.log(m);
  }
  return (mixed - 0.5 * (entropyA + entropyB)) / Math.log(a.length);
}

export function spectrumConsistency(learners, windowHours) {
  const included = learners.filter((l) => l.halves);
  if (included.length < MIN_LEARNERS_COMPARED) return null;
  const half = Math.floor(windowHours / 2);
  const entropies = new Map(included.map((l) => [l, l.halves.map((shares) => entropy(shares))]));
  const secondHalfActivity = new Map(included.map((l) => {
    let count = 0;
    for (const h of l.hours) if (h >= half && h < 2 * half) count++;
    return [l, count];
  }));
  const distance = (a, b) => jensenShannon(a.halves[0], b.halves[1], entropies.get(a)[0], entropies.get(b)[1]);
  return ownHalvesAgainstOthers(included, (l) => secondHalfActivity.get(l), distance);
}

export function combinedP(tests, smallestEffect = 0.05) {
  const ps = tests.map((t) => (t && t.closer >= smallestEffect ? t.p : 1));
  return Math.min(1, tests.length * Math.min(...ps));
}
