// Highlight the current section in the table of contents (the .toc bar), on the explainer and the companion page.
export function initToc() {
  const links = [...document.querySelectorAll('.toc a')];
  const sections = links.map((a) => document.querySelector(a.getAttribute('href')));
  // The current part is the last one whose heading is above the top third of the
  // screen, so jumping past a heading (links, fast scrolling) still updates it.
  let tocQueued = false;
  const markToc = () => {
    tocQueued = false;
    const line = innerHeight * 0.33;
    let i = -1;
    sections.forEach((sec, k) => { if (sec && sec.getBoundingClientRect().top < line) i = k; });
    links.forEach((a, k) => a.classList.toggle('active', k === i));
    // on narrow screens the nav scrolls sideways: keep the current part in view
    const a = links[i], ol = a && a.closest('ol');
    if (ol && (a.offsetLeft < ol.scrollLeft || a.offsetLeft + a.offsetWidth > ol.scrollLeft + ol.clientWidth)) ol.scrollLeft = a.offsetLeft - 16;
  };
  addEventListener('scroll', () => { if (!tocQueued) { tocQueued = true; requestAnimationFrame(markToc); } }, { passive: true });
  markToc();
  keepHashTarget();
}

// Opened at a link such as index.html#cone, the browser jumps before figures, fonts and step cards have
// their final size, and the target can drift. Until the reader scrolls, keep the target where the jump
// put it (below the sticky bar), for the first few seconds while the page settles.
function keepHashTarget() {
  const id = decodeURIComponent(location.hash.slice(1));
  const el = id && document.getElementById(id);
  if (!el) return;
  let done = false;
  const stop = () => { done = true; };
  for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(ev, stop, { once: true, passive: true });
  const align = () => {
    if (done) return;
    const off = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    const dy = el.getBoundingClientRect().top - off;
    if (Math.abs(dy) > 2) scrollTo({ top: scrollY + dy, behavior: 'instant' });
  };
  const ro = new ResizeObserver(align);
  ro.observe(document.body);
  addEventListener('load', align);
  if (document.fonts) document.fonts.ready.then(align);
  setTimeout(() => { align(); stop(); ro.disconnect(); }, 4000);
}
