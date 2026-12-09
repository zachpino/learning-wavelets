// Companion, Part 2: rhythm or chance. A scroll-driven figure on the learner of Part 1 (shift rota, seed 6); every step redraws the
// same marks, so nothing is swapped:
//   1 the scalogram          the hourly record (strip) and its Morse scalogram, cone of influence shaded
//   2 average over time      the values inside the cone fade out; each row squeezes into a bar as long as
//                            its mean outside the cone; the bars' ends form the spectrum
//   3 two bands              the daily and multi-day bands, and the largest value in each
//   4 a random-placement copy the bursts of the strip move to random positions; a second curve leaves the
//                            learner's spectrum and settles at the copy's
//   5 against 200 copies     the copy joins further copies, which merge into the band of the middle 90%
import { ptsFig, theme, alpha, label, labelUp, reducedMotion, smoothPath, cmColor, scrollySteps, springs } from '../lib/plot.js';
import { transform, PERIODS, DAILY, MULTI, coiHours, bursts, randomPlacement, rng, peakIn } from '../lib/hourly.js';
import { HOUR } from './record.js';

const N = HOUR.length, R = PERIODS.length;
const N_COPIES = 200, N_LINES = 24;
const RES = transform(HOUR, { rows: true });
const SPEC = RES.spectrum;
const COI = PERIODS.map((P) => Math.min(N >> 1, Math.ceil(coiHours(P))));
const PK = { d: peakIn(SPEC, DAILY), m: peakIn(SPEC, MULTI) };

// display scale of the scalogram: square root of power, relative to the 99.5th percentile
const MAXP = (() => {
  const all = [];
  for (const row of RES.power) for (let t = 0; t < N; t += 3) all.push(row[t]);
  all.sort((a, b) => a - b);
  return all[Math.floor(all.length * 0.995)] || 1;
})();
const shade = (p) => Math.min(1, Math.sqrt(p / MAXP));
// each row's mean outside the cone (before scaling to sum to one), for the colour of its bar
const ROWMEAN = RES.power.map((row, j) => {
  let s = 0;
  for (let t = COI[j]; t < N - COI[j]; t++) s += row[t];
  return s / Math.max(1, N - 2 * COI[j]);
});

// the copy shown in step 4, and the bursts it moves
const B = bursts(HOUR);
const COPY = randomPlacement(HOUR, rng(11), B);
const COPY_SPEC = transform(COPY.x).spectrum;
export { SPEC, COPY_SPEC };                        // for Part 3, where this learner joins the group
const CELLS = [];
B.forEach(([a, b], bi) => { for (let t = a; t < b; t++) if (HOUR[t]) CELLS.push({ t, bi, to: COPY.starts[bi] + (t - a) }); });

// the 200 copies, computed in the background
const copies = { all: [], band: null, listeners: new Set() };
(function drawCopies() {
  const r = rng(5);
  const step = () => {
    const t0 = performance.now();
    while (copies.all.length < N_COPIES && performance.now() - t0 < 20) copies.all.push(transform(randomPlacement(HOUR, r, B).x).spectrum);
    if (copies.all.length < N_COPIES) { setTimeout(step, 0); return; }
    const q = (v, p) => v[Math.min(v.length - 1, Math.max(0, Math.round(p * (v.length - 1))))];
    const lo = [], mid = [], hi = [];
    PERIODS.forEach((_, j) => {
      const v = copies.all.map((s) => s[j]).sort((a, b) => a - b);
      lo.push(q(v, 0.05)); mid.push(q(v, 0.5)); hi.push(q(v, 0.95));
    });
    copies.band = { lo, mid, hi };
    copies.listeners.forEach((f) => f());
  };
  setTimeout(step, 0);
})();

const pct = (v) => `${(v * 100).toFixed(1)}%`;
const periodText = (P) => (P < 47.5 ? `${Math.round(P)} hours` : `${(P / 24).toFixed(1)} days`);
const periodShort = (P) => (P < 47.5 ? `${Math.round(P)} h` : `${(P / 24).toFixed(1)} d`);

function againstBand() {
  const b = copies.band;
  if (!b) return 'The copies are still being drawn.';
  const hiD = b.hi[PK.d.j], hiM = b.hi[PK.m.j];
  const d = PK.d.v > hiD
    ? `The daily peak, ${pct(PK.d.v)}, rises above the band: 95% of the copies fall below ${pct(hiD)} at that period.`
    : `The daily peak, ${pct(PK.d.v)}, lies within the band: 95% of the copies fall below ${pct(hiD)} at that period.`;
  if (PK.m.v > hiM) return `${d} The multi-day peak, ${pct(PK.m.v)} at ${periodText(PK.m.P)}, also rises above it (${pct(hiM)}).`;
  const near = PK.m.v > 0.85 * hiM ? 'reaches the upper edge of the band without rising above it' : 'lies within the band';
  return `${d} The multi-day peak, ${pct(PK.m.v)} at ${periodText(PK.m.P)}, ${near} (${pct(hiM)}). At long periods the 56 days hold few cycles, so the copies vary widely.`;
}

export const CHANCE_STEPS = [
  { title: 'The scalogram',
    text: () => 'The paper analyses the hourly record with a continuous wavelet transform, as in the explainer, at periods from 3 hours to about 10 days. The sittings form a band at 24 hours, strongest in the day-shift weeks; in the night-shift weeks, sittings on every second day give power near 2 days. A band near one week runs through the whole window. The shaded region is the cone of influence.' },
  { title: 'Average over time',
    text: () => 'The paper averages each row of the scalogram over time, outside the cone of influence. Each row becomes a bar as long as its mean. Scaled to sum to one, the bars form the learner’s spectrum: the share of the learner’s wavelet power at each period. The spectrum records which periods carry power, but not when.' },
  { title: 'Two bands',
    text: () => `The paper treats a peak in the spectrum as a rhythm, in a daily band (18 to 32 hours) or a multi-day band (2 to 8 days). This learner’s largest values are ${pct(PK.d.v)} of the power at ${periodText(PK.d.P)} and ${pct(PK.m.v)} at ${periodText(PK.m.P)}. A high peak does not by itself establish a rhythm: a few long bursts of activity also produce power at long periods.` },
  { title: 'A random-placement copy',
    text: () => `A random-placement copy keeps the learner’s bursts of activity (runs of active hours with at most three idle hours inside; this learner has ${B.length}) and places them in random order at random positions within the 56 days. The copy has the same amount and unevenness of activity, but no timing, and it places activity at any hour; a daily peak above the copies therefore mainly reflects waking hours. The copy’s spectrum has no daily peak, yet it still carries power at multi-day periods.` },
  { title: 'Against 200 copies',
    text: () => `Two hundred copies show the spectra that the learner’s activity produces by chance. The band holds the middle 90% of the copies at each period, and the dashed line is their median. ${againstBand()} The band compares the learner with the copies period by period and is shown for illustration, as in the paper; the paper’s tests compare the largest peak in each band (Part 3).` },
];
// kAvg, kBands, kStrip (copy positions), kCopy (copy curve), kBand
const TARGETS = [[0, 0, 0, 0, 0], [1, 0, 0, 0, 0], [1, 1, 0, 0, 0], [1, 1, 1, 1, 0], [1, 1, 0, 1, 1]];

export function initChance(el) {
  const anim = springs(TARGETS[0], 1.5);
  let bandT = -1e9, fig;
  const cards = scrollySteps(el.closest('.scrolly'), CHANCE_STEPS, (k) => { anim.set(TARGETS[k]); if (fig) fig.wake(); });
  copies.listeners.add(() => { bandT = performance.now(); cards.setText(4, CHANCE_STEPS[4].text()); if (fig) fig.wake(); });
  if (copies.band) bandT = -1e9;

  const ease = (u) => u * u * (3 - 2 * u);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const seg = (k, a, b) => clamp01((k - a) / (b - a));
  let img = null, imgLut = null;
  const scalogramImage = () => {
    const { lut } = theme();
    if (img && imgLut === lut) return img;
    img = document.createElement('canvas');
    img.width = N; img.height = R;
    const c = img.getContext('2d'), data = c.createImageData(N, R);
    for (let j = 0; j < R; j++) {
      const row = RES.power[j], py = R - 1 - j;
      for (let t = 0; t < N; t++) {
        const li = Math.round(shade(row[t]) * 255) * 3, o = (py * N + t) * 4;
        data.data[o] = lut[li]; data.data[o + 1] = lut[li + 1]; data.data[o + 2] = lut[li + 2]; data.data[o + 3] = 255;
      }
    }
    c.putImageData(data, 0, 0);
    imgLut = lut;
    return img;
  };

  fig = ptsFig(el, {
    idle: true,
    animate(api) {
      const { ctx, w, h } = api;
      const t = theme();
      const now = performance.now();
      const [kAvg, kBands, kStrip, kCopy, kBand] = anim.update(now);

      const narrow = w < 560, pad = 14;
      const x0 = pad + (narrow ? 38 : 64), x1 = w - pad - (narrow ? 4 : 10), W = x1 - x0;
      const sy = 30, sh = 26;                          // the strip of active hours
      const gy = sy + sh + 50, gh = h - gy - 40;       // the main panel
      const rh = gh / R;
      const Y = (P) => gy + gh - (6 * Math.log2(P / 3) + 0.5) * rh;   // a period's height (row centres)
      const rowY = (j) => gy + gh - (j + 1) * rh;                      // a row's top
      const XT = (hr) => x0 + (hr / N) * W;
      const V = 0.16, XV = (v) => x0 + (v / V) * W;                    // share of power across
      const head = { size: 11, font: 'sans', weight: '600', color: t.ink, base: 'top' };

      // ---- the strip: active hours, moving to the copy's positions
      label(ctx, kStrip > 0.5 ? 'a random-placement copy of the active hours' : (narrow ? 'active hours, 56 days' : 'active hours over the first 56 days'), pad, sy - 20, head);
      ctx.fillStyle = alpha(t.faint, 0.25); ctx.fillRect(x0, sy, W, sh);
      ctx.fillStyle = alpha(t.faint, 0.8);
      for (let wk = 1; wk < 8; wk++) ctx.fillRect(XT(wk * 168) - 0.5, sy, 1, sh);
      for (let wk = 0; wk < 8; wk++) label(ctx, narrow ? `${wk + 1}` : `week ${wk + 1}`, XT((wk + 0.5) * 168), sy + sh + 13, { size: 11, color: t.muted, align: 'center' });
      ctx.fillStyle = t.signal;
      const cw = Math.max(1, W / N);
      for (const c of CELLS) {
        const k = ease(clamp01(kStrip * 1.4 - (c.bi / B.length) * 0.4));
        ctx.fillRect(XT(c.t + (c.to - c.t) * k), sy + 2, cw, sh - 4);
      }

      // ---- the main panel
      const title = kAvg < 0.5 ? (narrow ? 'scalogram' : 'scalogram: power at each period over the 56 days')
        : (narrow ? 'spectrum' : 'spectrum: share of power at each period');
      label(ctx, title, pad, gy - 22, head);

      // the bands (behind everything)
      if (kBands > 0.001) {
        ctx.save(); ctx.globalAlpha = kBands;
        for (const [Bd, txt] of [[DAILY, 'daily'], [MULTI, 'multi-day']]) {
          const ya = Y(Bd[1]), yb = Y(Bd[0]);
          ctx.fillStyle = alpha(t.faint, 0.3); ctx.fillRect(x0, ya, W, yb - ya);
          ctx.strokeStyle = t.muted; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(x1 - 5, ya + 0.5); ctx.lineTo(x1 + 0.5, ya + 0.5); ctx.lineTo(x1 + 0.5, yb - 0.5); ctx.lineTo(x1 - 5, yb - 0.5); ctx.stroke();
          label(ctx, txt, x1 - 8, ya + 12, { size: 11, color: t.muted, align: 'right' });
        }
        ctx.restore();
      }

      // the scalogram, squeezing into bars
      const aCone = seg(kAvg, 0, 0.35), aSq = ease(seg(kAvg, 0.35, 1));
      const ends = [];
      const sc = scalogramImage();
      ctx.save(); ctx.imageSmoothingEnabled = true;
      const fadeBars = 1 - 0.75 * kBands;
      for (let j = 0; j < R; j++) {
        const y = rowY(j), c = COI[j];
        const bar = XV(SPEC[j]) - x0;
        if (aSq <= 0.001) {
          ctx.drawImage(sc, 0, R - 1 - j, N, 1, x0, y, W, rh + 0.5);
          // the cone of influence: shaded, then removed
          const cx = (c / N) * W;
          ctx.fillStyle = alpha(t.paper.startsWith('#') ? t.paper : '#ffffff', 0.55 + 0.45 * aCone);
          ctx.fillRect(x0, y, cx, rh + 0.5); ctx.fillRect(x1 - cx, y, cx, rh + 0.5);
        } else {
          const xl = XT(c), wl = XT(N - c) - xl;
          const lx = xl + (x0 - xl) * aSq, ww = wl + (bar - wl) * aSq;
          ctx.globalAlpha = fadeBars;
          ctx.drawImage(sc, c, R - 1 - j, N - 2 * c, 1, lx, y, ww, rh + 0.5);
          ctx.globalAlpha = aSq * fadeBars; ctx.fillStyle = cmColor(shade(ROWMEAN[j])); ctx.fillRect(lx, y, ww, rh + 0.5);
          ctx.globalAlpha = 1;
        }
        ends.push([x0 + bar, y + rh / 2]);
      }
      ctx.restore();
      // the cone's edge
      if (aSq <= 0.001 && aCone < 0.999) {
        ctx.save(); ctx.globalAlpha = 1 - aCone;
        ctx.strokeStyle = t.muted; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
        for (const side of [0, 1]) {
          ctx.beginPath();
          smoothPath(ctx, COI.map((c, j) => { const cx = (c / N) * W; return [side ? x1 - cx : x0 + cx, rowY(j) + rh / 2]; }));
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.strokeStyle = t.rule; ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 0.5, gy + 0.5, W - 1, gh - 1);

      // the band of the copies, built from the copies' curves
      const curve = (a) => PERIODS.map((P, j) => [XV(Math.min(V, a[j])), Y(P)]);
      const band = copies.band;
      if (kCopy > 0.001 && kBand > 0.001) {
        const n = Math.min(copies.all.length, N_LINES);
        const lineA = seg(kBand, 0, 0.35) * (1 - seg(kBand, 0.6, 1));
        if (lineA > 0) {
          ctx.save();
          for (let i = 0; i < n; i++) {
            ctx.globalAlpha = lineA * clamp01(kBand * 3 - (i / N_LINES) * 1.5);
            ctx.beginPath(); smoothPath(ctx, curve(copies.all[i]));
            ctx.strokeStyle = alpha(t.ink, 0.3); ctx.lineWidth = 1; ctx.stroke();
          }
          ctx.restore();
        }
        if (band) {
          const aB = seg(kBand, 0.4, 1) * (reducedMotion() ? 1 : clamp01((now - bandT) / 600));
          ctx.save(); ctx.globalAlpha = aB;
          const lo = curve(band.lo), hi = curve(band.hi);
          ctx.beginPath();
          smoothPath(ctx, lo); smoothPath(ctx, hi.reverse(), false);
          ctx.closePath(); ctx.fillStyle = alpha(t.ink, 0.14); ctx.fill();
          ctx.strokeStyle = alpha(t.ink, 0.4); ctx.lineWidth = 1;
          ctx.beginPath(); smoothPath(ctx, curve(band.lo)); ctx.stroke();
          ctx.beginPath(); smoothPath(ctx, curve(band.hi)); ctx.stroke();
          ctx.beginPath(); smoothPath(ctx, curve(band.mid));
          ctx.setLineDash([3, 3]); ctx.strokeStyle = alpha(t.ink, 0.65); ctx.lineWidth = 1; ctx.stroke();
          ctx.restore();
        } else {
          label(ctx, `copies ${copies.all.length} of ${N_COPIES}`, x1 - 8, gy + gh - 10, { size: 11, color: t.muted, align: 'right' });
        }
      }
      // the copy's curve: leaves the learner's spectrum, then merges into the band
      if (kCopy > 0.001) {
        const a = COPY_SPEC.map((v, j) => SPEC[j] + (v - SPEC[j]) * kCopy);
        ctx.save(); ctx.globalAlpha = Math.min(1, kCopy * 3) * (1 - seg(kBand, 0.3, 0.9));
        ctx.beginPath(); smoothPath(ctx, curve(a));
        ctx.strokeStyle = alpha(t.ink, 0.75); ctx.lineWidth = 1.4; ctx.stroke();
        ctx.restore();
      }
      // the learner's spectrum: the bars' ends
      if (aSq > 0.6) {
        ctx.save(); ctx.globalAlpha = (aSq - 0.6) / 0.4;
        ctx.beginPath(); smoothPath(ctx, ends);
        ctx.strokeStyle = t.signal; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.restore();
      }
      // the peaks in the two bands
      if (kBands > 0.001) {
        ctx.save(); ctx.globalAlpha = kBands;
        for (const pk of [PK.d, PK.m]) {
          const above = band && kBand > 0.5 && pk.v > band.hi[pk.j];
          const px = XV(pk.v), py = Y(pk.P);
          ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2);
          if (above) { ctx.fillStyle = t.wavelet; ctx.fill(); }
          else { ctx.fillStyle = t.paper; ctx.fill(); ctx.strokeStyle = t.ink; ctx.lineWidth = 1.5; ctx.stroke(); }
          const txt = periodShort(pk.P);
          ctx.font = `600 11px ${t.sans}`;
          const tw = ctx.measureText(txt).width;
          // keep clear of the band's own label at its upper right
          const [Bd, bl] = pk === PK.d ? [DAILY, 'daily'] : [MULTI, 'multi-day'];
          ctx.font = `11px ${t.mono}`;
          const clash = Math.abs(Y(Bd[1]) + 8 - py) < 12;
          const right = px + 10 + tw < (clash ? x1 - 14 - ctx.measureText(bl).width : x1 - 10);
          ctx.font = `600 11px ${t.sans}`;
          const lx = right ? px + 10 : px - 10 - tw;
          ctx.fillStyle = alpha(t.paper, 0.85); ctx.fillRect(lx - 2, py - 8, tw + 4, 16);
          label(ctx, txt, right ? px + 10 : px - 10, py, { align: right ? 'left' : 'right', base: 'middle', size: 11, color: t.ink, font: 'sans', weight: '600' });
        }
        ctx.restore();
      }

      // ---- axes
      const ticks = narrow
        ? [[3, '3 h'], [6, '6 h'], [12, '12 h'], [24, '1 d'], [48, '2 d'], [84, '3½ d'], [168, '1 wk']]
        : [[3, '3 hours'], [6, '6 hours'], [12, '12 hours'], [24, '1 day'], [48, '2 days'], [84, '3½ days'], [168, '1 week']];
      for (const [P, txt] of ticks) {
        const y = Y(P);
        ctx.fillStyle = t.muted; ctx.fillRect(x0 - 4, y, 4, 1);
        label(ctx, txt, x0 - 7, y, { size: 11, color: t.muted, align: 'right', base: 'middle' });
      }
      labelUp(ctx, 'period (log scale)', 2, gy + gh / 2, { size: 11, color: t.muted });
      ctx.save();
      ctx.globalAlpha = 1 - seg(kAvg, 0, 0.5);
      for (let wk = 0; wk < 8; wk++) label(ctx, narrow ? `${wk + 1}` : `week ${wk + 1}`, XT((wk + 0.5) * 168), gy + gh + 14, { size: 11, color: t.muted, align: 'center' });
      ctx.globalAlpha = seg(kAvg, 0.5, 1);
      for (let v = 0; v <= V + 1e-9; v += 0.05) {
        ctx.fillStyle = t.muted; ctx.fillRect(XV(v), gy + gh, 1, 4);
        label(ctx, `${Math.round(v * 100)}%`, XV(v), gy + gh + 15, { size: 11, color: t.muted, align: v ? 'center' : 'left' });
      }
      label(ctx, 'share of power', x1, gy + gh + 30, { size: 11, color: t.muted, align: 'right' });
      ctx.restore();

      // key, once there is more than one curve
      if (kCopy > 0.001) {
        const ky = gy + gh - 52, kx = x1 - (narrow ? 118 : 150);
        const keyLine = (y, txt, draw) => {
          ctx.save(); draw(); ctx.restore();
          label(ctx, txt, kx + 26, y, { size: 11, color: t.ink, base: 'middle' });
        };
        ctx.save(); ctx.globalAlpha = Math.min(1, kCopy * 2);
        ctx.fillStyle = alpha(t.paper, 0.85); ctx.fillRect(kx - 6, ky - 9, x1 - kx - 14, 52);
        keyLine(ky, 'learner', () => { ctx.strokeStyle = t.signal; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(kx + 20, ky); ctx.stroke(); });
        const bandOn = band && kBand > 0.5;
        keyLine(ky + 17, bandOn ? 'copies, middle 90%' : 'copy', () => {
          if (bandOn) { ctx.fillStyle = alpha(t.ink, 0.14); ctx.fillRect(kx, ky + 12, 20, 10); }
          else { ctx.strokeStyle = alpha(t.ink, 0.75); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(kx, ky + 17); ctx.lineTo(kx + 20, ky + 17); ctx.stroke(); }
        });
        if (bandOn) keyLine(ky + 34, 'copies, median', () => { ctx.setLineDash([3, 3]); ctx.strokeStyle = alpha(t.ink, 0.65); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(kx, ky + 34); ctx.lineTo(kx + 20, ky + 34); ctx.stroke(); });
        ctx.restore();
      }
      return anim.busy || (copies.band !== null && now - bandT < 650);
    },
  });
}
