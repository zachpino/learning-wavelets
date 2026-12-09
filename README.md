# learning-wavelets

Wavelet analysis of learners' activity logs. This is the analysis code for:

> Pino, Z., & Kim, S. (2027). Learning design and learners' trajectories in online courses. *Journal of Learning Analytics*.

Given an event log and a course design, this repository answers three questions about a group of learners:

1. **Do learners study in rhythms of their own?** Each learner's wavelet spectrum is compared with randomized copies of their own activity.
2. **Do those rhythms differ between learners?**
3. **How does their progress compare with the pace set by the course design?**

## Learn

Please view the **Interactive explainer:** [Wavelets and Temporal Patterns](https://zachpino.github.io/learning-wavelets/), an introduction to wavelet analysis of activity logs, along with a [companion page](https://zachpino.github.io/learning-wavelets/companion.html) that walks through the paper's specific methods step by step.

## Quick start

You need [Node.js](https://nodejs.org) 18 or later. There is nothing else to install.

```
git clone https://github.com/zachpino/learning-wavelets
cd learning-wavelets
npm run example
```

This analyzes the synthetic cohort in `data/example` and prints one column per group:

```
| | Measure | degree (n = 130) | non-degree (n = 130) |
| --- | --- | --- | --- |
| RQ1 | Multi-day peak above own copy | 59% | 55% |
| RQ1 | Same test, copy that keeps time of day | 68% | 60% |
| RQ1 | Both daily and multi-day peaks above copy (second copy) | 51% (13%) | 47% (25%) |
...
```

Two more commands:

```
npm run one-learner     one learner's spectrum against 200 copies of their own activity
npm run tutorial        the steps of TUTORIAL.md, run on one learner and one group
npm test                checks the method on planted rhythms and on the example data
```

The example data is synthetic. Its numbers show the shape of the output and are not findings.

## Use your own data

Put three files in a folder.

**`learners.csv`** has one row per learner.

```
learner,group,course,plan_start
D001,degree,course-a,2025-01-13T00:00:00
N001,non-degree,course-b,
```

- `group`: each group is analyzed on its own and gets its own column.
- `course`: a key in `courses.json`.
- `plan_start`: when the course plan starts for this learner, such as the start of a term. Leave it empty to start the plan on the learner's first active day.

**`events.csv`** has one row per event.

```
learner,timestamp,item
D001,2025-01-14T20:43:19,
D001,2025-01-14T20:57:48,item-001
```

- `timestamp`: ISO 8601. Times are used as written, so give every learner's times on the same clock.
- `item`: the course item this event completed, or empty. Only completions need an item.

In the paper an event is the first timestamped record of a learner starting a course item, completing it, or receiving a grade for it.

**`courses.json`** is needed only for the RQ3 rows; without it they show `n/a`. It holds each course's design: its length in weeks and its items in course order, each with the week it belongs to and its estimated minutes.

```json
{
  "course-a": {
    "weeks": 8,
    "items": [
      { "id": "item-001", "week": 1, "minutes": 12.5 },
      { "id": "item-002", "week": 1, "minutes": 4 }
    ]
  }
}
```

Then run:

```
node bin/analyze.js --data path/to/folder --out results.json
```

The table goes to the screen. `--out` also saves every number behind it. Other options: `--window 56` sets the analysis window in days from each learner's first active day, and `--seed 1` sets the seed for the randomized copies. The same seed gives the same result every time.

### How much data you need

| For | You need |
| --- | --- |
| A spectrum | 3 active hours in the window |
| A period to be measured | a window about 4.5 times as long as the period |
| The halves comparison | 3 active hours in each half, and 10 such learners |
| *D* excess | 100 learners per activity band (smaller groups use one band) |
| Rhythms counted per learner | 50 learners |
| Days off the plan and pace | 5 completed items |

A measure that cannot be computed is shown as `n/a`.

## What each row is, and where it lives

| Row | What it measures | Function | File |
| --- | --- | --- | --- |
| Multi-day peak above own copy | Share of learners whose biggest 2 to 8 day peak is bigger than in their random-placement copy. Sign test; chance is 50%. | `multiDayPeakTest` | `src/rhythms.js` |
| Same test, copy that keeps time of day | The same against copies that keep each burst's hour of day. | `multiDayPeakTest` | `src/rhythms.js` |
| Both daily and multi-day peaks above copy | Share of learners with both peaks above their copy, and the same share for a second copy. | `bothPeaksTest` | `src/rhythms.js` |
| Own halves closer than other learners' halves | How much closer a learner's two halves are to each other than to the halves of similarly active learners, in timing and in spectrum. | `timingConsistency`, `spectrumConsistency` | `src/consistency.js` |
| Dominant rhythm share | Share of a learner's wavelet power within 10% of their biggest daily and multi-day peaks, and the same periods in their copy. | `dominantRhythmShare` | `src/rhythms.js` |
| No rhythm counted per learner | Share of learners with no rhythm counted by iterative prewhitening. | `countRhythms` | `src/prewhiten.js` |
| *D* and *D* excess | Spread of learners' spectra, and how much it exceeds the spread of their burst-shuffle copies within activity bands. | `spread` | `src/spread.js` |
| Learners with a multi-day rhythm beyond chance, families | Each learner's main multi-day rhythm by family, less what a second copy places there by chance. | `multiDayFamilies` | `src/rhythms.js` |
| Days off the plan | Mean days between each completion and the point where the plan reaches the same progress, for learners and for plan-following copies. | `planTest`, `daysOffPlan` | `src/plan.js` |
| Biggest week, more uneven, last completion | How even each learner's progress was. | `pace` | `src/plan.js` |

`src/table2.js` runs all of them for a group and formats the table.

## Settings

Each setting is a named constant at the top of the file that uses it.

| Setting | Value | Constant |
| --- | --- | --- |
| Analysis window | 56 days from the learner's first active day | `WINDOW_DAYS` |
| Series | hourly, 1 if the learner had any event in the hour | `activeHours` |
| Sitting | events with no gap longer than 30 minutes | `SITTING_GAP_HOURS` |
| Wavelet | generalized Morse, γ = 3, β = 20 | `GAMMA`, `BETA` |
| Periods | 3 to 256 hours, 6 per doubling; a 56-day window supports 39 of them, up to 242 hours | `SHORTEST_PERIOD`, `LONGEST_PERIOD`, `PERIODS_PER_DOUBLING` |
| Daily band | 18 to 32 hours | `DAILY_BAND` |
| Multi-day band | 2 to 8 days | `MULTI_DAY_BAND` |
| Families | 2.5 days (54 to 66 hours), 3.5 (75 to 93), 4.5 (97 to 119), 5.5 (120 to 145), 7 (150 to 186) | `FAMILIES` |
| Burst | active hours with at most 3 idle hours between them | `BURST_GAP_HOURS` |
| Resamples | 200 | `RESAMPLES` |
| Similarly active learners | blocks of 20 by active hours | `BLOCK_SIZE` |
| Rhythm counting | 12 to 224 hours, up to 5 steps, 95th percentile | `SHORTEST_COUNTED_PERIOD`, `MAX_RHYTHMS`, `COUNT_QUANTILE` |
| Steady random pace | 100 copies | `STEADY_COPIES` |

## Use it as a library

Every function is exported from `src/index.js`.

```js
import { activeHours, analysisSettings, spectrum } from "./src/index.js";

const eventHours = [10.2, 10.6, 34.1, 94.5, 178.3, 262.9];
const { windowHours, periods } = analysisSettings(56);
const hours = activeHours(eventHours, windowHours);
const { shares } = spectrum(hours, windowHours, periods);
```

`shares[j]` is the share of the learner's wavelet power at `periods[j]` hours. Event times are in hours; `hoursSinceEpoch("2025-01-14T20:43:19")` converts a timestamp.

## Layout

```
bin/analyze.js       command line: a folder of data in, the table out
src/series.js        events to active hours and sittings
src/wavelet.js       wavelet transform, period grid, cone of influence, spectrum
src/copies.js        randomized copies of a learner's activity
src/rhythms.js       bands, families and the peak tests
src/consistency.js   own halves against other learners' halves
src/spread.js        D and D excess
src/prewhiten.js     rhythms counted per learner
src/plan.js          course plan, days off the plan, pace
src/learner.js       everything computed for one learner
src/table2.js        everything computed for one group
src/read.js          reads the three input files
src/stats.js         sign test, quantiles, seeded random numbers
examples/            one learner's spectrum against copies; the tutorial's steps
scripts/             makes the synthetic example data
test/                tests
```

## Cite

If you use this code, please cite the paper above. `CITATION.cff` has the details.

## License

MIT. See [LICENSE](LICENSE).
