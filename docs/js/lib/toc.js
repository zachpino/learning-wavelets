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
}
