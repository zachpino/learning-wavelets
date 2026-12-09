// Companion, Part 1: the paper's record. A scroll-driven figure on a learner with the explainer's shift-rota
// pattern; every step redraws the same marks, so nothing is swapped:
//   1 the explainer's signal  minutes active per 5-minute interval, weeks 1–8, one row per week
//   2 active hours            each hour's twelve values become one value: 1 if the hour has any activity
//                             (the curve becomes the outline of the active hours, which then fill in)
//   3 days and hours          the active hours move into one row per day, hours of the day across
//                             (the layout of the paper's figure of one learner)
import { ptsFig, theme, alpha, label, reducedMotion, smoothPath, scrollySteps, springs } from '../lib/plot.js';
import { simulateOne } from '../data/personas.js';

const NW = 8, ND = NW * 7, NH = ND * 24;          // the paper's 56 days, in hours
const BIN = 5, PER_H = 60 / BIN, PER_W = 168 * PER_H;
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// a learner with the explainer's shift-rota pattern (simulation seed 6: its daily and multi-day peaks both
// clear the copies in Part 2); the paper's window is 56 days from midnight of the first active day
const LEARNER = simulateOne('rota', 6);
const DAY0 = (() => { let i = 0; while (!(LEARNER.fine[i] > 0)) i++; return Math.floor(i / (24 * PER_H)); })();
const RAW = LEARNER.fine.slice(DAY0 * 24 * PER_H, (DAY0 + ND) * 24 * PER_H);   // minutes active per 5-minute interval
const WD0 = DAY0 % 7;                               // weekday of the window's first day (0 = Monday)
const HOUR = new Uint8Array(NH);
for (let i = 0; i < RAW.length; i++) if (RAW[i] > 0) HOUR[Math.floor(i / PER_H)] = 1;
const ACTIVE = [...HOUR.keys()].filter((g) => HOUR[g]);
export { HOUR };                                    // the record that Part 2 analyses

export const RECORD_STEPS = [
  { title: 'The explainer’s signal',
    text: 'The explainer analyses the minutes of activity in each 5-minute interval over 26 weeks. The paper uses the first 56 days of each record, from midnight of the learner’s first active day; 56 days is the length of the course’s eight-week learning design. This learner follows the explainer’s shift-rota pattern, in which study fits around a two-week work rota. Each row is one week.' },
  { title: 'Active hours',
    text: 'The paper codes each hour 1 if it contains any event (the first record of starting, completing or being graded on a course item) and 0 otherwise. Platform logs record actions rather than durations, so 20 and 50 minutes of study within the same hour both become one active hour. The coding keeps when the learner studied but not for how long, and it loses rhythms shorter than a few hours; the analysis begins at 3 hours.' },
  { title: 'Days and hours',
    text: `The same 1,344 hours, with one row per day and the hours of the day across, as in the paper’s figure of a single learner. In the day-shift weeks (1, 3, 5 and 7) the sittings fall on weekday evenings; in the night-shift weeks, on Tuesday, Thursday and Saturday early afternoons. The learner was active in ${ACTIVE.length} hours. The paper’s logs record time in UTC for learners in many time zones, so there an hour of the day is not a local time. This record is the signal analysed in the rest of the page.` },
];
const TARGETS = [[0, 0], [1, 0], [1, 1]];          // hours, grid

export function initRecord(el) {
  const anim = springs(TARGETS[0], 1.4);
  let fig;
  scrollySteps(el.closest('.scrolly'), RECORD_STEPS, (k) => { anim.set(TARGETS[k]); if (fig) fig.wake(); });
  const ease = (u) => u * u * (3 - 2 * u);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  fig = ptsFig(el, {
    idle: true,
    animate(api) {
      const { ctx, w, h } = api;
      const t = theme();
      const [kHour, kGrid] = anim.update(performance.now());

      const pad = 18, narrow = w < 560;
      const x0 = pad + (narrow ? 30 : 48), x1 = w - pad;
      const top = pad + 22, bot = h - 30, H = bot - top, W = x1 - x0;
      const o = { size: 11, font: 'sans', weight: '600' };

      // layout A: one row per week, time of the week across
      const rowH = H / NW, gap = Math.min(6, rowH * 0.18), rh = rowH - gap, hh = rh * 0.92;
      const baseA = (r) => top + r * rowH + rh;
      const XA = (hours) => x0 + (hours / 168) * W;
      // layout B: one row per day, hour of the day across (as in the paper's figure)
      const cw = W / 24, ch = H / ND;

      // titles, one set at a time
      const tA = Math.max(0, 1 - 2.5 * kGrid), tB = Math.max(0, 2.5 * kGrid - 1.5);
      ctx.save();
      ctx.globalAlpha = tA;
      label(ctx, kHour < 0.5 ? 'minutes active in each 5-minute interval, one row per week' : 'active hours, one row per week', pad, pad + 2, { ...o, color: t.ink, base: 'top' });
      ctx.globalAlpha = tB;
      label(ctx, narrow ? 'active hours, one row per day' : 'active hours over the first 56 days, one row per day', pad, pad + 2, { ...o, color: t.ink, base: 'top' });
      ctx.restore();

      // the rows' baselines (layout A) and the days' grid (layout B)
      ctx.save();
      ctx.globalAlpha = 1 - kGrid;
      for (let r = 0; r < NW; r++) { ctx.fillStyle = alpha(t.rule, 0.8); ctx.fillRect(x0, baseA(r), W, 1); }
      ctx.globalAlpha = kGrid;
      ctx.fillStyle = alpha(t.faint, 0.18); ctx.fillRect(x0, top, W, H);
      ctx.fillStyle = alpha(t.faint, 0.6);
      for (let d = 7; d < ND; d += 7) ctx.fillRect(x0, top + d * ch - 0.5, W, 1);
      ctx.restore();

      // the signal of each row: the curve of 5-minute values morphs into the outline of the active hours
      if (kGrid < 0.999 && kHour < 0.999) {
        ctx.save();
        ctx.globalAlpha = (1 - kGrid) * (1 - kHour * 0.85);
        ctx.strokeStyle = t.signal; ctx.lineWidth = 1.4;
        for (let r = 0; r < NW; r++) {
          const y0 = baseA(r);
          const pts = new Array(PER_W);
          for (let i = 0; i < PER_W; i++) {
            const g = r * 168 + Math.floor(i / PER_H);
            const v = (RAW[r * PER_W + i] / BIN) * (1 - kHour) + HOUR[g] * kHour;
            pts[i] = [XA((i + 0.5) / PER_H), y0 - v * hh];
          }
          ctx.beginPath(); smoothPath(ctx, pts); ctx.stroke();
        }
        ctx.restore();
      }

      // the active hours: they fill in under the outline, then move to their day and hour
      if (kHour > 0.001) {
        ctx.save();
        for (const g of ACTIVE) {
          const r = Math.floor(g / 168), c = g % 168, d = Math.floor(g / 24), hr = g % 24;
          const k = ease(clamp01(kGrid * 1.5 - (d / ND) * 0.5));          // the days move one after another
          const ax = XA(c), ay = baseA(r) - hh, aw = W / 168, ah = hh;
          const bx = x0 + hr * cw, by = top + d * ch, bw = cw, bh = ch;
          const x = ax + (bx - ax) * k, y = ay + (by - ay) * k, ww = aw + (bw - aw) * k, hgt = ah + (bh - ah) * k;
          ctx.fillStyle = alpha(t.signal, Math.min(1, kHour * 1.2) * (0.75 + 0.25 * k));
          ctx.fillRect(x + 0.15, y + 0.15, Math.max(0.6, ww - 0.3), Math.max(0.6, hgt - 0.3));
        }
        ctx.restore();
      }

      // axes
      ctx.save();
      ctx.globalAlpha = tA;
      for (let r = 0; r < NW; r++) label(ctx, narrow ? `${r + 1}` : `week ${r + 1}`, x0 - 6, baseA(r) - 2, { size: 11, color: t.muted, align: 'right', base: 'bottom' });
      ctx.fillStyle = alpha(t.faint, 0.6);
      for (let d = 1; d < 7; d++) ctx.fillRect(XA(d * 24) - 0.5, top, 1, H);
      for (let d = 0; d < 7; d++) label(ctx, DAYS[(d + WD0) % 7], XA((d + 0.5) * 24), bot + 16, { size: 11, color: t.muted, align: 'center' });
      ctx.globalAlpha = tB;
      for (const hr of [0, 6, 12, 18, 24]) label(ctx, `${String(hr).padStart(2, '0')}:00`, x0 + hr * cw, bot + 16, { size: 11, color: t.muted, align: hr === 0 ? 'left' : hr === 24 ? 'right' : 'center' });
      for (let wk = 0; wk < NW; wk++) label(ctx, narrow ? `${wk + 1}` : `week ${wk + 1}`, x0 - 6, top + (wk * 7 + 3.5) * ch, { size: 11, color: t.muted, align: 'right', base: 'middle' });
      ctx.restore();
      return anim.busy;
    },
  });
}
