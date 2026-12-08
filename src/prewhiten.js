import { fft } from "./wavelet.js";

export const SHORTEST_COUNTED_PERIOD = 12;
export const MAX_RHYTHMS = 5;
export const COUNT_QUANTILE = 0.95;
export const MIN_LEARNERS_COUNTED = 50;
export const LEARNERS_PER_STRATUM = 200;

function solve(matrix, size) {
  for (let c = 0; c < size; c++) {
    let pivot = c;
    for (let r = c + 1; r < size; r++) if (Math.abs(matrix[r][c]) > Math.abs(matrix[pivot][c])) pivot = r;
    [matrix[c], matrix[pivot]] = [matrix[pivot], matrix[c]];
    if (Math.abs(matrix[c][c]) < 1e-12) continue;
    for (let r = c + 1; r < size; r++) {
      const factor = matrix[r][c] / matrix[c][c];
      for (let k = c; k <= size; k++) matrix[r][k] -= factor * matrix[c][k];
    }
  }
  const out = new Float64Array(size);
  for (let r = size - 1; r >= 0; r--) {
    let acc = matrix[r][size];
    for (let k = r + 1; k < size; k++) acc -= matrix[r][k] * out[k];
    out[r] = Math.abs(matrix[r][r]) < 1e-12 ? 0 : acc / matrix[r][r];
  }
  return out;
}

export function prewhiten(series, shortest, longest, steps = MAX_RHYTHMS) {
  const length = series.length;
  let size = 1;
  while (size < 8 * length) size <<= 1;
  let mean = 0;
  for (let t = 0; t < length; t++) mean += series[t];
  mean /= length;
  let total = 0;
  for (let t = 0; t < length; t++) total += (series[t] - mean) ** 2;
  const gains = new Float64Array(steps);
  const frequencies = new Float64Array(steps);
  const columns = [new Float64Array(length).fill(1)];
  const residual = Float64Array.from(series, (v) => v - mean);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const lowest = Math.max(1, Math.ceil(size / longest));
  const highest = Math.min(size / 2 - 1, Math.floor(size / shortest));
  let previousFit = 0;
  for (let step = 0; step < steps; step++) {
    re.fill(0); im.fill(0); re.set(residual);
    fft(re, im, false);
    let best = lowest;
    let bestPower = -1;
    for (let k = lowest; k <= highest; k++) {
      const power = re[k] * re[k] + im[k] * im[k];
      if (power > bestPower) { bestPower = power; best = k; }
    }
    const frequency = best / size;
    const cosine = new Float64Array(length);
    const sine = new Float64Array(length);
    for (let t = 0; t < length; t++) {
      cosine[t] = Math.cos(2 * Math.PI * frequency * t);
      sine[t] = Math.sin(2 * Math.PI * frequency * t);
    }
    columns.push(cosine, sine);
    const m = columns.length;
    const system = Array.from({ length: m }, () => new Float64Array(m + 1));
    for (let i = 0; i < m; i++) {
      for (let j = i; j < m; j++) {
        let acc = 0;
        for (let t = 0; t < length; t++) acc += columns[i][t] * columns[j][t];
        system[i][j] = acc; system[j][i] = acc;
      }
      let rhs = 0;
      for (let t = 0; t < length; t++) rhs += columns[i][t] * series[t];
      system[i][m] = rhs;
    }
    const weights = solve(system, m);
    let squared = 0;
    for (let t = 0; t < length; t++) {
      let fitted = 0;
      for (let i = 0; i < m; i++) fitted += columns[i][t] * weights[i];
      residual[t] = series[t] - fitted;
      squared += residual[t] ** 2;
    }
    const fit = total > 0 ? 1 - squared / total : 0;
    gains[step] = fit - previousFit;
    frequencies[step] = frequency;
    previousFit = fit;
  }
  return { gains, frequencies };
}

function repeatsCounted(frequency, counted, windowHours) {
  const tolerance = 1.5 / windowHours;
  for (const a of counted) {
    if (Math.abs(frequency - a) < tolerance) return true;
    for (const k of [2, 3, 4]) {
      if (Math.abs(frequency - k * a) < tolerance || Math.abs(a - k * frequency) < tolerance) return true;
    }
    for (const b of counted) {
      if (Math.abs(frequency - (a + b)) < tolerance || Math.abs(frequency - Math.abs(a - b)) < tolerance) return true;
    }
  }
  return false;
}

export function countRhythms(learners, windowHours, quantile = COUNT_QUANTILE) {
  const tested = learners.filter((l) => l.prewhitening);
  const n = tested.length;
  if (n < MIN_LEARNERS_COUNTED) return null;
  const steps = tested[0].prewhitening.own.gains.length;
  const strataCount = Math.max(1, Math.min(10, Math.floor(n / LEARNERS_PER_STRATUM)));
  const byActivity = tested.slice().sort((a, b) => a.hours.length - b.hours.length);
  const stratumOf = new Map();
  byActivity.forEach((l, rank) => stratumOf.set(l, Math.min(strataCount - 1, Math.floor((rank * strataCount) / n))));
  const reference = (l, step) => (step === 0 ? l.prewhitening.rhythmFree : l.prewhitening.oneRhythm).gains[step];
  const sortedGains = [];
  for (let s = 0; s < strataCount; s++) {
    const members = byActivity.filter((l) => stratumOf.get(l) === s);
    const bySteps = [];
    for (let step = 0; step < steps; step++) bySteps.push(Float64Array.from(members, (l) => reference(l, step)).sort());
    sortedGains.push(bySteps);
  }
  const threshold = (l, step) => {
    const values = sortedGains[stratumOf.get(l)][step];
    const rank = Math.floor(quantile * (values.length - 2));
    return reference(l, step) <= values[rank] ? values[Math.min(rank + 1, values.length - 1)] : values[rank];
  };
  const count = (l, run) => {
    const counted = [];
    for (let step = 0; step < steps; step++) {
      if (!(run.gains[step] > threshold(l, step))) break;
      const frequency = run.frequencies[step];
      if (!repeatsCounted(frequency, counted, windowHours)) counted.push(frequency);
    }
    return counted.map((f) => 1 / f);
  };
  const shares = [0, 0, 0, 0];
  const sharesInCopies = [0, 0, 0, 0];
  const periods = new Map();
  for (const l of tested) {
    const own = count(l, l.prewhitening.own);
    const copy = count(l, l.prewhitening.rhythmFree);
    periods.set(l, own);
    shares[Math.min(3, own.length)]++;
    sharesInCopies[Math.min(3, copy.length)]++;
  }
  return { n, shares: shares.map((c) => c / n), sharesInCopies: sharesInCopies.map((c) => c / n), periods };
}
