import { burstShuffleCopy, episodeShuffleCopy, oneRhythmCopy, randomPlacementCopy, timeOfDayCopy } from "./copies.js";
import { coursePlan } from "./plan.js";
import { MAX_RHYTHMS, SHORTEST_COUNTED_PERIOD, prewhiten } from "./prewhiten.js";
import { WINDOW_DAYS, activeHours, firstDayStart, hourlySeries, sittingStarts, weekdayOf } from "./series.js";
import { seededRandom } from "./stats.js";
import { LONGEST_PERIOD, halfSpectra, periodGrid, spectrum, supportedPeriods } from "./wavelet.js";

const MIN_ACTIVE_HOURS = 3;
const TIME_OF_DAY_STREAM = 500000003;

export function analysisSettings(windowDays = WINDOW_DAYS) {
  const windowHours = windowDays * 24;
  const grid = periodGrid();
  return {
    windowDays,
    windowHours,
    periods: supportedPeriods(windowHours, grid),
    halfPeriods: supportedPeriods(Math.floor(windowHours / 2), grid),
    countedPeriods: [SHORTEST_COUNTED_PERIOD, Math.min(LONGEST_PERIOD, windowHours / 6)],
  };
}

function rhythmCountInputs(hours, settings, random) {
  const { windowHours, countedPeriods: [shortest, longest] } = settings;
  const rhythmFree = episodeShuffleCopy(hours, random).filter((h) => h < windowHours);
  if (rhythmFree.length < MIN_ACTIVE_HOURS) return null;
  const run = (copy) => prewhiten(hourlySeries(copy, windowHours), shortest, longest, MAX_RHYTHMS);
  const own = run(hours);
  const free = run(rhythmFree);
  const oneRhythm = run(oneRhythmCopy(hours, 1 / own.frequencies[0], random));
  const stored = ({ gains, frequencies }) => ({ gains: Float32Array.from(gains), frequencies: Float32Array.from(frequencies) });
  return { own: stored(own), rhythmFree: stored(free), oneRhythm: stored(oneRhythm) };
}

export function analyzeActivity(hours, settings, index = 0, seed = 1) {
  const { windowHours, periods, halfPeriods } = settings;
  const result = { hours, spectrum: null, copies: {}, halves: null, prewhitening: null };
  if (hours.length < MIN_ACTIVE_HOURS || periods.length < 3) return result;
  result.spectrum = spectrum(hours, windowHours, periods);
  if (!result.spectrum) return result;
  const random = seededRandom((seed * 1000003 + index) | 0);
  const copyOf = (copyHours) => spectrum(copyHours, windowHours, periods);
  result.copies.burstShuffle = copyOf(burstShuffleCopy(hours, windowHours, random));
  result.copies.randomPlacement = copyOf(randomPlacementCopy(hours, windowHours, random));
  result.copies.secondPlacement = copyOf(randomPlacementCopy(hours, windowHours, random));
  result.prewhitening = rhythmCountInputs(hours, settings, random);
  result.copies.timeOfDay = copyOf(timeOfDayCopy(hours, windowHours, seededRandom((seed * 1000003 + index + TIME_OF_DAY_STREAM) | 0)));
  result.halves = halfSpectra(hours, windowHours, halfPeriods);
  return result;
}

export function prepareLearner(record, courses, settings, index = 0, seed = 1) {
  const events = Array.from(record.events).sort((a, b) => a - b);
  const course = courses[record.course];
  const minutesOf = new Map(course ? course.items.map((item) => [String(item.id), item.minutes]) : []);
  const dayStart = firstDayStart(events);
  const hours = activeHours(events, settings.windowHours);
  return {
    id: record.id,
    group: record.group,
    course: record.course,
    events,
    firstWeekday: weekdayOf(dayStart),
    sittings: sittingStarts(events),
    completions: record.completions
      .filter((c) => minutesOf.has(String(c.item)))
      .map((c) => ({ t: c.t, item: c.item, minutes: minutesOf.get(String(c.item)) })),
    plan: course ? coursePlan(course.items, course.weeks) : null,
    planStart: record.planStart ?? dayStart,
    ...analyzeActivity(hours, settings, index, seed),
  };
}
