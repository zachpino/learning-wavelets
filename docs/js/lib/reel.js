// The reel: wind a signal onto a circle like tape onto a spool. Used by
// "Wrap it" (Part 2), the echoes step, and the learner reel (Part 5).
import { theme, alpha, label, clamp, reducedMotion, bindRange, fixedLabels } from './plot.js';

const TAU = Math.PI * 2;

/**
 * Draw the reel at progress `amt` (0 flat … 1 fully wound) inside box.
 *   amt 0 → 0.25: zoom from the whole flat strip to the reel
 *   amt 0.25 → 1: wind, P ticks per turn; the reel turns and the free tape,
 *   always level, slides in from the right.
 * o.ts / o.vs: sample times and heights (0–1); o.span: length of the signal;
 * o.centres: optional numbered markers; o.turnLabel(q): label under turn q.
 */
export function drawReel(ctx, box, o) {
  const t = theme();
  const { x: bx, y: by, w, h } = box;
  const { amt, P, ts, vs, span, centres = [], turnLabel = (q) => `turn ${q + 1}` } = o;
  const pad = 24;
  const R0 = o.R0 ?? Math.min(h * 0.24, w * 0.2), A = o.A ?? Math.min(h * 0.12, 46);
  const cx = bx + w / 2, cy = by + h / 2 + 10;
  const sp = (TAU * R0) / P;                       // tape length per tick at full zoom
  const k0 = Math.min(1, (w - 2 * pad) / (span * sp)); // zoom that fits the whole strip
  const zoomP = clamp(amt / 0.25, 0, 1), z = zoomP * zoomP * (3 - 2 * zoomP);
  const k = k0 * Math.pow(1 / k0, z);
  const yFlat = by + h * 0.58;
  const ox = bx + pad + (cx - bx - pad) * z, oy = yFlat + k0 * R0 + (cy - yFlat - k0 * R0) * z;
  const T = span * clamp((amt - 0.25) / 0.75, 0, 1);
  const r = k * R0, step = k * sp, top = -Math.PI / 2;
  const at = (tt) => {
    if (tt <= T) {
      const an = top + (TAU * (tt - T)) / P;
      const c = Math.cos(an), sn = Math.sin(an);
      return [ox + r * c, oy + r * sn, c, sn];
    }
    return [ox + (tt - T) * step, oy - r, 0, -1];
  };
  ctx.save();
  ctx.beginPath(); ctx.rect(bx, by, w, h); ctx.clip();
  // the reel
  ctx.strokeStyle = t.faint; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(ox, oy, r, 0, TAU); ctx.stroke();
  ctx.fillStyle = t.faint; ctx.beginPath(); ctx.arc(ox, oy, 2.5, 0, TAU); ctx.fill();
  // turn labels on the flat strip, fading as we zoom in
  const fade = 1 - z;
  if (fade > 0.02) {
    const turns = Math.ceil(span / P);
    for (let q = 0; q <= turns; q++) {
      const txt = q < turns ? turnLabel(q) : null;
      const [x, y] = at(q * P);
      if (txt == null && q < turns) continue;
      ctx.fillStyle = alpha(t.muted, 0.5 * fade);
      ctx.fillRect(x, y - A - 30, 1, A + 44);
      if (txt) label(ctx, txt, x + (P * step) / 2, y + 18, { align: 'center', color: alpha(t.muted, fade) });
    }
  }
  // the tape's baseline and the signal
  const stride = Math.max(1, Math.floor(ts.length / 6000));
  ctx.strokeStyle = t.faint; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < ts.length; i += stride) { const [x, y] = at(ts[i]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < ts.length; i += o.lineStride || 1) {
    const [x, y, nx, ny] = at(ts[i]);
    const px = x + A * vs[i] * nx, py = y + A * vs[i] * ny;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.strokeStyle = o.color || t.signal; ctx.lineWidth = o.lineWidth || 2.5; ctx.stroke();
  // numbered markers; ones that land together sit side by side
  const pos = centres.map((c) => at(c));
  centres.forEach((c, i) => {
    const [x, y, nx, ny] = pos[i];
    let off = 0;
    if (c <= T) {
      const group = centres.map((c2, j) => (c2 <= T && Math.hypot(pos[j][2] - nx, pos[j][3] - ny) < 0.28 ? j : -1)).filter((j) => j >= 0);
      off = ((group.length - 1) / 2 - group.indexOf(i)) * 18;
    }
    const mx = x + (A + 14) * nx - off * ny, my = y + (A + 14) * ny + off * nx;
    ctx.fillStyle = t.wavelet;
    ctx.beginPath(); ctx.arc(mx, my, 8, 0, TAU); ctx.fill();
    label(ctx, String(i + 1), mx, my + 0.5, { align: 'center', base: 'middle', color: '#fff', size: 10, font: 'sans', weight: '600' });
  });
  ctx.restore();
  return { cx, cy, R0, A, T, at };
}

/**
 * A play button + slider pair driving `amt` from 0 to 1. The button runs its own
 * timer, so it works even if the drawing loop is paused. Click while moving = pause.
 */
export function wrapControls(btnId, sliderId, { duration = 5000, words = ['Wrap', 'Unwrap'] } = {}) {
  const s = { amt: 0, anim: null, onChange: null, wake: null };
  const slider = bindRange(sliderId, (v) => { s.amt = v; s.wake && s.wake(); s.onChange && s.onChange(); }, (v) => (v < 0.02 ? 'flat' : v > 0.98 ? 'wrapped' : `${Math.round(v * 100)}%`));
  const btn = document.getElementById(btnId);
  fixedLabels(btn, ['❚❚ Pause', '▶ Continue', `▶ ${words[0]}`, '↺ Continue', `↺ ${words[1]}`]);
  let target = 0;
  const next = () => (s.amt >= 0.99 ? 0 : s.amt <= 0.01 ? 1 : target);
  const labelBtn = () => {
    const n = next();
    btn.textContent = s.anim ? '❚❚ Pause' : n === 1 ? (s.amt > 0.01 ? '▶ Continue' : `▶ ${words[0]}`) : (s.amt < 0.99 ? '↺ Continue' : `↺ ${words[1]}`);
  };
  const setAmt = (v) => { slider.value = v; slider.dispatchEvent(new Event('input')); };
  s.run = (to, from = s.amt) => {
    target = to;
    s.wake && s.wake();
    if (reducedMotion()) { s.anim = null; setAmt(to); labelBtn(); return; }
    setAmt(from);
    const dur = duration * Math.abs(to - from), t0 = performance.now();
    const anim = {};
    s.anim = anim;
    const step = (now) => {
      if (s.anim !== anim) return;
      const q = dur ? Math.min(1, (now - t0) / dur) : 1;
      setAmt(from + (to - from) * q);
      if (q < 1) requestAnimationFrame(step); else { s.anim = null; labelBtn(); }
    };
    requestAnimationFrame(step);
    labelBtn();
  };
  btn.addEventListener('click', () => {
    if (s.anim) { s.anim = null; labelBtn(); return; }
    s.run(next());
  });
  slider.addEventListener('pointerdown', () => { s.anim = null; labelBtn(); });
  slider.addEventListener('input', () => { if (!s.anim) { target = s.amt < 0.5 ? 1 : 0; labelBtn(); } });
  labelBtn();
  return s;
}
