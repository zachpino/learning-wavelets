export const RESAMPLES = 200;

export function seededRandom(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(items, random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function normalUpperTail(z) {
  const x = z / Math.SQRT2;
  const a = Math.abs(x);
  const t = 1 / (1 + 0.5 * a);
  const r = t * Math.exp(-a * a - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 +
    t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return 0.5 * (x >= 0 ? r : 2 - r);
}

export function signTest(more, fewer) {
  const n = more + fewer;
  if (!n) return { n, share: NaN, p: 1 };
  const z = (more - n / 2 - 0.5) / (Math.sqrt(n) / 2);
  return { n, share: more / n, p: normalUpperTail(z) };
}

export function mean(values) {
  let sum = 0;
  for (const v of values) sum += v;
  return sum / Math.max(values.length, 1);
}

export function median(values) {
  if (!values.length) return NaN;
  const sorted = Array.from(values).sort((x, y) => x - y);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function quantile(values, q) {
  if (!values.length) return NaN;
  const sorted = Array.from(values).sort((x, y) => x - y);
  const position = (sorted.length - 1) * q;
  const below = Math.floor(position);
  const above = Math.min(below + 1, sorted.length - 1);
  return sorted[below] + (sorted[above] - sorted[below]) * (position - below);
}

export function lowerQuantile(values, q) {
  if (!values.length) return NaN;
  const sorted = Array.from(values).sort((x, y) => x - y);
  return sorted[Math.floor(q * (sorted.length - 1))];
}

export function entropy(shares) {
  let h = 0;
  for (const v of shares) if (v > 0) h -= v * Math.log(v);
  return h;
}

export function meanOfRows(rows, width) {
  const out = new Float64Array(width);
  for (const row of rows) for (let j = 0; j < width; j++) out[j] += row[j];
  for (let j = 0; j < width; j++) out[j] /= Math.max(rows.length, 1);
  return out;
}
