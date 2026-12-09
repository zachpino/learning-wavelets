// Companion, Part 4: progress against the plan. A scroll-driven figure on the learner of Parts 1–3, then the
// group of Part 3; every step redraws the same marks, so nothing is swapped:
//   1 the plan                 the share of the course the plan has reached, day by day; the learner's
//                              active hours below
//   2 the learner's progress   the learner's share completed, drawn from left to right
//   3 days off the plan        at items through the course, the gap between the learner and the plan
//   4 a plan-following copy    the same active hours, completing items only as far as the plan has reached
//   5 every learner            every learner's progress joins the learner's
import { ptsFig, theme, alpha, label, reducedMotion, smoothPath, scrollySteps, springs } from '../lib/plot.js';
import { planAt, progress, N_H } from '../lib/hourly.js';
import { workOf } from '../data/group.js';
import { HOUR } from './record.js';
import { ALL } from './many.js';

const N = ALL.length, ITEMS = 12;
const P0 = progress(workOf(HOUR, 41));
// the group's progress, computed once the page has loaded
const group = { rows: null, listeners: new Set() };
setTimeout(() => {
  group.rows = [P0, ...ALL.slice(1).map((x, i) => progress(workOf(x, 500 + i)))];
  group.listeners.forEach((f) => f());
}, 400);

const med = (a) => { const v = a.slice().sort((x, y) => x - y); return v[v.length >> 1]; };
const days = (v) => v.toFixed(1);
const WAIT = 'The learners are still being analysed.';

export const PLAN_STEPS = [
  { title: 'The plan',
    text: () => 'The paper builds a plan from the course’s learning design: the items in course order, with each week’s estimated minutes spread evenly over that week. The line shows the share of the course the plan has reached each day, with each item counted by its estimated minutes. The weekly estimates here are illustrative; the paper uses each course’s own. The strip below shows the learner’s active hours.' },
  { title: 'The learner’s progress',
    text: () => 'In the simulation, the learner completes the items in course order during its active hours, faster in some sittings than in others, and speeds up or slows down over the weeks. The curve is the share of the course the learner has completed; it rises only during active hours.' },
  { title: 'Days off the plan',
    text: () => `At each completed item, the paper counts the days between the learner and the point at which the plan reaches the same share of the course, whether the learner is ahead of the plan or behind it. The horizontal lines show this at ${ITEMS - 1} items. The average over all items is the days off the plan: ${days(P0.offLearner)} for this learner.` },
  { title: 'A plan-following copy',
    text: () => `Part of that distance follows from when the learner studied, since no progress is possible between sittings. The plan-following copy keeps the learner’s sittings, here its active hours, but in each completes items only as far as the plan has reached; at the last sitting it completes whatever is left. The copy is ${days(P0.offCopy)} days off the plan, against ${days(P0.offLearner)} for the learner; the difference reflects the learner’s own pace.` },
  { title: 'Every learner',
    text: () => {
      const g = group.rows;
      if (!g) return WAIT;
      const further = g.filter((p) => p.offLearner > p.offCopy).length;
      return `Across the ${N} simulated learners, the median is ${days(med(g.map((p) => p.offLearner)))} days off the plan, against ${days(med(g.map((p) => p.offCopy)))} for their copies, and ${Math.round((100 * further) / N)}% are further from the plan than their copy. The copy stays as close to the plan as the sittings allow, so the size of the gap matters more than its direction. Progress is also uneven: a learner’s biggest week holds a median of ${Math.round(100 * med(g.map((p) => p.biggestWeek)))}% of its progress, against 12.5% for an average plan week.`;
    } },
];
// kLearner, kSeg, kCopy, kAll
const TARGETS = [[0, 0, 0, 0], [1, 0, 0, 0], [1, 1, 0, 0], [1, 0.3, 1, 0], [1, 0, 0, 1]];

export function initPlan(el) {
  const anim = springs(TARGETS[0], 1.6);
  let fig;
  const cards = scrollySteps(el.closest('.scrolly'), PLAN_STEPS, (k) => { anim.set(TARGETS[k]); if (fig) fig.wake(); });
  const table = document.getElementById('tbl-plan');
  const fillTable = () => {
    const g = group.rows;
    if (!table || !g) return;
    const vals = {
      off: days(med(g.map((p) => p.offLearner))), offCopy: days(med(g.map((p) => p.offCopy))),
      further: `${Math.round((100 * g.filter((p) => p.offLearner > p.offCopy).length) / N)}%`,
      week: `${Math.round(100 * med(g.map((p) => p.biggestWeek)))}%`,
    };
    table.querySelectorAll('[data-sim]').forEach((td) => { td.textContent = vals[td.dataset.sim]; });
  };
  group.listeners.add(() => { cards.setText(4, PLAN_STEPS[4].text()); fillTable(); if (fig) fig.wake(); });
  fillTable();
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const timeOf = (curve, q) => { let t = 0; while (t < N_H && curve[t] < q) t++; return t; };
  const planTimeOf = (q) => { let t = 0; while (t < N_H && planAt(t) < q) t++; return t; };

  fig = ptsFig(el, {
    idle: true,
    animate(api) {
      const { ctx, w, h } = api;
      const t = theme();
      const [kLearner, kSeg, kCopy, kAll] = anim.update(performance.now());
      const narrow = w < 560, pad = 14;
      const x0 = pad + (narrow ? 30 : 40), x1 = w - pad - 6, W = x1 - x0;
      const top = 34, sh = 22, gh = h - top - 40 - sh - 36;
      const sy = top + gh + 30;
      const X = (hr) => x0 + (hr / N_H) * W, Y = (q) => top + gh - q * gh;
      const head = { size: 11, font: 'sans', weight: '600', color: t.ink, base: 'top' };

      label(ctx, narrow ? 'share of the course completed' : 'share of the course completed, weighted by estimated time', pad, top - 26, head);
      for (let q = 0; q <= 1.0001; q += 0.25) {
        ctx.fillStyle = alpha(t.faint, 0.6); ctx.fillRect(x0, Y(q), W, 1);
        label(ctx, `${Math.round(q * 100)}%`, x0 - 6, Y(q), { size: 11, color: t.muted, align: 'right', base: 'middle' });
      }
      for (let wk = 0; wk <= 8; wk++) {
        ctx.fillStyle = alpha(t.faint, 0.6); ctx.fillRect(X(wk * 168), top, 1, gh);
        if (wk < 8) label(ctx, narrow ? `${wk + 1}` : `week ${wk + 1}`, X((wk + 0.5) * 168), sy + sh + 14, { size: 11, color: t.muted, align: 'center' });
      }
      // the learner's active hours
      label(ctx, kAll > 0.5 ? 'active hours of the learner of Parts 1–3' : 'the learner’s active hours', x0, sy - 6, { size: 11, color: t.muted });
      ctx.fillStyle = alpha(t.faint, 0.25); ctx.fillRect(x0, sy, W, sh);
      ctx.fillStyle = t.signal;
      for (let hr = 0; hr < N_H; hr++) if (HOUR[hr]) ctx.fillRect(X(hr), sy + 2, Math.max(1, W / N_H), sh - 4);

      const line = (arr, upTo, col, width, a = 1) => {
        if (upTo <= 0) return;
        ctx.save(); ctx.globalAlpha = a;
        ctx.beginPath();
        const end = Math.min(N_H, Math.round(upTo));
        const pts = []; for (let hr = 0; hr <= end; hr++) pts.push([X(hr), Y(arr[hr])]);
        smoothPath(ctx, pts);
        ctx.strokeStyle = col; ctx.lineWidth = width; ctx.stroke();
        ctx.restore();
      };
      // every learner
      if (kAll > 0.001 && group.rows) {
        group.rows.forEach((p, i) => { if (i) line(p.learner, N_H, alpha(t.signal, 0.16), 1, clamp01(kAll * 2 - i / N)); });
      }
      // the plan
      ctx.beginPath();
      const planPts = []; for (let hr = 0; hr <= N_H; hr += 4) planPts.push([X(hr), Y(planAt(hr))]);
      smoothPath(ctx, planPts);
      ctx.setLineDash([6, 4]); ctx.strokeStyle = t.ink; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
      label(ctx, 'plan', X(N_H) - 4, Y(1) - 7, { size: 11, color: t.ink, align: 'right' });
      // days off the plan, at a few items
      if (kSeg > 0.001) {
        ctx.save(); ctx.globalAlpha = kSeg;
        const fin = P0.learner[N_H];
        ctx.strokeStyle = t.muted; ctx.lineWidth = 1.5;
        for (let k = 1; k < ITEMS; k++) {
          const q = (k / ITEMS) * fin, a = X(timeOf(P0.learner, q)), b = X(planTimeOf(q)), y = Y(q);
          ctx.beginPath(); ctx.moveTo(a, y); ctx.lineTo(b, y); ctx.moveTo(a, y - 3); ctx.lineTo(a, y + 3); ctx.moveTo(b, y - 3); ctx.lineTo(b, y + 3); ctx.stroke();
        }
        ctx.restore();
      }
      // the copy and the learner
      line(P0.copy, kCopy * N_H, alpha(t.ink, 0.7), 1.5, Math.min(1, kCopy * 3));
      line(P0.learner, kLearner * N_H, t.signal, 2.4);

      // key
      const keys = [];                                   // the plan is labelled at its end
      if (kLearner > 0.5) keys.push([kAll > 0.5 ? 'learner of Parts 1–3' : 'learner', (y) => { ctx.strokeStyle = t.signal; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(kx, y); ctx.lineTo(kx + 20, y); ctx.stroke(); }]);
      if (kCopy > 0.5) keys.push(['plan-following copy', (y) => { ctx.strokeStyle = alpha(t.ink, 0.7); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(kx, y); ctx.lineTo(kx + 20, y); ctx.stroke(); }]);
      if (kSeg > 0.5) keys.push(['days off the plan', (y) => { ctx.strokeStyle = t.muted; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(kx, y); ctx.lineTo(kx + 20, y); ctx.moveTo(kx, y - 3); ctx.lineTo(kx, y + 3); ctx.moveTo(kx + 20, y - 3); ctx.lineTo(kx + 20, y + 3); ctx.stroke(); }]);
      if (kAll > 0.5) keys.push(['other learners', (y) => { ctx.strokeStyle = alpha(t.signal, 0.4); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(kx, y); ctx.lineTo(kx + 20, y); ctx.stroke(); }]);
      const kx = x1 - (narrow ? 140 : 160), ky = top + gh - 12 - (keys.length - 1) * 17;
      if (keys.length) { ctx.fillStyle = alpha(t.paper, 0.85); ctx.fillRect(kx - 6, ky - 10, x1 - kx, keys.length * 17 + 4); }
      keys.forEach(([txt, draw], k) => { ctx.save(); draw(ky + k * 17); ctx.restore(); label(ctx, txt, kx + 26, ky + k * 17, { size: 11, color: t.ink, base: 'middle' }); });
      return anim.busy;
    },
  });
}
