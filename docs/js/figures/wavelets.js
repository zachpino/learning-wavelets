// Part 2: the Morlet wavelet, slide-and-compare, building and reading a scalogram.
import {
  ptsFig, canvasFig, theme, alpha, reducedMotion, bindRange, linePath, label, clamp, fixedLabels, smoothPath,
  drawScalogram, periodAxis, periodY, yPeriod, drawCOI, scrollyMargin,
} from '../lib/plot.js';
import { morletRe, morletIm, morletEnv, cwt, logSpaced, normalise, W0 } from '../lib/cwt.js';
import { blindA, blindB, readSignal, readExtra, READ_N, ISLAND, SPIKE_AT, HOLE, checkSignal, CHECK_GAP, CHECK_SLOW } from '../lib/signals.js';

const TAU = Math.PI * 2;
const PI_M14 = Math.pow(Math.PI, -0.25);
// time-domain scale for a Morlet whose oscillation period is P samples
const scaleFor = (P) => (P * W0) / TAU;

/* ---------------------------------------------------------- the wavelet */
export function initWavelet(el) {
  const s = { scale: 1, shift: 0.5 };
  bindRange('wl-scale', (v) => { s.scale = v; }, (v) => `${v.toFixed(2)}×`);
  bindRange('wl-shift', (v) => { s.shift = v; }, (v) => `${Math.round(v * 100)}%`);
  ptsFig(el, {
    animate(api) {
      const { ctx, w, h, form } = api;
      const t = theme();
      const pad = 16, cy = h / 2, A = h * 0.36;
      const sc = s.scale * Math.min(w, 700) * 0.045; // px per unit of dimensionless time
      const cx = pad + s.shift * (w - 2 * pad);
      ctx.strokeStyle = t.rule;
      ctx.beginPath(); ctx.moveTo(pad, cy); ctx.lineTo(w - pad, cy); ctx.stroke();
      const sine = [], wav = [], envU = [], envL = [];
      for (let x = pad; x <= w - pad; x += 1.5) {
        const u = (x - cx) / sc;
        // anchored to the left edge, not the wavelet, so sliding doesn't move it
        sine.push([x, cy - A * 0.55 * Math.cos((W0 * (x - pad)) / sc)]);
        wav.push([x, cy - (A / PI_M14) * morletRe(u)]);
        envU.push([x, cy - (A / PI_M14) * morletEnv(u)]);
        envL.push([x, cy + (A / PI_M14) * morletEnv(u)]);
      }
      form.strokeOnly(alpha(t.muted, 0.35), 1).line(sine);
      ctx.setLineDash([4, 4]);
      form.strokeOnly(alpha(t.wavelet, 0.6), 1).line(envU);
      form.strokeOnly(alpha(t.wavelet, 0.6), 1).line(envL);
      ctx.setLineDash([]);
      form.strokeOnly(t.wavelet, 2.5).line(wav);
      // width bracket: ±2σ
      const half = 2 * sc;
      ctx.strokeStyle = t.muted;
      const by = h - 22;
      ctx.beginPath(); ctx.moveTo(cx - half, by - 4); ctx.lineTo(cx - half, by); ctx.lineTo(cx + half, by); ctx.lineTo(cx + half, by - 4); ctx.stroke();
      label(ctx, 'nonzero here', cx, by + 14, { align: 'center' });
      label(ctx, 'endless sine (Fourier)', w - pad, pad + 6, { align: 'right', base: 'top' });
      label(ctx, 'wavelet', pad, pad + 6, { base: 'top', color: t.wavelet });
    },
  });
}

/* ---------------------------------------------------- slide and compare */
export function initSlide(el) {
  const x = blindA();
  const N = x.length;
  const NORM = PI_M14 * Math.sqrt(TAU) / 2; // response of a unit sine at its matching period
  const s = { P: 60, pos: 0.1, playing: !reducedMotion() };
  let resp = null;
  const compute = () => {
    const sc = scaleFor(s.P);
    const R = Math.ceil(sc * 4);
    const re = new Float32Array(N), im = new Float32Array(N), mag = new Float32Array(N);
    for (let b = 0; b < N; b++) {
      let a = 0, c = 0;
      for (let tt = Math.max(0, b - R); tt <= Math.min(N - 1, b + R); tt++) {
        const u = (tt - b) / sc;
        a += x[tt] * morletRe(u); c += x[tt] * morletIm(u);
      }
      re[b] = a / sc / NORM; im[b] = c / sc / NORM; mag[b] = Math.hypot(re[b], im[b]);
    }
    resp = { re, mag, sc, R };
  };
  const posSlider = bindRange('slide-pos', (v) => { s.pos = v; }, (v) => `${Math.round(v * N)}`);
  bindRange('slide-scale', (v) => { s.P = v; compute(); }, (v) => `${v} ticks`);
  const btn = document.getElementById('slide-play');
  fixedLabels(btn, ['❚❚ Pause', '▶ Play']);
  const setPlaying = (on) => { s.playing = on; btn.setAttribute('aria-pressed', on); btn.textContent = on ? '❚❚ Pause' : '▶ Play'; };
  setPlaying(s.playing);
  btn.addEventListener('click', () => setPlaying(!s.playing));
  posSlider.addEventListener('pointerdown', () => setPlaying(false));
  posSlider.addEventListener('keydown', () => setPlaying(false));

  ptsFig(el, {
    pointer(type, px, py, api) {
      if (type === 'down' || type === 'drag') {
        setPlaying(false);
        s.pos = clamp((px - 16) / (api.w - 32), 0, 1);
        posSlider.value = s.pos; posSlider.dispatchEvent(new Event('input'));
      }
    },
    animate(api, time, dt) {
      const { ctx, w, h, form } = api;
      const t = theme();
      if (s.playing) {
        s.pos += dt / 9000;
        if (s.pos > 1) s.pos = 0;
        posSlider.value = s.pos; posSlider.dispatchEvent(new Event('input'));
      }
      const pad = 16, x0 = pad, x1 = w - pad;
      const gap = 18;
      const rH = (h - pad * 2 - gap * 2) / 3;
      const rows = [pad, pad + rH + gap, pad + 2 * (rH + gap)];
      const X = (i) => x0 + (i / (N - 1)) * (x1 - x0);
      const b = Math.round(s.pos * (N - 1));
      const { sc, R } = resp;

      // row 1: signal + wavelet
      let y0 = rows[0];
      linePath(ctx, x, x0, y0, x1 - x0, rH, -1.3, 1.3);
      ctx.strokeStyle = alpha(t.signal, 0.9); ctx.lineWidth = 1.4; ctx.stroke();
      const wv = [];
      // drawn across the full width: the wavelet never ends, it just flattens to ~0
      for (let i = 0; i < N; i++) wv.push([X(i), y0 + rH / 2 - (morletRe((i - b) / sc) / PI_M14) * rH * 0.45]);
      form.strokeOnly(t.wavelet, 2.2).line(wv);
      label(ctx, 'signal A  ×  wavelet', x0, y0 + 2, { base: 'top' });

      // row 2: product
      y0 = rows[1];
      const mid = y0 + rH / 2;
      ctx.strokeStyle = t.rule;
      ctx.beginPath(); ctx.moveTo(x0, mid); ctx.lineTo(x1, mid); ctx.stroke();
      let total = 0;
      for (let i = Math.max(0, b - R); i < Math.min(N - 1, b + R); i++) {
        const p = x[i] * (morletRe((i - b) / sc) / PI_M14);
        total += p;
        ctx.fillStyle = p >= 0 ? t.agree : t.disagree;
        const yy = mid - p * rH * 0.45;
        ctx.fillRect(X(i), Math.min(mid, yy), Math.max(1, X(i + 1) - X(i)), Math.abs(yy - mid));
      }
      // same labels as the agree/disagree strip in Part 2 (winding.js drawMatch)
      const lo = { size: 11, font: 'sans', weight: '600' };
      label(ctx, 'agree ▲', x0, y0 + 2, { ...lo, base: 'top', color: t.agree });
      label(ctx, 'disagree ▼', x0, y0 + rH - 2, { ...lo, base: 'bottom', color: t.disagree });

      // row 3: response so far
      y0 = rows[2];
      const rm = y0 + rH / 2;
      ctx.strokeStyle = t.rule;
      ctx.beginPath(); ctx.moveTo(x0, rm); ctx.lineTo(x1, rm); ctx.stroke();
      linePath(ctx, resp.re, x0, y0, x1 - x0, rH, -1.15, 1.15, 0, b + 1);
      ctx.strokeStyle = alpha(t.product, 0.55); ctx.lineWidth = 1; ctx.stroke();
      linePath(ctx, resp.mag, x0, y0, x1 - x0, rH, -1.15, 1.15, 0, b + 1);
      ctx.strokeStyle = t.product; ctx.lineWidth = 3; ctx.stroke();
      form.fillOnly(t.product).point([X(b), rm - (resp.mag[b] / 1.15) * rH / 2], 5, 'circle');
      label(ctx, 'match score', x0, y0 + 2, { base: 'top' });
      // position line
      ctx.strokeStyle = alpha(t.wavelet, 0.4); ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(X(b), pad); ctx.lineTo(X(b), h - pad); ctx.stroke(); ctx.setLineDash([]);
      label(ctx, `total ${total >= 0 ? '+' : '−'}${Math.abs(total / sc / NORM * PI_M14).toFixed(2)}`, x1, rows[1] + 2, { align: 'right', base: 'top', color: total >= 0 ? t.pos : t.neg });
    },
  });
  compute();
}

/* ------------------------------------------------------ build scalogram */
const ABS_TICKS = [[10, '10'], [20, '20'], [40, '40'], [60, '60'], [100, '100'], [200, '200']];

export function initStack(canvas) {
  const periods = logSpaced(8, 240, 64);
  const sigs = { A: blindA(), B: blindB() };
  const res = { A: cwt(sigs.A, { periods }), B: cwt(sigs.B, { periods }) };
  const nA = normalise(res.A.power);
  const norms = { A: nA, B: normalise(res.B.power, { ref: nA.max }) };
  const s = { sig: 'A', rows: 0, hover: null, building: false };
  let fig = null;
  const rowsSlider = bindRange('stack-rows', (v) => { s.rows = v; fig && fig.redraw(); }, (v) => `${v} / 64`);
  const btn = document.getElementById('stack-play');
  btn.addEventListener('click', () => {
    if (reducedMotion()) { rowsSlider.value = 64; rowsSlider.dispatchEvent(new Event('input')); return; }
    s.building = true;
    const t0 = performance.now();
    const tick = (now) => {
      const r = Math.min(64, Math.floor(((now - t0) / 3500) * 64));
      rowsSlider.value = r; rowsSlider.dispatchEvent(new Event('input'));
      if (r < 64) requestAnimationFrame(tick); else s.building = false;
    };
    requestAnimationFrame(tick);
  });
  document.querySelectorAll('#fig-stack .seg-btn').forEach((b) => b.addEventListener('click', () => {
    s.sig = b.dataset.sig;
    document.querySelectorAll('#fig-stack .seg-btn').forEach((o) => o.setAttribute('aria-checked', o === b));
    if (s.rows === 0) { rowsSlider.value = 64; rowsSlider.dispatchEvent(new Event('input')); }
    fig.redraw();
  }));

  let layout = null;
  fig = canvasFig(canvas, ({ ctx, w, h }) => {
    const t = theme();
    ctx.clearRect(0, 0, w, h);
    const left = 54, right = 14, top = 14;
    const sigH = Math.min(80, h * 0.2);
    const gy = top + sigH + 22;
    const gh = h - gy - 30;
    const gw = w - left - right;
    layout = { left, gy, gw, gh, top, sigH };
    const sig = sigs[s.sig];
    const N = sig.length;
    // signal
    linePath(ctx, sig, left, top, gw, sigH, -1.3, 1.3);
    ctx.strokeStyle = s.sig === 'A' ? t.signal : t.ink; ctx.lineWidth = 1.3; ctx.stroke();
    label(ctx, `signal ${s.sig}`, left - 8, top + sigH / 2, { align: 'right', base: 'middle' });
    // scalogram frame
    ctx.fillStyle = t.paper; ctx.fillRect(left, gy, gw, gh);
    drawScalogram(ctx, norms[s.sig], left, gy, gw, gh, { rows: s.rows });
    // building edge
    if (s.rows > 0 && s.rows < 64) {
      const py = periodY(periods[s.rows - 1], periods, gy, gh);
      ctx.strokeStyle = t.wavelet; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(left, py); ctx.lineTo(left + gw, py); ctx.stroke();
    }
    if (s.rows === 0) label(ctx, 'press Build to stack the rows', left + gw / 2, gy + gh / 2, { align: 'center', base: 'middle', size: 13, font: 'sans' });
    ctx.strokeStyle = t.rule; ctx.strokeRect(left + 0.5, gy + 0.5, gw - 1, gh - 1);
    periodAxis(ctx, periods, left, gy, gh, ABS_TICKS);
    label(ctx, 'period', 6, gy - 8);
    label(ctx, 'time →', left + gw, gy + gh + 18, { align: 'right' });
    label(ctx, 'fast', left - 8, gy + gh + 18, { align: 'right' });
    // hover: show the wavelet that made this pixel
    if (s.hover) {
      const { ti, P } = s.hover;
      const X = (i) => left + (i / (N - 1)) * gw;
      const sc = scaleFor(P);
      ctx.beginPath();
      smoothPath(ctx, Array.from({ length: N }, (_, i) => [X(i), top + sigH / 2 - (morletRe((i - ti) / sc) / PI_M14) * sigH * 0.45]));
      ctx.strokeStyle = t.ink; ctx.lineWidth = 2; ctx.stroke();
      const py = periodY(P, periods, gy, gh);
      ctx.strokeStyle = t.ink; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(X(ti), py, 6, 0, TAU); ctx.stroke();
      const j = clamp(Math.round((Math.log(P / periods[0]) / Math.log(periods[63] / periods[0])) * 63), 0, 63);
      const v = norms[s.sig][j][Math.round(ti)];
      label(ctx, `t=${Math.round(ti)}  period≈${P.toFixed(0)}  match ${v.toFixed(2)}`, left + gw - 6, gy + 6, { align: 'right', base: 'top', color: t.ink });
    }
  });
  const setHover = (px, py) => {
    if (!layout) return;
    const { left, gy, gw, gh } = layout;
    if (px < left || px > left + gw || py < gy || py > gy + gh) { s.hover = null; fig.redraw(); return; }
    s.hover = { ti: ((px - left) / gw) * (sigs.A.length - 1), P: yPeriod(py, periods, gy, gh) };
    fig.redraw();
  };
  canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); setHover(e.clientX - r.left, e.clientY - r.top); });
  canvas.addEventListener('pointerleave', () => { s.hover = null; fig.redraw(); });
  canvas.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    if (s.rows === 0) { rowsSlider.value = 64; rowsSlider.dispatchEvent(new Event('input')); }
    const hv = s.hover || { ti: 200, P: 60 };
    if (e.key === 'ArrowLeft') hv.ti = Math.max(0, hv.ti - 20);
    if (e.key === 'ArrowRight') hv.ti = Math.min(799, hv.ti + 20);
    if (e.key === 'ArrowUp') hv.P = Math.min(240, hv.P * 1.12);
    if (e.key === 'ArrowDown') hv.P = Math.max(8, hv.P / 1.12);
    s.hover = hv;
    fig.redraw();
  });
}

/* ------------------------------------------------- reading a scalogram */
export function initRead(canvas, stepsEl) {
  const periods = logSpaced(6, 400, 72);
  const cache = new Map();
  let ref = null;
  const get = (k) => {
    if (!cache.has(k)) {
      const sig = readSignal(k);
      const r = cwt(sig, { periods });
      if (ref == null) ref = normalise(r.power).max * 1.15;
      cache.set(k, { sig, extra: readExtra(k), r, norm: normalise(r.power, { ref }) });
    }
    return cache.get(k);
  };
  get(0);
  let step = 0;
  const desc = document.getElementById('read-desc');
  const texts = [...stepsEl.querySelectorAll('.step h4')].map((e) => e.textContent);

  // Step changes morph: the signal blends from the old step's wave to the new
  // one and the scalogram cross-fades, over about 0.8 s.
  let from = 0, t0 = 0;
  const ease = (u) => u * u * (3 - 2 * u);
  const range = (k) => (k >= 3 ? [-3.2, 7.6] : [-3.2, 3.2]); // room for the spike only once it's there
  const zeros = new Float32Array(READ_N);

  const fig = canvasFig(canvas, ({ ctx, w, h }) => {
    const t = theme();
    ctx.clearRect(0, 0, w, h);
    const u = reducedMotion() ? 1 : clamp((performance.now() - t0) / 800, 0, 1);
    const e = ease(u);
    if (u < 1) requestAnimationFrame(() => fig.redraw());
    const A = get(Math.min(from, 4)), B = get(Math.min(step, 4));
    const xA = from <= 4 ? A.extra : null, xB = step <= 4 ? B.extra : null;
    const left = 64, right = 44, top = 12;
    const sigH = Math.min(90, h * 0.18);
    const gy = top + sigH + 16, gh = h - gy - 26, gw = w - left - right;
    const N = READ_N;
    const X = (i) => left + (i / (N - 1)) * gw;
    const Y = (p) => periodY(p, periods, gy, gh);
    const [loA, hiA] = range(from), [loB, hiB] = range(step);
    const lo = loA + (loB - loA) * e, hi = hiA + (hiB - hiA) * e;
    const mix = (a, b) => { const o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = a[i] + (b[i] - a[i]) * e; return o; };

    // signal strip
    ctx.save();
    ctx.beginPath(); ctx.rect(left, top - 4, gw, sigH + 8); ctx.clip();
    const highlight = xB || (xA && e < 1);
    linePath(ctx, mix(A.sig, B.sig), left, top, gw, sigH, lo, hi);
    ctx.strokeStyle = highlight ? alpha(t.signal, 0.35) : t.signal; ctx.lineWidth = 1; ctx.stroke();
    if (highlight) {
      // the step's new ingredient on its own: grows in from flat
      linePath(ctx, xA && xB && xA !== xB ? xB.map((v) => v * e) : mix(xA || zeros, xB || zeros), left, top, gw, sigH, lo, hi);
      ctx.strokeStyle = t.wavelet; ctx.lineWidth = 2; ctx.stroke();
    }
    if (step === 4) {
      ctx.fillStyle = alpha(t.wavelet, 0.18 * e);
      ctx.fillRect(X(HOLE[0]), top - 4, X(HOLE[1]) - X(HOLE[0]), sigH + 8);
    }
    ctx.restore();

    // scalogram, cross-fading between steps
    drawScalogram(ctx, A.norm, left, gy, gw, gh);
    if (B !== A) { ctx.save(); ctx.globalAlpha = e; drawScalogram(ctx, B.norm, left, gy, gw, gh); ctx.restore(); }
    if (step >= 5) { ctx.save(); ctx.globalAlpha = from >= 5 ? 1 : e; drawCOI(ctx, B.r.coi, periods, left, gy, gw, gh); ctx.restore(); }
    ctx.strokeStyle = t.rule; ctx.lineWidth = 1; ctx.strokeRect(left + 0.5, gy + 0.5, gw - 1, gh - 1);
    // period labels on the right, so the left margin can show "before the data"
    ctx.save();
    ctx.font = `11px ${t.mono}`; ctx.fillStyle = t.muted; ctx.textBaseline = 'middle';
    for (const p of [10, 25, 55, 110, 180, 350]) { ctx.fillRect(left + gw + 1, Y(p), 4, 1); ctx.fillText(String(p), left + gw + 8, Y(p)); }
    ctx.restore();
    label(ctx, 'period', w - 4, gy - 6, { align: 'right' });
    label(ctx, 'time →', left + gw, gy + gh + 16, { align: 'right' });

    // annotations, fading in with the new step
    ctx.save();
    ctx.globalAlpha = from === step ? 1 : e;
    ctx.strokeStyle = t.ink; ctx.fillStyle = t.ink; ctx.lineWidth = 1.5;
    const note = (text, x, y, align = 'left') => {
      ctx.font = `600 12px ${t.sans}`;
      const tw = ctx.measureText(text).width;
      const bx = clamp(align === 'left' ? x : x - tw - 12, left + 2, left + gw - tw - 14);
      ctx.fillStyle = alpha(t.paper, 0.92);
      ctx.fillRect(bx, y - 10, tw + 12, 20);
      ctx.fillStyle = t.ink; ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + 6, y);
    };
    if (step === 0) { ctx.strokeRect(X(10), Y(31), X(1010) - X(10), Y(20) - Y(31)); note('steady 25-tick band', X(40), Y(48)); }
    if (step === 1) {
      const cx = X((ISLAND[0] + ISLAND[1]) / 2), rx = (X(ISLAND[1]) - X(ISLAND[0])) / 2 + 14;
      ctx.beginPath(); ctx.ellipse(cx, Y(10), rx, Math.abs(Y(7) - Y(14)) / 2, 0, 0, TAU); ctx.stroke();
      note(`patch: starts ~${ISLAND[0]}, ends ~${ISLAND[1]}`, cx + rx + 6, Y(10));
    }
    if (step === 2) {
      ctx.beginPath(); ctx.moveTo(X(130), Y(220)); ctx.lineTo(X(900), Y(48)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(900), Y(48)); ctx.lineTo(X(880), Y(62)); ctx.moveTo(X(900), Y(48)); ctx.lineTo(X(872), Y(50)); ctx.stroke();
      note('rhythm speeding up', X(560), Y(220));
    }
    if (step === 3) {
      const ax = X(SPIKE_AT) + 8;
      ctx.beginPath(); ctx.moveTo(ax + 32, Y(300)); ctx.lineTo(ax, Y(300)); ctx.moveTo(ax + 8, Y(290)); ctx.lineTo(ax, Y(300)); ctx.lineTo(ax + 8, Y(310)); ctx.stroke();
      note('spike → vertical streak', ax + 36, Y(300));
    }
    if (step === 4) { ctx.strokeRect(X(HOLE[0]), gy + 2, X(HOLE[1]) - X(HOLE[0]), gh - 4); note('inactivity → gap', X(HOLE[0]) - 4, Y(8), 'right'); }
    if (step === 5) {
      // Two wavelets, each drawn at the height of its own period, both centred
      // just after the start. The slow one is long and runs off the edge.
      ctx.fillStyle = alpha(t.ink, 0.1); ctx.fillRect(0, gy, left, gh);
      label(ctx, 'no data', left / 2, gy + 12, { align: 'center', base: 'top', size: 10, font: 'sans', weight: '600' });
      label(ctx, 'before', left / 2, gy + 26, { align: 'center', base: 'top', size: 10, font: 'sans' });
      label(ctx, 'the start', left / 2, gy + 38, { align: 'center', base: 'top', size: 10, font: 'sans' });
      const C = 120;
      const wave = (P, col) => {
        const sc = scaleFor(P), y0 = Y(P), amp = Math.min(22, gh * 0.07);
        const pts = [];
        for (let i = Math.floor(C - 2.6 * sc); i <= C + 2.6 * sc; i++) {
          const x = X(i);
          if (x < 0) continue;
          pts.push([x, y0 - (morletRe((i - C) / sc) / PI_M14) * amp, i < 0]);
        }
        for (const [outside, dash, width, c] of [[false, [], 5, alpha(t.paper, 0.85)], [false, [], 2.2, col], [true, [4, 3], 2.2, col]]) {
          ctx.beginPath();
          let seg = [];
          const flush = () => { if (seg.length) smoothPath(ctx, seg); seg = []; };
          for (const [x, y, off] of pts) {
            if (off !== outside) { flush(); continue; }
            seg.push([x, y]);
          }
          flush();
          ctx.setLineDash(dash); ctx.strokeStyle = c; ctx.lineWidth = width; ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(C), y0, 4.5, 0, TAU); ctx.fill();
      };
      wave(110, t.ink);
      wave(25, t.wavelet);
      note('long wavelet: half lies before the start, so this value is unreliable', X(C) + 12, Y(110) - 30);
      note('short wavelet lies within the data: this value is reliable', X(C) + 12, Y(25) - 26);
      note('shaded: the cone of influence', X(420), Y(330));
    }
    ctx.restore();
    desc.textContent = texts[step] || '';
  });

  const steps = [...stepsEl.querySelectorAll('.step')];
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const next = +e.target.dataset.step;
      if (next !== step) { from = step; step = next; t0 = performance.now(); }
      steps.forEach((s) => s.classList.toggle('is-active', s === e.target));
      fig.redraw();
    }
  }, { rootMargin: scrollyMargin() });
  steps.forEach((s) => io.observe(s));
  steps[0].classList.add('is-active');
}

/* ------------------------------------------- exercise: unlabelled scalogram */
const CHECK_FEATURES = {
  band: { name: 'Horizontal band', present: true, why: 'steady rhythms with periods of 10 and 120 ticks run through the whole signal, apart from the gap.' },
  patch: { name: 'Localised patch', present: false, why: 'no rhythm begins and ends at a fixed period.' },
  slope: { name: 'Sloping band', present: true, why: `from about t = ${CHECK_SLOW[0]} a rhythm slows from 20 to 60 ticks, so its band slopes upward, towards longer periods.` },
  streak: { name: 'Vertical streak', present: false, why: `there is no single spike; the vertical edges at t = ${CHECK_GAP[0]} and ${CHECK_GAP[1]} belong to the gap.` },
  gap: { name: 'Gap', present: true, why: `the signal is inactive from t = ${CHECK_GAP[0]} to ${CHECK_GAP[1]}, and every row weakens there.` },
};

export function initCheck(canvas) {
  const periods = logSpaced(6, 400, 72);
  const sig = checkSignal();
  const r = cwt(sig, { periods });
  const norm = normalise(r.power);
  const chosen = new Set();
  let checked = false;
  const btns = [...document.querySelectorAll('#fig-check [data-feature]')];
  const go = document.getElementById('check-go');
  const out = document.getElementById('check-result');

  const fig = canvasFig(canvas, ({ ctx, w, h }) => {
    const t = theme();
    ctx.clearRect(0, 0, w, h);
    const left = 14, right = 44, top = 12;
    const sigH = Math.min(80, h * 0.18);
    const gy = top + sigH + 16, gh = h - gy - 26, gw = w - left - right;
    const N = READ_N;
    const X = (i) => left + (i / (N - 1)) * gw;
    const Y = (p) => periodY(p, periods, gy, gh);
    linePath(ctx, sig, left, top, gw, sigH, -2.4, 2.4);
    ctx.strokeStyle = t.signal; ctx.lineWidth = 1; ctx.stroke();
    drawScalogram(ctx, norm, left, gy, gw, gh);
    drawCOI(ctx, r.coi, periods, left, gy, gw, gh);
    ctx.strokeStyle = t.rule; ctx.lineWidth = 1; ctx.strokeRect(left + 0.5, gy + 0.5, gw - 1, gh - 1);
    ctx.save();
    ctx.font = `11px ${t.mono}`; ctx.fillStyle = t.muted; ctx.textBaseline = 'middle';
    for (const p of [10, 20, 40, 60, 120, 250]) { ctx.fillRect(left + gw + 1, Y(p), 4, 1); ctx.fillText(String(p), left + gw + 8, Y(p)); }
    ctx.restore();
    label(ctx, 'period', w - 4, gy - 6, { align: 'right' });
    label(ctx, 'time →', left + gw, gy + gh + 16, { align: 'right' });
    if (!checked) return;
    // the answer, drawn on the scalogram once the selection has been checked
    const note = (text, x, y) => {
      ctx.font = `600 12px ${t.sans}`;
      const tw = ctx.measureText(text).width;
      const bx = clamp(x, left + 2, left + gw - tw - 14);
      ctx.fillStyle = alpha(t.paper, 0.92); ctx.fillRect(bx, y - 10, tw + 12, 20);
      ctx.fillStyle = t.ink; ctx.textBaseline = 'middle'; ctx.fillText(text, bx + 6, y);
    };
    ctx.strokeStyle = t.ink; ctx.fillStyle = t.ink; ctx.lineWidth = 1.5;
    for (const [p0, p1] of [[160, 90], [12.5, 8]]) {
      ctx.strokeRect(X(4), Y(p0), X(CHECK_GAP[0]) - X(4) - 4, Y(p1) - Y(p0));
      ctx.strokeRect(X(CHECK_GAP[1]) + 4, Y(p0), X(1018) - X(CHECK_GAP[1]) - 4, Y(p1) - Y(p0));
    }
    note('steady 120-tick band', X(20), Y(200));
    note('steady 10-tick band', X(20), Y(16));
    ctx.strokeRect(X(CHECK_GAP[0]), gy + 2, X(CHECK_GAP[1]) - X(CHECK_GAP[0]), gh - 4);
    note('inactivity → gap', X(CHECK_GAP[0]) + 4, Y(40));
    const ax0 = X(CHECK_SLOW[0] + 50), ay0 = Y(20), ax1 = X(CHECK_SLOW[1] - 30), ay1 = Y(58);
    ctx.beginPath(); ctx.moveTo(ax0, ay0); ctx.lineTo(ax1, ay1); ctx.stroke();
    const ang = Math.atan2(ay1 - ay0, ax1 - ax0);
    ctx.beginPath();
    ctx.moveTo(ax1, ay1); ctx.lineTo(ax1 - 12 * Math.cos(ang - 0.4), ay1 - 12 * Math.sin(ang - 0.4));
    ctx.moveTo(ax1, ay1); ctx.lineTo(ax1 - 12 * Math.cos(ang + 0.4), ay1 - 12 * Math.sin(ang + 0.4));
    ctx.stroke();
    note('rhythm slowing down', X(640), Y(24));
  });

  const reset = () => {
    if (!checked) return;
    checked = false; out.hidden = true; out.replaceChildren(); fig.redraw();
  };
  btns.forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.feature;
    if (chosen.has(k)) chosen.delete(k); else chosen.add(k);
    b.setAttribute('aria-pressed', chosen.has(k));
    reset();
  }));
  go.addEventListener('click', () => {
    checked = true;
    let right = 0;
    const items = Object.entries(CHECK_FEATURES).map(([k, f]) => {
      const ok = chosen.has(k) === f.present;
      if (ok) right++;
      const li = document.createElement('li');
      const head = document.createElement('strong');
      head.textContent = `${ok ? 'Correct' : 'Incorrect'}. ${f.name}, ${f.present ? 'present' : 'not present'}:`;
      li.append(head, ` ${f.why}`);
      return li;
    });
    const sum = document.createElement('li');
    sum.className = 'check-sum';
    sum.textContent = `${right} of 5 correct.`;
    out.replaceChildren(sum, ...items);
    out.hidden = false;
    fig.redraw();
  });
}
