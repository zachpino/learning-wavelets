import { randomPlacementCopy } from "../src/copies.js";
import { analysisSettings } from "../src/learner.js";
import { readCohortFrom } from "../src/read.js";
import { activeHours } from "../src/series.js";
import { quantile, seededRandom } from "../src/stats.js";
import { spectrum } from "../src/wavelet.js";

const [learnerId = "D045", folder = "data/example", copyCount = "200"] = process.argv.slice(2);
const { learners } = readCohortFrom(folder);
const record = learners.find((l) => l.id === learnerId);
if (!record) throw new Error(`No learner "${learnerId}" in ${folder}`);

const { windowHours, periods } = analysisSettings();
const hours = activeHours(record.events, windowHours);
const own = spectrum(hours, windowHours, periods).shares;

const random = seededRandom(1);
const copies = Array.from({ length: Number(copyCount) }, () =>
  spectrum(randomPlacementCopy(hours, windowHours, random), windowHours, periods).shares);

const label = (period) => (period < 48 ? `${period.toFixed(period < 10 ? 1 : 0)} h` : `${(period / 24).toFixed(1)} d`).padStart(7);
const bar = (share) => "#".repeat(Math.round(share * 400));

console.log(`Learner ${learnerId}: ${hours.length} active hours in ${windowHours / 24} days`);
console.log(" period   share   copies (median, 95th)");
periods.forEach((period, j) => {
  const inCopies = copies.map((shares) => shares[j]);
  const high = quantile(inCopies, 0.95);
  const flag = own[j] > high ? " *" : "";
  console.log(`${label(period)}  ${(100 * own[j]).toFixed(1).padStart(5)}%  ${(100 * quantile(inCopies, 0.5)).toFixed(1).padStart(5)}% ${(100 * high).toFixed(1).padStart(5)}%  ${bar(own[j])}${flag}`);
});
console.log("* above 95% of this learner's own random-placement copies at that period");
