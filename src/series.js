const HOURS_PER_DAY = 24;

export const WINDOW_DAYS = 56;
export const WEEK_HOURS = 168;
export const SITTING_GAP_HOURS = 0.5;

export function hoursSinceEpoch(timestamp) {
  const text = String(timestamp).trim();
  const zoned = /([zZ]|[+-]\d{2}:?\d{2})$/.test(text) ? text : `${text.replace(" ", "T")}Z`;
  const ms = Date.parse(zoned);
  if (Number.isNaN(ms)) throw new Error(`Unreadable timestamp: ${timestamp}`);
  return ms / 3600000;
}

export function firstDayStart(eventHours) {
  let first = Infinity;
  for (const t of eventHours) if (t < first) first = t;
  return Math.floor(first / HOURS_PER_DAY) * HOURS_PER_DAY;
}

export function weekdayOf(dayStartHours) {
  return (((Math.floor(dayStartHours / HOURS_PER_DAY) + 3) % 7) + 7) % 7;
}

export function activeHours(eventHours, windowHours = WINDOW_DAYS * HOURS_PER_DAY) {
  if (!eventHours.length) return new Int32Array(0);
  const start = firstDayStart(eventHours);
  const active = new Set();
  for (const t of eventHours) {
    const hour = Math.floor(t - start);
    if (hour >= 0 && hour < windowHours) active.add(hour);
  }
  return Int32Array.from([...active].sort((a, b) => a - b));
}

export function sittingStarts(eventHours, gapHours = SITTING_GAP_HOURS) {
  const sorted = Array.from(eventHours).sort((a, b) => a - b);
  const starts = [];
  for (let k = 0; k < sorted.length; k++) {
    if (k === 0 || sorted[k] - sorted[k - 1] > gapHours) starts.push(sorted[k]);
  }
  return starts;
}

export function hourlySeries(hours, windowHours) {
  const series = new Float64Array(windowHours);
  for (const h of hours) series[h] = 1;
  return series;
}
