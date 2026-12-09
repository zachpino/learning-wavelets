// Companion, Part 3: many learners. A scroll-driven figure on a simulated group that includes the learner of
// Parts 1 and 2; every step redraws the same marks, so nothing is swapped:
//   1 every learner's spectrum   one thin line per learner, the group's mean and the mean of the copies
//   2 largest multi-day peaks    each line leaves a dot at its largest multi-day peak; filled if that peak
//                                is larger than the largest multi-day peak of one copy of the learner
//   3 one copy per learner       the dots move into a block, filled first; a second copy of each learner
//                                splits off into a second block, tested against the first copy the same way
//   4 daily and multi-day peaks  filled now means both peaks larger than the copy's
//   5 families                   the dots whose multi-day peak beat the copy stack up by family, beside the
//                                second copies that beat the first by chance
import { ptsFig, theme, alpha, label, labelUp, reducedMotion, smoothPath, scrollySteps, springs } from '../lib/plot.js';
import { transform, PERIODS, DAILY, MULTI, FAMILIES, familyOf, peakIn, randomPlacement, rng } from '../lib/hourly.js';
import { group } from '../data/group.js';
import { HOUR } from './record.js';
import { SPEC as SPEC0, COPY_SPEC as COPY0 } from './chance.js';

const R = PERIODS.length, V = 0.16;
export const GROUP = group();                               // 159 learners; with the learner of Part 2, 160
export const ALL = [HOUR, ...GROUP.map((g) => g.hourly)];
const N = ALL.length;
const NG = FAMILIES.length + 1;                             // the named families, then other periods
const GROUP_NAMES = [...FAMILIES.map((f) => f.name), 'other periods'];

// every learner's spectrum, one copy and a second copy, computed in the background
const rows = [];
const done = new Set();
function analyse(x, spec, copy, copy2) {
  const pkM = peakIn(spec, MULTI), pkD = peakIn(spec, DAILY);
  const cM = peakIn(copy, MULTI).v, cD = peakIn(copy, DAILY).v;
  const k2M = peakIn(copy2, MULTI), k2D = peakIn(copy2, DAILY);
  const m = pkM.v > cM, d = pkD.v > cD, m2 = k2M.v > cM, d2 = k2D.v > cD;
  const famOf = (P) => { const f = familyOf(P); return f < 0 ? NG - 1 : f; };
  return {
    spec, copy, pkM, m, d, m2, d2, active: x.reduce((a, b) => a + b, 0),
    fam: m ? famOf(pkM.P) : -1, fam2: m2 ? famOf(k2M.P) : -1,
  };
}
(function run() {
  const r = rng(23);
  rows.push(analyse(HOUR, SPEC0, COPY0, transform(randomPlacement(HOUR, r).x).spectrum));
  let i = 1;
  const step = () => {
    const t0 = performance.now();
    while (i < N && performance.now() - t0 < 20) {
      const x = ALL[i];
      rows.push(analyse(x, transform(x).spectrum, transform(randomPlacement(x, r).x).spectrum, transform(randomPlacement(x, r).x).spectrum));
      i++;
    }
    if (i < N) setTimeout(step, 0); else done.forEach((f) => f());
  };
  setTimeout(step, 0);
})();

const pct = (a, n) => `${Math.round((100 * a) / n)}%`;
const count = (f) => rows.filter(f).length;
const median = (a) => { const v = a.slice().sort((x, y) => x - y); return v[v.length >> 1]; };
const ready = () => rows.length === N;
const WAIT = 'The learners are still being analysed.';

// net counts by family: learners whose largest multi-day peak beat the copy, minus second copies that beat the first
const netByFamily = () => FAMILIES.map((_, g) => count((q) => q.fam === g) - count((q) => q.fam2 === g));
const netShares = () => { const n = netByFamily(), tot = n.reduce((a, b) => a + b, 0); return tot > 0 ? n.map((v) => v / tot) : null; };

export const MANY_STEPS = [
  { title: 'Every learner’s spectrum',
    text: () => (ready() ? `The paper repeats the analysis for every learner. Each thin line is one of ${N} simulated learners, including the learner of Part 2; the bold line is the group’s mean and the dashed line the mean of the learners’ copies. The mean rises above the copies at 24 hours. In the multi-day band the learners peak at many different periods, so the two means stay close. In the paper the means rose above the copies at about 5.5 days for degree learners (5.0% against 3.5%) and about 7 days for non-degree learners (5.7% against 3.6%).` : WAIT) },
  { title: 'Largest multi-day peaks',
    text: () => 'Each dot marks a learner’s largest multi-day peak. The paper compares it with the largest multi-day peak of one random-placement copy, wherever each falls in the band; Part 2 compared values at the same period. A dot is filled if the learner’s peak is larger. One copy decides each dot, so a single dot says little about a learner; the evidence is the share of filled dots.' },
  { title: 'One copy per learner',
    text: () => (ready() ? `If a learner’s activity had no timing of its own, its peak would beat the copy’s about half the time. Here ${count((q) => q.m)} of ${N} learners (${pct(count((q) => q.m), N)}) beat their copy. A second copy of each learner, compared with the first in the same way, gives the rate that chance produces: ${count((q) => q.m2)} of ${N} (${pct(count((q) => q.m2), N)}).` : WAIT) },
  { title: 'Daily and multi-day peaks',
    text: () => (ready() ? `A learner has multiple rhythms if both its daily and its multi-day peak beat the copy’s. Passing two comparisons by chance is rarer than passing one, so the chance rate again comes from a second copy. Both peaks are larger for ${pct(count((q) => q.m && q.d), N)} of the learners, against ${pct(count((q) => q.m2 && q.d2), N)} of the second copies.` : WAIT) },
  { title: 'Families of multi-day rhythms',
    text: () => (ready() ? `The paper groups multi-day peaks into families of about 2.5, 3.5, 4.5, 5.5 and 7 days. Each pair of columns counts the learners that beat their copy, by family, beside the second copies that beat the first by chance. The number above each pair is the difference: in all, about ${count((q) => q.m) - count((q) => q.m2)} learners have a multi-day rhythm beyond chance. Chance peaks pile up at long periods, so the longest families lose most to chance, as the 5.5- and 7-day families do in the paper.${count((q) => q.fam2 === NG - 1) > count((q) => q.fam === NG - 1) ? ' As in the paper, more chance peaks than learners fall at other periods, outside the five families.' : ''}` : WAIT) },
];
// kLines (spectra and means), kPanel (the spectrum panel's axes and bands)
const TARGETS = [[1, 1], [0, 1], [0, 0], [0, 0], [0, 0]];

export function initMany(el) {
  const anim = springs(TARGETS[0], 1.6);
  let step = 0, prev = 0, t0 = -1e9, fig;
  // each dot as last drawn, so a step reached mid-animation starts the dots from where they are
  const shown = [[], []], start = [[], []];
  const cards = scrollySteps(el.closest('.scrolly'), MANY_STEPS, (k) => {
    prev = step; step = k; t0 = performance.now(); anim.set(TARGETS[k]);
    start[0] = shown[0].slice(); start[1] = shown[1].slice();
    if (fig) fig.wake();
  });
  const table = document.getElementById('tbl-many');
  const fillTable = () => {
    if (!table || !ready()) return;
    const sh = netShares(), r = (v) => `${Math.round(100 * v)}%`;
    const top = sh && sh.indexOf(Math.max(...sh));
    const vals = {
      active: median(rows.map((q) => q.active)), m: pct(count((q) => q.m), N), m2: pct(count((q) => q.m2), N),
      b: pct(count((q) => q.m && q.d), N), b2: pct(count((q) => q.m2 && q.d2), N), net: count((q) => q.m) - count((q) => q.m2),
      top: sh ? `${FAMILIES[top].name.replace(' ', '\u00a0')}, ${r(sh[top])}` : '–', seven: sh ? r(sh[FAMILIES.length - 1]) : '–',
      merged: sh ? r(sh[FAMILIES.length - 2] + sh[FAMILIES.length - 1]) : '–',
    };
    table.querySelectorAll('[data-sim]').forEach((td) => { td.textContent = vals[td.dataset.sim]; });
  };
  done.add(() => { MANY_STEPS.forEach((S, k) => cards.setText(k, S.text())); ranks = null; fillTable(); if (fig) fig.wake(); });
  fillTable();

  const ease = (u) => u * u * (3 - 2 * u);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  // order of the dots in each block, per step: those that pass first
  let ranks = null;
  const rankBy = (f) => {
    const idx = rows.map((q, i) => i).sort((a, b) => (f(rows[b]) - f(rows[a])) || a - b);
    const out = new Array(rows.length);
    idx.forEach((i, k) => { out[i] = k; });
    return out;
  };
  const getRanks = () => {
    if (ranks && ranks.n === rows.length) return ranks;
    const fam = new Array(rows.length), fam2 = new Array(rows.length), cnt = new Array(NG).fill(0), cnt2 = new Array(NG).fill(0);
    rows.forEach((q, i) => { if (q.fam >= 0) fam[i] = cnt[q.fam]++; if (q.fam2 >= 0) fam2[i] = cnt2[q.fam2]++; });
    ranks = {
      n: rows.length,
      m: rankBy((q) => q.m), m2: rankBy((q) => q.m2), b: rankBy((q) => q.m && q.d), b2: rankBy((q) => q.m2 && q.d2),
      fam, fam2, cnt, cnt2,
    };
    return ranks;
  };

  fig = ptsFig(el, {
    idle: true,
    animate(api) {
      const { ctx, w, h } = api;
      const t = theme();
      const now = performance.now();
      // the dots and labels follow the time since the step began; the spectrum panel and lines, the springs
      const u = reducedMotion() ? 1 : Math.min(1, (now - t0) / 1400);
      const e = ease(u);
      const [kLines, kPanel] = anim.update(now);
      const narrow = w < 560, pad = 14;
      const head = { size: 11, font: 'sans', weight: '600', color: t.ink, base: 'top' };

      // ---- the spectrum panel (as in Part 2)
      const x0 = pad + (narrow ? 38 : 64), x1 = w - pad - (narrow ? 4 : 10), W = x1 - x0;
      const gy = 34, gh = h - gy - 40, rh = gh / R;
      const Y = (P) => gy + gh - (6 * Math.log2(P / 3) + 0.5) * rh;
      const XV = (v) => x0 + (Math.min(V, v) / V) * W;
      const curve = (a) => PERIODS.map((P, j) => [XV(a[j]), Y(P)]);
      if (kPanel > 0.001) {
        ctx.save(); ctx.globalAlpha = kPanel;
        label(ctx, kLines < 0.5 ? 'each learner’s largest multi-day peak' : (narrow ? 'every learner’s spectrum' : `every learner’s spectrum (${rows.length} of ${N})`), pad, gy - 24, head);
        for (const [Bd, txt] of [[DAILY, 'daily'], [MULTI, 'multi-day']]) {
          const ya = Y(Bd[1]), yb = Y(Bd[0]);
          ctx.fillStyle = alpha(t.faint, 0.3); ctx.fillRect(x0, ya, W, yb - ya);
          ctx.strokeStyle = t.muted; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(x1 - 5, ya + 0.5); ctx.lineTo(x1 + 0.5, ya + 0.5); ctx.lineTo(x1 + 0.5, yb - 0.5); ctx.lineTo(x1 - 5, yb - 0.5); ctx.stroke();
          label(ctx, txt, x1 - 8, ya + 12, { size: 11, color: t.muted, align: 'right' });
        }
        ctx.strokeStyle = t.rule; ctx.strokeRect(x0 + 0.5, gy + 0.5, W - 1, gh - 1);
        const ticks = narrow
          ? [[3, '3 h'], [6, '6 h'], [12, '12 h'], [24, '1 d'], [48, '2 d'], [84, '3½ d'], [168, '1 wk']]
          : [[3, '3 hours'], [6, '6 hours'], [12, '12 hours'], [24, '1 day'], [48, '2 days'], [84, '3½ days'], [168, '1 week']];
        for (const [P, txt] of ticks) {
          ctx.fillStyle = t.muted; ctx.fillRect(x0 - 4, Y(P), 4, 1);
          label(ctx, txt, x0 - 7, Y(P), { size: 11, color: t.muted, align: 'right', base: 'middle' });
        }
        for (let v = 0; v <= V + 1e-9; v += 0.05) {
          ctx.fillStyle = t.muted; ctx.fillRect(XV(v), gy + gh, 1, 4);
          label(ctx, `${Math.round(v * 100)}%`, XV(v), gy + gh + 15, { size: 11, color: t.muted, align: v ? 'center' : 'left' });
        }
        label(ctx, 'share of power', x1, gy + gh + 30, { size: 11, color: t.muted, align: 'right' });
        labelUp(ctx, 'period (log scale)', 2, gy + gh / 2, { size: 11, color: t.muted });
        ctx.restore();
      }
      if (kLines > 0.001 && rows.length) {
        ctx.save();
        const grow = reducedMotion() ? 1 : clamp01((now - t0) / 1600);
        rows.forEach((q, i) => {
          if (!i) return;
          ctx.globalAlpha = kLines * (step === 0 ? clamp01(grow * 2 - (i / N)) : 1);
          ctx.beginPath(); smoothPath(ctx, curve(q.spec));
          ctx.strokeStyle = alpha(t.signal, 0.16); ctx.lineWidth = 1; ctx.stroke();
        });
        ctx.globalAlpha = kLines;
        // the learner of Part 2
        ctx.beginPath(); smoothPath(ctx, curve(rows[0].spec));
        ctx.strokeStyle = alpha(t.signal, 0.45); ctx.lineWidth = 1; ctx.stroke();
        const p0 = peakIn(rows[0].spec, DAILY);
        label(ctx, 'Part 2', XV(p0.v) + 7, Y(p0.P), { size: 11, color: t.ink, base: 'middle', font: 'sans', weight: '600' });
        if (ready()) {
          const mean = (k) => PERIODS.map((_, j) => rows.reduce((a, q) => a + q[k][j], 0) / N);
          ctx.beginPath(); smoothPath(ctx, curve(mean('copy')));
          ctx.setLineDash([4, 3]); ctx.strokeStyle = t.ink; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
          ctx.beginPath(); smoothPath(ctx, curve(mean('spec')));
          ctx.strokeStyle = t.signal; ctx.lineWidth = 2.6; ctx.stroke();
          // key
          const kx = x1 - (narrow ? 112 : 140), ky = gy + gh - 52;
          ctx.fillStyle = alpha(t.paper, 0.85); ctx.fillRect(kx - 6, ky - 9, x1 - kx - 14, 52);
          ctx.strokeStyle = alpha(t.signal, 0.4); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(kx + 20, ky); ctx.stroke();
          label(ctx, 'learners', kx + 26, ky, { size: 11, color: t.ink, base: 'middle' });
          ctx.strokeStyle = t.signal; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(kx, ky + 17); ctx.lineTo(kx + 20, ky + 17); ctx.stroke();
          label(ctx, 'mean', kx + 26, ky + 17, { size: 11, color: t.ink, base: 'middle' });
          ctx.setLineDash([4, 3]); ctx.strokeStyle = t.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(kx, ky + 34); ctx.lineTo(kx + 20, ky + 34); ctx.stroke(); ctx.setLineDash([]);
          label(ctx, 'mean of copies', kx + 26, ky + 34, { size: 11, color: t.ink, base: 'middle' });
        }
        ctx.restore();
      }
      if (!ready()) label(ctx, `analysing ${rows.length} of ${N} learners`, x1 - 8, gy + 14, { size: 11, color: t.muted, align: 'right' });

      // ---- the blocks of dots (steps 3 and 4) and the families (step 5)
      const top = 54;
      const blocks = narrow
        ? [{ x: pad + 4, y: top, w: w - 2 * pad - 8, h: (h - top - 60) / 2 }, { x: pad + 4, y: top + (h - top - 60) / 2 + 40, w: w - 2 * pad - 8, h: (h - top - 60) / 2 }]
        : [{ x: pad + 10, y: top, w: (w - 2 * pad - 60) / 2, h: h - top - 30 }, { x: w / 2 + 20, y: top, w: (w - 2 * pad - 60) / 2, h: h - top - 30 }];
      const COLS = 16, ROWS = Math.ceil(N / COLS);
      const sp = Math.min(blocks[0].w / COLS, blocks[0].h / ROWS);
      const gTop = (b) => b.y + Math.max(0, b.h - ROWS * sp) * 0.35;                // the grid, a little above centre
      const cell = (b, k) => [b.x + ((k % COLS) + 0.5) * sp, gTop(b) + (Math.floor(k / COLS) + 0.5) * sp];
      const fa = { x: x0, y: top + 10, w: W, h: h - top - 60 };
      const gw = fa.w / NG;
      const rk = ready() ? getRanks() : null;
      const maxStack = rk ? Math.max(4, ...rk.cnt, ...rk.cnt2) : 4;
      const sf = Math.min(gw / 5.2, fa.h / (Math.ceil(maxStack / 2) + 1.5));
      const famXY = (g, side, k) => [fa.x + g * gw + gw / 2 + (side ? 0.35 * sf : -2.35 * sf) + (k % 2 + 0.5) * sf, fa.y + fa.h - (Math.floor(k / 2) + 0.5) * sf];

      // where each dot is, step by step: [x, y, radius, alpha, filled]
      const learnerAt = (s, i) => {
        const q = rows[i];
        const jy = Y(q.pkM.P) + (((i * 0.618034) % 1) - 0.5) * rh * 0.8;   // spread within the period's row, so dots do not hide each other
        if (s <= 1) return [XV(q.pkM.v), jy, 3.4, s === 1 ? 1 : 0, q.m ? 1 : 0];
        if (!rk) return [XV(q.pkM.v), jy, 3.4, 0, 0];
        if (s === 2) return [...cell(blocks[0], rk.m[i]), sp * 0.32, 1, q.m ? 1 : 0];
        if (s === 3) return [...cell(blocks[0], rk.b[i]), sp * 0.32, 1, q.m && q.d ? 1 : 0];
        if (q.fam >= 0) return [...famXY(q.fam, 0, rk.fam[i]), sf * 0.38, 1, 1];
        return [...cell(blocks[0], rk.b[i]), sp * 0.32, 0, 0];
      };
      const copyAt = (s, i) => {
        const q = rows[i];
        if (s <= 1 || !rk) { const p = learnerAt(1, i); return [p[0], p[1], p[2], 0, 0]; }
        if (s === 2) return [...cell(blocks[1], rk.m2[i]), sp * 0.32, 1, q.m2 ? 1 : 0];
        if (s === 3) return [...cell(blocks[1], rk.b2[i]), sp * 0.32, 1, q.m2 && q.d2 ? 1 : 0];
        if (q.fam2 >= 0) return [...famXY(q.fam2, 1, rk.fam2[i]), sf * 0.38, 1, 1];
        return [...cell(blocks[1], rk.b2[i]), sp * 0.32, 0, 0];
      };
      const dot = (a, b, k, col) => {
        const x = lerp(a[0], b[0], k), y = lerp(a[1], b[1], k), r = lerp(a[2], b[2], k), al = lerp(a[3], b[3], k), f = lerp(a[4], b[4], k);
        const drawn = [x, y, r, al, f];
        if (al < 0.01) return drawn;
        ctx.globalAlpha = al;
        ctx.beginPath(); ctx.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
        ctx.fillStyle = t.paper; ctx.fill();
        ctx.lineWidth = 1.3; ctx.strokeStyle = col; ctx.stroke();
        if (f > 0.01) { ctx.globalAlpha = al * f; ctx.fillStyle = col; ctx.fill(); }
        return drawn;
      };
      ctx.save();
      const n = rows.length;
      [[copyAt, alpha(t.ink, 0.6)], [learnerAt, t.signal]].forEach(([at, col], s) => {
        for (let i = 0; i < n; i++) {
          const k = ease(clamp01(e * 1.5 - (i / N) * 0.5));
          shown[s][i] = dot(start[s][i] || at(prev, i), at(step, i), k, col);
        }
      });
      ctx.restore();

      // labels of the blocks and of the families, for the current step
      if (rk && step >= 2) {
        ctx.save(); ctx.globalAlpha = e;
        if (step <= 3) {
          const passL = step === 2 ? count((q) => q.m) : count((q) => q.m && q.d);
          const passC = step === 2 ? count((q) => q.m2) : count((q) => q.m2 && q.d2);
          const what = step === 2 ? 'multi-day peak larger than the copy’s' : 'both peaks larger than the copy’s';
          const short = narrow || w < 780;      // the long labels need about 390 px each, side by side
          label(ctx, short ? `learners: ${passL} of ${N} (${pct(passL, N)})` : `learners, ${what}: ${passL} of ${N} (${pct(passL, N)})`, blocks[0].x, gTop(blocks[0]) - 22, head);
          label(ctx, short ? `second copies: ${passC} of ${N} (${pct(passC, N)})` : `second copies, the same comparison: ${passC} of ${N} (${pct(passC, N)})`, blocks[1].x, gTop(blocks[1]) - 22, head);
        } else {
          label(ctx, narrow ? 'multi-day peaks larger than the copy’s' : 'learners whose largest multi-day peak was larger than the copy’s, by family', pad, top - 34, head);
          for (let g = 0; g < NG; g++) {
            const cx = fa.x + g * gw + gw / 2;
            const name = g < NG - 1 ? GROUP_NAMES[g].replace(' days', narrow ? ' d' : ' days') : (narrow ? 'other' : 'other periods');
            label(ctx, name, cx, fa.y + fa.h + 16, { size: 11, color: t.muted, align: 'center' });
            const d = rk.cnt[g] - rk.cnt2[g];
            const yTop = fa.y + fa.h - Math.ceil(Math.max(rk.cnt[g], rk.cnt2[g]) / 2) * sf - 8;
            label(ctx, `${d >= 0 ? '+' : '−'}${Math.abs(d)}`, cx, yTop, { size: 11, color: t.ink, align: 'center' });
          }
          ctx.fillStyle = t.rule; ctx.fillRect(fa.x, fa.y + fa.h + 1, fa.w, 1);
          // key
          const ky = fa.y + 4, kx = fa.x + 4;
          ctx.fillStyle = t.signal; ctx.beginPath(); ctx.arc(kx + 4, ky, 4, 0, Math.PI * 2); ctx.fill();
          label(ctx, 'learners', kx + 13, ky, { size: 11, color: t.ink, base: 'middle' });
          ctx.fillStyle = alpha(t.ink, 0.6); ctx.beginPath(); ctx.arc(kx + 84, ky, 4, 0, Math.PI * 2); ctx.fill();
          label(ctx, 'second copies', kx + 93, ky, { size: 11, color: t.ink, base: 'middle' });
        }
        ctx.restore();
      }
      return anim.busy || u < 1 || !ready() || (step === 0 && now - t0 < 1700);
    },
  });
}
