// How Fourier finds rhythms, in four small steps:
//  1. Wrap it up            – roll six evenly spaced bumps onto a circle; they pile up in one spot
//  2. Hold up a test wave   – where signal and test wave agree (up) or disagree (down); the match score
//  3. Try every period      – record the match score for each test period → a curve with a peak
//  4. Rhythms you can't see – two smooth rhythms mixed; the curve (spectrum) finds both
//  5. Echoes                – the same bumps on shorter turns still pile up: harmonics
import { ptsFig, theme, alpha, reducedMotion, bindRange, label, clamp, fixedLabels, smoothPath } from '../lib/plot.js';
import { drawReel, wrapControls } from '../lib/reel.js';

const TAU = Math.PI * 2;

/* ---------- the bump signal shared by steps 1–3 ---------- */
const N = 180;                                   // ticks
const CENTRES = [0, 30, 60, 90, 120, 150];       // one bump every 30 ticks, from the left edge
const RHYTHM = 30;
const SIG = 3;                                   // bump width
const STEP = 0.25;
const TS = Array.from({ length: N / STEP + 1 }, (_, i) => i * STEP);
const VS = TS.map((t) => CENTRES.reduce((a, c) => a + Math.exp(-((t - c) ** 2) / (2 * SIG * SIG)), 0));
// The reels' tape stops just after the last bump. The signal is flat from there
// to tick 180, and that flat tail, wound on, traced a stray arc under the pile.
const REEL_END = CENTRES[CENTRES.length - 1] + 3 * SIG;
const REEL_TS = TS.filter((t) => t <= REEL_END);
const REEL_VS = VS.slice(0, REEL_TS.length);

/* ================================================== 1. wrap it up */
export function initWrap(el) {
  const c = wrapControls('wrap-play', 'wrap-amt');
  const fig = ptsFig(el, {
    animate(api) {
      const { ctx, w, h } = api;
      const t = theme();
      const r = drawReel(ctx, { x: 0, y: 0, w, h }, { amt: c.amt, P: RHYTHM, ts: REEL_TS, vs: REEL_VS, span: N, centres: CENTRES });
      if (c.amt > 0.98) label(ctx, 'every bump lands on the same spot', r.cx, r.cy - r.R0 - r.A - 28, { align: 'center', color: t.ink, size: 12, font: 'sans', weight: '600', base: 'bottom' });
    },
  });
  c.wake = () => fig.space.resume();
}

/* ================================================== 5. echoes */
// Wind the same bumps with different turn lengths. 15 and 10 ticks still pile
// every bump in one spot (it just takes 2 or 3 turns to arrive): echoes.
// 60 ticks splits them into two opposite piles, which cancel.
export function initEcho(el) {
  const c = wrapControls('echo-play', 'echo-amt', { duration: 4000 });
  const s = { P: 30 };
  const btns = document.querySelectorAll('#fig-echo [data-turn]');
  btns.forEach((b) => b.addEventListener('click', () => {
    s.P = +b.dataset.turn;
    btns.forEach((o) => o.setAttribute('aria-checked', o === b));
    c.run(1, 0.25);
  }));
  // How big the pile is for each turn length: the length of the arrow from the
  // reel's centre to the signal's balance point. Computed for a long run of the
  // same bumps (12 of them) so the peaks are crisp, and scaled so 30 ticks = 1.
  const pile = (P) => {
    let re = 0, im = 0;
    for (let n = 0; n < 12; n++) { const a = (TAU * n * RHYTHM) / P; re += Math.cos(a); im += Math.sin(a); }
    return Math.hypot(re, im) * Math.exp(-(((TAU * SIG) / P) ** 2) / 2);
  };
  const ref = pile(30);
  const score = (P) => pile(P) / ref;
  const curve = [];
  for (let P = 8; P <= 100; P += 0.1) curve.push([P, score(P)]);
  const verdict = { 30: 'all six at one angle: the fundamental period', 15: 'one cluster, every second turn: a harmonic', 10: 'one cluster, every third turn: a harmonic', 60: 'two opposite clusters: they cancel' };
  const fig = ptsFig(el, {
    animate(api) {
      const { ctx, w, h } = api;
      const t = theme();
      const narrow = w < 640;
      const reelBox = narrow ? { x: 0, y: 0, w, h: h * 0.58 } : { x: 0, y: 0, w: w * 0.5, h };
      const r = drawReel(ctx, reelBox, { amt: c.amt, P: s.P, ts: REEL_TS, vs: REEL_VS, span: N, centres: CENTRES, turnLabel: () => null, R0: Math.min(reelBox.h * 0.22, reelBox.w * 0.2), A: Math.min(reelBox.h * 0.11, 40) });
      if (c.amt > 0.98) label(ctx, verdict[s.P], r.cx, reelBox.y + reelBox.h - 8, { align: 'center', color: t.ink, size: 12, font: 'sans', weight: '600' });
      label(ctx, `one turn = ${s.P} ticks`, reelBox.x + 12, reelBox.y + 16, { color: t.muted, size: 12, font: 'sans' });
      // curve
      const x0 = narrow ? 30 : w * 0.56, x1 = w - 16;
      const y0 = narrow ? h * 0.62 + 18 : 40, y1 = h - 40;
      const vmin = 0;
      const X = (P) => x0 + ((P - 8) / 92) * (x1 - x0), Y = (v) => y1 - ((Math.max(vmin, Math.min(1, v)) - vmin) / (1 - vmin)) * (y1 - y0);
      label(ctx, 'concentration on the circle, by turn length', x0, y0 - 14, { color: t.ink, size: 12, font: 'sans', weight: '600' });
      ctx.strokeStyle = t.rule; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, Y(0)); ctx.lineTo(x1, Y(0)); ctx.stroke();
      ctx.beginPath(); smoothPath(ctx, curve.map(([P, v]) => [X(P), Y(v)]));
      ctx.strokeStyle = t.ink; ctx.lineWidth = 2; ctx.stroke();
      for (const P of [10, 15, 30, 60]) {
        const v = score(P), on = P === s.P;
        ctx.fillStyle = on ? t.wavelet : alpha(t.muted, 0.7);
        ctx.beginPath(); ctx.arc(X(P), Y(v), on ? 6 : 4, 0, TAU); ctx.fill();
        label(ctx, String(P), X(P), y1 + 14, { align: 'center', color: on ? t.wavelet : t.muted });
      }
      label(ctx, 'ticks per turn →', x1, y1 + 30, { align: 'right' });
    },
  });
  c.wake = () => fig.space.resume();
}

/* ---------- test-wave matching, shared by steps 2–4 ---------- */
// A signal sampled at ticks xs with values vs. The test wave for period P starts
// at a crest at `anchor` (the left edge), so it stretches smoothly as P changes.
// Match score = sum over time of (signal − its middle) × test wave.
function makeSignal(xs, vs, span, anchor) {
  const mean = vs.reduce((a, b) => a + b, 0) / vs.length;
  const dev = Float32Array.from(vs, (v) => v - mean);
  const big = Math.max(...dev.map(Math.abs));
  // shift: extra phase in turns (0.25 = the first crest moves a quarter period right)
  const fit = (P, shift = 0) => {
    const phase = (TAU * anchor) / P + TAU * shift;
    let a = 0;
    for (let i = 0; i < xs.length; i++) a += dev[i] * Math.cos((TAU * xs[i]) / P - phase);
    return { phase, size: a };
  };
  // the score with the best possible start: a crest-start wave and a quarter-turn
  // wave combined (what Fourier actually reports; the size of the pile on the reel)
  const best = (P) => Math.hypot(fit(P, 0).size, fit(P, 0.25).size);
  return { xs, vs, dev, mean, big, span, fit, best };
}
const testWave = (tt, P, phase) => Math.cos((TAU * tt) / P - phase);

const BUMPS = makeSignal(TS, VS, N, 0);

/** Draw signal (+ test wave on top or in its own row) and the agree/disagree strip. */
function drawMatch(api, S, P, { x0, x1, y, sigH, testH = 0, agreeH, gap = 10, labels = true, shift = 0 }) {
  const { ctx } = api;
  const t = theme();
  const { phase } = S.fit(P, shift);
  const X = (tt) => x0 + (tt / S.span) * (x1 - x0);
  const lo = S.mean - S.big, hi = S.mean + S.big;
  const Ys = (v) => y + sigH - ((v - lo) / (hi - lo)) * sigH;
  const path = (f, col, wdt) => {
    ctx.beginPath();
    smoothPath(ctx, S.xs.map((tt, i) => [X(tt), f(tt, i)]));
    ctx.strokeStyle = col; ctx.lineWidth = wdt; ctx.stroke();
  };
  const midLine = (yy) => { ctx.strokeStyle = t.faint; ctx.setLineDash([3, 3]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke(); ctx.setLineDash([]); };
  // signal row
  midLine(Ys(S.mean));
  path((tt, i) => Ys(S.vs[i]), t.signal, 2.2);
  let yTest;
  if (testH) {
    yTest = y + sigH + gap;
    const Yt = (v) => yTest + testH / 2 - v * (testH / 2);
    midLine(Yt(0));
    path((tt) => Yt(testWave(tt, P, phase)), t.wavelet, 2.2);
  } else {
    path((tt) => Ys(S.mean + 0.8 * S.big * testWave(tt, P, phase)), t.wavelet, 1.8);
  }
  // agreement strip: up where both are on the same side of their middle, down where not
  const yA = (testH ? yTest + testH : y + sigH) + gap + agreeH / 2;
  const stride = Math.max(1, Math.round(S.xs.length / ((x1 - x0) / 2)));
  const bw = Math.max(1, ((x1 - x0) / S.xs.length) * stride);
  for (let i = 0; i < S.xs.length; i += stride) {
    const g = (S.dev[i] / S.big) * testWave(S.xs[i], P, phase);
    const hgt = g * (agreeH / 2);
    ctx.fillStyle = g >= 0 ? t.agree : t.disagree;
    ctx.fillRect(X(S.xs[i]), hgt >= 0 ? yA - hgt : yA, bw, Math.abs(hgt));
  }
  ctx.fillStyle = t.rule; ctx.fillRect(x0, yA, x1 - x0, 1);
  if (labels) {
    const o = { size: 11, font: 'sans', weight: '600' };
    label(ctx, 'signal', x0, y - 4, { ...o, color: t.signal });
    label(ctx, testH ? 'test wave' : 'test wave (on top)', testH ? x0 : x0 + 52, (testH ? yTest : y) - 4, { ...o, color: t.wavelet });
    label(ctx, 'agree ▲', x0, yA - agreeH / 2 - 2, { ...o, color: t.agree });
    label(ctx, 'disagree ▼', x0, yA + agreeH / 2 + 2, { ...o, color: t.disagree, base: 'top' });
  }
  return yA + agreeH / 2;
}

/* ================================================== 2. hold up a test wave */
export function initDial(el) {
  const s = { P: 40 };
  const ref = BUMPS.fit(RHYTHM).size;
  bindRange('dial-len', (v) => { s.P = v; }, (v) => `${v.toFixed(1)} ticks`);
  ptsFig(el, {
    animate(api) {
      const { ctx, w, h } = api;
      const t = theme();
      const pad = 18;
      const narrow = w < 560;
      const x0 = pad, x1 = w - pad;
      const sigH = h * 0.2, testH = h * 0.14, agreeH = h * 0.2;
      const bottom = drawMatch(api, BUMPS, s.P, { x0, x1, y: pad + 14, sigH, testH, agreeH, gap: 22 });
      const m = clamp(BUMPS.fit(s.P).size / ref, 0, 1);
      // match meter
      const my = Math.min(h - 26, bottom + 44), mw = narrow ? x1 - x0 - 50 : (x1 - x0) * 0.5;
      label(ctx, 'match: agreement minus disagreement', x0, my - 8, { color: t.ink, size: 12, font: 'sans', weight: '600' });
      ctx.fillStyle = alpha(t.faint, 0.6); ctx.fillRect(x0, my, mw, 12);
      ctx.fillStyle = m > 0.9 ? t.wavelet : t.ink; ctx.fillRect(x0, my, mw * m, 12);
      label(ctx, `${Math.round(m * 100)}%`, x0 + mw + 8, my + 6, { base: 'middle', color: t.ink, size: 12, font: 'sans' });
    },
  });
}

/* ---------- shared: a curve that is recorded as you visit test periods ---------- */
function recorder(pMin, pMax, step, f, floor = -0.5) {
  const n = Math.round((pMax - pMin) / step) + 1;
  const raw = Float32Array.from({ length: n }, (_, i) => f(pMin + i * step));
  const top = Math.max(...raw);
  const vals = Float32Array.from(raw, (v) => Math.max(floor, v / top)); // biggest match = 1; dips below 0 where disagreement wins
  const seen = new Uint8Array(n);
  let last = null;
  return {
    vals, seen, n, pMin, pMax, step, top,
    vmin: Math.min(0, ...vals),
    /** Recompute the values (e.g. for a new test-wave start), same scale. */
    refill(g) { for (let i = 0; i < n; i++) vals[i] = Math.max(floor, g(pMin + i * step) / top); },
    idx: (P) => clamp(Math.round((P - pMin) / step), 0, n - 1),
    visit(P) {
      const i = this.idx(P);
      if (last == null) last = i;
      for (let k = Math.min(last, i); k <= Math.max(last, i); k++) seen[k] = 1;
      last = i;
    },
    reset() { seen.fill(0); last = null; },
  };
}

function drawRecorded(api, rec, P, x0, y0, x1, y1, { ticks, peaks = [], hint = true, ghost = null }) {
  const { ctx, form } = api;
  const t = theme();
  const lx = (p) => x0 + ((p - rec.pMin) / (rec.pMax - rec.pMin)) * (x1 - x0);
  const vmin = rec.vmin;
  const ly = (v) => y1 - ((Math.min(1, v) - vmin) / (1 - vmin)) * (y1 - y0);
  // ghost: the best-start score, dashed, over the stretch already tried
  if (ghost) {
    ctx.strokeStyle = alpha(t.muted, 0.8); ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
    ctx.beginPath();
    let lastI = -1, seg = [];
    const flushG = () => { if (seg.length) smoothPath(ctx, seg); seg = []; };
    for (let i = 0; i < rec.n; i++) {
      if (!rec.seen[i]) { flushG(); continue; }
      seg.push([lx(rec.pMin + i * rec.step), ly(ghost[i])]);
      lastI = i;
    }
    flushG();
    ctx.stroke(); ctx.setLineDash([]);
    if (lastI >= 0) {
      // legend, top right
      ctx.strokeStyle = alpha(t.muted, 0.8); ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(x1 - 196, y0 + 8); ctx.lineTo(x1 - 172, y0 + 8); ctx.stroke(); ctx.setLineDash([]);
      label(ctx, 'score with the best start', x1, y0 + 8, { align: 'right', base: 'middle', color: t.muted, size: 11, font: 'sans', weight: '600' });
    }
  }
  ctx.strokeStyle = t.rule; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x0, ly(0)); ctx.lineTo(x1, ly(0)); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.stroke();
  if (vmin < 0) label(ctx, 'net disagreement', x0 + 4, y1 - 2, { size: 10, color: t.muted });
  let seg = [];
  const flush = () => { if (seg.length > 1) form.strokeOnly(t.ink, 2.5).line(seg); seg = []; };
  for (let i = 0; i < rec.n; i++) {
    if (rec.seen[i]) seg.push([lx(rec.pMin + i * rec.step), ly(rec.vals[i])]); else flush();
  }
  flush();
  const v = rec.vals[rec.idx(P)];
  ctx.strokeStyle = alpha(t.wavelet, 0.35); ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(lx(P), y0); ctx.lineTo(lx(P), y1); ctx.stroke(); ctx.setLineDash([]);
  form.fillOnly(t.wavelet).point([lx(P), ly(v)], 6, 'circle');
  for (const p of ticks) label(ctx, `${p}`, lx(p), y1 + 14, { align: 'center' });
  label(ctx, 'test-wave period (ticks) →', x1, y1 + 30, { align: 'right' });
  for (const p of peaks) {
    if (rec.seen[rec.idx(p)]) label(ctx, `← peak at ${p}`, lx(p) + 8, ly(rec.vals[rec.idx(p)]) + 10, { align: 'left', color: t.wavelet, size: 12, font: 'sans', weight: '600' });
  }
  const any = rec.seen.some((x) => x);
  if (hint && !any) label(ctx, 'drag the slider or press Sweep to draw the curve', (x0 + x1) / 2, (y0 + y1) / 2, { align: 'center', size: 12, font: 'sans' });
}

function sweeper(btnId, slider, rec, s, speed) {
  const btn = document.getElementById(btnId);
  fixedLabels(btn, ['❚❚ Pause', '▶ Sweep']);
  const set = (on) => { s.playing = on; btn.textContent = on ? '❚❚ Pause' : '▶ Sweep'; btn.setAttribute('aria-pressed', on); };
  btn.addEventListener('click', () => {
    if (reducedMotion()) {
      for (let i = 0; i < rec.n; i++) rec.seen[i] = 1;
      return;
    }
    if (!s.playing && s.P >= rec.pMax - 0.5) { slider.value = rec.pMin; slider.dispatchEvent(new Event('input')); }
    set(!s.playing);
  });
  slider.addEventListener('pointerdown', () => set(false));
  return {
    tick(dt) {
      if (!s.playing) return;
      s.P = Math.min(rec.pMax, s.P + dt * speed);
      slider.value = s.P; slider.dispatchEvent(new Event('input'));
      if (s.P >= rec.pMax) set(false);
    },
  };
}

/** Steps 3 and 4: match rows on top, the recorded curve below. */
function sweepFigure(el, S, { ids, range, speed, ticks, peaks, extra }) {
  const rec = recorder(range[0], range[1], range[2], (P) => S.fit(P).size, ids.phase ? -1 : -0.5);
  const s = { P: range[0], playing: false, shift: 0 };
  let ghost = null;
  if (ids.phase) {
    rec.vmin = -1;
    ghost = Float32Array.from({ length: rec.n }, (_, i) => S.best(rec.pMin + i * rec.step) / rec.top);
    bindRange(ids.phase, (v) => { s.shift = v; rec.refill((P) => S.fit(P, v).size); },
      (v) => (v < 0.005 ? 'none' : Math.abs(v - 0.25) < 0.005 ? 'a quarter turn' : Math.abs(v - 0.5) < 0.005 ? 'half a turn' : `${Math.round(v * 100)}% of a turn`));
  }
  const slider = bindRange(ids.len, (v) => { s.P = v; rec.visit(v); }, (v) => `${v.toFixed(1)} ticks`);
  const sw = sweeper(ids.play, slider, rec, s, speed);
  if (ids.reset) document.getElementById(ids.reset).addEventListener('click', () => rec.reset());
  ptsFig(el, {
    animate(api, time, dt) {
      const { ctx, w, h } = api;
      const t = theme();
      sw.tick(dt);
      const pad = 18, x0 = pad, x1 = w - pad;
      let y = pad + 14;
      if (extra) y = extra(api, s, { x0, x1, y });
      const bottom = drawMatch(api, S, s.P, { x0, x1, y, sigH: h * 0.16, agreeH: h * 0.12, gap: 18, shift: s.shift });
      const y0 = bottom + 44, y1 = h - 40;
      label(ctx, 'match score for every period tried', x0, y0 - 10, { color: t.ink, size: 12, font: 'sans', weight: '600' });
      drawRecorded(api, rec, s.P, x0, y0, x1, y1, { ticks, peaks: s.shift < 0.06 ? peaks : [], ghost: s.shift > 0.005 ? ghost : null });
    },
  });
  return s;
}

/* ================================================== 3. try every period */
export function initTryAll(el) {
  sweepFigure(el, BUMPS, {
    ids: { len: 'try-len', play: 'try-play', reset: 'try-reset', phase: 'try-phase' },
    range: [20, 80, 0.1], speed: 0.008, ticks: [20, 30, 40, 50, 60, 70, 80], peaks: [30],
  });
}

/* ================================================== 4. rhythms you can't see */
const MIX_N = 420;
const MIX_P = [30, 70];
const MIX_X = Array.from({ length: MIX_N }, (_, i) => i);
const MIX = makeSignal(MIX_X, MIX_X.map((t) => 1 + 0.5 * Math.cos((TAU * t) / MIX_P[0]) + 0.5 * Math.cos((TAU * t) / MIX_P[1])), MIX_N - 1, 0);

export function initMix(el) {
  let reveal = false;
  const rb = document.getElementById('mix-reveal');
  fixedLabels(rb, ['Hide components', 'Show components']);
  rb.addEventListener('click', () => { reveal = !reveal; rb.setAttribute('aria-pressed', reveal); rb.textContent = reveal ? 'Hide components' : 'Show components'; });
  sweepFigure(el, MIX, {
    ids: { len: 'mix-len', play: 'mix-play' },
    range: [15, 100, 0.25], speed: 0.012, ticks: [20, 30, 40, 50, 60, 70, 80, 90, 100], peaks: MIX_P,
    extra(api, s, { x0, x1, y }) {
      if (!reveal) return y;
      const { ctx, form } = api;
      const t = theme();
      const X = (i) => x0 + (i / (MIX_N - 1)) * (x1 - x0);
      const row = (P, yy, col, txt) => {
        form.strokeOnly(col, 1.5).line(MIX_X.map((i) => [X(i), yy + 11 - 10 * Math.cos((TAU * i) / P)]));
        label(ctx, txt, x1, yy - 2, { align: 'right', color: col, size: 11, font: 'sans', weight: '600' });
      };
      row(MIX_P[0], y, t.product, 'hidden: a 30-tick rhythm');
      row(MIX_P[1], y + 32, t.product, '+ a 70-tick rhythm');
      return y + 76;
    },
  });
}

/* ======================================= the Fourier transform: analyse, then rebuild */
// The Step 4 signal goes through the transform (amplitude and phase at every
// period, plus the average level); its components are then added back one at a
// time until the sum lies on the original. Every number shown is computed here.
function transformAt(P) {
  let re = 0, im = 0;
  for (let i = 0; i < MIX_N; i++) {
    const a = (TAU * i) / P;
    re += MIX.dev[i] * Math.cos(a);
    im -= MIX.dev[i] * Math.sin(a);
  }
  return { amp: (2 / MIX_N) * Math.hypot(re, im), phase: Math.atan2(im, re) };
}
export function initTransform(el) {
  const P0 = 15, P1 = 100, DP = 0.25;
  const spec = [];
  for (let P = P0; P <= P1 + 1e-9; P += DP) spec.push([P, transformAt(P).amp]);
  const top = Math.max(...spec.map((d) => d[1]));
  // the two strongest local peaks, refined to the nearest whole period
  const peaks = spec
    .filter((d, i) => i > 0 && i < spec.length - 1 && d[1] >= spec[i - 1][1] && d[1] >= spec[i + 1][1] && d[1] > 0.2 * top)
    .sort((a, b) => b[1] - a[1]).slice(0, 2)
    .map(([P]) => Math.round(P)).sort((a, b) => a - b);
  const comps = [
    { kind: 'mean', amp: MIX.mean, phase: 0, f: () => MIX.mean },
    ...peaks.map((P) => { const r = transformAt(P); return { kind: 'wave', P, amp: r.amp, phase: r.phase, f: (i) => r.amp * Math.cos((TAU * i) / P + r.phase) }; }),
  ];
  const deg = (ph) => `${Math.round(((ph * 180) / Math.PI % 360 + 360) % 360) % 360}°`;
  const words = (c) => (c.kind === 'mean' ? `average level ${c.amp.toFixed(2)}` : `period ${c.P} · amplitude ${c.amp.toFixed(2)} · phase ${deg(c.phase)}`);

  const s = { n: 0, w: comps.map(() => 0) };
  const btn = document.getElementById('ft-add');
  const labels = ['▶ Add the average', ...peaks.map((P) => `▶ Add period ${P}`), '↺ Start again'];
  fixedLabels(btn, labels);
  const slider = bindRange('ft-n', (v) => { s.n = v; btn.textContent = labels[v]; },
    (v) => (v === 0 ? 'none' : `${v} of ${comps.length}`));
  btn.addEventListener('click', () => { slider.value = s.n >= comps.length ? 0 : s.n + 1; slider.dispatchEvent(new Event('input')); });

  ptsFig(el, {
    animate(api, time, dt) {
      const { ctx, w, h, form } = api;
      const t = theme();
      const k = reducedMotion() ? 1 : Math.min(1, (dt || 16) / 180);
      s.w = s.w.map((v, i) => v + ((i < s.n ? 1 : 0) - v) * k);
      const pad = 18, x0 = pad, x1 = w - pad;
      const o = { size: 11, font: 'sans', weight: '600' };
      const X = (i) => x0 + (i / (MIX_N - 1)) * (x1 - x0);

      // row 1: the signal and the running sum
      const r1 = pad + 16, h1 = h * 0.26;
      const lo = -0.2, hi = 2.2;
      const Y1 = (v) => r1 + h1 * (1 - (v - lo) / (hi - lo));
      label(ctx, 'signal (dashed) and the sum of the components added (solid)', x0, r1 - 6, { ...o, color: t.ink });
      ctx.fillStyle = t.rule; ctx.fillRect(x0, Y1(0), x1 - x0, 1);
      ctx.setLineDash([5, 5]);
      form.strokeOnly(t.muted, 1.2).line(MIX_X.map((i) => [X(i), Y1(MIX.vs[i])]));
      ctx.setLineDash([]);
      if (s.w.some((v) => v > 0.002)) {
        form.strokeOnly(t.signal, 2.5).line(MIX_X.map((i) => [X(i), Y1(comps.reduce((a, c, j) => a + s.w[j] * c.f(i), 0))]));
      }

      // row 2: the transform's output, the amplitude at every period
      const r2 = r1 + h1 + 44, h2 = h * 0.2;
      const Y2 = (a) => r2 + h2 - (a / (top * 1.1)) * h2;
      const X2 = (P) => x0 + ((P - P0) / (P1 - P0)) * (x1 - x0);
      label(ctx, 'Fourier transform: amplitude at each period', x0, r2 - 6, { ...o, color: t.ink });
      ctx.fillStyle = t.rule; ctx.fillRect(x0, r2 + h2, x1 - x0, 1);
      form.strokeOnly(t.ink, 2).line(spec.map(([P, a]) => [X2(P), Y2(a)]));
      for (const tk of [20, 30, 40, 50, 60, 70, 80, 90, 100]) {
        ctx.fillStyle = t.faint; ctx.fillRect(X2(tk), r2 + h2, 1, 4);
        label(ctx, String(tk), X2(tk), r2 + h2 + 15, { size: 10, color: t.muted, align: 'center' });
      }
      label(ctx, 'period (ticks) →', x1, r2 + h2 + 28, { size: 10, color: t.muted, align: 'right' });
      comps.forEach((c, j) => {
        if (c.kind !== 'wave') return;
        const used = j < s.n;
        ctx.beginPath(); ctx.arc(X2(c.P), Y2(c.amp), 5, 0, TAU);
        if (used) { ctx.fillStyle = j === s.n - 1 ? t.wavelet : t.signal; ctx.fill(); }
        else { ctx.strokeStyle = t.ink; ctx.lineWidth = 1.2; ctx.stroke(); }
      });

      // row 3: the components, as the transform reports them
      const r3 = r2 + h2 + 50, rowH = Math.max(22, (h - pad - r3) / comps.length);
      const narrow = w < 560;
      const wx1 = narrow ? x1 : x0 + (x1 - x0) * 0.55;
      const WX = (i) => x0 + (i / (MIX_N - 1)) * (wx1 - x0);
      comps.forEach((c, j) => {
        const yc = r3 + j * rowH + rowH * 0.45;
        const used = j < s.n, recent = j === s.n - 1;
        const col = recent ? t.wavelet : used ? t.signal : alpha(t.muted, 0.5);
        const amp = rowH * (narrow ? 0.24 : 0.32);   // on phones the label sits above, so leave it room
        if (c.kind === 'mean') form.strokeOnly(col, recent ? 2 : 1.4).line([[x0, yc], [wx1, yc]]);
        else form.strokeOnly(col, recent ? 2 : 1.4).line(MIX_X.map((i) => [WX(i), yc - (c.f(i) / c.amp) * amp]));
        const tx = narrow ? x0 : wx1 + 14;
        label(ctx, words(c), tx, narrow ? yc - amp - 3 : yc, { ...o, color: used ? t.ink : t.muted, base: narrow ? 'bottom' : 'middle', weight: used ? '600' : '500' });
      });
    },
  });
}
