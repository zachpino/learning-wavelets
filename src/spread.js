import { RESAMPLES, entropy, mean, meanOfRows, seededRandom } from "./stats.js";

export const LEARNERS_PER_BAND = 100;
export const MAX_BANDS = 5;

function spreadOf(learners, sharesOf, entropyOf) {
  const average = meanOfRows(learners.map(sharesOf), sharesOf(learners[0]).length);
  return entropy(average) / Math.log(average.length) - mean(learners.map(entropyOf));
}

const own = (l) => l.spectrum.shares;
const ownEntropy = (l) => l.spectrum.entropy;
const copy = (l) => l.copies.burstShuffle.shares;
const copyEntropy = (l) => l.copies.burstShuffle.entropy;

export function spread(learners) {
  const included = learners.filter((l) => l.spectrum && l.copies.burstShuffle);
  const n = included.length;
  if (!n) return { n, bands: 0, D: NaN, DCopies: NaN, excess: NaN, interval: [NaN, NaN], p: NaN };
  const bandCount = Math.max(1, Math.min(MAX_BANDS, Math.floor(n / LEARNERS_PER_BAND)));
  const byActivity = included.slice().sort((a, b) => a.hours.length - b.hours.length);
  const bands = Array.from({ length: bandCount }, (_, b) =>
    byActivity.slice(Math.floor((b * n) / bandCount), Math.floor(((b + 1) * n) / bandCount)));
  const excessOf = (groups) => {
    let weighted = 0;
    let total = 0;
    for (const group of groups) {
      if (group.length < 5) continue;
      weighted += group.length * (spreadOf(group, own, ownEntropy) - spreadOf(group, copy, copyEntropy));
      total += group.length;
    }
    return total ? weighted / total : 0;
  };
  const random = seededRandom(777);
  const resampled = new Float64Array(RESAMPLES);
  for (let r = 0; r < RESAMPLES; r++) {
    resampled[r] = excessOf(bands.map((band) => Array.from({ length: band.length }, () => band[Math.floor(random() * band.length)])));
  }
  resampled.sort();
  let atOrBelowZero = 0;
  for (const d of resampled) if (d <= 0) atOrBelowZero++;
  return {
    n,
    bands: bandCount,
    D: spreadOf(included, own, ownEntropy),
    DCopies: spreadOf(included, copy, copyEntropy),
    excess: excessOf(bands),
    interval: [resampled[Math.floor(0.025 * RESAMPLES)], resampled[Math.ceil(0.975 * RESAMPLES) - 1]],
    p: (1 + atOrBelowZero) / (RESAMPLES + 1),
  };
}
