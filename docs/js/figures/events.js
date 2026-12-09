// Opening section: from events to a signal, and the wave it contains. A
// scroll-driven figure; every step redraws the same marks, so nothing is swapped:
//   1 events      one day of actions, one tick per active minute
//   2 counted     the ticks stack into 5-minute intervals (one block per minute)
//   3 signal      each stack shrinks to its top and a curve joins the values
//   4 eight weeks the curve zooms out to week 1 and becomes the first of eight rows
//   5 daily wave  a weighted average over a few hours turns each row into a wave
import { ptsFig, theme, alpha, label, reducedMotion, smoothPath, scrollySteps, springs } from '../lib/plot.js';
import { simulateOne } from '../data/personas.js';

const DAY = 1440, WEEK = 7 * DAY, NW = 8, TOTAL = NW * WEEK; // minutes
const BIN = 5, NB = TOTAL / BIN, BPD = DAY / BIN, BPW = WEEK / BIN;
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// The learner: the "Regular practice" pattern of Part 6, also the learner of
// Part 5, so the page follows one simulated record. Its first eight weeks.
const LEARNER = simulateOne('regular');
const ACTIVE = new Uint8Array(TOTAL);
for (const [s, len] of LEARNER.blocks) for (let m = Math.max(0, s); m < Math.min(TOTAL, s + len); m++) ACTIVE[m] = 1;
// the signal used throughout the page: minutes active in each 5-minute interval
const RAW = LEARNER.fine.slice(0, NB);
// a Gaussian weighted average (sigma 90 minutes), for the last step only
const SMOOTH = (() => {
  const sg = 90 / BIN, R = Math.ceil(3 * sg), k = [];
  let ks = 0;
  for (let j = -R; j <= R; j++) { const v = Math.exp(-0.5 * (j / sg) ** 2); k.push(v); ks += v; }
  const out = new Float32Array(NB);
  for (let i = 0; i < NB; i++) {
    let acc = 0;
    for (let j = -R; j <= R; j++) { const q = i + j; if (q >= 0 && q < NB) acc += RAW[q] * k[j + R]; }
    out[i] = acc / ks;
  }
  return out;
})();
const SMAX = Math.max(...SMOOTH);
// the actions of the first day, one per active minute, with their place in their interval's stack
const OFF = 18 * 60, WIN = 6 * 60;   // steps 1–3 show 18:00–24:00 of the first day
const TICKS = [];
{
  const seen = new Uint8Array(BPD);
  for (let m = OFF; m < DAY; m++) if (ACTIVE[m]) { const b = Math.floor(m / BIN); TICKS.push({ m, b, j: seen[b]++ }); }
}
const clock = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export const EVENT_STEPS = [
  { title: 'Events',
    text: 'A learning platform records each action, such as opening a page or submitting an answer, with a timestamp. Each tick is one minute in which this simulated learner was active, between 18:00 and midnight on the first Monday of the course: one sitting, made of periods of about 25 minutes of work separated by short breaks.' },
  { title: 'Count per interval',
    text: 'Time is divided into 5-minute intervals, and the active minutes in each interval are counted. Each tick becomes one block in its interval’s stack, so every interval now holds a number from 0 to 5: the minutes of study it contains.' },
  { title: 'The signal',
    text: 'Written in order, one value per interval, the counts form a signal: 288 values per day at equally spaced times. Joining the values gives the signal as a curve. This is the signal analysed throughout the page.' },
  { title: 'Eight weeks',
    text: 'The same construction over eight weeks, one row per week. A sitting begins at about the same time every weekday evening. Weekends are free, except in weeks 4 and 8: an assessment is due on the Sunday, and the sittings are longer and continue through the weekend. The signal is approximately periodic: it repeats at intervals of one day and one week, and the deadlines add a third rhythm with a period of four weeks.' },
  { title: 'The daily wave',
    text: 'Replacing each value with a weighted average of the values within a few hours removes the detail of individual sittings and leaves the daily rise and fall: a wave with a period of one day. The averaging also removes the breaks within sittings, which form a shorter rhythm with a period of 30 minutes. The rest of the page describes waves of this kind and shows how to find all of them, from 30 minutes to four weeks, in the unaveraged signal.' },
];
const TARGETS = [[0, 0, 0, 0], [1, 0, 0, 0], [1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]];  // stack, curve, weeks, average

export function initEvents(el) {
  const anim = springs(TARGETS[0], 1.2);
  let fig;
  scrollySteps(el.closest('.scrolly'), EVENT_STEPS, (k) => { anim.set(TARGETS[k]); if (fig) fig.wake(); });

  fig = ptsFig(el, {
    idle: true,
    animate(api) {
      const { ctx, w, h } = api;
      const t = theme();
      const [kStack, kCurve, kWeeks, kAvg] = anim.update(performance.now());

      const pad = 18, narrow = w < 560;
      const x0 = pad + (narrow ? 28 : 48), x1 = w - pad;
      const top = pad + 22, bot = h - 30, H = bot - top;
      const span = WIN + (WEEK - WIN) * kWeeks;          // minutes across the width
      const off = OFF * (1 - kWeeks);                    // the minute at the left edge
      const X = (m) => x0 + ((m - off) / span) * (x1 - x0);
      const px = (x1 - x0) / span;
      const o = { size: 11, font: 'sans', weight: '600' };
      const rowH = H / NW, gap = Math.min(6, rowH * 0.18), rh = rowH - gap;
      // row r: its baseline and its height; row 0 moves from the full plot to the first row
      const base = (r) => (r === 0 ? bot + (top + rh - bot) * kWeeks : top + r * rowH + rh);
      const hgt = (r) => (r === 0 ? H + (rh * 0.92 - H) * kWeeks : rh * 0.92);
      const scale = BIN + (SMAX - BIN) * kAvg;           // the value drawn at full height
      const val = (i) => (RAW[i] + (SMOOTH[i] - RAW[i]) * kAvg) / scale;

      // titles
      const dayView = 1 - kWeeks;
      const fadeOut = Math.max(0, 1 - 2.5 * kWeeks), fadeIn = Math.max(0, 2.5 * kWeeks - 1.5);   // one set of labels at a time
      ctx.save();
      ctx.globalAlpha = fadeOut;
      label(ctx, kStack < 0.5 ? 'actions, week 1, Monday evening' : 'minutes active in each 5-minute interval, week 1, Monday evening', pad, pad + 2, { ...o, color: t.ink, base: 'top' });
      ctx.globalAlpha = fadeIn;
      label(ctx, kAvg < 0.5 ? 'minutes active in each 5-minute interval, one row per week' : 'weighted average over a few hours, one row per week', pad, pad + 2, { ...o, color: t.ink, base: 'top' });
      ctx.restore();

      ctx.save();
      ctx.beginPath(); ctx.rect(x0 - 2, 0, x1 - x0 + 4, h); ctx.clip();

      // the ticks and their stacks (day view only)
      if (kCurve < 0.999 && dayView > 0.001) {
        const unit = H / BIN, mid = top + H * 0.5;
        ctx.fillStyle = t.signal;
        for (const tk of TICKS) {
          const top0 = base(0) - (tk.j + 1) * unit;                      // its block in the stack
          const cnt = RAW[tk.b], stackTop = base(0) - cnt * unit;
          // step 1 → 2: tick to block; step 2 → 3: block to the top of its stack
          let bx = X(tk.m + 0.5) - 0.75, bw = 1.5, by = mid - 9, bh = 18;
          const blx = X(tk.b * BIN) + 0.5, blw = Math.max(1, BIN * px - 1);
          bx += (blx - bx) * kStack; bw += (blw - bw) * kStack;
          by += (top0 + 0.5 - by) * kStack; bh += (unit - 1 - bh) * kStack;
          by += (stackTop - by) * kCurve; bh *= 1 - kCurve;
          if (bh > 0.2) ctx.fillRect(bx, by, bw, bh);
        }
        if (kStack < 0.999) { ctx.fillStyle = alpha(t.rule, 1 - kStack); ctx.fillRect(x0, mid, x1 - x0, 1); }
      }

      // the curves: row 0 grows out of the day's values; rows 1–7 fade in
      if (kCurve > 0.001) {
        const i0 = Math.floor(off / BIN), nb = Math.min(BPW, Math.ceil((off + span) / BIN) + 1);
        const stride = Math.max(1, Math.floor((nb - i0) / ((x1 - x0) * 1.5)));
        for (let r = 0; r < NW; r++) {
          const a = r === 0 ? kCurve : Math.max(0, Math.min(1, kWeeks * 1.6 - r * 0.08));
          if (a <= 0.001) continue;
          const b0 = r * BPW, y0 = base(r), hh = hgt(r);
          const pts = [];
          for (let i = i0; i < nb; i += stride) pts.push([X(i * BIN + BIN / 2), y0 - val(b0 + i) * hh]);
          ctx.strokeStyle = alpha(t.signal, a); ctx.lineWidth = 1.4 + 0.6 * kAvg;
          ctx.beginPath(); smoothPath(ctx, pts); ctx.stroke();
        }
      }
      ctx.restore();

      // axes: hours and a value scale for the day; weeks and days for the rows
      ctx.save();
      ctx.globalAlpha = dayView;
      ctx.fillStyle = t.rule; ctx.fillRect(x0, base(0), x1 - x0, 1);
      ctx.globalAlpha = fadeOut;
      for (let hr = 18; hr <= 24; hr += narrow ? 2 : 1) {
        ctx.fillStyle = t.faint; ctx.fillRect(X(hr * 60), bot, 1, 4);
        label(ctx, hr === 24 ? '24:00' : clock(hr * 60), X(hr * 60), bot + 16, { size: 10, color: t.muted, align: hr === 18 ? 'left' : hr === 24 ? 'right' : 'center' });
      }
      ctx.globalAlpha = fadeOut * kStack;
      label(ctx, '5 min', x0 - 4, top, { size: 10, color: t.muted, align: 'right', base: 'middle' });
      label(ctx, '0', x0 - 4, bot, { size: 10, color: t.muted, align: 'right', base: 'middle' });
      ctx.globalAlpha = fadeIn;
      for (let r = 0; r < NW; r++) {
        ctx.fillStyle = alpha(t.rule, 0.8); ctx.fillRect(x0, top + r * rowH + rh, x1 - x0, 1);
        label(ctx, narrow ? `${r + 1}` : `week ${r + 1}`, x0 - 6, top + r * rowH + rh - 2, { size: 10, color: t.muted, align: 'right', base: 'bottom' });
      }
      ctx.fillStyle = alpha(t.faint, 0.6);
      for (let d = 1; d < 7; d++) ctx.fillRect(X(d * DAY) - 0.5, top, 1, H);
      for (let d = 0; d < 7; d++) label(ctx, DAYS[d], X((d + 0.5) * DAY), bot + 16, { size: 10, color: t.muted, align: 'center' });
      ctx.restore();
      return anim.busy;
    },
  });
}
