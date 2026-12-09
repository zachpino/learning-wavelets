import { initHero, initWave, initSum, initBlind } from './figures/basics.js';
import { initEvents } from './figures/events.js';
import { initWrap, initEcho, initDial, initTryAll, initMix, initTransform } from './figures/winding.js';
import { initWavelet, initSlide, initStack, initRead, initCheck } from './figures/wavelets.js';
import { initFold, initLearners, initLeave, initPaint } from './figures/learners.js';
import { initScales } from './figures/scales.js';
import { loadLearners } from './data/loader.js';
import { DATA_SOURCE } from './config.js';
import { initToc } from './lib/toc.js';

const $ = (id) => document.getElementById(id);

// Initialise each figure shortly before it scrolls into view, or once it has
// been scrolled past. A plain scroll check catches fast flings that an
// IntersectionObserver can skip entirely.
const pending = [];
function checkLazy() {
  const limit = innerHeight + 700;
  for (let i = pending.length - 1; i >= 0; i--) {
    const { el, init } = pending[i];
    if (el.getBoundingClientRect().top < limit) {
      pending.splice(i, 1);
      try { init(); } catch (err) { console.error(err); showError(el, err); }
    }
  }
}
let lazyQueued = false;
const queueLazy = () => {
  if (lazyQueued) return;
  lazyQueued = true;
  requestAnimationFrame(() => { lazyQueued = false; checkLazy(); });
};
addEventListener('scroll', queueLazy, { passive: true });
addEventListener('resize', queueLazy);
function lazy(el, init) {
  if (!el) return;
  pending.push({ el, init });
  queueLazy();
}

function showError(el, err) {
  const p = document.createElement('p');
  p.className = 'data-note';
  p.textContent = `This figure failed to load: ${err.message}`;
  el.appendChild(p);
}

initHero($('hero-canvas'));
lazy($('fig-events'), () => initEvents($('events-canvas')));
lazy($('fig-wave'), () => initWave($('wave-canvas')));
lazy($('fig-sum'), () => initSum($('sum-canvas')));
lazy($('fig-wrap'), () => initWrap($('wrap-canvas')));
lazy($('fig-dial'), () => initDial($('dial-canvas')));
lazy($('fig-try'), () => initTryAll($('try-canvas')));
lazy($('fig-mix'), () => initMix($('mix-canvas')));
lazy($('fig-echo'), () => initEcho($('echo-canvas')));
lazy($('fig-ft'), () => initTransform($('ft-canvas')));
lazy($('fig-blind'), () => initBlind($('blind-canvas')));
lazy($('fig-wavelet'), () => initWavelet($('wavelet-canvas')));
lazy($('fig-slide'), () => initSlide($('slide-canvas')));
lazy($('fig-stack'), () => initStack($('stack-canvas')));
lazy($('fig-read'), () => initRead($('read-canvas'), document.querySelector('#fig-read .steps')));
lazy($('fig-check'), () => initCheck($('check-canvas')));
lazy($('fig-scales'), () => initScales($('scales-canvas'), document.querySelector('#fig-scales .steps')));

loadLearners()
  .then((learners) => {
    if (DATA_SOURCE !== 'simulated') {
      const note = $('data-note');
      note.hidden = false;
      note.textContent = `Showing ${learners.length} learners loaded from ${DATA_SOURCE}.`;
    }
    lazy($('fig-fold'), () => initFold($('fold-canvas'), learners));
    lazy($('fig-learners'), () => initLearners($('learner-canvas'), learners));
    lazy($('fig-leave'), () => initLeave($('leave-canvas'), learners));
    lazy($('fig-paint'), () => initPaint($('paint-canvas'), $('paint-scalo')));
  })
  .catch((err) => {
    console.error(err);
    ['fig-fold', 'fig-learners', 'fig-leave', 'fig-paint'].forEach((id) => showError($(id), err));
  });

initToc();
