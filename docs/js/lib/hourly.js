// The analysis of Pino & Kim, “Learning Design and Learners’ Trajectories in Online Courses”, on simulated data. DOM-free.
//
//  - Each learner's first 56 days (1,344 hours) from midnight of their first
//    active day; an hour is active (1) if it contains any event, else 0.
//  - Generalized Morse wavelet (gamma = 3, beta = 20) at periods from 3 hours
//    up to about 10 days, six periods per octave.
//  - Power (energy-normalised) averaged over time outside the cone of
//    influence and scaled to sum to one across periods: the
//    learner's spectrum, the share of their wavelet power at each period.
//  - Random-placement copies: the learner's bursts (runs of activity with at
//    most three idle hours) placed in random order at non-overlapping random
//    positions. They keep how much and how unevenly the learner studied, and
//    remove all timing.
//  - Progress against a plan built from the course's estimated study time.
import { fft } from './fft.js';

export const N_H = 56 * 24;                 // hours in the window
export const GAMMA = 3, BETA = 20;
export const PERIODS = Array.from({ length: 39 }, (_, k) => 3 * 2 ** (k / 6)); // 3 h … 242 h
export const DAILY = [18, 32];              // daily band, hours
export const MULTI = [48, 192];             // multi-day band, hours
export const FAMILIES = [
  { name: '2.5 days', lo: 54, hi: 66 },
  { name: '3.5 days', lo: 75, hi: 93 },
  { name: '4.5 days', lo: 97, hi: 119 },
  { name: '5.5 days', lo: 120, hi: 145 },
  { name: '7 days', lo: 150, hi: 186 },
];
export const familyOf = (P) => FAMILIES.findIndex((f) => P >= f.lo && P <= f.hi);

const M = 4096;                             // FFT length: the window plus zero padding
const WP = (BETA / GAMMA) ** (1 / GAMMA);   // peak frequency of the wavelet at scale 1
const LOGA = Math.log(2) + (BETA / GAMMA) * (1 + Math.log(GAMMA / BETA));
const scaleOf = (P) => (WP * P) / (2 * Math.PI);
const OMEGA = Float64Array.from({ length: M }, (_, k) => (2 * Math.PI * k) / M); // positive half only is used

/** Wavelet in the frequency domain at scale s (zero for negative frequencies). */
function psiHat(s) {
  const out = new Float64Array(M);
  for (let k = 1; k < M / 2; k++) {
    const w = s * OMEGA[k];
    const lg = LOGA + BETA * Math.log(w) - w ** GAMMA;
    out[k] = lg > -40 ? Math.exp(lg) : 0;
  }
  return out;
}
const PSI = PERIODS.map((P) => psiHat(scaleOf(P)));
// Energy normalisation (Torrence & Compo): each scale's filter is scaled so that
// white noise has the same power at every period. With the peak-normalised
// filters above that means multiplying power by the scale. As in the paper,
// power then tends to grow with period. (Relative to 1 day, so values stay readable.)
const GAIN = PERIODS.map((P) => P / 24);

// Cone of influence: the half-width, in hours, beyond which the edge distorts a
// period's value. Taken, as for the Morlet wavelet, as the time at which the
// wavelet's magnitude falls to 1/e of its peak; it scales with the period.
const COI_FACTOR = (() => {
  const P = 48, re = new Float64Array(M), im = new Float64Array(M);
  re.set(psiHat(scaleOf(P)));
  fft(re, im, true);
  const mag = (t) => Math.hypot(re[t], im[t]);
  const top = mag(0);
  let t = 0;
  while (t < M / 2 && mag(t) > top / Math.E) t++;
  return t / P;
})();
export const coiHours = (P) => COI_FACTOR * P;

/**
 * Wavelet transform of an hourly series.
 * @param {ArrayLike<number>} x
 * @param {{rows?: boolean}} o rows: also keep the power at every hour (for scalograms)
 * @returns {{spectrum: Float64Array, power?: Float32Array[], variance: number}}
 *   spectrum: share of power at each period (sums to 1)
 */
export function transform(x, { rows = false } = {}) {
  const N = x.length;
  let mean = 0;
  for (let i = 0; i < N; i++) mean += x[i];
  mean /= N;
  let variance = 0;
  for (let i = 0; i < N; i++) variance += (x[i] - mean) ** 2;
  variance = variance / N || 1;
  const re = new Float64Array(M), im = new Float64Array(M);
  for (let i = 0; i < N; i++) re[i] = x[i] - mean;
  fft(re, im);
  const wr = new Float64Array(M), wi = new Float64Array(M);
  const avg = new Float64Array(PERIODS.length);
  const power = rows ? [] : null;
  PERIODS.forEach((P, j) => {
    const psi = PSI[j];
    for (let k = 0; k < M; k++) { wr[k] = re[k] * psi[k]; wi[k] = im[k] * psi[k]; }
    fft(wr, wi, true);
    const c = Math.ceil(coiHours(P));
    let s = 0, n = 0;
    const row = rows ? new Float32Array(N) : null;
    for (let t = 0; t < N; t++) {
      const p = ((wr[t] * wr[t] + wi[t] * wi[t]) / variance) * GAIN[j];
      if (row) row[t] = p;
      if (t >= c && t < N - c) { s += p; n++; }
    }
    avg[j] = n ? s / n : 0;
    if (rows) power.push(row);
  });
  const tot = avg.reduce((a, b) => a + b, 0) || 1;
  const spectrum = avg.map((v) => v / tot);
  return rows ? { spectrum, power, variance } : { spectrum, variance };
}

/** Spectra of the first and second 28 days, each computed on its own half. */
export function halves(x) {
  const h = x.length >> 1;
  return [transform(x.slice(0, h)).spectrum, transform(x.slice(h)).spectrum];
}

/* ------------------------------------------------------------ randomness */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bursts: runs of activity with at most three idle hours inside. [start, end) in hours. */
export function bursts(x) {
  const out = [];
  let s = -1, last = -1;
  for (let t = 0; t < x.length; t++) {
    if (!x[t]) continue;
    if (s < 0) { s = t; last = t; continue; }
    if (t - last - 1 <= 3) last = t;
    else { out.push([s, last + 1]); s = t; last = t; }
  }
  if (s >= 0) out.push([s, last + 1]);
  return out;
}

/** A random-placement copy: the same bursts, in random order, at random non-overlapping positions. */
export function randomPlacement(x, r, B = bursts(x)) {
  const N = x.length;
  const order = B.map((b, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const used = B.reduce((a, [s, e]) => a + (e - s), 0);
  const free = Math.max(0, N - used);
  // random gaps: n + 1 non-negative integers summing to `free`
  const cuts = Array.from({ length: B.length }, () => Math.floor(r() * (free + 1))).sort((a, b) => a - b);
  const out = new Float32Array(N);
  let pos = 0, prev = 0;
  order.forEach((bi, k) => {
    pos += cuts[k] - prev; prev = cuts[k];
    const [s, e] = B[bi];
    for (let t = s; t < e; t++) out[pos + t - s] = x[t];
    pos += e - s;
  });
  return { x: out, placed: order.map((bi, k) => ({ from: B[bi][0], len: B[bi][1] - B[bi][0] })), starts: (() => {
    // start of each burst in the copy, in the original burst order (for animation)
    const st = new Array(B.length);
    let p = 0, pv = 0;
    order.forEach((bi, k) => { p += cuts[k] - pv; pv = cuts[k]; st[bi] = p; p += B[bi][1] - B[bi][0]; });
    return st;
  })() };
}

/** Percentile band of the spectra of n random-placement copies, computed in chunks. */
export function copiesBand(x, n, seed, onProgress) {
  const r = rng(seed), B = bursts(x);
  const all = [];
  return new Promise((resolve) => {
    const step = () => {
      const t0 = performance.now();
      while (all.length < n && performance.now() - t0 < 24) all.push(transform(randomPlacement(x, r, B).x).spectrum);
      if (onProgress) onProgress(all.length / n);
      if (all.length < n) { setTimeout(step, 0); return; }
      const lo = [], mid = [], hi = [];
      PERIODS.forEach((_, j) => {
        const v = all.map((s) => s[j]).sort((a, b) => a - b);
        lo.push(v[Math.floor(0.05 * (n - 1))]); mid.push(v[Math.floor(0.5 * (n - 1))]); hi.push(v[Math.ceil(0.95 * (n - 1))]);
      });
      resolve({ lo, mid, hi, n });
    };
    step();
  });
}

/** The biggest value of a spectrum within [lo, hi] hours: {j, P, v}. */
export function peakIn(spec, [lo, hi]) {
  let best = null;
  PERIODS.forEach((P, j) => { if (P >= lo && P <= hi && (!best || spec[j] > best.v)) best = { j, P, v: spec[j] }; });
  return best;
}

/** Jensen–Shannon divergence between two distributions (bits). */
export function jsd(p, q) {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const m = (p[i] + q[i]) / 2;
    if (p[i] > 0) s += 0.5 * p[i] * Math.log2(p[i] / m);
    if (q[i] > 0) s += 0.5 * q[i] * Math.log2(q[i] / m);
  }
  return s;
}

/* ---------------------------------------------------- the learning design */
// An eight-week course: estimated minutes of study per week (the design), spread
// evenly within each week. The plan starts on day 0.
export const PLAN_WEEKS = [540, 660, 600, 720, 480, 600, 660, 540];
export const PLAN_TOTAL = PLAN_WEEKS.reduce((a, b) => a + b, 0);
/** Share of the course the plan has reached at hour t. */
export function planAt(t) {
  const wk = Math.min(7, Math.floor(t / 168));
  if (t >= N_H) return 1;
  let done = 0;
  for (let k = 0; k < wk; k++) done += PLAN_WEEKS[k];
  done += PLAN_WEEKS[wk] * ((t - wk * 168) / 168);
  return done / PLAN_TOTAL;
}
/** Hour at which the plan reaches share q. */
export function planTime(q) {
  let lo = 0, hi = N_H;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (planAt(m) < q) lo = m; else hi = m; }
  return hi;
}

/**
 * Progress through the course. `work` gives, for each hour, the share of the
 * course completed in that hour by the learner. Items are completed in course
 * order. The plan-following copy keeps the same study hours, and in each of them
 * completes items only as far as the plan has reached.
 * Days off the plan: at each completed item, the days between its completion and
 * the moment the plan reaches the same share, averaged over items.
 */
export function progress(work, items = 160) {
  const N = work.length;
  const learner = new Float32Array(N + 1), copy = new Float32Array(N + 1);
  for (let t = 0; t < N; t++) learner[t + 1] = Math.min(1, learner[t] + work[t]);
  let last = N - 1;
  while (last > 0 && !(work[last] > 0)) last--;
  // the copy studies in the same hours and in each completes items up to where the plan has reached;
  // in the learner's last active hour it completes whatever is left
  for (let t = 0; t < N; t++) {
    const target = t === last ? learner[N] : Math.min(learner[N], planAt(t + 1));
    copy[t + 1] = work[t] > 0 ? Math.max(copy[t], target) : copy[t];
  }
  const off = (curve) => {
    let s = 0, n = 0;
    const final = curve[N];
    for (let i = 1; i <= items; i++) {
      const q = (i / items) * final;
      if (q <= 0) continue;
      let t = 0;
      while (t < N && curve[t] < q) t++;
      s += Math.abs(t - planTime(q)) / 24; n++;
    }
    return n ? s / n : 0;
  };
  // the biggest single week's share of the learner's progress
  let big = 0;
  for (let w = 0; w < 8; w++) big = Math.max(big, learner[Math.min(N, (w + 1) * 168)] - learner[w * 168]);
  return { learner, copy, offLearner: off(learner), offCopy: off(copy), biggestWeek: big / (learner[N] || 1) };
}

/**
 * Share of the course completed in each hour. Learners complete different
 * amounts in different sittings (skimming one unit, working slowly through the
 * next), so each burst gets its own rate; the total is `done` (the course share
 * the learner completes).
 */
export function workFromActivity(x, seed = 1, spread = 1.8, done = 0.97) {
  const r = rng(seed);
  const g = () => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) * 1.41; };
  const w = new Float32Array(x.length);
  for (const [s, e] of bursts(x)) {
    const f = Math.exp(g() * Math.log(spread));
    for (let t = s; t < e; t++) w[t] = x[t] * f;
  }
  const tot = w.reduce((a, b) => a + b, 0) || 1;
  for (let t = 0; t < w.length; t++) w[t] *= done / tot;
  return w;
}
