// Continuous wavelet transform with a Morlet wavelet (omega0 = 6),
// computed in the frequency domain following Torrence & Compo (1998).
import { fft, nextPow2 } from './fft.js';

export const W0 = 6;
// period = FOURIER_FACTOR * scale
export const FOURIER_FACTOR = (4 * Math.PI) / (W0 + Math.sqrt(2 + W0 * W0));
const PI_M14 = Math.pow(Math.PI, -0.25);

// Real and imaginary parts of the Morlet wavelet at dimensionless time x.
export function morletRe(x) { return PI_M14 * Math.cos(W0 * x) * Math.exp(-0.5 * x * x); }
export function morletIm(x) { return PI_M14 * Math.sin(W0 * x) * Math.exp(-0.5 * x * x); }
export function morletEnv(x) { return PI_M14 * Math.exp(-0.5 * x * x); }

export function logSpaced(min, max, n) {
  const out = new Float64Array(n);
  const a = Math.log(min), b = Math.log(max);
  for (let i = 0; i < n; i++) out[i] = Math.exp(a + ((b - a) * i) / (n - 1));
  return out;
}

/**
 * @param {ArrayLike<number>} x signal
 * @param {object} o
 * @param {ArrayLike<number>} o.periods periods (in samples * dt) to analyse, ascending
 * @param {number} [o.dt=1]
 * @param {boolean} [o.rectify=true] divide power by scale (Liu et al. 2007) so
 *   long and short rhythms are compared fairly
 * @returns {{power: Float32Array[], periods: ArrayLike<number>, coi: Float32Array, N: number}}
 */
export function cwt(x, { periods, dt = 1, rectify = true }) {
  const N = x.length;
  const M = nextPow2(N * 2);
  const re = new Float64Array(M), im = new Float64Array(M);
  let mean = 0;
  for (let i = 0; i < N; i++) mean += x[i];
  mean /= N;
  for (let i = 0; i < N; i++) re[i] = x[i] - mean;
  fft(re, im);

  const omega = new Float64Array(M);
  for (let k = 0; k < M; k++) {
    const kk = k <= M / 2 ? k : k - M;
    omega[k] = (2 * Math.PI * kk) / (M * dt);
  }

  const wr = new Float64Array(M), wi = new Float64Array(M);
  const power = [];
  for (let j = 0; j < periods.length; j++) {
    const s = periods[j] / FOURIER_FACTOR;
    const norm = Math.sqrt((2 * Math.PI * s) / dt) * PI_M14;
    for (let k = 0; k < M; k++) {
      const w = omega[k];
      if (w > 0) {
        const d = s * w - W0;
        const psi = norm * Math.exp(-0.5 * d * d);
        wr[k] = re[k] * psi;
        wi[k] = im[k] * psi;
      } else {
        wr[k] = 0; wi[k] = 0;
      }
    }
    fft(wr, wi, true);
    const row = new Float32Array(N);
    const r = rectify ? 1 / s : 1;
    for (let t = 0; t < N; t++) row[t] = (wr[t] * wr[t] + wi[t] * wi[t]) * r;
    power.push(row);
  }

  // Cone of influence: beyond this period at time t, edge effects dominate.
  const coi = new Float32Array(N);
  const cf = (FOURIER_FACTOR / Math.SQRT2) * dt;
  for (let t = 0; t < N; t++) coi[t] = cf * Math.min(t + 0.5, N - t - 0.5);

  return { power, periods, coi, N };
}

// Convert power to display intensity 0..1 (sqrt => amplitude, clipped at a high percentile).
export function normalise(power, { pct = 0.995, gamma = 0.5, ref = null } = {}) {
  const rows = power.length, N = power[0].length;
  const out = power.map((r) => new Float32Array(N));
  let max = ref;
  if (max == null) {
    const sample = [];
    const step = Math.max(1, Math.floor((rows * N) / 20000));
    let c = 0;
    for (let j = 0; j < rows; j++) for (let t = 0; t < N; t++) if (c++ % step === 0) sample.push(power[j][t]);
    sample.sort((a, b) => a - b);
    max = sample[Math.min(sample.length - 1, Math.floor(sample.length * pct))] || 1;
  }
  for (let j = 0; j < rows; j++) {
    const r = power[j], o = out[j];
    for (let t = 0; t < N; t++) o[t] = Math.min(1, Math.pow(r[t] / (max || 1), gamma));
  }
  out.max = max;
  return out;
}

// Mean power across a band of periods, per time step.
export function bandPower(result, pMin, pMax) {
  const { power, periods, N } = result;
  const out = new Float32Array(N);
  let n = 0;
  for (let j = 0; j < periods.length; j++) {
    if (periods[j] < pMin || periods[j] > pMax) continue;
    n++;
    for (let t = 0; t < N; t++) out[t] += power[j][t];
  }
  if (n) for (let t = 0; t < N; t++) out[t] /= n;
  return out;
}
