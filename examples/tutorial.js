import {
  DAILY_BAND, MULTI_DAY_BAND, activeHours, analysisSettings, bandIndices, biggestPeak, daysOffPlan, familyOf,
  multiDayPeakTest, periodGrid, prepareLearner, randomPlacementCopy, seededRandom, sittingStarts, spectrum, supportedPeriods,
} from "../src/index.js";
import { readCohortFrom } from "../src/read.js";

const folder = new URL("../data/example/", import.meta.url).pathname;
const { learners: records, courses } = readCohortFrom(folder);
const record = records.find((l) => l.id === "D045");
const percent = (share) => `${(100 * share).toFixed(1)}%`;

const settings = analysisSettings(56);
const { windowHours, periods } = settings;
const hours = activeHours(record.events, windowHours);
console.log(`Step 1. ${record.events.length} events, ${sittingStarts(record.events).length} sittings, ${hours.length} active hours of ${windowHours}`);

const own = spectrum(hours, windowHours, periods);
console.log(`Step 2. ${periods.length} periods from ${periods[0]} to ${periods[periods.length - 1].toFixed(0)} hours`);

const daily = biggestPeak(own.shares, bandIndices(periods, DAILY_BAND));
const multiDay = biggestPeak(own.shares, bandIndices(periods, MULTI_DAY_BAND));
console.log(`Step 3. Daily peak at ${periods[daily.index].toFixed(0)} hours (${percent(daily.value)}); multi-day peak at ${(periods[multiDay.index] / 24).toFixed(1)} days (${percent(multiDay.value)}), family ${familyOf(periods[multiDay.index])}`);

const copyHours = randomPlacementCopy(hours, windowHours, seededRandom(1));
const copy = spectrum(copyHours, windowHours, periods);
const copyPeak = biggestPeak(copy.shares, bandIndices(periods, MULTI_DAY_BAND));
console.log(`Step 4. The copy's biggest multi-day peak is ${percent(copyPeak.value)}; the learner's is ${multiDay.value > copyPeak.value ? "bigger" : "not bigger"}`);

const group = records
  .filter((l) => l.group === "degree")
  .map((l, index) => prepareLearner(l, courses, settings, index));
const test = multiDayPeakTest(group, periods);
console.log(`Step 5. ${percent(test.share)} of ${test.n} learners have a bigger multi-day peak than their copy (p = ${test.p.toFixed(3)})`);

const learner = group.find((l) => l.id === "D045");
const plan = daysOffPlan(learner);
console.log(`Step 8. ${plan.own.toFixed(1)} days off the plan; plan-following copy ${plan.copy.toFixed(1)}`);

for (const days of [7, 14, 21, 28, 56]) {
  console.log(`Step 9. A ${days}-day window supports periods up to ${(Math.max(...supportedPeriods(days * 24, periodGrid())) / 24).toFixed(1)} days`);
}
