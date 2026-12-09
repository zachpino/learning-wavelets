// Part 5: clocks within clocks. One simulated learner, zoomed in four times.
// Each zoom level shows a different rhythm (4 weeks → 1 week → 1 day → 30 min);
// then all four go onto one period ruler, first ordinary, then log.
import { canvasFig, theme, alpha, label, clamp, reducedMotion, scrollyMargin } from '../lib/plot.js';
import { simulateOne, DAYS } from '../data/personas.js';

const DAY = 24 * 60; // minutes

// the learner: the "Regular practice" pattern, also the learner of the opening section
// the four rhythms, slowest first; P in hours
const RHYTHMS = [
  // colours: a blue ramp, pale for the shortest rhythm to deep for the longest
  { P: 672, name: '4 weeks', what: 'deadline surges', col: 'r4' },
  { P: 168, name: '1 week', what: 'weekdays on, weekends off', col: 'r3' },
  { P: 24, name: '1 day', what: 'every evening', col: 'r2' },
  { P: 0.5, name: '30 minutes', what: '25 on, 5 off', col: 'r1' },
];
const PMIN = 1 / 3, PMAX = 1344; // 20 min … 8 weeks

export function initScales(canvas, stepsEl) {
  const L = simulateOne('regular');
  // zoom windows, in minutes
  const firstSession = (d0) => {
    for (let d = d0; d < d0 + 7; d++) {
      const day = L.blocks.filter(([s]) => s >= d * DAY + 12 * 60 && s < (d + 1) * DAY);
      if (day.length >= 2) return day;
    }
    return L.blocks.slice(0, 3);
  };
  const eve = firstSession(64); // week 10, Tuesday
  const eveEnd = eve[eve.length - 1][0] + eve[eve.length - 1][1];
  const WINS = [
    [0, DAYS * DAY],
    [56 * DAY, 84 * DAY],                 // weeks 9–12
    [63 * DAY, 70 * DAY],                 // week 10
    [eve[0][0] - 15, eveEnd + 15],        // one evening
  ];
  const TITLES = ['the whole course: 26 weeks', 'zoom in: 4 weeks', 'zoom in: 1 week', 'zoom in: one evening'];

  // repeats to mark with arrows on each level: pairs of times (minutes)
  const marks = [
    [[28 * DAY, 56 * DAY], [56 * DAY, 84 * DAY], [84 * DAY, 112 * DAY]],   // deadline to deadline; the middle one is the next zoom
    [[56 * DAY, 63 * DAY], [63 * DAY, 70 * DAY]],
    [[63 * DAY + 19.5 * 60, 64 * DAY + 19.5 * 60], [64 * DAY + 19.5 * 60, 65 * DAY + 19.5 * 60]],
    [[eve[0][0], eve[1][0]], [eve[1][0], eve[2] ? eve[2][0] : eve[1][0]]],
  ];

  let step = 0, from = 0, t0 = 0;
  const fig = canvasFig(canvas, draw);
  const tick = () => {
    const e = clamp((performance.now() - t0) / 900, 0, 1);
    fig.redraw();
    if (e < 1) requestAnimationFrame(tick);
  };

  function draw({ ctx, w, h }) {
    const t = theme();
    ctx.clearRect(0, 0, w, h);
    const raw = reducedMotion() ? 1 : clamp((performance.now() - t0) / 900, 0, 1);
    const e = raw * raw * (3 - 2 * raw);
    // how much of each element to show at this moment, easing from the previous step
    const shown = (k) => { const a = from >= k ? 1 : 0, b = step >= k ? 1 : 0; return a + (b - a) * e; };
    const narrow = w < 560;
    const x0 = 12, x1 = w - 12;
    const rulerH = narrow ? 130 : 140;
    const ladderTop = 8, ladderBot = h - rulerH - 8;
    const gap = narrow ? 30 : 36;
    const rh = (ladderBot - ladderTop - 3 * gap) / 4;

    // ---------- the ladder ----------
    for (let k = 0; k < 4; k++) {
      const a = shown(k);
      if (a <= 0.001) continue;
      const [w0, w1] = WINS[k];
      const y = ladderTop + k * (rh + gap);
      const X = (m) => x0 + ((m - w0) / (w1 - w0)) * (x1 - x0);
      // the row grows out of the bracket above it
      let rx0 = x0, rx1 = x1;
      if (k > 0) {
        const [p0, p1] = WINS[k - 1];
        const bx0 = x0 + ((w0 - p0) / (p1 - p0)) * (x1 - x0), bx1 = x0 + ((w1 - p0) / (p1 - p0)) * (x1 - x0);
        rx0 = bx0 + (x0 - bx0) * a; rx1 = bx1 + (x1 - bx1) * a;
        // magnifier lines from the bottom corners of the box above to the top corners of this row's panel,
        // in this row's rhythm colour
        const yb = y - gap, yt = y + 16;
        ctx.strokeStyle = alpha(t[RHYTHMS[k].col], 0.55 * a); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(bx0, yb); ctx.lineTo(rx0, yt); ctx.moveTo(bx1, yb); ctx.lineTo(rx1, yt); ctx.stroke();
      }
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.5);
      ctx.beginPath(); ctx.rect(rx0, y - 2, rx1 - rx0, rh + 4); ctx.clip();
      const XR = (m) => rx0 + ((m - w0) / (w1 - w0)) * (rx1 - rx0);
      const base = y + rh, top = y + 16;
      ctx.fillStyle = alpha(t.faint, 0.25); ctx.fillRect(rx0, top, rx1 - rx0, base - top);
      ctx.fillStyle = t.rule; ctx.fillRect(rx0, base, rx1 - rx0, 1);
      // activity: daily totals for long windows, the blocks themselves for short ones
      ctx.fillStyle = alpha(t.ink, 0.75);
      if (w1 - w0 > 8 * DAY) {
        const maxD = Math.max(...L.daily);
        for (let d = Math.floor(w0 / DAY); d < Math.ceil(w1 / DAY); d++) {
          const bh = (L.daily[d] / maxD) * (base - top);
          const xa = XR(d * DAY), xb = XR((d + 1) * DAY);
          ctx.fillRect(xa + 0.5, base - bh, Math.max(1, xb - xa - 1), bh);
        }
      } else {
        const bh = (base - top) * 0.7;
        for (const [s, len] of L.blocks) {
          if (s + len < w0 || s > w1) continue;
          const xa = XR(s), xb = XR(s + len);
          ctx.fillRect(xa, base - bh, Math.max(1, xb - xa), bh);
        }
      }
      // repeats, as arrows in this level's rhythm colour
      const col = t[RHYTHMS[k].col];
      const ay = top - 4;
      marks[k].forEach(([m0, m1], i) => {
        if (m1 <= m0) return;
        const xa = XR(m0), xb = XR(m1);
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(xa, ay); ctx.lineTo(xb, ay); ctx.stroke();
        for (const [xx, dir] of [[xa, 1], [xb, -1]]) {
          ctx.beginPath(); ctx.moveTo(xx, ay); ctx.lineTo(xx + dir * 5, ay - 3.5); ctx.lineTo(xx + dir * 5, ay + 3.5); ctx.fill();
          ctx.fillRect(xx - 0.5, ay - 5, 1, 10);
        }
        if (i === 0) label(ctx, RHYTHMS[k].name, (xa + xb) / 2, ay - 5, { align: 'center', color: t.ink, size: 11, font: 'sans', weight: '700', base: 'bottom' });
      });
      ctx.restore();
      // title and what the rhythm is
      ctx.globalAlpha = a;
      label(ctx, TITLES[k], x0, y + rh + 13, { color: t.muted, size: 10, base: 'middle' });
      label(ctx, `${RHYTHMS[k].what}`, x1, y + rh + 13, { align: 'right', color: t.ink, size: 11, font: 'sans', weight: '600', base: 'middle' });
      ctx.globalAlpha = 1;
      // bracket marking the next zoom, in the colour of the rhythm it reveals
      if (k < 3) {
        const b = shown(k + 1);
        if (b > 0.001) {
          const [n0, n1] = WINS[k + 1];
          const bx0 = X(n0), bx1 = Math.max(X(n1), X(n0) + 3);
          const nc = t[RHYTHMS[k + 1].col];
          ctx.fillStyle = alpha(nc, 0.14 * b); ctx.fillRect(bx0, top, bx1 - bx0, base - top);
          ctx.strokeStyle = alpha(nc, 0.85 * b); ctx.lineWidth = 1.5; ctx.strokeRect(bx0, top, bx1 - bx0, base - top);
        }
      }
    }

    // ---------- the ruler ----------
    const r = shown(4);
    if (r > 0.001) {
      const lg = shown(5);
      const ay = h - 40;
      const pos = (P) => {
        const lin = P / PMAX, lgp = Math.log(P / PMIN) / Math.log(PMAX / PMIN);
        return x0 + 10 + (lin + (lgp - lin) * lg) * (x1 - x0 - 20);
      };
      ctx.globalAlpha = r;
      label(ctx, 'the four periods on one axis', x0, h - rulerH + 30, { color: t.ink, size: 12, font: 'sans', weight: '600' });
      ctx.strokeStyle = t.ink; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x0 + 10, ay); ctx.lineTo(x1 - 10, ay); ctx.stroke();
      for (let P = PMIN; P <= PMAX * 1.01; P *= 2) { ctx.fillStyle = alpha(t.muted, 0.6); ctx.fillRect(pos(P), ay - 4, 1, 8); }
      label(ctx, lg < 0.5 ? '0' : '20 min', x0 + 10, ay + 16, { align: 'left', size: 10 });
      label(ctx, '8 weeks', x1 - 10, ay + 16, { align: 'right', size: 10 });
      label(ctx, lg < 0.5 ? 'linear axis: equal steps add equal time' : 'logarithmic axis: each small tick doubles the period', (x0 + x1) / 2, ay + 30, { align: 'center', size: 10 });
      // dots, with labels fanned out above at one height so they never collide
      const n = RHYTHMS.length;
      [...RHYTHMS].reverse().forEach((R, i) => {
        const x = pos(R.P), col = t[R.col];
        const spread = x0 + 40 + (i / (n - 1)) * (x1 - x0 - 80);
        const tx = spread + (x - spread) * lg;
        const ty = ay - 30;
        ctx.strokeStyle = alpha(col, 0.7); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(tx, ty + 4); ctx.lineTo(x, ay - 6); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, ay, 5.5, 0, Math.PI * 2); ctx.fill();
        label(ctx, R.name, tx, ty, { align: 'center', color: t.ink, size: 11, font: 'sans', weight: '700' });
      });
      ctx.globalAlpha = 1;
    }
  }

  const steps = [...stepsEl.querySelectorAll('.step')];
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const next = +en.target.dataset.step;
      if (next !== step) { from = step; step = next; t0 = performance.now(); requestAnimationFrame(tick); }
      steps.forEach((s) => s.classList.toggle('is-active', s === en.target));
    }
  }, { rootMargin: scrollyMargin() });
  steps.forEach((s) => io.observe(s));
  steps[0].classList.add('is-active');
}
