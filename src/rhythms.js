import { lowerQuantile, signTest } from "./stats.js";

export const DAILY_BAND = [18, 32];
export const MULTI_DAY_BAND = [2 * 24, 8 * 24];
export const DAILY_CYCLE = [20, 29];
export const FAMILIES = [
  { name: "2.5 days", from: 54, to: 66 },
  { name: "3.5 days", from: 75, to: 93 },
  { name: "4.5 days", from: 97, to: 119 },
  { name: "5.5 days", from: 120, to: 145 },
  { name: "7 days", from: 150, to: 186 },
];
export const OTHER_PERIODS = "other periods";
export const SHARE_WINDOW = 1.1;

export function bandIndices(periods, [from, to]) {
  const indices = [];
  periods.forEach((p, j) => { if (p >= from && p <= to) indices.push(j); });
  return indices;
}

export function biggestPeak(shares, indices) {
  let value = -1;
  let index = -1;
  for (const j of indices) if (shares[j] > value) { value = shares[j]; index = j; }
  return { value, index };
}

export function familyOf(period) {
  const family = FAMILIES.find((f) => period >= f.from && period <= f.to);
  return family ? family.name : OTHER_PERIODS;
}

export function multiDayPeakTest(learners, periods, copy = "randomPlacement") {
  const band = bandIndices(periods, MULTI_DAY_BAND);
  let more = 0;
  let fewer = 0;
  for (const l of learners) {
    if (!l.spectrum || !l.copies[copy]) continue;
    const own = biggestPeak(l.spectrum.shares, band).value;
    const other = biggestPeak(l.copies[copy].shares, band).value;
    if (own > other) more++;
    else if (own < other) fewer++;
  }
  return signTest(more, fewer);
}

export function bothPeaksTest(learners, periods) {
  const daily = bandIndices(periods, DAILY_BAND);
  const multiDay = bandIndices(periods, MULTI_DAY_BAND);
  const beatsCopy = (shares, reference) =>
    biggestPeak(shares, daily).value > biggestPeak(reference, daily).value &&
    biggestPeak(shares, multiDay).value > biggestPeak(reference, multiDay).value;
  let n = 0;
  let learnersWithBoth = 0;
  let copiesWithBoth = 0;
  let onlyLearner = 0;
  let onlyCopy = 0;
  for (const l of learners) {
    if (!l.spectrum || !l.copies.secondPlacement) continue;
    const reference = l.copies.randomPlacement.shares;
    const learner = beatsCopy(l.spectrum.shares, reference);
    const copy = beatsCopy(l.copies.secondPlacement.shares, reference);
    n++;
    if (learner) learnersWithBoth++;
    if (copy) copiesWithBoth++;
    if (learner && !copy) onlyLearner++;
    else if (copy && !learner) onlyCopy++;
  }
  return { n, share: n ? learnersWithBoth / n : NaN, chanceShare: n ? copiesWithBoth / n : NaN, p: signTest(onlyLearner, onlyCopy).p };
}

export function dominantRhythmShare(learners, periods) {
  const bands = [bandIndices(periods, DAILY_BAND), bandIndices(periods, MULTI_DAY_BAND)];
  const near = Math.log(SHARE_WINDOW);
  const own = [];
  const inCopy = [];
  const perLearner = new Map();
  for (const l of learners) {
    if (!l.spectrum || !l.copies.randomPlacement) continue;
    const shares = l.spectrum.shares;
    const reference = l.copies.randomPlacement.shares;
    const dominant = [];
    for (const band of bands) {
      const peak = biggestPeak(shares, band);
      if (peak.index >= 0 && peak.value > reference[peak.index]) dominant.push(periods[peak.index]);
    }
    if (!dominant.length) continue;
    let a = 0;
    let b = 0;
    periods.forEach((p, j) => {
      if (dominant.some((d) => Math.abs(Math.log(p / d)) < near)) { a += shares[j]; b += reference[j]; }
    });
    own.push(a);
    inCopy.push(b);
    perLearner.set(l, { periods: dominant, share: a, shareInCopy: b });
  }
  return { n: own.length, median: lowerQuantile(own, 0.5), copyMedian: lowerQuantile(inCopy, 0.5), perLearner };
}

export function multiDayFamilies(learners, periods) {
  const band = bandIndices(periods, MULTI_DAY_BAND);
  const names = [...FAMILIES.map((f) => f.name), OTHER_PERIODS];
  const observed = Object.fromEntries(names.map((name) => [name, 0]));
  const chance = Object.fromEntries(names.map((name) => [name, 0]));
  const mainRhythm = new Map();
  let n = 0;
  let observedTotal = 0;
  let chanceTotal = 0;
  for (const l of learners) {
    if (!l.spectrum || !l.copies.secondPlacement) continue;
    n++;
    const own = biggestPeak(l.spectrum.shares, band);
    const first = biggestPeak(l.copies.randomPlacement.shares, band);
    const second = biggestPeak(l.copies.secondPlacement.shares, band);
    if (own.value > first.value) {
      observed[familyOf(periods[own.index])]++;
      observedTotal++;
      mainRhythm.set(l, periods[own.index]);
    }
    if (second.value > first.value) {
      chance[familyOf(periods[second.index])]++;
      chanceTotal++;
    }
  }
  const beyondChance = Object.fromEntries(names.map((name) => [name, observed[name] - chance[name]]));
  const inFamilies = names.reduce((sum, name) => sum + Math.max(0, beyondChance[name]), 0);
  const shares = Object.fromEntries(names.map((name) => [name, inFamilies ? Math.max(0, beyondChance[name]) / inFamilies : 0]));
  const mostCommon = inFamilies ? FAMILIES.map((f) => f.name).reduce((best, name) => (shares[name] > shares[best] ? name : best)) : null;
  return {
    n,
    observed: observedTotal,
    chance: chanceTotal,
    chanceShare: n ? chanceTotal / n : NaN,
    beyondChance: Math.max(0, observedTotal - chanceTotal),
    byFamily: { observed, chance, beyondChance },
    inFamilies,
    shares,
    mostCommon,
    weeklyOrNearWeekly: shares["5.5 days"] + shares["7 days"],
    mainRhythm,
  };
}
