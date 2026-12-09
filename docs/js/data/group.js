// A simulated group of learners for the companion page (Parts 3 and 4). DOM-free.
//
// Each learner has a preferred hour, kept more or less closely; most also have a
// multi-day cycle, a study day every 2.5, 3.5, 4.5, 5.5 or 7 days (the paper's
// families), and the rest study on irregular days. Every learner also studies on
// some extra days. Not fitted to the paper's data.
//
// Each record is coded as in the paper: the first 56 days from midnight of the
// first active day, one value per hour, 1 if the hour contains any activity.
import { builder, mulberry32 } from './personas.js';

const DAY = 24 * 60, ND = 56, SIM_DAYS = ND + 14;
const at = (d, h, m = 0) => d * DAY + h * 60 + m;
export const CYCLES = [2.5, 3.5, 4.5, 5.5, 7];

export function group(n = 159, seed = 99) {
  const r = mulberry32(seed);
  const out = [];
  for (let i = 0; i < n; i++) {
    const b = builder(mulberry32(seed * 7919 + i));
    const cyc = [...CYCLES, 0, 0][Math.floor(r() * 7)];                  // days between study days; 0 = none
    const hour = 8 + r() * 13, habit = r();                               // preferred hour; how closely it is kept
    const keep = 0.8 + 0.18 * r(), len = 60 + r() * 150;                  // minutes
    if (cyc) {
      let t = r() * cyc * 24;                                             // hours
      while (t < SIM_DAYS * 24) {
        const d = Math.floor(t / 24);
        if (b.chance(keep)) b.sit(at(d, 0) + (hour + (1 - habit) * (b.rng() - 0.5) * 12) * 60 + b.jitter(40), b.lognorm(len, 1.3));
        t += cyc * 24 * (1 + (b.rng() - 0.5) * 0.1);
      }
    }
    const extra = cyc ? 0.05 + 0.05 * r() : 0.25 + 0.15 * r();
    for (let d = 0; d < SIM_DAYS; d++) {
      if (b.chance(extra)) b.sit(at(d, 0) + (habit > 0.5 ? hour * 60 + b.jitter(90) : (7 + b.rng() * 15) * 60), b.lognorm(len * 0.7, 1.4));
    }
    const blocks = b.blocks.filter(([s]) => s >= 0).sort((x, y) => x[0] - y[0]);
    const day0 = Math.floor(blocks[0][0] / DAY) * DAY;                    // midnight of the first active day
    const hourly = new Float32Array(ND * 24);
    for (const [s, len] of blocks) {
      for (let m = s; m < s + len; m++) {
        const hr = Math.floor((m - day0) / 60);
        if (hr >= 0 && hr < hourly.length) hourly[hr] = 1;
      }
    }
    out.push({ cycle: cyc, hourly });
  }
  return out;
}

/**
 * Share of the course completed in each hour, for Part 4. Each burst of study
 * gets its own rate (some material goes faster than other material), and each
 * learner speeds up or slows down over the 56 days by a factor of its own. The
 * total is `done`.
 */
export function workOf(hourly, seed, done = 0.97) {
  const r = mulberry32(seed);
  const g = () => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) * 1.41; };
  const N = hourly.length, w = new Float32Array(N);
  const trend = g() * 1.2;                                               // speeding up (> 0) or slowing down
  let s = -1;
  for (let t = 0; t <= N; t++) {
    const on = t < N && hourly[t];
    if (on && s < 0) s = t;
    // a burst: active hours with at most three idle hours inside (as in the copies)
    if (s >= 0 && (!on) && (t === N || ![1, 2, 3].some((k) => t + k < N && hourly[t + k]))) {
      const f = Math.exp(g() * Math.log(2.2));
      for (let u = s; u < t; u++) w[u] = hourly[u] * f * Math.exp(trend * (u / N - 0.5));
      s = -1;
    }
  }
  const tot = w.reduce((a, b) => a + b, 0) || 1;
  for (let t = 0; t < N; t++) w[t] *= done / tot;
  return w;
}
