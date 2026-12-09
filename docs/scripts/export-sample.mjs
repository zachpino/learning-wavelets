// Writes the simulated learners as a block-level CSV, in the same format a
// real export would use: one row per continuous block of study.
// Run: node scripts/export-sample.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { simulatedLearners } from '../js/data/personas.js';

const origin = Date.UTC(2026, 0, 5); // a Monday
const out = ['learner_id,timestamp,minutes'];
for (const l of simulatedLearners()) {
  for (const [start, mins] of l.blocks) out.push(`${l.id},${new Date(origin + start * 60000).toISOString()},${mins}`);
}
mkdirSync(new URL('../data/', import.meta.url), { recursive: true });
writeFileSync(new URL('../data/sessions.csv', import.meta.url), out.join('\n') + '\n');
console.log(`wrote data/sessions.csv (${out.length - 1} rows)`);
