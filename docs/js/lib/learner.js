// Shared bits for the learner figures.
//
// One analysis lives here, used by every learner figure (the simulated patterns
// and the invent-a-learner tool): minutes per 5-minute bin over 26 weeks,
// periods from 20 minutes to 8 weeks (time unit: hours).
import { cwt, logSpaced, FOURIER_FACTOR } from './cwt.js';
import { fft, nextPow2 } from './fft.js';
import { theme, alpha, clamp } from './plot.js';
import { BIN_MIN, NBINS, DAYS, binBlocks } from '../data/personas.js';

export const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/* ===================================================== fine (hours) */
export const HOURS = DAYS * 24;
export const DT0 = BIN_MIN / 60;                       // hours per bin
export const FINE_PERIODS = logSpaced(1 / 3, 8 * 168, 110); // 20 min … 8 weeks
export const FINE_TICKS = [
  [0.5, '30 min'], [1, '1 h'], [3, '3 h'], [12, '12 h'], [24, '1 day'],
  [84, '3½ d'], [168, '1 week'], [336, '2 weeks'], [672, '4 weeks'],
];
export const FINE_GUIDES = [1, 24, 168];

/** The series at 1, 1/2, 1/4 … of its sampling rate, each copy low-passed first
 * (in the frequency domain, with a smooth cut-off below its new Nyquist limit).
 * Plain pairwise averaging lets fast rhythms fold back as slow ones: a strong
 * 12-hour rhythm sampled every 10.7 hours shows up as a false band near 4 days. */
function decimations(fine) {
  const N = fine.length, M = nextPow2(N);
  const re = new Float64Array(M), im = new Float64Array(M);
  re.set(fine);
  fft(re, im);
  const levels = [Float32Array.from(fine)];
  for (let k = 1; (N >> (k - 1)) > 512; k++) {
    const Mk = M >> k, half = Mk >> 1, n = Math.ceil(N / 2 ** k);
    const r = new Float64Array(Mk), i2 = new Float64Array(Mk);
    for (let f = -half + 1; f < half; f++) {
      const q = Math.abs(f) / half;                       // 1 = the new Nyquist limit
      const g = q < 0.55 ? 1 : q > 0.85 ? 0 : 0.5 + 0.5 * Math.cos((Math.PI * (q - 0.55)) / 0.3);
      if (!g) continue;
      const src = (f + M) % M, dst = (f + Mk) % Mk;
      r[dst] = re[src] * g; i2[dst] = im[src] * g;
    }
    fft(r, i2, true);
    const out = new Float32Array(n), scale = Mk / M;
    for (let i = 0; i < n; i++) out[i] = r[i] * scale;      // inverse divides by Mk; the series' own sum is over M
    levels.push(out);
  }
  return levels;
}

/** Raw Morlet power, octave by octave: each period is analysed on a low-passed
 * copy of the series with about 8+ samples per period. Same answer as one huge
 * transform at a fraction of the work. Rows keep their own time step. */
function octaveCWT(fine) {
  const levels = decimations(fine);
  const levelOf = (P) => clamp(Math.floor(Math.log2(P / (DT0 * 8))), 0, levels.length - 1);
  const rows = new Array(FINE_PERIODS.length);
  for (let k = 0; k < levels.length; k++) {
    const idx = [];
    FINE_PERIODS.forEach((P, j) => { if (levelOf(P) === k) idx.push(j); });
    if (!idx.length) continue;
    const dt = DT0 * 2 ** k;
    const r = cwt(levels[k], { periods: idx.map((j) => FINE_PERIODS[j]), dt, rectify: true });
    // Divide by how much is going on nearby (local variance over about one
    // wavelet width), so quiet weeks and busy weeks are judged on the same terms.
    // one smoothing width per octave (its middle period) keeps this cheap
    const E = localVariance(levels[k], FINE_PERIODS[idx[idx.length >> 1]] / FOURIER_FACTOR / dt);
    idx.forEach((j, n) => {
      const row = r.power[n];
      for (let i = 0; i < row.length; i++) row[i] /= E[i];
      rows[j] = { dt, p: row };
    });
  }
  return rows;
}

/** Gaussian-weighted local variance of x (width sigma samples), floored so silence stays dark. */
function localVariance(x, sigma) {
  const N = x.length, M = nextPow2(N * 2);
  const smooth = (f) => {
    const re = new Float64Array(M), im = new Float64Array(M);
    for (let i = 0; i < N; i++) re[i] = f(x[i]);
    fft(re, im);
    for (let k = 0; k < M; k++) {
      const kk = k <= M / 2 ? k : k - M;
      const w = (2 * Math.PI * kk) / M;
      const g = Math.exp(-0.5 * (w * sigma) ** 2);
      re[k] *= g; im[k] *= g;
    }
    fft(re, im, true);
    return re;
  };
  const m1 = smooth((v) => v), m2 = smooth((v) => v * v);
  const out = new Float32Array(N);
  let mean = 0;
  for (let i = 0; i < N; i++) { out[i] = Math.max(0, m2[i] - m1[i] * m1[i]); mean += out[i]; }
  mean /= N;
  const floor = 0.15 * mean + 1e-9;
  for (let i = 0; i < N; i++) out[i] += floor;
  return out;
}

/** The same sittings, each moved to a random time: same amount of study and the
 * same sitting lengths, but no rhythm at any timescale. */
function shuffledSittings(blocks, rng) {
  const sit = [];
  for (const [s0, len] of blocks) {
    const last = sit[sit.length - 1];
    if (last && s0 - (last.start + last.span) < 30) { last.span = s0 + len - last.start; last.active += len; }
    else sit.push({ start: s0, span: len, active: len });
  }
  const total = HOURS * 60;
  return sit.map((q) => [Math.floor(rng() * (total - q.active)), q.active]);
}

/**
 * Learner scalogram. Each period's power is divided by what the same sittings
 * give when dropped at random times (averaged over the whole course), so 1 means
 * "no more rhythm than chance" and bright means a real, repeating pattern.
 */
export function fineCWT(fine, blocks) {
  const rows = octaveCWT(fine);
  if (blocks && blocks.length) {
    let seed = 12345;
    const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const base = octaveCWT(binBlocks(shuffledSittings(blocks, rng)).fine);
    rows.forEach((row, j) => {
      const b = base[j].p;
      let m = 0;
      for (let i = 0; i < b.length; i++) m += b[i];
      m = m / b.length || 1;
      for (let i = 0; i < row.p.length; i++) row.p[i] /= m;
    });
  }
  const sample = [];
  for (const row of rows) for (let i = 0; i < row.p.length; i += Math.max(1, row.p.length >> 9)) sample.push(row.p[i]);
  sample.sort((a, b) => a - b);
  const max = sample[Math.floor(sample.length * 0.99)] || 1;
  return { rows, periods: FINE_PERIODS, max, T: HOURS };
}

/** Cone of influence (in hours of period) at time t hours. */
export const fineCOI = (t) => (FOURIER_FACTOR / Math.SQRT2) * Math.min(t, HOURS - t);

const fineY = (P, y, h) => {
  const a = Math.log(FINE_PERIODS[0]), b = Math.log(FINE_PERIODS[FINE_PERIODS.length - 1]);
  return y + h - ((Math.log(P) - a) / (b - a)) * h;
};
export const fineYPeriod = (py, y, h) => {
  const a = Math.log(FINE_PERIODS[0]), b = Math.log(FINE_PERIODS[FINE_PERIODS.length - 1]);
  return Math.exp(a + ((y + h - py) / h) * (b - a));
};
export { fineY };

/** Mean power of row `row` over [t0, t1) hours. */
function rowMean(row, t0, t1) {
  const n = row.p.length;
  let i0 = Math.floor(t0 / row.dt), i1 = Math.ceil(t1 / row.dt);
  i0 = clamp(i0, 0, n - 1); i1 = clamp(i1, i0 + 1, n);
  let s = 0;
  for (let i = i0; i < i1; i++) s += row.p[i];
  return s / (i1 - i0);
}

/** Scalogram for the window [t0, t1] hours into rect, plus its cone of influence. */
export function drawFineScalogram(ctx, res, t0, t1, x, y, w, h) {
  const { lut } = theme();
  const W = Math.max(2, Math.min(1200, Math.round(w))), R = res.rows.length;
  const off = document.createElement('canvas');
  off.width = W; off.height = R;
  const octx = off.getContext('2d');
  const img = octx.createImageData(W, R);
  const span = (t1 - t0) / W;
  for (let j = 0; j < R; j++) {
    const row = res.rows[j], py = R - 1 - j;
    for (let px = 0; px < W; px++) {
      const a = t0 + px * span;
      const v = Math.min(1, Math.sqrt(rowMean(row, a, a + span) / res.max));
      const li = Math.round(v * 255) * 3, o = (py * W + px) * 4;
      img.data[o] = lut[li]; img.data[o + 1] = lut[li + 1]; img.data[o + 2] = lut[li + 2]; img.data[o + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, x, y, w, h);
  // cone of influence
  const t = theme();
  const pMax = FINE_PERIODS[FINE_PERIODS.length - 1];
  ctx.beginPath(); ctx.moveTo(x, y);
  for (let px = 0; px <= w; px += 2) {
    const c = clamp(fineCOI(t0 + (px / w) * (t1 - t0)), FINE_PERIODS[0], pMax);
    ctx.lineTo(x + px, fineY(c, y, h));
  }
  ctx.lineTo(x + w, y); ctx.closePath();
  ctx.fillStyle = alpha(t.paper.startsWith('#') ? t.paper : '#ffffff', 0.55); ctx.fill();
  ctx.restore();
}

/** Mean power per day across the band [pMin, pMax] hours. */
export function bandDaily(res, pMin, pMax) {
  const out = new Float32Array(DAYS);
  const rows = res.rows.filter((_, j) => res.periods[j] >= pMin && res.periods[j] <= pMax);
  for (let d = 0; d < DAYS; d++) {
    let s = 0;
    for (const row of rows) s += rowMean(row, d * 24, d * 24 + 24);
    out[d] = rows.length ? s / rows.length : 0;
  }
  return out;
}

/** Period in hours → readable label. */
export function formatHours(P) {
  if (P < 1) return `${Math.round(P * 60)} min`;
  if (P < 20) return `${P < 3 ? P.toFixed(1) : Math.round(P)} hours`;
  if (P < 6.5 * 24) return `${(P / 24).toFixed(1)} days`;
  const w = P / 168;
  return `${w.toFixed(1)} week${w >= 0.95 && w < 1.05 ? '' : 's'}`;
}

/** Time in hours since the start → "week 3, Tue 20:35". */
export function formatWhen(tH) {
  const d = Math.floor(tH / 24), m = Math.floor((tH - d * 24) * 60);
  return `week ${Math.floor(d / 7) + 1}, ${DOW[d % 7]} ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Activity strip: share of each pixel's time spent studying, as bars. */
export function drawActivity(ctx, fine, t0, t1, x, y, w, h) {
  const t = theme();
  ctx.save();
  ctx.fillStyle = t.paper; ctx.fillRect(x, y, w, h);
  const W = Math.round(w), span = (t1 - t0) / W;
  const vals = new Float32Array(W);
  let max = 0;
  for (let px = 0; px < W; px++) {
    const a = (t0 + px * span) / DT0, b = (t0 + (px + 1) * span) / DT0;
    const i0 = clamp(Math.floor(a), 0, NBINS - 1), i1 = clamp(Math.ceil(b), i0 + 1, NBINS);
    let s = 0;
    for (let i = i0; i < i1; i++) s += fine[i];
    vals[px] = s / ((i1 - i0) * BIN_MIN);
    if (vals[px] > max) max = vals[px];
  }
  ctx.fillStyle = alpha(t.ink, 0.75);
  for (let px = 0; px < W; px++) if (vals[px] > 0) {
    const bh = Math.max(1.5, (vals[px] / (max || 1)) * h);
    ctx.fillRect(x + px * (w / W), y + h - bh, Math.max(1, w / W), bh);
  }
  ctx.restore();
}

/** Time labels under a window: weeks, days or hours depending on zoom. */
export function timeAxis(ctx, t0, t1, x, y, w) {
  const t = theme();
  ctx.save();
  ctx.font = `11px ${t.mono}`; ctx.fillStyle = t.muted; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const span = t1 - t0;
  const X = (tt) => x + ((tt - t0) / span) * w;
  let step, fmt;
  if (span > 24 * 10) { step = 168; fmt = (tt) => `wk ${Math.round(tt / 168) + 1}`; }
  else if (span > 24 * 3) { step = 24; fmt = (tt) => DOW[Math.round(tt / 24) % 7]; }
  else {
    step = span > 30 ? 6 : 3;
    // midnight gets the day's name so a zoomed-in window still says which day it is
    fmt = (tt) => { const hr = Math.round(tt % 24); return hr ? `${String(hr).padStart(2, '0')}:00` : DOW[Math.round(tt / 24) % 7]; };
  }
  const minPx = 38;
  while ((step / span) * w < minPx) step *= 2;
  for (let tt = Math.ceil(t0 / step) * step; tt <= t1; tt += step) {
    const px = X(tt);
    if (px < x + 12 || px > x + w - 12) continue;
    ctx.fillRect(px, y - 4, 1, 3);
    ctx.fillText(fmt(tt), px, y);
  }
  ctx.restore();
}

/* ===================================================== shared axes */
/** Week labels under a strip spanning `days` days. */
export function weekAxis(ctx, x, y, w, days) {
  const t = theme();
  ctx.save();
  ctx.font = `11px ${t.mono}`;
  ctx.fillStyle = t.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const weeks = days / 7;
  const per = w / weeks;
  const step = per < 14 ? 4 : per < 26 ? 2 : 1;
  for (let k = 0; k < weeks; k += step) ctx.fillText(`${k + 1}`, x + ((k + 0.5) / weeks) * w, y);
  ctx.restore();
}
