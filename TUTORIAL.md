# Wavelet analysis of activity logs: a tutorial

This tutorial takes one learner's timestamps and turns them into a tested statement about when they study. It then moves from one learner to a group. Every step uses a function from this repository. The code blocks, in order, are the script `examples/tutorial.js`, which you can run with `npm run tutorial`.

You do not need a background in signal processing. You need a list of timestamps per learner.

## The idea in one paragraph

A **rhythm** is a regular interval at which a learner keeps returning to a course: every evening, about twice a week, once a week. A **wavelet spectrum** shows, for one learner, how much of their activity recurs at each interval. A rhythm appears in it as a **peak**. Sparse, bursty activity produces peaks by accident, so a peak means little by itself. Each learner is therefore compared with **randomized copies** of their own activity: the same bursts of study, with the timing scrambled. A rhythm is a peak the copies do not have.

## Step 1. From events to an hourly series

Start with the times of a learner's events, in hours. `hoursSinceEpoch` converts a timestamp.

```js
import { activeHours, analysisSettings } from "./src/index.js";
import { readCohortFrom } from "./src/read.js";

const { learners: records, courses } = readCohortFrom("data/example");
const record = records.find((l) => l.id === "D045");

const settings = analysisSettings(56);
const { windowHours, periods } = settings;
const hours = activeHours(record.events, windowHours);
```

`activeHours` starts the clock at midnight of the learner's first active day and marks each hour of the next 56 days as active (any event) or not. It returns the active hours:

```
95 events, 26 sittings, 39 active hours of 1,344
[18, 89, 115, 186, 187, 213, 214, 283, ...]
```

Two choices are made here.

- **On or off, by the hour.** The series records whether the learner was present, not how much they did. A long sitting counts once per hour it touches.
- **A fixed window.** Every learner gets the same 56 days from their own first day, so their spectra can be compared.

This learner is active in 39 of 1,344 hours, about 3%. That is typical, and it is why the comparison with copies in Step 4 matters.

## Step 2. The spectrum

```js
import { spectrum } from "./src/index.js";

const own = spectrum(hours, windowHours, periods);
```

`own.shares[j]` is the share of this learner's wavelet power at `periods[j]` hours. The shares sum to 1.

What happens inside: the transform slides a short wave of a given period along the series and measures how well the series matches it at each point in time. Doing this for many periods gives a map of power by period and time. Averaging the map over time gives one number per period, and dividing by their sum gives shares.

The periods run from 3 hours to about 10 days, six for each doubling: 3, 3.4, 3.8, 4.2, 4.8, 5.3, 6 hours, and so on. A 56-day window supports 39 of them. Step 9 explains why longer periods are left out.

To see a spectrum:

```
npm run one-learner
```

```
 period   share   copies (median, 95th)
   21 h    3.3%    2.8%   3.9%  #############
   24 h    5.1%    2.9%   4.2%  #################### *
   27 h    3.3%    2.8%   4.3%  #############
   ...
  2.8 d    2.3%    2.8%   4.8%  #########
  3.2 d    4.9%    2.8%   4.7%  #################### *
  3.6 d    8.0%    2.7%   5.8%  ################################ *
  4.0 d    4.9%    2.5%   6.0%  ####################
* above 95% of this learner's own random-placement copies at that period
```

This learner has two peaks: one at 24 hours and one at about 3.5 days, or twice a week.

## Step 3. Reading a spectrum

```js
import { DAILY_BAND, MULTI_DAY_BAND, bandIndices, biggestPeak, familyOf } from "./src/index.js";

const daily = biggestPeak(own.shares, bandIndices(periods, DAILY_BAND));
const multiDay = biggestPeak(own.shares, bandIndices(periods, MULTI_DAY_BAND));

periods[daily.index];              // 24 hours, 5.1% of power
periods[multiDay.index] / 24;      // 3.6 days, 8.0% of power
familyOf(periods[multiDay.index]); // "3.5 days"
```

- **Bands.** The daily band is 18 to 32 hours. The multi-day band is 2 to 8 days. Each band's biggest peak is the learner's candidate rhythm at that scale.
- **Families.** A multi-day peak is named by the family it falls in: about 2.5, 3.5, 4.5, 5.5 or 7 days. A peak between two families belongs to none.

Three things to keep in mind when reading peaks.

1. **A peak is a repeated pattern, not a moment.** The spectrum runs across periods, not across time. A peak at 3.5 days says the learner's activity recurred at about that interval on average over the window.
2. **Power grows with period.** A wave of the same size shows up with more power at a longer period. Do not compare a peak at 24 hours with a peak at 7 days and call the bigger one stronger. Compare each peak with a copy, within its own band.
3. **The daily peak is the easy one.** People sleep, so almost any activity has a 24-hour component. A daily peak above a copy that ignores the time of day mostly reflects waking hours.

## Step 4. Is the peak more than chance?

```js
import { randomPlacementCopy, seededRandom } from "./src/index.js";

const copyHours = randomPlacementCopy(hours, windowHours, seededRandom(1));
const copy = spectrum(copyHours, windowHours, periods);
const copyPeak = biggestPeak(copy.shares, bandIndices(periods, MULTI_DAY_BAND));

multiDay.value > copyPeak.value;   // true: 8.0% against 5.2%
```

A **random-placement copy** keeps the learner's bursts of activity (runs with at most 3 idle hours inside) and puts them in random order at random, non-overlapping places in the window. It has the same amount of study and the same burstiness, and no regular spacing.

The test compares **the biggest peak in the band with the biggest peak in the same band of the copy**. It does not compare the learner's peak with the copy at the same period. The learner's peak is a maximum over several periods, so it has to be set against a maximum.

The repository has several kinds of copy. Each removes one thing and keeps the rest.

| Copy | Keeps | Removes | Used for |
| --- | --- | --- | --- |
| `randomPlacementCopy` | bursts, amount of activity | all timing | whether a learner has a rhythm |
| `timeOfDayCopy` | bursts, each burst's hour of day | which days the bursts fall on | the same, with the daily cycle held fixed |
| `burstShuffleCopy` | bursts, gaps between them, weekly activity levels | the order of bursts and gaps | how much learners differ |
| `episodeShuffleCopy`, `oneRhythmCopy` | episodes within each week; the strongest rhythm | timing between episodes; every other rhythm | counting rhythms per learner |
| plan-following copy | the learner's sittings | their own pace | progress against the plan |

Choose the copy that removes exactly the feature you are testing. A copy that removes more than that makes the test too easy.

## Step 5. From one learner to a group

One learner beating one copy proves nothing: a rhythm-free learner beats their copy half the time. The test is about the group.

```js
import { multiDayPeakTest, prepareLearner } from "./src/index.js";

const group = records
  .filter((l) => l.group === "degree")
  .map((l, index) => prepareLearner(l, courses, settings, index));

multiDayPeakTest(group, periods);
// { n: 130, share: 0.59, p: 0.02 }
```

`prepareLearner` computes everything needed for one learner: the spectrum, the copies, the two halves, and the plan measures. `multiDayPeakTest` counts the learners whose multi-day peak beats their copy and runs a sign test against one half.

When you ask for two things at once, such as a daily peak and a multi-day peak both above the copy, chance is no longer one half. Measure it: `bothPeaksTest` asks the same question of a **second copy** against the first, and reports that share next to the learners' share.

The same second copy tells you how many learners land in each rhythm family by chance. `multiDayFamilies` subtracts those counts, family by family.

## Step 6. Do rhythms last?

A rhythm that is the learner's own should still be there later. `timingConsistency` and `spectrumConsistency` split each learner's window in two and ask whether the first half is closer to the learner's own second half than to the second half of a **similarly active** learner.

- *Timing* compares hour-of-day and weekday profiles of two three-week blocks.
- *Spectrum* compares the spectra of the first and second 28 days.

"Similarly active" matters. How peaked a profile looks depends on how much activity it rests on, so learners are ranked by active hours and second halves are shuffled within blocks of 20 neighbors. The result is how much closer the own halves are, with a *p*-value from 200 shufflings.

## Step 7. Do learners differ?

`spread` returns *D*: the entropy of the group's mean spectrum minus the mean entropy of the learners' spectra. It is 0 if every learner has the same spectrum and grows as they differ.

Learners' spectra differ for dull reasons too: some study more than others, and chance does the rest. So *D* is compared with the *D* of the learners' burst-shuffle copies, within bands of learners with similar activity. The difference, averaged over bands, is the ***D* excess**. A bootstrap over learners gives its interval.

Expect *D* to be small. Most of the spread between spectra comes from activity level and chance, and the question is whether anything is left.

## Step 8. Progress against a plan

A course design implies a pace. `coursePlan` builds it from the design: the items in course order, with each week's estimated minutes spread evenly over that week.

```js
import { daysOffPlan } from "./src/index.js";

const learner = group.find((l) => l.id === "D045");
daysOffPlan(learner);
// { own: 7.3, copy: 1.6 }
```

- **Days off the plan** is the mean, over the items a learner completed, of the days between the completion and the point where the plan reaches the same progress. Days ahead and days behind count alike.
- The **plan-following copy** keeps the learner's sittings but completes items only as far as the plan has reached at each one. It shows how far from the plan the learner's study times alone would put them. The gap between a learner and their copy is the learner's own pace.

`pace` adds how even the progress was: the biggest share completed in one week, whether the progress is more uneven than completion days drawn at random, and the day of the last completion.

## Step 9. How long a record do you need?

A wavelet stretches over several periods, so its estimates near the ends of a record are distorted. That region is the **cone of influence**: about 1.7 periods at each end. A period is kept only if at least one full cycle lies outside the cone, which needs a record about 4.5 times as long as the period.

| Window | Longest period supported |
| --- | --- |
| 7 days | 1.4 days |
| 14 days | 2.8 days |
| 21 days | 4.5 days |
| 28 days | 5.7 days |
| 56 days | 10.1 days |

So a weekly rhythm cannot be measured in three weeks of data, and a learner who finishes in ten days cannot show a multi-day rhythm at all. Decide which periods matter to your question first, then choose the window and the learners who can be included.

```js
import { periodGrid, supportedPeriods } from "./src/index.js";

Math.max(...supportedPeriods(21 * 24, periodGrid())) / 24;   // 4.5 days
```

## Checklist

- **Use timestamps on one clock.** Hour-of-day results mean nothing if learners' times are in different zones and you have not accounted for it.
- **Report who was left out.** Minimum activity rules remove learners, often the fastest ones. Say how many and who.
- **Compare with copies, never across periods.** Power grows with period.
- **Read group results as group results.** Most tests pool learners. A group can show rhythms clearly while many of its members show none that would stand up alone.
- **Report sizes, not only *p*-values.** With 200 resamples the smallest *p*-value is about 0.005, and several tests reach it. Shares against chance, distances and days say more.
- **Logs do not record intentions.** A rhythm may be a study plan or a work schedule. The method cannot tell them apart.
- **Fix the seed.** The copies are random. `--seed` makes a run repeatable.

## Where to go next

- `README.md` lists the input format, every setting, and which function produces which row of the output.
- `examples/one-learner.js` is a short script to adapt for looking at individual learners.
- `src/table2.js` shows how the pieces fit together for a group.
