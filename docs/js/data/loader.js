// Loads learner activity either from the built-in simulation or from a CSV.
//
// CSV format (header required, extra columns ignored):
//   learner_id,timestamp,minutes
//   a17,2026-01-05T19:42:00Z,35
//
// `minutes` is optional (defaults to 30): each row is a block of study starting
// at `timestamp`. Blocks are binned into 5-minute steps, starting from the
// Monday 00:00 (UTC) on or before the earliest event, for 26 weeks.
import { simulatedLearners, PERSONAS, binBlocks } from './personas.js';
import { DATA_SOURCE } from '../config.js';

export async function loadLearners(source = DATA_SOURCE) {
  if (!source || source === 'simulated') return simulatedLearners();
  const res = await fetch(source);
  if (!res.ok) throw new Error(`Could not load ${source}: ${res.status}`);
  return parseCSV(await res.text());
}

export function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/);
  const head = lines.shift().split(',').map((h) => h.trim().toLowerCase());
  const iId = head.indexOf('learner_id');
  const iTs = head.indexOf('timestamp');
  const iMin = head.indexOf('minutes');
  if (iId < 0 || iTs < 0) throw new Error('CSV needs learner_id and timestamp columns');

  const rows = [];
  let t0 = Infinity;
  for (const line of lines) {
    if (!line.trim()) continue;
    const c = line.split(',');
    const t = Date.parse(c[iTs]);
    if (Number.isNaN(t)) continue;
    const raw = iMin >= 0 ? (c[iMin] || '').trim() : '';
    const m = raw === '' || !Number.isFinite(+raw) ? 30 : +raw;
    if (m <= 0) continue;
    rows.push({ id: c[iId].trim(), t, m });
    if (t < t0) t0 = t;
  }
  // Snap the origin back to Monday 00:00 UTC.
  const d0 = new Date(t0);
  d0.setUTCHours(0, 0, 0, 0);
  const back = (d0.getUTCDay() + 6) % 7;
  const origin = d0.getTime() - back * 86400000;

  const byId = new Map();
  for (const r of rows) {
    if (!byId.has(r.id)) byId.set(r.id, []);
    byId.get(r.id).push([Math.round((r.t - origin) / 60000), Math.round(r.m)]);
  }
  const known = new Map(PERSONAS.map((p) => [p.id, p]));
  return [...byId.entries()].map(([id, blocks]) => {
    const p = known.get(id);
    blocks.sort((a, b) => a[0] - b[0]);
    return {
      id,
      name: p ? p.name : `Learner ${id}`,
      tagline: p ? p.tagline : '',
      read: p ? p.read : 'A learner from your data.',
      blocks,
      ...binBlocks(blocks),
    };
  });
}
