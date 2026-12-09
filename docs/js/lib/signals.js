// Teaching signals for the abstract part of the explainer.

export const BLIND_N = 800;

// Slow rhythm (60 ticks) then fast rhythm (20 ticks).
export function blindA(N = BLIND_N) {
  const x = new Float32Array(N);
  for (let t = 0; t < N; t++) x[t] = t < N / 2 ? Math.sin((2 * Math.PI * t) / 60) : Math.sin((2 * Math.PI * t) / 20);
  return x;
}
// Exactly A reversed in time: identical magnitude spectrum.
export function blindB(N = BLIND_N) {
  return blindA(N).reverse();
}

// Signals for the "how to read a scalogram" scrolly, one per step.
export const READ_N = 1024;
function taper(t, a, b, edge = 60) {
  if (t < a || t > b) return 0;
  const u = Math.min(t - a, b - t) / edge;
  return u >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * u);
}
// Each step ADDS one pattern, so the last signal holds all of them:
//   0 steady 25-tick rhythm · 1 a fast 10-tick burst (island) · 2 a rhythm that
//   speeds up (slant) · 3 a sudden spike (flame) · 4 a silence (hole)
export const CHIRP_FROM = 240, CHIRP_TO = 40;
export const ISLAND = [250, 560], SPIKE_AT = 640, HOLE = [760, 880];
const SPIKE = [3, 6, 8, 6, 3];
function part(k, N) {
  const x = new Float32Array(N);
  if (k === 1) for (let t = 0; t < N; t++) x[t] = taper(t, ISLAND[0], ISLAND[1], 50) * Math.sin((2 * Math.PI * t) / 10);
  if (k === 2) {
    let phase = 0;
    for (let t = 0; t < N; t++) {
      const p = CHIRP_FROM * Math.pow(CHIRP_TO / CHIRP_FROM, t / (N - 1)); // 240 → 40 ticks
      phase += (2 * Math.PI) / p;
      x[t] = 1.1 * taper(t, 40, 990, 60) * Math.sin(phase);
    }
  }
  if (k === 3) SPIKE.forEach((v, i) => { x[SPIKE_AT - 2 + i] = v; });
  return x;
}
/** Just the pattern step `step` adds (for highlighting), silenced inside the hole if present. */
export function readExtra(step, N = READ_N) {
  return step >= 1 && step <= 3 ? part(step, N) : null;
}
export function readSignal(step, N = READ_N) {
  const x = new Float32Array(N);
  for (let t = 0; t < N; t++) x[t] = Math.sin((2 * Math.PI * t) / 25);
  for (let k = 1; k <= Math.min(step, 3); k++) {
    const p = part(k, N);
    for (let t = 0; t < N; t++) x[t] += p[t];
  }
  if (step >= 4) for (let t = HOLE[0]; t < HOLE[1]; t++) x[t] = 0;
  return x;
}

// The exercise after the scrolly: steady 10- and 120-tick rhythms, a gap, and a
// rhythm that slows from 20 to 60 ticks. It has no localised patch and no streak.
export const CHECK_GAP = [230, 390], CHECK_SLOW = [450, 1004];
export function checkSignal(N = READ_N) {
  const x = new Float32Array(N);
  let phase = 0;
  for (let t = 0; t < N; t++) {
    x[t] = Math.sin((2 * Math.PI * t) / 120) + 0.7 * Math.sin((2 * Math.PI * t) / 10);
    if (t >= CHECK_SLOW[0]) {
      const p = 20 * Math.pow(60 / 20, (t - CHECK_SLOW[0]) / (CHECK_SLOW[1] - CHECK_SLOW[0]));
      phase += (2 * Math.PI) / p;
      x[t] += 1.1 * taper(t, CHECK_SLOW[0], CHECK_SLOW[1], 50) * Math.sin(phase);
    }
  }
  for (let t = CHECK_GAP[0]; t < CHECK_GAP[1]; t++) x[t] = 0;
  return x;
}
