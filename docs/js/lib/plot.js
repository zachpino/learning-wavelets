// Shared drawing helpers: theme tokens, HiDPI canvases, pts.js figures,
// scalogram rendering and axes.

const redrawers = new Set();
let themeCache = null;

export function theme() {
  if (themeCache) return themeCache;
  const cs = getComputedStyle(document.documentElement);
  const v = (n) => cs.getPropertyValue(n).trim();
  themeCache = {
    bg: v('--bg'), paper: v('--paper'), ink: v('--ink'), muted: v('--muted'), faint: v('--faint'), rule: v('--rule'),
    signal: v('--signal'), wavelet: v('--wavelet'), product: v('--product'), pos: v('--pos'), neg: v('--neg'), agree: v('--agree'), disagree: v('--disagree'),
    accent: v('--accent'),
    r1: v('--r1'), r2: v('--r2'), r3: v('--r3'), r4: v('--r4'),
    cm: [v('--cm-0'), v('--cm-1'), v('--cm-2'), v('--cm-3'), v('--cm-4')],
    // canvas fonts come from the theme too (css/theme.css)
    mono: v('--font-data') || 'ui-monospace, monospace',
    sans: v('--font-ui') || 'system-ui, sans-serif',
    heroHot: v('--hero-hot'),
  };
  themeCache.lut = buildLUT(themeCache.cm);
  return themeCache;
}

function onThemeChange() {
  themeCache = null;
  redrawers.forEach((f) => f());
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', onThemeChange);
export function refreshTheme() { onThemeChange(); }
// canvases drawn before the web fonts arrive are redrawn once they have
if (document.fonts) document.fonts.ready.then(onThemeChange);

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function hexToRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function buildLUT(stops) {
  const rgb = stops.map(hexToRgb);
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const x = (i / 255) * (rgb.length - 1);
    const k = Math.min(rgb.length - 2, Math.floor(x));
    const f = x - k;
    for (let c = 0; c < 3; c++) lut[i * 3 + c] = rgb[k][c] + (rgb[k + 1][c] - rgb[k][c]) * f;
  }
  return lut;
}
export function cmColor(v) {
  const { lut } = theme();
  const i = Math.max(0, Math.min(255, Math.round(v * 255))) * 3;
  return `rgb(${lut[i]},${lut[i + 1]},${lut[i + 2]})`;
}

export function alpha(color, a) {
  if (color.startsWith('#')) {
    const [r, g, b] = hexToRgb(color);
    return `rgba(${r},${g},${b},${a})`;
  }
  return color;
}

/** Plain HiDPI canvas that redraws on resize and on theme change. */
export function canvasFig(canvas, draw) {
  const ctx = canvas.getContext('2d');
  const st = { ctx, w: 0, h: 0, canvas };
  const fit = () => {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    const d = window.devicePixelRatio || 1;
    canvas.width = Math.round(r.width * d);
    canvas.height = Math.round(r.height * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    st.w = r.width; st.h = r.height;
    draw(st);
  };
  new ResizeObserver(fit).observe(canvas);
  const redraw = () => st.w && draw(st);
  redrawers.add(redraw);
  return { redraw, st };
}

/**
 * A pts.js CanvasSpace inside `container`, animated only while on screen.
 * Pointer input is handled with Pointer Events (pts' own touch handler blocks
 * page scrolling), and reported as local coordinates.
 * With `idle`, the figure draws only while something changes: `animate` returns
 * true while it is still moving, and `api.wake()` (or a resize or theme change)
 * draws again. The canvas keeps its last frame in between, so a still figure
 * costs nothing while the page scrolls.
 */
export function ptsFig(container, { animate, pointer, start, idle = false }) {
  // We size the canvas ourselves: pts' auto-resize can pick up the window
  // height instead of the container's when created after page load.
  const space = new Pts.CanvasSpace(container).setup({ bgcolor: 'transparent', resize: false, retina: true });
  const fitToContainer = () => {
    const cw = container.clientWidth, ch = container.clientHeight;
    if (cw && ch && (Math.ceil(space.width) !== cw || Math.ceil(space.height) !== ch)) {
      space.resize(new Pts.Bound(new Pts.Pt(0, 0), new Pts.Pt(cw, ch)));
      api.ctx = space.ctx;
    }
  };
  const form = space.getForm();
  const api = { space, form, ctx: null, w: 0, h: 0, dirty: true, busy: true, wake: () => { api.dirty = true; } };
  if (idle) space._refresh = false;           // pts would clear every frame; this figure clears only when it draws
  space.add({
    start: () => { api.ctx = space.ctx; start && start(api); },
    resize: (b) => { api.w = space.width; api.h = space.height; api.dirty = true; },
    animate: (t, dt) => {
      fitToContainer();
      api.w = space.width; api.h = space.height;
      if (idle) {
        if (!api.dirty && !api.busy) return;
        const c = space.ctx; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.restore();
      }
      api.dirty = false;
      if (api.ctx) { api.ctx.lineJoin = 'round'; api.ctx.lineCap = 'round'; }
      api.busy = animate(api, t, dt) !== false;
    },
  });
  space.play();
  const canvas = container.querySelector('canvas');
  canvas.removeAttribute('id'); // pts copies the container's id onto the canvas
  canvas.setAttribute('aria-hidden', 'true');
  if (pointer) {
    let down = false;
    const local = (e) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    canvas.addEventListener('pointerdown', (e) => { down = true; canvas.setPointerCapture(e.pointerId); pointer('down', ...local(e), api); });
    canvas.addEventListener('pointermove', (e) => pointer(down ? 'drag' : 'move', ...local(e), api));
    canvas.addEventListener('pointerup', (e) => { down = false; pointer('up', ...local(e), api); });
    canvas.addEventListener('pointerleave', (e) => { if (!down) pointer('out', ...local(e), api); });
  }
  // Pause while off-screen. One callback can carry several queued entries (a
  // fast scroll or a jump from the contents bar); only the newest is current.
  new IntersectionObserver((entries) => (entries[entries.length - 1].isIntersecting ? space.resume() : space.pause())).observe(container);
  redrawers.add(() => { api.dirty = true; });
  return api;
}

/** Path of y = f(i) samples across rect. */
export function linePath(ctx, data, x0, y0, w, h, lo, hi, from = 0, to = data.length) {
  const n = data.length, pts = [];
  for (let i = from; i < to; i++) pts.push([x0 + (i / (n - 1)) * w, y0 + h - ((data[i] - lo) / (hi - lo)) * h]);
  ctx.beginPath();
  smoothPath(ctx, pts);
}

/**
 * Add a smooth curve through pts to the current path. Where x only moves one
 * way, it is a monotone cubic (Fritsch–Carlson): it passes through every point
 * and never overshoots, so steps stay steps and peaks are not exaggerated.
 * Where only y moves one way (a spectrum drawn down a period axis), the same
 * curve is fitted with the axes exchanged. Anything else (circles, spirals,
 * arrows) is drawn as straight segments.
 */
export function smoothPath(ctx, pts, move = true) {
  const n = pts.length;
  if (!n) return;
  if (n >= 3 && !monotone(pts, 0) && monotone(pts, 1)) {
    const swapped = {
      moveTo: (a, b) => ctx.moveTo(b, a), lineTo: (a, b) => ctx.lineTo(b, a),
      bezierCurveTo: (a, b, c, d, e, f) => ctx.bezierCurveTo(b, a, d, c, f, e),
    };
    smoothPath(swapped, pts.map(([x, y]) => [y, x]), move);
    return;
  }
  const x = (i) => pts[i][0], y = (i) => pts[i][1];
  move ? ctx.moveTo(x(0), y(0)) : ctx.lineTo(x(0), y(0));
  let inc = true, dec = true;
  for (let i = 1; i < n; i++) { const d = x(i) - x(i - 1); if (!(d > 0)) inc = false; if (!(d < 0)) dec = false; }
  if (n < 3 || (!inc && !dec)) { for (let i = 1; i < n; i++) ctx.lineTo(x(i), y(i)); return; }
  const dx = new Float64Array(n - 1), m = new Float64Array(n - 1), tg = new Float64Array(n);
  for (let i = 0; i < n - 1; i++) { dx[i] = x(i + 1) - x(i); m[i] = (y(i + 1) - y(i)) / dx[i]; }
  tg[0] = m[0]; tg[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) { tg[i] = 0; continue; }
    const w1 = 2 * dx[i] + dx[i - 1], w2 = dx[i] + 2 * dx[i - 1];
    tg[i] = (w1 + w2) / (w1 / m[i - 1] + w2 / m[i]);
  }
  for (let i = 0; i < n - 1; i++) {
    const k = dx[i] / 3;
    ctx.bezierCurveTo(x(i) + k, y(i) + tg[i] * k, x(i + 1) - k, y(i + 1) - tg[i + 1] * k, x(i + 1), y(i + 1));
  }
}
/** Whether coordinate k of pts strictly increases or strictly decreases. */
function monotone(pts, k) {
  let inc = true, dec = true;
  for (let i = 1; i < pts.length; i++) { const d = pts[i][k] - pts[i - 1][k]; if (!(d > 0)) inc = false; if (!(d < 0)) dec = false; }
  return inc || dec;
}
// Every pts.js form.line(...) goes through this static method: draw it smooth too.
if (window.Pts && Pts.CanvasForm) {
  Pts.CanvasForm.line = (ctx, pts) => {
    if (!pts || !pts.length) return;
    const a = [];
    for (const p of pts) if (p) a.push(p);
    ctx.beginPath();
    smoothPath(ctx, a);
  };
}

/** Render a normalised scalogram (rows = periods ascending) into rect, long periods at the top. */
export function drawScalogram(ctx, norm, x, y, w, h, { rows = null } = {}) {
  const { lut } = theme();
  const R = norm.length, N = norm[0].length;
  const off = document.createElement('canvas');
  off.width = N; off.height = R;
  const octx = off.getContext('2d');
  const img = octx.createImageData(N, R);
  const lim = rows == null ? R : rows;
  for (let j = 0; j < R; j++) {
    const row = norm[j];
    const py = R - 1 - j;
    for (let t = 0; t < N; t++) {
      const o = (py * N + t) * 4;
      const v = j < lim ? row[t] : 0;
      const li = Math.round(v * 255) * 3;
      img.data[o] = lut[li]; img.data[o + 1] = lut[li + 1]; img.data[o + 2] = lut[li + 2];
      img.data[o + 3] = j < lim ? 255 : 0;
    }
  }
  octx.putImageData(img, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, x, y, w, h);
  ctx.restore();
}

/** Map period → y within rect (log scale, long periods at top). */
export function periodY(p, periods, y, h) {
  const a = Math.log(periods[0]), b = Math.log(periods[periods.length - 1]);
  return y + h - ((Math.log(p) - a) / (b - a)) * h;
}
export function yPeriod(py, periods, y, h) {
  const a = Math.log(periods[0]), b = Math.log(periods[periods.length - 1]);
  return Math.exp(a + ((y + h - py) / h) * (b - a));
}

/** Hatch the region outside the cone of influence. */
export function drawCOI(ctx, coi, periods, x, y, w, h) {
  const t = theme();
  const N = coi.length;
  const pMax = periods[periods.length - 1];
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 0; i < N; i += Math.max(1, Math.floor(N / 300))) {
    const p = Math.min(pMax, Math.max(periods[0], coi[i]));
    ctx.lineTo(x + (i / (N - 1)) * w, periodY(p, periods, y, h));
  }
  ctx.lineTo(x + w, periodY(Math.min(pMax, Math.max(periods[0], coi[N - 1])), periods, y, h));
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fillStyle = alpha(t.paper.startsWith('#') ? t.paper : '#ffffff', 0.55);
  ctx.fill();
  ctx.strokeStyle = t.muted;
  ctx.setLineDash([3, 3]);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/** Period axis labels on the left of a scalogram rect. ticks: [[period, label], ...] */
export function periodAxis(ctx, periods, x, y, h, ticks, { guides = null, w = 0 } = {}) {
  const t = theme();
  ctx.save();
  ctx.font = `11px ${t.mono}`;
  ctx.fillStyle = t.muted;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const [p, label] of ticks) {
    if (p < periods[0] || p > periods[periods.length - 1]) continue;
    const py = periodY(p, periods, y, h);
    ctx.fillText(label, x - 8, py);
    ctx.fillRect(x - 5, py, 4, 1);
    if (guides && guides.includes(p) && w) {
      ctx.strokeStyle = alpha(t.ink.startsWith('#') ? t.ink : '#000000', 0.35);
      ctx.setLineDash([2, 4]);
      ctx.beginPath(); ctx.moveTo(x, py + 0.5); ctx.lineTo(x + w, py + 0.5); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.restore();
}

export function label(ctx, text, x, y, { align = 'left', base = 'alphabetic', color = null, size = 11, font = 'mono', weight = '' } = {}) {
  const t = theme();
  ctx.save();
  ctx.font = `${weight} ${size}px ${font === 'mono' ? t.mono : t.sans}`;
  ctx.fillStyle = color || t.muted;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.fillText(text, x, y);
  ctx.restore();
}

// A label rotated to read upwards, centred on (x, y) and extending to the right of x: an axis title.
export function labelUp(ctx, text, x, y, opts = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 2);
  label(ctx, text, 0, 0, { align: 'center', base: 'top', ...opts });
  ctx.restore();
}

export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// A button whose label changes keeps one width: the widest of its labels.
// Re-measured when the web fonts arrive and when the window is resized.
const fixedBtns = new Set();
function sizeToLabels(btn) {
  const cur = btn.textContent;
  btn.style.minWidth = '';
  let max = 0;
  for (const l of btn._labels) { btn.textContent = l; max = Math.max(max, btn.getBoundingClientRect().width); }
  btn.textContent = cur;
  if (max) btn.style.minWidth = `${Math.ceil(max)}px`;
}
export function fixedLabels(btn, labels) {
  if (!btn) return;
  btn._labels = labels;
  fixedBtns.add(btn);
  sizeToLabels(btn);
}
// After Back or Next, bring a stepped figure's step heading back into view if it has scrolled out
// of sight, as it does on phones, where the text sits far above the buttons.
// Animated values for a stepped figure: each eases towards its target as a critically damped spring,
// settling in about `settle` seconds. A new target keeps the current speed, so a step reached while the
// previous one is still moving continues smoothly instead of stopping and starting again.
export function springs(init, settle = 1.2) {
  const W = 6.6 / settle;                     // critically damped: within 1% of the target after `settle` s
  const x = init.slice(), v = init.map(() => 0);
  let target = init.slice(), last = 0;
  return {
    set(next) { target = next.slice(); },
    /** Advance to time `now` (ms) and return the values, kept within 0–1. */
    update(now) {
      if (reducedMotion()) { target.forEach((g, i) => { x[i] = g; v[i] = 0; }); }
      else {
        let dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
        while (dt > 0) {                      // small sub-steps keep the integration stable
          const h = Math.min(dt, 1 / 120);
          for (let i = 0; i < x.length; i++) { v[i] += (W * W * (target[i] - x[i]) - 2 * W * v[i]) * h; x[i] += v[i] * h; }
          dt -= h;
        }
      }
      last = now;
      if (!this.busy) target.forEach((g, i) => { x[i] = g; v[i] = 0; });   // close enough: land exactly
      return x.map((xi) => Math.max(0, Math.min(1, xi)));
    },
    get busy() { return x.some((xi, i) => Math.abs(target[i] - xi) > 2e-3 || Math.abs(v[i]) > 2e-3); },
  };
}

// The reading line of every .scrolly: mid-screen beside the figure; on phones, below the figure, which
// the cards pass under, so a step begins once the previous card has gone.
export const scrollyMargin = () => (matchMedia('(max-width: 820px)').matches ? '-65% 0px -25% 0px' : '-45% 0px -45% 0px');

// Scroll-driven steps (the .scrolly layout): the step cards in section .steps, built from steps
// [{title, text}] when the section has none, call onStep(k) as card k reaches the reading line.
// Returns setText(k, text), for step text that depends on results computed later.
export function scrollySteps(section, steps, onStep, level = 'h3') {
  const box = section.querySelector('.steps');
  if (!box.querySelector('.step')) {
    steps.forEach((S, i) => {
      const card = document.createElement('div'), h = document.createElement(level), p = document.createElement('p');
      card.className = 'step'; card.dataset.step = i;
      h.textContent = S.title; p.textContent = typeof S.text === 'function' ? S.text() : S.text;
      card.append(h, p); box.append(card);
    });
  }
  const cards = [...box.querySelectorAll('.step')];
  let cur = 0;
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const k = +en.target.dataset.step;
      if (k !== cur) { cur = k; onStep(k); }
      cards.forEach((c) => c.classList.toggle('is-active', c === en.target));
    }
  }, { rootMargin: scrollyMargin() });
  cards.forEach((c) => io.observe(c));
  cards[0].classList.add('is-active');
  return { setText(k, text) { cards[k].querySelector('p').textContent = text; } };
}

export function revealStep(el) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  const bar = document.querySelector('.toc'), off = (bar ? bar.offsetHeight : 0) + 16;   // below the sticky section bar
  if (r.top >= off - 16 && r.top < innerHeight - 40) return;
  scrollTo({ top: scrollY + r.top - off, behavior: reducedMotion() ? 'auto' : 'smooth' });
}
let resizeTimer = 0;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => fixedBtns.forEach(sizeToLabels), 150); });
if (document.fonts) document.fonts.ready.then(() => fixedBtns.forEach(sizeToLabels));

// Connect an <input type=range> to a callback and an <output>.
export function bindRange(id, fn, fmt = (v) => v) {
  const el = document.getElementById(id);
  const out = document.querySelector(`output[for="${id}"]`);
  const update = () => {
    const v = parseFloat(el.value);
    if (out) out.textContent = fmt(v);
    fn(v);
  };
  el.addEventListener('input', update);
  update();
  return el;
}
