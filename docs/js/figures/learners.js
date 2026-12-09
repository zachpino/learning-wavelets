// Part 6–7: learners. Record cut into equal pieces, zoomable learner scalograms (minutes to
// weeks), rhythm strength over time, and invent-a-learner (paint routines at three scales).
import {
  ptsFig, canvasFig, theme, alpha, bindRange, label, clamp, reducedMotion, fixedLabels, smoothPath, revealStep,
} from '../lib/plot.js';
import {
  DOW, weekAxis,
  fineCWT, drawFineScalogram, drawActivity, timeAxis, fineY, fineYPeriod, formatHours, formatWhen,
  bandDaily, FINE_TICKS, FINE_GUIDES, FINE_PERIODS, HOURS,
} from '../lib/learner.js';
import { DAYS, WEEKS, NBINS, BINS_PER_DAY, BIN_MIN, binBlocks, mulberry32 } from '../data/personas.js';

const TAU = Math.PI * 2;
const local = (canvas, e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };


/* ------------------------------------------------- cut into equal pieces */
// The layout of the opening figure, for any piece length: cut a learner's 26
// weeks into equal pieces and stack them. Row = one piece, top to bottom through
// the course; time runs across each row. If the learner has a rhythm the length
// of a piece, their study lands at the same place in every row and lines up
// into a vertical stripe. A piece a little too short or long tilts the stripe.
// Piece lengths run from 20 hours to 5 weeks on a log slider.
const FOLD_MIN = 20, FOLD_MAX = 35 * 24;            // hours
const foldFromSlider = (v) => {
  const hrs = FOLD_MIN * Math.pow(FOLD_MAX / FOLD_MIN, v / 1000);
  return hrs < 48 ? Math.round(hrs) : Math.round(hrs / 24) * 24;   // whole hours, then whole days
};
const sliderFromFold = (hrs) => Math.round((1000 * Math.log(hrs / FOLD_MIN)) / Math.log(FOLD_MAX / FOLD_MIN));
const foldWords = (hrs) => {
  if (hrs % 168 === 0) return `${hrs / 168} week${hrs === 168 ? '' : 's'}`;
  if (hrs === 24) return '1 day';
  if (hrs < 48) return `${Math.round(hrs)} hours`;
  return `${Math.round(hrs / 24)} days`;           // rounded, so the label stays tidy mid-glide
};

export function initFold(el, learners) {
  const sel = document.getElementById('fold-learner');
  learners.forEach((l, i) => sel.add(new Option(l.name, i)));
  const s = { li: 0, F: 24, shown: 24 };            // F: target piece length in hours; shown: what's drawn
  const presetBtns = document.querySelectorAll('#fig-fold [data-fold]');
  const desc = document.getElementById('fold-desc');
  const describe = () => { desc.textContent = learners[s.li].tagline; };
  const slider = bindRange('fold-len', (v) => {
    s.F = foldFromSlider(v);
    presetBtns.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.fold === s.F));
  }, (v) => foldWords(foldFromSlider(v)));
  presetBtns.forEach((b) => b.addEventListener('click', () => {
    slider.value = sliderFromFold(+b.dataset.fold); slider.dispatchEvent(new Event('input'));
  }));
  sel.addEventListener('change', () => { s.li = +sel.value; describe(); });
  describe();
  const COURSE = DAYS * 24 * 60;                   // minutes

  ptsFig(el, {
    animate(api) {
      const { ctx, w, h } = api;
      const t = theme();
      // glide to the new piece length (in log steps, so big and small changes take as long)
      s.shown = reducedMotion() ? s.F : Math.exp(Math.log(s.shown) + (Math.log(s.F) - Math.log(s.shown)) * 0.16);
      if (Math.abs(s.shown - s.F) < 0.01) s.shown = s.F;
      const Fm = s.shown * 60;                       // piece length in minutes
      const rows = COURSE / Fm;
      const narrow = w < 560;
      const left = narrow ? 40 : 50, right = 12, top = 34, bottom = 40;
      const gw = w - left - right, gh = h - top - bottom;
      const rh = gh / rows;
      const gap = rh > 5 ? 1 : 0;
      ctx.fillStyle = alpha(t.faint, 0.22); ctx.fillRect(left, top, gw, gh);
      // shaded day bands for whole-day pieces of 2 days or more, under the blocks
      if (s.shown === s.F && s.F % 24 === 0 && s.F > 24) {
        const nd = s.F / 24;
        ctx.fillStyle = alpha(t.faint, 0.45);
        for (let d = 0; d < nd; d += 2) ctx.fillRect(left + (d / nd) * gw, top, gw / nd, gh);
      }
      // the study blocks, each in its piece; a block that runs past the end of
      // a piece carries on at the start of the next row
      ctx.fillStyle = t.signal;
      for (const [start, len] of learners[s.li].blocks) {
        let m = start, rest = len;
        while (rest > 0) {
          const r = Math.floor(m / Fm), pos = m - r * Fm;
          // (at least a sliver: rounding can put pos on the boundary itself)
          const take = Math.min(rest, Math.max(Fm - pos, 1e-3));
          const x0 = left + (pos / Fm) * gw, bw = Math.max(2, (take / Fm) * gw);   // short reviews stay visible on long pieces
          ctx.fillRect(x0, top + r * rh + gap / 2, bw, Math.max(1, rh - gap));
          m += take; rest -= take;
        }
      }
      // time across a piece
      const F = s.F, exact = s.shown === F;
      const colsAt = [];
      if (exact && F === 24) {
        for (let hr = 0; hr <= 24; hr += 6) colsAt.push([hr / 24, `${String(hr % 24).padStart(2, '0')}:00`]);
      } else if (exact && F % 24 === 0) {
        const nd = F / 24, step = Math.max(1, Math.ceil(nd / Math.max(1, Math.floor(gw / (narrow ? 30 : 40)))));
        // label each day band (shaded above, under the blocks) in its middle
        for (let d = 0; d < nd; d++) {
          if (d % step === 0) colsAt.push([(d + 0.5) / nd, F % 168 === 0 ? (nd === 7 ? DOW[d % 7] : `${DOW[d % 7]}${narrow ? '' : ' ' + (Math.floor(d / 7) + 1)}`) : `day ${d + 1}`]);
        }
      } else {
        const hs = s.shown, step = [1, 2, 3, 6, 12, 24, 48, 96, 168].find((q) => (q / hs) * gw >= 44) || 168;
        for (let hr = 0; hr < hs; hr += step) colsAt.push([hr / hs, hr < 48 ? `+${hr} h` : `+${Math.round(hr / 24)} d`]);
      }
      for (const [f, txt] of colsAt) {
        const x = left + f * gw;
        label(ctx, txt, x, top + gh + 6, { align: 'center', base: 'top', size: 10 });
        if (exact && F === 24) { ctx.fillStyle = alpha(t.muted, 0.18); ctx.fillRect(x, top, 1, gh); ctx.fillStyle = t.signal; }
      }
      // rows: which week each piece starts in
      const minGap = 14;
      let lastY = -1e9, lastWk = -1;
      for (let r = 0; r < Math.ceil(rows); r++) {
        const y = top + r * rh, wk = Math.floor((r * Fm) / (7 * 24 * 60)) + 1;
        if (wk === lastWk || y - lastY < minGap) continue;
        label(ctx, String(wk), left - 6, y + Math.min(rh, 14) / 2, { align: 'right', base: 'middle', size: 10 });
        lastY = y; lastWk = wk;
      }
      label(ctx, 'week', left - 6, top - 6, { align: 'right', size: 10 });
      label(ctx, 'time within the piece →', left + gw, top + gh + 22, { align: 'right', base: 'top', size: 10 });
      label(ctx, `each row is ${foldWords(Math.round(s.shown) === F ? F : Math.round(s.shown))} · time runs across`, left, top - 14, { color: t.ink, size: 12, font: 'sans', weight: '600' });
    },
  });
}
/* --------------------------------------------- learner scalograms (fine) */
const resCache = new Map();
export function learnerResult(l) {
  if (!resCache.has(l.id)) resCache.set(l.id, fineCWT(l.fine, l.blocks));
  return resCache.get(l.id);
}

const SPANS = { all: HOURS, month: 28 * 24, week: 7 * 24, day: 24 };
const MIN_SPAN = 12;

/**
 * Zoomable scalogram: activity strip on top, scalogram (20 min … 8 weeks, log)
 * below, period axis on the right. No slider: zoom with the span buttons, a
 * pinch, Ctrl/⌘ + scroll, double-click (Shift + double-click zooms out) or + / −;
 * move along by dragging or scrolling sideways. A thin track at the very top
 * shows where the window sits in the 26 weeks.
 */
function scaloViewer(canvas, spanBtns) {
  const s = { fine: null, res: null, t0: 0, span: HOURS, hover: null, busy: false, anim: null, marks: [] };
  let L = null;
  const layout = (w, h) => {
    const left = 12, right = 64, top = 16;
    const aH = Math.round(h * 0.12);
    const gy = top + aH + 10, gh = h - gy - 28, gw = w - left - right;
    return { left, right, top, aH, gy, gh, gw };
  };
  const fig = canvasFig(canvas, ({ ctx, w, h }) => {
    const t = theme();
    ctx.clearRect(0, 0, w, h);
    L = layout(w, h);
    const { left, top, aH, gy, gh, gw } = L;
    const t0 = s.t0, t1 = s.t0 + s.span;
    // where the window sits in the whole course
    ctx.fillStyle = t.rule; ctx.fillRect(left, 5, gw, 4);
    ctx.fillStyle = s.span < HOURS * 0.99 ? t.ink : t.faint;
    ctx.fillRect(left + (t0 / HOURS) * gw, 5, Math.max(3, (s.span / HOURS) * gw), 4);
    if (!s.res) return;
    drawActivity(ctx, s.fine, t0, t1, left, top, gw, aH);
    drawFineScalogram(ctx, s.res, t0, t1, left, gy, gw, gh);
    ctx.strokeStyle = t.rule; ctx.strokeRect(left + 0.5, gy + 0.5, gw - 1, gh - 1);
    // period axis on the right, with guide lines at 1 hour, 1 day, 1 week
    ctx.save();
    ctx.font = `11px ${t.mono}`; ctx.textBaseline = 'middle';
    for (const [P, txt] of FINE_TICKS) {
      const y = fineY(P, gy, gh);
      ctx.fillStyle = t.muted; ctx.fillRect(left + gw + 1, y, 4, 1); ctx.fillText(txt, left + gw + 8, y);
      if (FINE_GUIDES.includes(P)) {
        ctx.strokeStyle = alpha(t.ink, 0.35); ctx.setLineDash([2, 4]);
        ctx.beginPath(); ctx.moveTo(left, y + 0.5); ctx.lineTo(left + gw, y + 0.5); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    // periods to look at (Part 7 points at them): a line across, a pointer and a bold label
    for (const P of s.marks) {
      const y = Math.round(fineY(P, gy, gh)) + 0.5;
      ctx.strokeStyle = alpha(t.ink, 0.7); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(left + gw, y); ctx.stroke();
      ctx.fillStyle = t.wavelet;
      ctx.beginPath(); ctx.moveTo(left + gw + 1, y); ctx.lineTo(left + gw + 7, y - 5); ctx.lineTo(left + gw + 7, y + 5); ctx.fill();
      ctx.fillStyle = t.paper; ctx.fillRect(left + gw + 8, y - 8, 56, 16);
      label(ctx, (FINE_TICKS.find(([q]) => Math.abs(q - P) < 1e-6) || [0, formatHours(P)])[1], left + gw + 10, y, { base: 'middle', color: t.wavelet, size: 11, font: 'sans', weight: '700' });
    }
    ctx.restore();
    timeAxis(ctx, t0, t1, left, gy + gh + 6, gw);
    if (s.hover && s.hover.tt >= t0 && s.hover.tt <= t1) {
      const { tt, P } = s.hover;
      const px = left + ((tt - t0) / s.span) * gw, py = fineY(P, gy, gh);
      ctx.strokeStyle = t.ink; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px, gy + gh); ctx.moveTo(left, py); ctx.lineTo(left + gw, py); ctx.stroke();
      const txt = `${formatWhen(tt)} · ${formatHours(P)} rhythm`;
      ctx.font = `12px ${t.mono}`;
      const tw = ctx.measureText(txt).width;
      const bx = clamp(px + 10, left, left + gw - tw - 12), by = clamp(py - 26, gy + 4, gy + gh - 24);
      ctx.fillStyle = alpha(t.paper, 0.95); ctx.fillRect(bx, by, tw + 12, 20);
      ctx.fillStyle = t.ink; ctx.textBaseline = 'middle'; ctx.fillText(txt, bx + 6, by + 10);
    }
    if (s.busy) {
      ctx.fillStyle = alpha(t.paper, 0.55); ctx.fillRect(left, gy, gw, gh);
      label(ctx, 'updating…', left + gw / 2, gy + gh / 2, { align: 'center', base: 'middle', color: t.ink, size: 13, font: 'sans', weight: '600' });
    }
  });

  // ---- the view
  const fit = (t0, span) => { span = clamp(span, MIN_SPAN, HOURS); return [clamp(t0, 0, HOURS - span), span]; };
  const syncBtns = () => spanBtns.forEach((b) => b.setAttribute('aria-checked', Math.abs(Math.log(s.span / SPANS[b.dataset.span])) < 0.03));
  const setView = (t0, span) => { [s.t0, s.span] = fit(t0, span); syncBtns(); fig.redraw(); };
  const zoomAround = (tt, span) => { const f = (tt - s.t0) / s.span; span = clamp(span, MIN_SPAN, HOURS); return [tt - f * span, span]; };
  const animateTo = (t0, span) => {
    [t0, span] = fit(t0, span);
    if (reducedMotion()) { s.anim = null; setView(t0, span); return; }
    const a = { c: s.t0 + s.span / 2, span: s.span }, c = t0 + span / 2, start = performance.now(), dur = 450;
    const id = {}; s.anim = id;
    const step = (now) => {
      if (s.anim !== id) return;
      const q = Math.min(1, (now - start) / dur), e = q * q * (3 - 2 * q);
      const sp = a.span * Math.pow(span / a.span, e);
      setView(a.c + (c - a.c) * e - sp / 2, sp);
      if (q < 1) requestAnimationFrame(step); else s.anim = null;
    };
    requestAnimationFrame(step);
  };
  const timeAt = (px) => s.t0 + clamp((px - L.left) / L.gw, 0, 1) * s.span;
  spanBtns.forEach((b) => b.addEventListener('click', () => {
    const span = SPANS[b.dataset.span];
    const c = s.hover ? s.hover.tt : s.t0 + s.span / 2;
    animateTo(c - span / 2, span);
  }));

  // ---- pointer: drag to move along, pinch to zoom, tap or hover for readouts
  const pts = new Map();
  let drag = null, pinch = null;
  const hit = (px, py) => {
    if (!L || px < L.left || px > L.left + L.gw || py < L.top || py > L.gy + L.gh) return null;
    return { tt: timeAt(px), P: py >= L.gy ? fineYPeriod(py, L.gy, L.gh) : FINE_PERIODS[0] };
  };
  const startPinch = () => {
    const [a, b] = [...pts.values()];
    const mx = (a[0] + b[0]) / 2;
    pinch = { d: Math.max(20, Math.abs(a[0] - b[0])), span: s.span, tt: timeAt(mx) };
    drag = null;
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (!L) return;
    s.anim = null;
    const p = local(canvas, e);
    pts.set(e.pointerId, p);
    canvas.setPointerCapture(e.pointerId);
    if (pts.size === 2) startPinch();
    else if (pts.size === 1) drag = { x: p[0], y: p[1], t0: s.t0, moved: false, touch: e.pointerType !== 'mouse' };
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = local(canvas, e);
    if (pts.has(e.pointerId)) pts.set(e.pointerId, p);
    if (pinch && pts.size >= 2) {
      const [a, b] = [...pts.values()];
      const d = Math.max(20, Math.abs(a[0] - b[0])), mx = (a[0] + b[0]) / 2;
      const span = clamp(pinch.span * (pinch.d / d), MIN_SPAN, HOURS);
      setView(pinch.tt - ((mx - L.left) / L.gw) * span, span);
      return;
    }
    if (drag) {
      if (Math.abs(p[0] - drag.x) > 3) drag.moved = true;
      if (drag.moved && s.span < HOURS) { setView(drag.t0 - ((p[0] - drag.x) / L.gw) * s.span, s.span); canvas.style.cursor = 'grabbing'; }
      if (drag.touch) return;
    }
    s.hover = hit(...p);
    canvas.style.cursor = drag ? canvas.style.cursor : s.hover && s.span < HOURS ? 'grab' : '';
    fig.redraw();
  });
  const end = (e) => {
    const was = drag;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (pts.size === 0) drag = null;
    canvas.style.cursor = '';
    if (was && !was.moved && was.touch && e.type === 'pointerup') { s.hover = hit(was.x, was.y); fig.redraw(); }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !drag) { s.hover = null; fig.redraw(); } });
  canvas.addEventListener('dblclick', (e) => {
    const h = hit(...local(canvas, e));
    if (!h) return;
    animateTo(...zoomAround(h.tt, e.shiftKey ? s.span * 4 : s.span / 4));
  });
  // Ctrl/⌘ + scroll (and trackpad pinch) zooms; sideways scroll moves along.
  // Plain vertical scrolling is left alone so the page still scrolls.
  canvas.addEventListener('wheel', (e) => {
    if (!L) return;
    const [px] = local(canvas, e);
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault(); s.anim = null;
      setView(...zoomAround(timeAt(px), s.span * Math.exp(clamp(e.deltaY, -60, 60) * 0.012)));
    } else if (s.span < HOURS && (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey)) {
      e.preventDefault(); s.anim = null;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      setView(s.t0 + (d / L.gw) * s.span, s.span);
    }
  }, { passive: false });
  // keys: arrows move the readout (and the window with it); + / − zoom; 0 shows everything
  canvas.addEventListener('keydown', (e) => {
    const hv = s.hover || { tt: s.t0 + s.span / 2, P: 24 };
    if (e.key === '+' || e.key === '=') animateTo(...zoomAround(hv.tt, s.span / 2));
    else if (e.key === '-' || e.key === '_') animateTo(...zoomAround(hv.tt, s.span * 2));
    else if (e.key === '0') animateTo(0, HOURS);
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      if (e.key === 'ArrowLeft') hv.tt = Math.max(0, hv.tt - s.span / 40);
      if (e.key === 'ArrowRight') hv.tt = Math.min(HOURS, hv.tt + s.span / 40);
      if (e.key === 'ArrowUp') hv.P = Math.min(FINE_PERIODS[FINE_PERIODS.length - 1], hv.P * 1.15);
      if (e.key === 'ArrowDown') hv.P = Math.max(FINE_PERIODS[0], hv.P / 1.15);
      s.hover = hv;
      if (hv.tt < s.t0) setView(hv.tt, s.span);
      else if (hv.tt > s.t0 + s.span) setView(hv.tt - s.span, s.span);
      else fig.redraw();
    } else return;
    e.preventDefault();
  });
  syncBtns();
  return {
    set(fine, res) { s.fine = fine; s.res = res; s.busy = false; fig.redraw(); },
    busy(b) { s.busy = b; fig.redraw(); },
    mark(list) { s.marks = list; fig.redraw(); },
    zoomTo(span, c = s.t0 + s.span / 2) { animateTo(c - span / 2, span); },
  };
}

export function initLearners(canvas, learners) {
  const tabs = document.getElementById('learner-tabs');
  const view = scaloViewer(canvas, document.querySelectorAll('#fig-learners [data-span]'));
  // The first pattern is a worked example; for the others the reader predicts
  // the features before revealing the description.
  const prompt = document.getElementById('learner-prompt');
  const read = document.getElementById('learner-read');
  const reveal = document.getElementById('learner-reveal');
  const LABELS = ['Show the description', 'Hide the description'];
  fixedLabels(reveal, LABELS);
  const revealed = new Set([0]);
  let cur = 0;
  const showRead = () => {
    const open = revealed.has(cur), l = learners[cur];
    read.hidden = !open;
    reveal.hidden = cur === 0;
    reveal.textContent = LABELS[open ? 1 : 0];
    reveal.setAttribute('aria-expanded', open);
    canvas.setAttribute('aria-label', `${l.name}: activity over the course and scalogram from 20 minutes to 8 weeks. ${l.tagline}${open ? ' ' + l.read : ''}`);
  };
  reveal.addEventListener('click', () => {
    if (revealed.has(cur)) revealed.delete(cur); else revealed.add(cur);
    showRead();
  });
  const show = (i) => {
    const l = learners[i];
    cur = i;
    document.getElementById('learner-name').textContent = l.name;
    document.getElementById('learner-tagline').textContent = l.tagline;
    prompt.textContent = i === 0
      ? 'Worked example.'
      : 'Before revealing the description: which features does the scalogram contain, and at which periods?';
    read.textContent = l.read;
    showRead();
    [...tabs.children].forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; });
    view.set(l.fine, learnerResult(l));
  };
  learners.forEach((l, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.role = 'tab'; b.textContent = l.name;
    b.setAttribute('aria-controls', 'learner-canvas');
    b.addEventListener('click', () => show(i));
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + learners.length) % learners.length;
      show(n); tabs.children[n].focus();
    });
    tabs.appendChild(b);
  });
  show(0);
}

/* ---------------------------------------------- leaving and coming back */
export function rhythmRows(learners, ids = ['fading', 'return']) {
  return ids.map((id) => learners.findIndex((l) => l.id === id)).filter((i) => i >= 0).map((i) => {
    const l = learners[i], res = learnerResult(l);
    // band strength per day, averaged over a centred 7-day window so single long
    // sittings don't read as a routine
    const smooth = (a) => Float32Array.from(a, (_, d) => {
      let s = 0, n = 0;
      for (let k = Math.max(0, d - 3); k <= Math.min(DAYS - 1, d + 3); k++) { s += a[k]; n++; }
      return s / n;
    });
    const day = smooth(bandDaily(res, 18, 30));      // the 1-day rhythm
    const wk = smooth(bandDaily(res, 132, 228));     // the 1-week rhythm
    let early = 0;
    for (let t = 7; t < 28; t++) early += day[t];
    early /= 21;
    let last = 0;
    for (let t = 0; t < DAYS; t++) if (l.daily[t] > 0) last = t;
    // first day after week 2 that the daily rhythm stays below 40% of its early level
    // for three weeks (long enough that one missed weekly session doesn't count)
    const HOLD = 21;
    let drop = -1;
    for (let t = 14; t < DAYS - HOLD && drop < 0; t++) {
      let ok = true;
      for (let k = 0; k < HOLD; k++) if (day[t + k] > early * 0.4) { ok = false; break; }
      if (ok && t <= last) drop = t;
    }
    return { l, day, wk, early, last, drop };
  });
}

export function initLeave(canvas, learners) {
  const rows = rhythmRows(learners);
  if (!rows.length) { document.getElementById('fig-leave').hidden = true; return; }
  rows.forEach((r) => { r.max = Math.max(...r.day, ...r.wk) || 1; });
  canvasFig(canvas, ({ ctx, w, h }) => {
    const t = theme();
    ctx.clearRect(0, 0, w, h);
    const left = 16, right = 16, top = 10;
    const gw = w - left - right;
    const rowH = (h - top - 30) / rows.length;
    const X = (d) => left + ((d + 0.5) / DAYS) * gw;
    rows.forEach((r, k) => {
      const y0 = top + k * rowH;
      const lh = rowH - 54;
      const yb = y0 + 22 + lh;
      label(ctx, r.l.name, left, y0 + 12, { color: t.ink, font: 'sans', size: 13, weight: '600' });
      for (let wk = 0; wk <= WEEKS; wk += 1) { ctx.fillStyle = alpha(t.faint, wk % 4 === 0 ? 0.9 : 0.4); ctx.fillRect(left + (wk / WEEKS) * gw, y0 + 22, 1, lh + 26); }
      const line = (arr, col, width, dash = []) => {
        ctx.beginPath();
        smoothPath(ctx, Array.from({ length: DAYS }, (_, d) => [X(d), yb - (arr[d] / r.max) * lh]));
        ctx.setLineDash(dash); ctx.strokeStyle = col; ctx.lineWidth = width; ctx.stroke(); ctx.setLineDash([]);
      };
      line(r.wk, t.ink, 1.6, [4, 3]);
      line(r.day, t.signal, 2.5);
      const tickW = Math.max(1.5, gw / DAYS - 1);
      for (let d = 0; d < DAYS; d++) if (r.l.daily[d] > 0) { ctx.fillStyle = alpha(t.ink, 0.65); ctx.fillRect(X(d) - tickW / 2, yb + 8, tickW, 12); }
      if (r.drop >= 0) {
        ctx.strokeStyle = t.accent; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(X(r.drop), y0 + 22); ctx.lineTo(X(r.drop), yb + 20); ctx.stroke();
        label(ctx, `daily rhythm breaks · week ${Math.floor(r.drop / 7) + 1}`, X(r.drop) + 5, y0 + 30, { color: t.accent, size: 11 });
      }
      if (r.last < DAYS - 21) {
        ctx.strokeStyle = t.ink; ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(X(r.last), y0 + 40); ctx.lineTo(X(r.last), yb + 20); ctx.stroke(); ctx.setLineDash([]);
        label(ctx, `last login · week ${Math.floor(r.last / 7) + 1}`, X(r.last) + 5, y0 + 48, { color: t.ink, size: 11 });
      }
    });
    weekAxis(ctx, left, h - 18, gw, DAYS);
    label(ctx, 'week', left, h - 4, { size: 10 });
    const lgx = w - right - 236;
    ctx.fillStyle = t.signal; ctx.fillRect(lgx, top + 6, 18, 3);
    label(ctx, '1-day rhythm', lgx + 24, top + 11);
    ctx.fillStyle = t.ink; ctx.fillRect(lgx + 128, top + 6, 18, 2);
    label(ctx, '1-week rhythm', lgx + 152, top + 11);
  });
}

/* ----------------------------------------------------- invent a learner */
// Build a learner one clock at a time, in seven steps that unlock the sandbox:
//  1 a day        one row of 24 hours, repeated every day of the course (band at 1 day)
//  2 a week       the row opens into seven, one per weekday (band at 1 week)
//  3 the 26 weeks a strip of week boxes, each on or off (band at 2 weeks, holes)
//  4 two routines a second typical week, B; week boxes cycle off → A → B
//  5 minutes      how each sitting is broken up (the scalogram zooms to one day)
//  6 loose timing how closely the timetable is kept
//  7 free play    examples to start from
// Each step adds marks to the same editor (rows unfold, panels slide in) rather
// than swapping it, and points at the period row of the scalogram to watch.
// The painting becomes study blocks, exactly like the simulated learners, and
// goes through the same analysis (fineCWT) into the same zoomable scalogram.
const STYLES = { whole: null, '25-5': [25, 5], '10-10': [10, 10] };
const LOOSE = [[0, 0], [20, 0.1], [60, 0.25]];      // [timing jitter in minutes, share of sittings skipped]

// run starts (hours) in one day's row
const runStarts = (g, d) => {
  const out = [];
  for (let h = 0; h < 24; h++) if (g[d * 24 + h] && !(h ? g[d * 24 + h - 1] : g[d * 24 + 23] && g[d * 24])) out.push(h);
  return out;
};
const rowEq = (g, a, b) => { for (let h = 0; h < 24; h++) if (g[a * 24 + h] !== g[b * 24 + h]) return false; return true; };
const gridEq = (a, b) => a.every((v, i) => v === b[i]);
const alternates = (weeks, ok) => {
  for (let i = 0; i + 5 < weeks.length; i++) {
    let run = true;
    for (let j = i; j < i + 5 && run; j++) run = ok(weeks[j], weeks[j + 1]);
    if (run) return true;
  }
  return false;
};

const STAGES = [
  {
    short: 'A day', title: 'A day', zoom: 'month', marks: () => [24, 12],
    text: 'The simplest case is a learner who studies at exactly the same hours every day for all 26 weeks. Click or drag on the hours to select them; click a selected hour to clear it. The scalogram shows a band at 1 day and almost nothing else: a perfectly regular daily habit.',
    try: 'Add a second sitting about 12 hours after the first; a second band appears at 12 hours. With a gap of exactly 12 hours the 1-day band disappears, because the day consists of two identical halves.',
    goal: (st) => {
      const s = runStarts(st.grid[0], 0);
      return s.some((a) => s.some((b) => { const d = (b - a + 24) % 24; return d >= 10 && d <= 14; }));
    },
    show: (st) => {
      const g = st.grid[0], s = runStarts(g, 0), h0 = s.length ? s[0] : 8;
      for (let d = 0; d < 7; d++) { g[d * 24 + h0] = 1; g[d * 24 + ((h0 + 11) % 24)] = 1; }   // 11 h: both bands show
    },
  },
  {
    short: 'A week', title: 'A week', zoom: 'all', marks: () => [168],
    text: 'Real weeks are not seven identical days. The day is now expanded into a week, one row per day, each initially a copy. While every row is identical, there is no 1-week rhythm to detect.',
    try: 'Clear the weekend, or any other days. The week now has a repeating structure, and a band appears at 1 week.',
    goal: (st) => { const g = st.grid[0]; return g.some(Boolean) && [1, 2, 3, 4, 5, 6].some((d) => !rowEq(g, 0, d)); },
    show: (st) => {
      const g = st.grid[0];
      if (!g.some(Boolean)) for (let d = 0; d < 5; d++) g[d * 24 + 20] = 1;
      for (const d of [5, 6]) for (let h = 0; h < 24; h++) g[d * 24 + h] = 0;
    },
  },
  {
    short: '26 weeks', title: 'The 26 weeks', zoom: 'all', marks: () => [336],
    text: 'Below the week is the whole course: one box for each of the 26 weeks, all following the week above. Click a box to remove that week and again to restore it. An empty week produces a gap across every row of the scalogram.',
    try: 'Remove every other week and examine the 2-week row: a rhythm longer than any calendar week.',
    goal: (st) => alternates(st.weeks, (a, b) => !a !== !b),
    show: (st) => { for (let w = 0; w < WEEKS; w++) st.weeks[w] = w % 2 ? 0 : st.weeks[w] || 1; },
  },
  {
    short: 'Two routines', title: 'Two routines', zoom: 'all', marks: () => [24, 168],
    text: 'Routines change over a course. A second typical week, Routine B, is now available, and clicking a week box cycles it through off, A and B.',
    try: 'Give Routine B different hours, then assign it to the second half of the course. One set of bands ends and another begins.',
    goal: (st) => st.grid[1].some(Boolean) && !gridEq(st.grid[0], st.grid[1]) && st.weeks.filter((v) => v === 2).length >= 4,
    show: (st) => {
      const B = st.grid[1];
      if (!B.some(Boolean) || gridEq(st.grid[0], B)) {
        B.fill(0);
        for (let h = 14; h < 17; h++) B[6 * 24 + h] = 1;              // one long Sunday afternoon
        if (gridEq(st.grid[0], B)) { B.fill(0); for (let d = 0; d < 5; d++) B[d * 24 + 7] = 1; }
      }
      for (let w = 13; w < WEEKS; w++) st.weeks[w] = 2;
    },
  },
  {
    short: 'Minutes', title: 'Inside a sitting', zoom: 'day', marks: (st) => [st.style === '10-10' ? 1 / 3 : 0.5],
    text: 'So far every sitting has been one continuous block. The scalogram is now zoomed to half a day, where rhythms within a sitting appear along the bottom. A continuous sitting registers only at its start and end.',
    try: 'Choose 25 min on, 5 off. A dark streak runs along the 30-minute row for the length of the sitting: one cycle of work and break. Longer sittings show it most clearly.',
    goal: (st) => st.style !== 'whole',
    show: (st) => {
      st.style = '25-5';
      // stretch short sittings to three hours, enough cycles to see
      for (const g of st.grid) for (let d = 0; d < 7; d++) for (const h of runStarts(g, d)) for (let k = 1; k < 3 && h + k < 24; k++) g[d * 24 + h + k] = 1;
    },
  },
  {
    short: 'Loose timing', title: 'Loose timing', zoom: 'all', marks: () => [24],
    text: 'Timetables are rarely kept exactly. Choose how closely this learner follows it: “roughly” moves each sitting by about 20 minutes and skips one in ten; “loosely” moves each by about an hour and skips one in four.',
    try: 'Set it to Loosely. The bands weaken and break into patches, although the underlying routine is unchanged.',
    goal: (st) => st.loose > 0,
    show: (st) => { st.loose = 2; },
  },
  {
    short: 'All controls', title: 'All controls', zoom: 'all', marks: () => [336],
    text: 'All controls are available. Start from one of the examples or continue with the current pattern.',
    try: 'Reconstruct the shift rota from Part 6: two different routines alternating week by week. Its signature is a band at 2 weeks.',
    goal: (st) => st.grid[0].some(Boolean) && st.grid[1].some(Boolean) && !gridEq(st.grid[0], st.grid[1]) &&
      alternates(st.weeks, (a, b) => a && b && a !== b),
    show: (st) => {
      st.grid.forEach((g) => g.fill(0));
      for (let d = 0; d < 5; d++) for (let h = 19; h < 21; h++) st.grid[0][d * 24 + h] = 1;
      for (const d of [0, 2, 4]) for (let h = 13; h < 15; h++) st.grid[1][d * 24 + h] = 1;
      for (let w = 0; w < WEEKS; w++) st.weeks[w] = w % 2 ? 2 : 1;
      st.loose = Math.min(st.loose, 1);                     // loose timing would hide the answer
    },
  },
];

// Geometry of the editor at a step. Numbers only, so two of these can be blended
// while the editor grows from one step to the next.
function paintLayout(w, stage) {
  const narrow = w < 640, pad = 14, labW = narrow ? 18 : 40, gap = 32;
  const two = stage >= 3;                                  // step 4 and on (0-based 3)
  const full = w - 2 * pad - labW;
  const half = (w - 2 * pad - 2 * labW - gap) / 2;
  const aw = narrow || !two ? full : half;
  const cw = aw / 24;
  const rh = narrow ? clamp(cw * 1.05, 13, 18) : clamp(cw * (two ? 0.95 : 0.6), 14, 24);
  const unfold = stage >= 1 ? 1 : 0;
  const A = { x: pad + labW, y: 26, w: aw, rh };
  const bw = narrow ? full : half, brh = narrow ? rh : clamp((half / 24) * 0.95, 14, 24);
  const B = { x: narrow ? pad + labW : pad + 2 * labW + half + gap, y: narrow ? A.y + 7 * rh + 54 : A.y, w: bw, rh: brh, a: two ? 1 : 0 };
  const gBottom = narrow && two ? B.y + 7 * B.rh : A.y + rh * (1 + 6 * unfold);
  const strip = { x: pad + labW, y: gBottom + 56, w: full, h: 30, a: stage >= 2 ? 1 : 0 };
  const height = stage >= 2 ? strip.y + strip.h + 26 : gBottom + 32;
  return { narrow, pad, labW, unfold, A, B, strip, height };
}
const blend = (a, b, e) => {
  if (typeof a === 'number') return a + (b - a) * e;
  if (typeof a !== 'object') return e < 0.5 ? a : b;
  const o = {};
  for (const k in a) o[k] = blend(a[k], b[k], e);
  return o;
};

export function initPaint(canvas, scaloCanvas) {
  const $ = (id) => document.getElementById(id);
  const st = {
    stage: 0,
    grid: [new Uint8Array(7 * 24), new Uint8Array(7 * 24)],
    weeks: new Uint8Array(WEEKS).fill(1),
    style: 'whole', loose: 0,
    hover: null, cursor: { z: 0, r: 0, c: 20 }, focused: false,
    anim: null,                                           // { from, to, start } while the editor grows
  };
  for (let d = 0; d < 7; d++) st.grid[0][d * 24 + 20] = 1;    // start: 8 pm every day
  const saved = [];                                       // the reader's work at each step, for going back
  const snap = () => ({ grid: st.grid.map((g) => g.slice()), weeks: st.weeks.slice(), style: st.style, loose: st.loose });
  const restore = (s) => { st.grid = s.grid.map((g) => g.slice()); st.weeks = s.weeks.slice(); st.style = s.style; st.loose = s.loose; };

  const view = scaloViewer(scaloCanvas, document.querySelectorAll('#fig-paint [data-span]'));
  let L = null, timer = 0;

  // ---- painting → study blocks → scalogram
  const buildBlocks = () => {
    const out = [];
    const [jit, skip] = LOOSE[st.loose], sty = STYLES[st.style];
    for (let w = 0; w < WEEKS; w++) {
      const r = st.weeks[w];
      if (!r) continue;
      const g = st.grid[r - 1];
      for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) {
        if (!g[d * 24 + h] || (h && g[d * 24 + h - 1])) continue;   // start of a run of painted hours
        let len = 1;
        while (h + len < 24 && g[d * 24 + h + len]) len++;
        const slot = (w * 7 + d) * 24 + h;
        const rng = mulberry32(slot * 7919 + 13);               // per sitting, so edits don't reshuffle others
        if (rng() < skip) continue;
        let u = 0; for (let i = 0; i < 6; i++) u += rng();
        const start = slot * 60 + Math.round((u - 3) * 1.41 * jit), end = start + len * 60;
        if (!sty) { out.push([start, len * 60]); continue; }
        for (let t = start; t < end; t += sty[0] + sty[1]) out.push([t, Math.min(sty[0], end - t)]);
      }
    }
    return out.sort((a, b) => a[0] - b[0]);
  };
  const recompute = () => {
    const blocks = buildBlocks();
    const { fine } = binBlocks(blocks);
    view.set(fine, fineCWT(fine, blocks));
  };
  const schedule = (delay) => {
    clearTimeout(timer);
    view.busy(true);
    // two frames first so "updating…" is on screen before the ~half-second compute
    timer = setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(recompute)), delay);
  };

  // ---- the editor
  const COL = (t) => [null, t.signal, t.ink];
  const zonesOf = (lay, stage) => {
    const z = [{ kind: 'grid', r: 0, ...lay.A, cw: lay.A.w / 24, h: lay.A.rh * (stage ? 7 : 1), rows: stage ? 7 : 1, cols: 24 }];
    if (stage >= 3) z.push({ kind: 'grid', r: 1, ...lay.B, cw: lay.B.w / 24, h: lay.B.rh * 7, rows: 7, cols: 24 });
    if (stage >= 2) z.push({ kind: 'weeks', ...lay.strip, cw: lay.strip.w / WEEKS, rh: lay.strip.h, rows: 1, cols: WEEKS });
    return z;
  };
  const fig = canvasFig(canvas, ({ ctx, w, h }) => {
    const t = theme(), col = COL(t);
    const target = paintLayout(w, st.stage);
    let g = target, wantH = target.height;
    if (st.anim) {
      const from = paintLayout(w, st.anim.from);
      const q = Math.min(1, (performance.now() - st.anim.start) / 650), e = q * q * (3 - 2 * q);
      g = blend(from, target, e);
      wantH = Math.max(from.height, target.height);
    }
    if (Math.abs(h - wantH) > 1) { canvas.style.height = `${wantH}px`; return; }
    L = { ...target, zones: zonesOf(target, st.stage) };
    ctx.clearRect(0, 0, w, h);
    const stage = st.stage, cur = st.focused ? st.cursor : null;
    const ring = (x, y, cw, ch, c) => { ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, cw - 2, ch - 2); };
    const used = [1, 2].map((r) => st.weeks.reduce((a, v) => a + (v === r), 0));

    // a typical-week grid; rows sit `unfold` of the way from stacked to spread out
    const drawGrid = (r, G, unfold, a) => {
      if (a <= 0.01) return;
      ctx.save(); ctx.globalAlpha = a;
      const grid = st.grid[r], cw = G.w / 24;
      const title = r ? 'Routine B: another typical week'
        : stage >= 3 ? 'Routine A: a typical week' : stage >= 1 ? 'A typical week' : 'Every day, for all 26 weeks';
      let tx = G.x;
      if (stage >= 3) { ctx.fillStyle = col[r + 1]; ctx.fillRect(G.x, G.y - 17, 10, 10); tx += 15; }
      label(ctx, title, tx, G.y - 8, { color: t.ink, size: 12, font: 'sans', weight: '600' });
      if (stage >= 3) label(ctx, used[r] ? `${used[r]} wk` : 'not used yet', G.x + G.w, G.y - 8, { align: 'right', size: 10 });
      for (let d = 6; d >= 0; d--) {
        const y = G.y + d * G.rh * unfold;
        if (unfold > 0.02) {
          ctx.save(); ctx.globalAlpha = a * unfold;
          label(ctx, L.narrow ? DOW[d][0] : DOW[d], G.x - 6, y + G.rh / 2, { align: 'right', base: 'middle', size: 10 });
          ctx.restore();
        }
        for (let hr = 0; hr < 24; hr++) {
          const x = G.x + hr * cw;
          ctx.fillStyle = grid[d * 24 + hr] ? col[r + 1] : t.paper;
          ctx.fillRect(x + 0.5, y + 0.5, cw - 1, G.rh - 1);
          if (!grid[d * 24 + hr]) { ctx.fillStyle = alpha(t.faint, hr % 6 < 3 ? 0.55 : 0.35); ctx.fillRect(x + 0.5, y + 0.5, cw - 1, G.rh - 1); }
        }
      }
      const bottom = G.y + G.rh * (1 + 6 * unfold);
      for (let hr = 0; hr <= 24; hr += 6) {
        const x = G.x + hr * cw;
        ctx.fillStyle = t.muted; ctx.fillRect(x, bottom + 1, 1, 4);
        label(ctx, L.narrow ? String(hr) : `${String(hr).padStart(2, '0')}:00`, clamp(x, G.x + 10, G.x + G.w - 10), bottom + 15, { align: 'center', size: 10 });
      }
      ctx.restore();
    };
    drawGrid(0, g.A, g.unfold, 1);
    // panels coming or going fade on a curve, so they are nearly gone before anything slides past them
    drawGrid(1, g.B, 1, g.B.a ** 3);

    // the 26 weeks
    const S = g.strip;
    if (S.a > 0.01) {
      ctx.save(); ctx.globalAlpha = S.a ** 3;
      const cw = S.w / WEEKS;
      label(ctx, stage >= 3 ? 'The 26 weeks: click a week to cycle it off → A → B' : 'The 26 weeks: click a week to turn it off or on',
        S.x, S.y - 10, { color: t.ink, size: 12, font: 'sans', weight: '600' });
      for (let wk = 0; wk < WEEKS; wk++) {
        const x = S.x + wk * cw, v = st.weeks[wk];
        if (v) { ctx.fillStyle = col[v]; ctx.fillRect(x + 1, S.y, cw - 2, S.h); }
        else { ctx.strokeStyle = t.faint; ctx.lineWidth = 1; ctx.strokeRect(x + 1.5, S.y + 0.5, cw - 3, S.h - 1); }
        if (v && stage >= 3 && cw >= 13) label(ctx, v === 1 ? 'A' : 'B', x + cw / 2, S.y + S.h / 2 + 0.5, { align: 'center', base: 'middle', size: 11, font: 'sans', weight: '600', color: t.paper });
        const every = cw >= 24 ? 2 : 4;
        if ((wk % every === 0 && WEEKS - 1 - wk > every / 2) || wk === WEEKS - 1) label(ctx, String(wk + 1), x + cw / 2, S.y + S.h + 13, { align: 'center', size: 10 });
      }
      label(ctx, 'wk', S.x - 6, S.y + S.h + 13, { align: 'right', size: 10 });
      ctx.restore();
    }

    if (!st.anim) L.zones.forEach((zn, zi) => {
      const rh = zn.kind === 'weeks' ? zn.h : zn.rh;
      const hv = st.hover && st.hover.z === zi ? st.hover : null;
      if (hv) ring(zn.x + hv.c * zn.cw, zn.y + hv.r * rh, zn.cw, rh, alpha(t.ink, 0.6));
      if (cur && cur.z === zi) ring(zn.x + cur.c * zn.cw, zn.y + cur.r * rh, zn.cw, rh, t.wavelet);
    });
  });
  const animate = () => {
    if (!st.anim) return;
    fig.redraw();
    if (performance.now() - st.anim.start < 650) requestAnimationFrame(animate);
    else { st.anim = null; fig.redraw(); }
  };

  // ---- editing
  const cellAt = (px, py) => {
    if (!L || st.anim) return null;
    for (let z = 0; z < L.zones.length; z++) {
      const zn = L.zones[z];
      if (px >= zn.x && px < zn.x + zn.w && py >= zn.y && py < zn.y + zn.h) {
        return { z, r: zn.kind === 'weeks' ? 0 : Math.floor((py - zn.y) / zn.rh), c: Math.floor((px - zn.x) / zn.cw) };
      }
    }
    return null;
  };
  const get = ({ z, r, c }) => (L.zones[z].kind === 'weeks' ? st.weeks[c] : st.grid[L.zones[z].r][r * 24 + c]);
  const set = ({ z, r, c }, v) => {
    if (get({ z, r, c }) === v) return false;
    const zn = L.zones[z];
    if (zn.kind === 'weeks') st.weeks[c] = v;
    else if (st.stage === 0) for (let d = 0; d < 7; d++) st.grid[0][d * 24 + c] = v;   // one row stands for every day
    else st.grid[zn.r][r * 24 + c] = v;
    return true;
  };
  const flip = (cell) => (L.zones[cell.z].kind === 'weeks' ? (st.stage >= 3 ? (get(cell) + 1) % 3 : get(cell) ? 0 : 1) : 1 - get(cell));
  let paint = null;                                       // { z, v } while dragging
  const presetBtns = document.querySelectorAll('#fig-paint [data-preset]');
  // any hand edit means the example no longer describes the picture
  const unpress = () => presetBtns.forEach((b) => b.setAttribute('aria-pressed', false));
  const edited = (delay) => { unpress(); checkGoal(); fig.redraw(); schedule(delay); };
  canvas.addEventListener('pointerdown', (e) => {
    const c = cellAt(...local(canvas, e));
    if (!c) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    paint = { z: c.z, v: flip(c) };
    set(c, paint.v); st.cursor = c;
    edited(450);
  });
  canvas.addEventListener('pointermove', (e) => {
    const c = cellAt(...local(canvas, e));
    if (paint) {
      if (c && c.z === paint.z && set(c, paint.v)) edited(450);
      return;
    }
    const same = c && st.hover && c.z === st.hover.z && c.r === st.hover.r && c.c === st.hover.c;
    if (!same) { st.hover = c; fig.redraw(); }
  });
  const end = () => { if (paint) { paint = null; schedule(40); } };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', () => { if (!paint && st.hover) { st.hover = null; fig.redraw(); } });
  canvas.addEventListener('focus', () => { st.focused = true; fig.redraw(); });
  canvas.addEventListener('blur', () => { st.focused = false; fig.redraw(); });
  // keys: arrows move the cursor (down past the last row goes on to the next panel), space or Enter paints
  canvas.addEventListener('keydown', (e) => {
    if (!L) return;
    const c = st.cursor;
    if (c.z >= L.zones.length) Object.assign(c, { z: 0, r: 0 });
    const zn = L.zones[c.z];
    c.r = Math.min(c.r, zn.rows - 1);
    if (e.key === 'ArrowLeft') c.c = Math.max(0, c.c - 1);
    else if (e.key === 'ArrowRight') c.c = Math.min(zn.cols - 1, c.c + 1);
    else if (e.key === 'ArrowDown') {
      if (c.r < zn.rows - 1) c.r++;
      else if (c.z < L.zones.length - 1) { c.z++; c.r = 0; c.c = Math.min(c.c, L.zones[c.z].cols - 1); }
    } else if (e.key === 'ArrowUp') {
      if (c.r > 0) c.r--;
      else if (c.z > 0) { c.z--; c.r = L.zones[c.z].rows - 1; c.c = Math.min(c.c, L.zones[c.z].cols - 1); }
    } else if (e.key === ' ' || e.key === 'Enter') { set(c, flip(c)); edited(300); }
    else return;
    e.preventDefault();
    fig.redraw();
  });

  // ---- the minute-scale controls
  const styleSel = $('paint-style'), looseSel = $('paint-loose');
  const syncControls = () => { styleSel.value = st.style; looseSel.value = String(st.loose); };
  styleSel.addEventListener('change', () => { st.style = styleSel.value; view.mark(STAGES[st.stage].marks(st)); edited(0); });
  looseSel.addEventListener('change', () => { st.loose = +looseSel.value; edited(0); });

  // ---- examples (step 7)
  const on = (g, days, h0, h1) => { for (const d of days) for (let h = h0; h < h1; h++) g[d * 24 + h] = 1; };
  const weeks = (f) => { for (let w = 0; w < WEEKS; w++) st.weeks[w] = f(w); };
  const PRESETS = {
    clear: () => {},
    evenings: ([A]) => { on(A, [0, 1, 2, 3, 4], 20, 21); weeks(() => 1); },
    weekends: ([A]) => { on(A, [5], 10, 13); on(A, [6], 16, 17); weeks(() => 1); },
    alternate: ([A]) => { on(A, [0, 2, 4], 19, 20); weeks((w) => (w % 2 ? 0 : 1)); },
    switch: ([A, B]) => { on(A, [5], 13, 16); on(B, [0, 1, 2, 3, 4], 6, 7); weeks((w) => (w < 13 ? 1 : 2)); },
    break: ([A]) => { on(A, [0, 1, 3], 20, 21); on(A, [5], 9, 11); weeks((w) => (w >= 8 && w < 14 ? 0 : 1)); },
    cram: ([A]) => { on(A, [3, 4, 5, 6], 21, 24); weeks((w) => (w % 4 === 3 ? 1 : 0)); },
  };
  presetBtns.forEach((b) => b.addEventListener('click', () => {
    st.grid.forEach((g) => g.fill(0)); st.weeks.fill(0);
    PRESETS[b.dataset.preset](st.grid);
    edited(0);
    presetBtns.forEach((x) => x.setAttribute('aria-pressed', x === b));
  }));

  // ---- the steps
  const stepBtns = [...document.querySelectorAll('#paint-steps button')];
  const els = {
    num: $('paint-step-num'), title: $('paint-step-title'), text: $('paint-step-text'),
    try: $('paint-step-try'), goal: $('paint-step-goal'), show: $('paint-show'),
    back: $('paint-back'), next: $('paint-next'),
  };
  fixedLabels(els.next, STAGES.slice(1).map((S) => `Next: ${S.title.toLowerCase()} →`));
  const gated = document.querySelectorAll('#fig-paint [data-from]');
  function checkGoal() {
    const met = STAGES[st.stage].goal(st);
    els.goal.classList.toggle('met', met);
    els.goal.setAttribute('aria-label', met ? 'done' : 'to do');
    els.next.classList.toggle('ready', met);
  }
  const zoomFor = (k) => {
    if (STAGES[k].zoom !== 'day') return view.zoomTo(SPANS[STAGES[k].zoom], HOURS / 2);
    // half a day in the middle of the course, centred on a sitting
    const b = buildBlocks().find(([s]) => s >= 12 * 168 * 60) || buildBlocks()[0];
    view.zoomTo(12, b ? b[0] / 60 + 1.5 : HOURS / 2);
  };
  function go(k, { animate: anim = true } = {}) {
    k = clamp(k, 0, STAGES.length - 1);
    const from = st.stage;
    if (k === from && anim) return;
    if (k > from) for (let i = from; i < k; i++) saved[i] = snap();      // keep the reader's work at each step
    else if (k < from && saved[k]) restore(saved[k]);
    st.stage = k;
    const S = STAGES[k];
    els.num.textContent = `Step ${k + 1} of ${STAGES.length}`;
    els.title.textContent = S.title;
    els.text.textContent = S.text;
    els.try.textContent = S.try;
    els.back.disabled = k === 0;
    els.next.hidden = k === STAGES.length - 1;
    if (k < STAGES.length - 1) els.next.textContent = `Next: ${STAGES[k + 1].title.toLowerCase()} →`;
    stepBtns.forEach((b, i) => { b.classList.toggle('done', i < k); if (i === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    gated.forEach((el) => { el.hidden = k + 1 < +el.dataset.from; });
    canvas.setAttribute('aria-label', `Construct a study pattern, step ${k + 1}: ${S.title}. ${S.text} Arrow keys move the cursor; space paints or clears.`);
    syncControls(); unpress(); checkGoal();
    view.mark(S.marks(st));
    if (anim && !reducedMotion() && from !== k) { st.anim = { from, start: performance.now() }; requestAnimationFrame(animate); }
    fig.redraw();
    zoomFor(k);
    schedule(anim ? 120 : 0);
  }
  stepBtns.forEach((b, i) => b.addEventListener('click', () => { go(i); revealStep(els.num); }));
  els.back.addEventListener('click', () => { go(st.stage - 1); revealStep(els.num); });
  els.next.addEventListener('click', () => { go(st.stage + 1); revealStep(els.num); });
  els.show.addEventListener('click', () => {
    STAGES[st.stage].show(st);
    syncControls();
    view.mark(STAGES[st.stage].marks(st));
    if (STAGES[st.stage].zoom === 'day') zoomFor(st.stage);
    else if (st.stage === 5) view.zoomTo(HOURS, HOURS / 2);
    edited(0);
  });
  go(0, { animate: false });
}
