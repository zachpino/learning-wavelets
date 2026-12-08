import { combinedP, spectrumConsistency, timingConsistency } from "./consistency.js";
import { pace, planTest } from "./plan.js";
import { countRhythms } from "./prewhiten.js";
import { DAILY_CYCLE, bothPeaksTest, dominantRhythmShare, multiDayFamilies, multiDayPeakTest } from "./rhythms.js";
import { spread } from "./spread.js";

function biggestCountedRhythm(counts) {
  if (!counts) return null;
  const first = [...counts.periods.values()].filter((periods) => periods.length).map((periods) => periods[0]);
  const daily = first.filter((p) => p >= DAILY_CYCLE[0] && p <= DAILY_CYCLE[1]).length;
  return { n: first.length, dailyShare: first.length ? daily / first.length : NaN };
}

export function analyzeGroup(learners, settings) {
  const { periods, windowHours } = settings;
  const timing = timingConsistency(learners, windowHours);
  const spectra = spectrumConsistency(learners, windowHours);
  const counts = countRhythms(learners, windowHours);
  const coursePlans = [...new Map(learners.map((l) => [l.course, l.plan])).values()].filter(Boolean);
  return {
    n: learners.length,
    rq1: {
      multiDayPeak: multiDayPeakTest(learners, periods),
      multiDayPeakKeepingTimeOfDay: multiDayPeakTest(learners, periods, "timeOfDay"),
      bothPeaks: bothPeaksTest(learners, periods),
      ownHalvesCloser: { timing, spectrum: spectra, p: combinedP([timing, spectra]) },
      dominantRhythmShare: dominantRhythmShare(learners, periods),
      rhythmsCounted: counts,
      biggestCountedRhythm: biggestCountedRhythm(counts),
    },
    rq2: {
      spread: spread(learners),
      families: multiDayFamilies(learners, periods),
    },
    rq3: {
      plan: planTest(learners),
      pace: pace(learners),
      planBiggestWeek: coursePlans.map((plan) => plan.biggestWeekShare),
      planAverageWeek: coursePlans.map((plan) => 1 / plan.weeks),
    },
  };
}

const percent = (x) => (Number.isFinite(x) ? `${Math.round(100 * x)}%` : "n/a");
const fixed = (x, digits) => (Number.isFinite(x) ? x.toFixed(digits) : "n/a");
const signed = (x, digits) => (Number.isFinite(x) ? `${x >= 0 ? "+" : ""}${x.toFixed(digits)}` : "n/a");

const ROWS = [
  ["RQ1", "Multi-day peak above own copy", (r) => percent(r.rq1.multiDayPeak.share)],
  ["RQ1", "Same test, copy that keeps time of day", (r) => percent(r.rq1.multiDayPeakKeepingTimeOfDay.share)],
  ["RQ1", "Both daily and multi-day peaks above copy (second copy)", (r) => `${percent(r.rq1.bothPeaks.share)} (${percent(r.rq1.bothPeaks.chanceShare)})`],
  ["RQ1", "Own halves closer than other learners' halves: timing", (r) => percent(r.rq1.ownHalvesCloser.timing?.closer)],
  ["RQ1", "Own halves closer than other learners' halves: spectrum", (r) => percent(r.rq1.ownHalvesCloser.spectrum?.closer)],
  ["RQ1", "Dominant rhythm share, median (copy)", (r) => `${percent(r.rq1.dominantRhythmShare.median)} (${percent(r.rq1.dominantRhythmShare.copyMedian)})`],
  ["RQ1", "No rhythm counted per learner", (r) => percent(r.rq1.rhythmsCounted?.shares[0])],
  ["RQ2", "D, learners (copies)", (r) => `${fixed(r.rq2.spread.D, 3)} (${fixed(r.rq2.spread.DCopies, 3)})`],
  ["RQ2", "D excess (95% interval)", (r) => `${signed(r.rq2.spread.excess, 3)} (${fixed(r.rq2.spread.interval[0], 3)} to ${fixed(r.rq2.spread.interval[1], 3)})`],
  ["RQ2", "Learners with a multi-day rhythm beyond chance", (r) => String(r.rq2.families.beyondChance)],
  ["RQ2", "Most common family (share)", (r) => (r.rq2.families.mostCommon ? `${r.rq2.families.mostCommon} (${percent(r.rq2.families.shares[r.rq2.families.mostCommon])})` : "n/a")],
  ["RQ2", "Share in the 5.5- and 7-day families, merged", (r) => percent(r.rq2.families.weeklyOrNearWeekly)],
  ["RQ3", "Days off the plan, median (copy)", (r) => `${fixed(r.rq3.plan.daysOff, 1)} (${fixed(r.rq3.plan.daysOffCopy, 1)})`],
  ["RQ3", "Further from the plan than plan-following copy", (r) => percent(r.rq3.plan.share)],
  ["RQ3", "Biggest week, median share of progress", (r) => percent(r.rq3.pace.biggestWeek)],
  ["RQ3", "More uneven than a steady random pace", (r) => percent(r.rq3.pace.moreUnevenShare)],
  ["RQ3", "Last completion, median day of the plan", (r) => fixed(r.rq3.pace.lastCompletionDay, 0)],
];

export function formatTable(resultsByGroup) {
  const groups = Object.keys(resultsByGroup);
  const lines = [
    `| | Measure | ${groups.map((g) => `${g} (n = ${resultsByGroup[g].n})`).join(" | ")} |`,
    `| --- | --- | ${groups.map(() => "---").join(" | ")} |`,
  ];
  for (const [question, label, value] of ROWS) {
    lines.push(`| ${question} | ${label} | ${groups.map((g) => value(resultsByGroup[g])).join(" | ")} |`);
  }
  return lines.join("\n");
}

export function toPlainResults(results) {
  const replacer = (key, value) => {
    if (value instanceof Map) return undefined;
    if (key === "rows") return undefined;
    if (ArrayBuffer.isView(value)) return Array.from(value);
    return value;
  };
  return JSON.parse(JSON.stringify(results, replacer));
}
