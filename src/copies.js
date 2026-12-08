import { WEEK_HOURS } from "./series.js";
import { shuffle } from "./stats.js";

export const BURST_GAP_HOURS = 3;
export const EPISODE_GAP_HOURS = 8;

function runsOf(hours, gap) {
  const runs = [];
  let start = 0;
  for (let k = 1; k <= hours.length; k++) {
    if (k === hours.length || hours[k] - hours[k - 1] > gap + 1) {
      runs.push({ start: hours[start], offsets: Array.from(hours.slice(start, k), (h) => h - hours[start]) });
      start = k;
    }
  }
  return runs;
}

const lengthOf = (run) => run.offsets[run.offsets.length - 1] + 1;

export function randomPlacementCopy(hours, windowHours, random, gap = BURST_GAP_HOURS) {
  if (!hours.length) return [];
  const bursts = runsOf(hours, gap).map((run) => run.offsets);
  shuffle(bursts, random);
  const lengths = bursts.map((b) => b[b.length - 1] + 1);
  const free = Math.max(0, windowHours - lengths.reduce((a, b) => a + b, 0));
  const cuts = bursts.map(() => Math.floor(random() * (free + 1))).sort((a, b) => a - b);
  const out = [];
  let position = 0;
  let previous = 0;
  bursts.forEach((burst, i) => {
    position += cuts[i] - previous;
    previous = cuts[i];
    for (const h of burst) if (position + h < windowHours) out.push(position + h);
    position += lengths[i];
  });
  return out;
}

export function burstShuffleCopy(hours, windowHours, random, gap = BURST_GAP_HOURS, block = WEEK_HOURS) {
  const bursts = [];
  const gaps = [];
  const starts = [];
  let start = 0;
  for (let k = 1; k <= hours.length; k++) {
    if (k === hours.length || hours[k] - hours[k - 1] > gap + 1) {
      bursts.push(Array.from(hours.slice(start, k), (h) => h - hours[start]));
      gaps.push(k < hours.length ? hours[k] - hours[k - 1] - 1 : 0);
      starts.push(hours[start]);
      start = k;
    }
  }
  const last = bursts.length - 1;
  const blockOf = (k) => Math.floor((starts[k] - hours[0]) / block);
  const burstOrder = [];
  const gapOrder = [];
  let first = 0;
  for (let k = 1; k <= bursts.length; k++) {
    if (k === bursts.length || blockOf(k) !== blockOf(first)) {
      const ids = Array.from({ length: k - first }, (_, r) => first + r);
      burstOrder.push(...shuffle(ids.slice(), random));
      gapOrder.push(...shuffle(ids.filter((i) => i !== last), random));
      if (ids.includes(last)) gapOrder.push(last);
      first = k;
    }
  }
  const out = [];
  let position = hours[0];
  burstOrder.forEach((id, k) => {
    const burst = bursts[id];
    for (const h of burst) out.push(position + h);
    position += burst[burst.length - 1] + 1 + gaps[gapOrder[k]];
  });
  return out;
}

export function timeOfDayCopy(hours, windowHours, random, gap = BURST_GAP_HOURS) {
  if (!hours.length) return [];
  const days = Math.floor(windowHours / 24);
  const taken = new Uint8Array(windowHours);
  const out = [];
  for (const burst of shuffle(runsOf(hours, gap), random)) {
    const hourOfDay = burst.start % 24;
    const length = lengthOf(burst);
    const isFree = (day) => {
      const at = day * 24 + hourOfDay;
      if (at + length > windowHours) return false;
      for (let h = 0; h < length; h++) if (taken[at + h]) return false;
      return true;
    };
    const day = shuffle(Array.from({ length: days }, (_, d) => d), random).find(isFree);
    const at = day === undefined ? burst.start : day * 24 + hourOfDay;
    for (let h = 0; h < length && at + h < windowHours; h++) taken[at + h] = 1;
    for (const h of burst.offsets) if (at + h < windowHours) out.push(at + h);
  }
  return Array.from(new Set(out)).sort((a, b) => a - b);
}

export function episodeShuffleCopy(hours, random, gap = EPISODE_GAP_HOURS, block = WEEK_HOURS) {
  const episodes = runsOf(hours, gap);
  const first = hours[0];
  const end = hours[hours.length - 1] + 1;
  const spacing = gap + 1;
  const out = [];
  let from = 0;
  for (let k = 1; k <= episodes.length; k++) {
    const blockIndex = Math.floor((episodes[from].start - first) / block);
    if (k < episodes.length && Math.floor((episodes[k].start - first) / block) === blockIndex) continue;
    const group = episodes.slice(from, k);
    const low = first + blockIndex * block;
    const high = Math.max(low, Math.min(end, first + (blockIndex + 1) * block));
    const free = high - low - group.reduce((sum, e) => sum + lengthOf(e), 0) - (group.length - 1) * spacing;
    if (free < 0) {
      for (const e of group) for (const h of e.offsets) out.push(e.start + h);
    } else {
      shuffle(group, random);
      const cuts = group.map(() => Math.floor(random() * (free + 1))).sort((x, y) => x - y);
      let position = low;
      let previous = 0;
      group.forEach((e, i) => {
        position += cuts[i] - previous + (i > 0 ? spacing : 0);
        previous = cuts[i];
        for (const h of e.offsets) out.push(position + h);
        position += lengthOf(e);
      });
    }
    from = k;
  }
  return Array.from(new Set(out)).sort((x, y) => x - y);
}

export function oneRhythmCopy(hours, period, random, gap = EPISODE_GAP_HOURS) {
  const first = hours[0];
  const end = hours[hours.length - 1] + 1;
  const out = new Set();
  let start = 0;
  for (let k = 1; k <= hours.length; k++) {
    if (k < hours.length && hours[k] - hours[k - 1] <= gap + 1) continue;
    const a = hours[start];
    const b = hours[k - 1];
    const fewest = Math.ceil((first - a) / period);
    const most = Math.floor((end - 1 - b) / period);
    const shift = most >= fewest ? Math.round((fewest + Math.floor(random() * (most - fewest + 1))) * period) : 0;
    for (let j = start; j < k; j++) {
      const h = hours[j] + shift;
      if (h >= first && h < end) out.add(h);
    }
    start = k;
  }
  return Array.from(out).sort((x, y) => x - y);
}
