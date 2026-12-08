import { hourlySeries } from "./series.js";
import { entropy } from "./stats.js";

export const GAMMA = 3;
export const BETA = 20;
export const SHORTEST_PERIOD = 3;
export const LONGEST_PERIOD = 256;
export const PERIODS_PER_DOUBLING = 6;

const PEAK_FREQUENCY = Math.pow(BETA / GAMMA, 1 / GAMMA);
const WAVELET_WIDTH = Math.sqrt(BETA * GAMMA) / PEAK_FREQUENCY;
const NORM = (() => {
  let sum = 0;
  const step = 1e-4;
  for (let w = step; w < 12; w += step) {
    const v = Math.pow(w, BETA) * Math.exp(-Math.pow(w, GAMMA));
    sum += v * v * step;
  }
  return Math.sqrt(sum);
})();

const scaleOf = (period) => (period * PEAK_FREQUENCY) / (2 * Math.PI);

export const coneOfInfluence = (period) => Math.SQRT2 * WAVELET_WIDTH * scaleOf(period);

export function periodGrid(shortest = SHORTEST_PERIOD, longest = LONGEST_PERIOD, perDoubling = PERIODS_PER_DOUBLING) {
  const count = Math.floor(Math.log2(longest / shortest) * perDoubling + 1e-9) + 1;
  return Float64Array.from({ length: count }, (_, j) => shortest * Math.pow(2, j / perDoubling));
}

export function supportedPeriods(windowHours, periods = periodGrid()) {
  return Float64Array.from(Array.from(periods).filter((p) => windowHours - 1 - 2 * coneOfInfluence(p) >= p));
}

export function fft(re, im, inverse) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const angle = ((inverse ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(angle);
    const wi = Math.sin(angle);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let j = 0; j < half; j++) {
        const a = i + j;
        const b = a + half;
        const vr = re[b] * cr - im[b] * ci;
        const vi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - vr; im[b] = im[a] - vi;
        re[a] += vr; im[a] += vi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

const filterCache = new Map();

function waveletFilters(length, periods) {
  const key = `${length}|${periods.length}|${periods[0]}|${periods[periods.length - 1]}`;
  if (filterCache.has(key)) return filterCache.get(key);
  let size = 1;
  while (size < 2 * length) size <<= 1;
  const filters = [];
  const cones = [];
  for (const period of periods) {
    const scale = scaleOf(period);
    const filter = new Float64Array(size);
    const amplitude = Math.sqrt(2 * Math.PI * scale) / NORM;
    for (let k = 1; k < size / 2; k++) {
      const w = (scale * 2 * Math.PI * k) / size;
      filter[k] = amplitude * Math.pow(w, BETA) * Math.exp(-Math.pow(w, GAMMA));
    }
    filters.push(filter);
    cones.push(Math.SQRT2 * WAVELET_WIDTH * scale);
  }
  const built = { size, filters, cones };
  if (filterCache.size > 8) filterCache.clear();
  filterCache.set(key, built);
  return built;
}

export function waveletPower(series, periods, { keepMap = false } = {}) {
  const length = series.length;
  let mean = 0;
  for (let t = 0; t < length; t++) mean += series[t];
  mean /= length;
  let variance = 0;
  for (let t = 0; t < length; t++) variance += (series[t] - mean) ** 2;
  variance /= length;
  if (variance <= 0) return null;
  const { size, filters, cones } = waveletFilters(length, periods);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let t = 0; t < length; t++) re[t] = series[t] - mean;
  fft(re, im, false);
  const averaged = new Float64Array(periods.length);
  const map = keepMap ? [] : null;
  const fr = new Float64Array(size);
  const fi = new Float64Array(size);
  for (let j = 0; j < periods.length; j++) {
    const filter = filters[j];
    for (let k = 0; k < size; k++) { fr[k] = re[k] * filter[k]; fi[k] = im[k] * filter[k]; }
    fft(fr, fi, true);
    let sum = 0;
    let count = 0;
    const row = keepMap ? new Float32Array(length) : null;
    for (let t = 0; t < length; t++) {
      const power = (fr[t] * fr[t] + fi[t] * fi[t]) / variance;
      if (keepMap) row[t] = power;
      if (Math.min(t, length - 1 - t) >= cones[j]) { sum += power; count++; }
    }
    averaged[j] = count ? sum / count : NaN;
    if (keepMap) map.push(row);
  }
  return { averaged, map, cones };
}

function toShares(averaged) {
  let total = 0;
  for (const v of averaged) if (Number.isFinite(v)) total += v;
  return Float64Array.from(averaged, (v) => (Number.isFinite(v) ? v / total : 0));
}

export function spectrum(hours, windowHours, periods) {
  const power = waveletPower(hourlySeries(hours, windowHours), periods);
  if (!power) return null;
  const shares = toShares(power.averaged);
  return { shares: Float32Array.from(shares), entropy: entropy(shares) / Math.log(periods.length) };
}

export function halfSpectra(hours, windowHours, halfPeriods) {
  if (halfPeriods.length < 3) return null;
  const half = Math.floor(windowHours / 2);
  const first = [];
  const second = [];
  for (const h of hours) {
    if (h < half) first.push(h);
    else if (h - half < half) second.push(h - half);
  }
  if (first.length < 3 || second.length < 3) return null;
  const a = spectrum(first, half, halfPeriods);
  const b = spectrum(second, half, halfPeriods);
  return a && b ? [a.shares, b.shares] : null;
}
