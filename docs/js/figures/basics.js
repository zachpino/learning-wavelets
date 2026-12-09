// Part 1: hero, sine wave, Fourier sum, Fourier's blind spot. (Winding lives in winding.js.)
import { ptsFig, canvasFig, theme, alpha, reducedMotion, bindRange, linePath, label, clamp } from '../lib/plot.js';
import { morletRe } from '../lib/cwt.js';
import { spectrum } from '../lib/fft.js';
import { blindA, blindB } from '../lib/signals.js';
import { mulberry32 } from '../data/personas.js';

const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ hero */
export function initHero(el) {
  const rng = mulberry32(11);
  const ROWS = 46;                       // many hairlines, after Fragapane
  // Each row is a sum of a few Morlet packets at that row's scale.
  const rows = Array.from({ length: ROWS }, (_, j) => {
    const scale = 5 * Math.pow(1.078, j);
    const packets = Array.from({ length: 5 + Math.floor(rng() * 4) }, () => ({
      x: rng(), a: 0.4 + rng() * 0.6, v: (rng() - 0.5) * 0.012,
    }));
    return { scale, packets };
  });
  let px = null, py = null, lastMove = -1e9;
  ptsFig(el, {
    pointer(type, x, y, api) {
      if (type === 'out') { px = null; return; }
      px = x; py = y; lastMove = performance.now();
    },
    animate(api, time) {
      const { ctx, w, h } = api;
      const t = theme();
      const still = reducedMotion();
      const tm = still ? 0 : time / 1000;
      // idle pointer drifts along a slow Lissajous path
      let fx = px, fy = py;
      if (fx == null || performance.now() - lastMove > 4000) {
        fx = w * (0.55 + 0.3 * Math.sin(tm * 0.23));
        fy = h * (0.35 + 0.18 * Math.sin(tm * 0.31 + 1));
      }
      // traces stay above the title block so no text sits on a pattern
      const txt = el.parentElement.querySelector('.hero-text');
      const top = h * 0.05, bot = Math.max(h * 0.25, Math.min(h * 0.62, (txt ? txt.offsetTop : h) - 30));
      const step = Math.max(2, w / 600);
      for (let j = 0; j < ROWS; j++) {
        const r = rows[ROWS - 1 - j];
        const y0 = top + (j / (ROWS - 1)) * (bot - top);
        const rowNear = Math.exp(-Math.pow((y0 - fy) / (h * 0.09), 2));
        const pts = [];
        for (let x = 0; x <= w; x += step) {
          let v = 0;
          for (const p of r.packets) {
            const cx = (((p.x + p.v * tm) % 1) + 1) % 1 * w;
            v += p.a * morletRe((x - cx) / (r.scale * 2.2));
          }
          const near = Math.exp(-Math.pow((x - fx) / (w * 0.12), 2)) * rowNear;
          const amp = 3 + 22 * near;
          v += near * 1.4 * morletRe((x - fx) / (r.scale * 2.2));
          pts.push([x, y0 - v * amp, near]);
        }
        // the whole row in its band's hue: short scales (bottom) to long (top), as in Part 5's clocks
        const band = [t.r1, t.r2, t.r3, t.r4][Math.min(3, Math.floor((ROWS - 1 - j) / ROWS * 4))];
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.strokeStyle = alpha(band, 0.65 + 0.3 * rowNear);
        ctx.lineWidth = 0.6 + 0.5 * rowNear;
        ctx.stroke();
        // the stretch the pointer lifts fades into the wavelet's pink
        if (rowNear > 0.05) {
          const sd = w * 0.12, a = Math.min(1, 0.2 + rowNear);
          const g = ctx.createLinearGradient(fx - 2.2 * sd, 0, fx + 2.2 * sd, 0);
          g.addColorStop(0, alpha(t.heroHot, 0));
          g.addColorStop(0.35, alpha(t.heroHot, a));
          g.addColorStop(0.65, alpha(t.heroHot, a));
          g.addColorStop(1, alpha(t.heroHot, 0));
          ctx.beginPath();
          pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.strokeStyle = g;
          ctx.lineWidth = 0.7 + 0.9 * rowNear;
          ctx.stroke();
        }
      }
    },
  });
}

/* ------------------------------------------------------------- sine wave */
export function initWave(el) {
  const s = { amp: 0.7, period: 1, phase: 0 };
  bindRange('wave-amp', (v) => { s.amp = v; }, (v) => v.toFixed(2));
  const days = (v) => (v.toFixed(2) === '1.00' ? '1 day' : `${v.toFixed(2)} days`);
  bindRange('wave-period', (v) => { s.period = v; }, days);
  bindRange('wave-phase', (v) => { s.phase = v; }, (v) => `${Math.round(v * 360)}°`);

  ptsFig(el, {
    animate(api, time) {
      const { ctx, w, h, form } = api;
      const t = theme();
      const tm = reducedMotion() ? 0 : time / 1000;
      const R = Math.min(h * 0.38, w * 0.14);
      const cx = R + 24, cy = h / 2;
      const x0 = cx + R + 30, x1 = w - 16;
      const secs = 3; // days shown across the wave area (one day passes per second)
      const pxPerSec = (x1 - x0) / secs;
      const r = R * s.amp;
      const ang = TAU * (tm / s.period + s.phase);
      // circle
      ctx.strokeStyle = t.faint; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
      form.strokeOnly(t.signal, 1.5).circle([[cx, cy], [r, r]]);
      const dot = [cx + r * Math.cos(ang), cy - r * Math.sin(ang)];
      form.strokeOnly(alpha(t.signal, 0.5), 1).line([[cx, cy], dot]);
      // axis
      ctx.strokeStyle = t.rule;
      ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1, cy); ctx.stroke();
      // seconds ticks
      for (let k = 0; k <= secs; k++) {
        const xx = x0 + k * pxPerSec;
        ctx.fillStyle = t.muted; ctx.fillRect(xx, cy - 3, 1, 6);
        label(ctx, k === 0 ? 'now' : k === 1 ? '1 day ago' : `${k} days ago`, xx, cy + R + 18, { align: 'center' });
      }
      // wave: x maps to time in the past
      const pts = [];
      for (let xx = x0; xx <= x1; xx += 2) {
        const back = (xx - x0) / pxPerSec;
        const a = TAU * ((tm - back) / s.period + s.phase);
        pts.push([xx, cy - r * Math.sin(a)]);
      }
      form.strokeOnly(t.signal, 2.5).line(pts);
      ctx.setLineDash([3, 4]);
      form.strokeOnly(t.muted, 1).line([dot, [x0, dot[1]]]);
      ctx.setLineDash([]);
      form.fillOnly(t.wavelet).point(dot, 6, 'circle');
      form.fillOnly(t.wavelet).point([x0, dot[1]], 4, 'circle');
      // period bracket
      const pw = s.period * pxPerSec;
      if (x0 + pw < x1) {
        const by = cy - R - 14;
        ctx.strokeStyle = t.muted;
        ctx.beginPath(); ctx.moveTo(x0, by + 4); ctx.lineTo(x0, by); ctx.lineTo(x0 + pw, by); ctx.lineTo(x0 + pw, by + 4); ctx.stroke();
        label(ctx, `one period = ${days(s.period)}`, x0 + pw / 2, by - 6, { align: 'center' });
      }
      // amplitude marker
      ctx.strokeStyle = alpha(t.wavelet, 0.6);
      ctx.beginPath(); ctx.moveTo(x1 - 4, cy); ctx.lineTo(x1 - 4, cy - r); ctx.stroke();
      label(ctx, 'amplitude', x1 - 8, cy - r / 2, { align: 'right', base: 'middle' });
    },
  });
}

/* ---------------------------------------------------------- fourier sum */
function harmonic(target, k) {
  // returns {amp, kind: 'sin'|'cos', freq} for the k-th (1-based) term
  if (target === 'square') { const n = 2 * k - 1; return { amp: 4 / (Math.PI * n), freq: n, cos: false }; }
  if (target === 'saw') { return { amp: ((k % 2 ? 1 : -1) * 2) / (Math.PI * k), freq: k, cos: false }; }
  const d = 0.08; // pulse duty
  return { amp: (2 * Math.sin(Math.PI * k * d)) / (Math.PI * k), freq: k, cos: true };
}
function targetFn(target, x) {
  const u = ((x % TAU) + TAU) % TAU;
  if (target === 'square') return u < Math.PI ? 1 : -1;
  if (target === 'saw') return (u < Math.PI ? u : u - TAU) / Math.PI;
  const d = 0.08 * Math.PI;
  return u < d || u > TAU - d ? 1 : 0;
}
export function initSum(el) {
  const s = { n: 1, target: 'square' };
  const sel = document.getElementById('sum-target');
  bindRange('sum-n', (v) => { s.n = v; }, (v) => `${v}`);
  sel.addEventListener('change', () => { s.target = sel.value; });

  ptsFig(el, {
    animate(api, time) {
      const { ctx, w, h, form } = api;
      const t = theme();
      const drift = reducedMotion() ? 0 : time / 4000;
      const narrow = w < 560;
      const lw = narrow ? w : w * 0.36;
      const pad = 14;
      const isPulse = s.target === 'pulse';
      const lo = isPulse ? -0.35 : -1.35, hi = isPulse ? 1.25 : 1.35;
      const mean = isPulse ? 0.08 : 0;
      // left: component stack (shown on wide screens)
      const shown = Math.min(s.n, 8);
      if (!narrow) {
        const rowH = (h - pad * 2) / 8;
        for (let i = 0; i < shown; i++) {
          const hm = harmonic(s.target, i + 1);
          const y0 = pad + (i + 0.5) * rowH;
          const pts = [];
          for (let x = pad; x <= lw - pad; x += 2) {
            const ph = ((x - pad) / (lw - 2 * pad)) * TAU * 2 + drift * TAU;
            const v = hm.amp * (hm.cos ? Math.cos(hm.freq * ph) : Math.sin(hm.freq * ph));
            pts.push([x, y0 - v * rowH * 0.38]);
          }
          const recent = i === s.n - 1;
          form.strokeOnly(recent ? t.wavelet : alpha(t.signal, 0.7), recent ? 2 : 1.2).line(pts);
        }
        if (s.n > 8) label(ctx, `+ ${s.n - 8} more, too small to see`, pad, h - pad, { base: 'bottom' });
        ctx.fillStyle = t.rule;
        ctx.fillRect(lw, pad, 1, h - pad * 2);
        label(ctx, 'Σ', lw + 14, h / 2, { size: 22, base: 'middle', color: t.muted, font: 'sans' });
      }
      // right: sum vs target
      const x0 = narrow ? pad : lw + 36, x1 = w - pad;
      const yOf = (v) => pad + (h - 2 * pad) * (1 - (v - lo) / (hi - lo));
      ctx.strokeStyle = t.rule;
      ctx.beginPath(); ctx.moveTo(x0, yOf(0)); ctx.lineTo(x1, yOf(0)); ctx.stroke();
      const tgt = [], sum = [];
      for (let x = x0; x <= x1; x += 1.5) {
        const ph = ((x - x0) / (x1 - x0)) * TAU * 2 + drift * TAU;
        tgt.push([x, yOf(targetFn(s.target, ph))]);
        let v = mean;
        for (let k = 1; k <= s.n; k++) {
          const hm = harmonic(s.target, k);
          v += hm.amp * (hm.cos ? Math.cos(hm.freq * ph) : Math.sin(hm.freq * ph));
        }
        sum.push([x, yOf(v)]);
      }
      ctx.setLineDash([5, 5]);
      form.strokeOnly(t.muted, 1.2).line(tgt);
      ctx.setLineDash([]);
      form.strokeOnly(t.signal, 2.5).line(sum);
      label(ctx, `${s.n} wave${s.n > 1 ? 's' : ''}`, x1, pad + 4, { align: 'right', base: 'top' });
    },
  });
}

/* ----------------------------------------------------------- blind spot */
export function initBlind(canvas) {
  const A = blindA(), B = blindB();
  const sa = spectrum(A), sb = spectrum(B);
  canvasFig(canvas, ({ ctx, w, h }) => {
    const t = theme();
    ctx.clearRect(0, 0, w, h);
    const pad = 16;
    const narrow = w < 560;
    const lw = narrow ? w : w * 0.58;
    const rowsH = narrow ? h * 0.55 : h;
    const rowH = (rowsH - pad * 3) / 2;
    [[A, t.signal, 'A'], [B, t.ink, 'B']].forEach(([sig, col, name], k) => {
      const y0 = pad + k * (rowH + pad);
      ctx.strokeStyle = t.rule;
      ctx.beginPath(); ctx.moveTo(pad, y0 + rowH / 2); ctx.lineTo(lw - pad, y0 + rowH / 2); ctx.stroke();
      linePath(ctx, sig, pad + 18, y0 + 6, lw - pad * 2 - 18, rowH - 12, -1.1, 1.1);
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
      label(ctx, name, pad, y0 + rowH / 2, { base: 'middle', color: col, size: 14, weight: '600', font: 'sans' });
      label(ctx, k === 0 ? 'slow → fast' : 'fast → slow', pad + 18, y0 - 2);
    });
    // spectra (x = period on a log axis)
    const x0 = narrow ? pad + 4 : lw + 20, x1 = w - pad;
    const y0 = narrow ? rowsH + 10 : pad + 10, y1 = h - pad - 18;
    const pLo = 8, pHi = 150;
    const xOf = (p) => x0 + ((Math.log(p) - Math.log(pLo)) / (Math.log(pHi) - Math.log(pLo))) * (x1 - x0);
    const max = Math.max(...sa.mag);
    const draw = (sp, col, dash) => {
      ctx.beginPath();
      let first = true;
      for (let k = sp.mag.length - 1; k >= 0; k--) {
        const p = sp.periods[k];
        if (p < pLo || p > pHi) continue;
        const px = xOf(p), py = y1 - (sp.mag[k] / max) * (y1 - y0);
        first ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        first = false;
      }
      ctx.setLineDash(dash); ctx.strokeStyle = col; ctx.lineWidth = dash.length ? 2 : 3; ctx.stroke(); ctx.setLineDash([]);
    };
    ctx.strokeStyle = t.rule;
    ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); ctx.stroke();
    draw(sa, alpha(t.signal, 0.9), []);
    draw(sb, t.ink, [5, 5]);
    for (const p of [10, 20, 40, 60, 100]) label(ctx, `${p}`, xOf(p), y1 + 14, { align: 'center' });
    label(ctx, 'spectra of A and B', x0, y0 - 2);
    label(ctx, 'period →', x1, y1 - 6, { align: 'right' });
    label(ctx, 'identical', xOf(32), y0 + 26, { color: t.ink, font: 'sans', size: 13, weight: '600' });
  });
}
