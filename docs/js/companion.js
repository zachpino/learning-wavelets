// Entry point of the companion page (companion.html): the analysis of Pino & Kim, “Learning Design and Learners’ Trajectories in Online Courses”, step by step.
import { initHero } from './figures/basics.js';
import { initRecord } from './figures/record.js';
import { initChance } from './figures/chance.js';
import { initMany } from './figures/many.js';
import { initPlan } from './figures/plan.js';
import { initToc } from './lib/toc.js';

const $ = (id) => document.getElementById(id);

function safely(el, init) {
  try { init(); } catch (err) {
    console.error(err);
    const p = document.createElement('p');
    p.className = 'data-note';
    p.textContent = `This figure failed to load: ${err.message}`;
    el.appendChild(p);
  }
}

initHero($('hero-canvas'));
safely($('fig-record'), () => initRecord($('record-canvas')));
safely($('fig-chance'), () => initChance($('chance-canvas')));
safely($('fig-many'), () => initMany($('many-canvas')));
safely($('fig-plan'), () => initPlan($('plan-canvas')));
initToc();

