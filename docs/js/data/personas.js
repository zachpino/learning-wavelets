// Simulated self-paced learners. DOM-free so it also runs in Node
// (see scripts/export-sample.mjs).
//
// Each learner is a list of study blocks (start minute, length in minutes)
// over a 26-week course, turned into minutes studied per 5-minute bin.
// Minute 0 is 00:00 on the Monday of week 1.

export const WEEKS = 26;
export const DAYS = WEEKS * 7;
export const BIN_MIN = 5;                     // minutes per bin
export const BINS_PER_DAY = (24 * 60) / BIN_MIN;
export const NBINS = DAYS * BINS_PER_DAY;
const DAY = 24 * 60;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const dow = (day) => day % 7; // 0 = Mon … 6 = Sun
const week = (day) => Math.floor(day / 7);
const at = (day, h, m = 0) => day * DAY + h * 60 + m;

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/**
 * Builder for one learner's blocks. Real activity logs are messy, so the
 * helpers add the mess on purpose:
 *  sit(start, length, {on, off}): one sitting. With on/off it works in focus
 *    blocks with short breaks (each block and break a little different); without,
 *    it is "unbroken" but still has the small idle gaps of pausing a video or
 *    reading something off screen.
 *  checkin(day, hour?): two to seven minutes on the phone: a notification, a
 *    grade, the forum.
 *  lognorm(median, spread): skewed lengths: most sittings near the median, a
 *    few much longer.
 */
export function builder(rng) {
  const blocks = [];
  const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += rng(); return u - 3; }; // ≈ N(0, 1/√2)
  const b = {
    blocks, rng, gauss,
    jitter: (mins) => Math.round(gauss() * mins * 1.41),
    lognorm: (median, spread = 1.3) => median * Math.exp(gauss() * 1.41 * Math.log(spread)),
    chance: (p) => rng() < p,
    sit(start, length, { on = 0, off = 0 } = {}) {
      const end = start + Math.max(3, Math.round(length));
      let t = Math.round(start);
      while (t < end) {
        const work = on
          ? Math.min(Math.max(3, Math.round(on + gauss() * on * 0.17)), end - t)
          : Math.min(Math.max(2, Math.round(b.lognorm(24, 1.7))), end - t);
        if (work > 0) blocks.push([t, work]);
        t += work + (on ? Math.max(2, Math.round(off + gauss() * off * 0.45)) : (rng() < 0.55 ? 1 + Math.floor(rng() * 4) : 0));
      }
    },
    checkin(day, hour = 8 + rng() * 15) {
      blocks.push([day * DAY + Math.round(hour * 60), 2 + Math.floor(rng() * 6)]);
    },
  };
  return b;
}

// Each pattern is a kind of study behaviour, not a person: `name` is the
// pattern, `tagline` says what the simulated learner does, `read` says what to
// look for in its scalogram.
export const PERSONAS = [
  {
    id: 'regular',
    name: 'Regular practice',
    tagline: 'Weekday evenings from about 7:30 pm, in 25-minute periods of work separated by 5-minute breaks; weekends free. Assessments are due every fourth Sunday, and in the six days before each deadline the sittings are longer and continue through the weekend. Misses an occasional evening. This is the learner of the opening section and of Part 5.',
    read: 'Read from the bottom up. At the one-week zoom, each sitting shows a dark spot at 30 minutes, from the cycle of 25 minutes of work and 5 of break. Higher up, the 1-day band reflects sittings at a consistent hour; it weakens over each free weekend. The 1-week band reflects the difference between weekdays and weekends. The strongest band, at the top, is at 4 weeks: the deadline cycle. The band at 2 weeks below it is a harmonic of that cycle (Part 2): each run of deadline sittings is brief compared with the four weeks, as a sharp pulse is brief compared with its period. Every band persists from the start of the course to the end, which characterises a consistently maintained routine.',
    gen(b) {
      for (let d = 0; d < DAYS; d++) {
        const wd = dow(d), toDeadline = 27 - (d % 28);   // deadline: the Sunday of every fourth week
        if (b.chance(0.04)) b.checkin(d);
        if (toDeadline <= 5) {
          if (b.chance(0.95)) b.sit(at(d, 19) + b.jitter(15), b.lognorm(150, 1.15), { on: 25, off: 5 });
        } else if (wd < 5 && b.chance(0.9)) {
          b.sit(at(d, 19, 30) + b.jitter(12), b.lognorm(90, 1.15), { on: 25, off: 5 });
        }
      }
    },
  },
  {
    id: 'rota',
    name: 'Shift rota',
    tagline: 'Study fits around a two-week work rota: weekday evenings on day-shift weeks, three early afternoons on night-shift weeks. Long sittings with no set breaks; after a night shift the afternoon session is sometimes skipped.',
    read:
      'There is no short-period band: sittings without set breaks contain no internal repetition. The 1-day band is strong but interrupted every week, where study time moves between evening and early afternoon and the daily phase resets. The alternating weeks add a band at 2 weeks, a period that no calendar week would show.',
    gen(b) {
      for (let d = 0; d < DAYS; d++) {
        const nights = week(d) % 2 === 1, wd = dow(d);
        if (b.chance(0.06)) b.checkin(d, nights ? 2 + b.rng() * 4 : 7 + b.rng() * 15);
        if (!nights && wd < 5 && b.chance(0.82)) b.sit(at(d, 19) + b.jitter(25) + (b.chance(0.15) ? 80 : 0), b.lognorm(135, 1.25));
        if (nights && (wd === 1 || wd === 3 || wd === 5) && b.chance(0.78)) b.sit(at(d, 13) + b.jitter(35), b.lognorm(155, 1.25));
      }
    },
  },
  {
    id: 'switch',
    name: 'Changed routine',
    tagline: 'Starts with two short phone lessons each weekday, on the morning and evening commute. From week 14, switches to one long Sunday session, with the odd quick review midweek.',
    read:
      'Two successive routines. In the first half, two short lessons about ten hours apart produce a strong 1-day band, with a harmonic at 12 hours. In week 14 the daily bands stop. A strong 1-week band replaces them, and zooming in on a Sunday shows a spot near 1 hour from the blocks of 45 minutes of work and 15 of break within the long session. A spectrum of the whole course would combine the two routines.',
    gen(b) {
      for (let d = 0; d < DAYS; d++) {
        const wd = dow(d);
        if (b.chance(0.05)) b.checkin(d);
        if (d < 91) {
          if (wd < 5 && b.chance(0.95)) {                       // a commuting day (not a day off)
            if (b.chance(0.88)) b.sit(at(d, 7, 40) + b.jitter(7), b.lognorm(14, 1.3));
            if (b.chance(0.8)) b.sit(at(d, 17, 50) + b.jitter(12), b.lognorm(14, 1.3));
          }
        } else {
          if (wd === 6 && b.chance(0.92)) b.sit(at(d, 14) + b.jitter(40), b.lognorm(160, 1.2), { on: 45, off: 15 });
          if (wd === 2 && b.chance(0.2)) b.sit(at(d, 21) + b.jitter(40), b.lognorm(12, 1.3));
        }
      }
    },
  },
  {
    id: 'growing',
    name: 'Growing interest',
    tagline: 'Starts with one short session a week at no particular time. Over the course, sessions become more frequent and longer and settle into a 7 pm habit with 25-minute focus blocks.',
    read:
      'Activity increases from left to right. Early on, one session a week at a random hour produces only faint, scattered patches. From about week 12, as sessions become more frequent and settle at a consistent hour, a 1-day band appears and strengthens. Near the end, the long sittings show spots at about 30 minutes from the 25-minute focus blocks. The gradual appearance of rhythm across periods characterises habit formation.',
    gen(b) {
      for (let d = 0; d < DAYS; d++) {
        const k = d / (DAYS - 1);                     // 0 → 1 over the course
        if (b.chance(0.02 + 0.08 * k)) b.checkin(d);
        if (!b.chance(0.1 + 0.75 * k * k)) continue;  // ~1 a week → most days
        const habit = Math.min(1, k * 1.6);           // how fixed the start time is
        const start = at(d, 19) + Math.round((1 - habit) * (b.rng() - 0.5) * 10 * 60) + b.jitter(15 + 30 * (1 - habit));
        const len = b.lognorm(18 + 80 * k, 1.3);
        b.sit(start, len, len > 45 ? { on: 25, off: 5 } : {});
      }
    },
  },
  {
    id: 'fading',
    name: 'Fading routine',
    tagline: 'Frequent at first: a lesson most nights at 9 pm, plus some lunchtime lessons in the first two weeks. From week 5, missed nights occur in longer runs, lessons become later and shorter, and brief check-ins replace study. One long catch-up session in week 7. Last login in week 11.',
    read:
      'For four weeks there is a strong band at 1 day: sessions at the same time almost every night. The band then degrades. Missed nights occur in runs, the remaining sessions become later and more variable, and many last only a few minutes, so the daily band breaks into fragments while the learner is still logging in. The week-7 catch-up session is a single tall vertical streak, a burst of activity with no rhythm. The routine ends weeks before the final login; this early deterioration is the warning sign.',
    gen(b) {
      for (let d = 0; d < 75; d++) {
        if (d < 28) {
          if (b.chance(0.9)) b.sit(at(d, 21) + b.jitter(10), b.lognorm(32, 1.2));
          if (d < 14 && dow(d) < 5 && b.chance(0.3)) b.sit(at(d, 12, 30) + b.jitter(15), b.lognorm(16, 1.3));
          continue;
        }
        const k = (d - 28) / 47;                      // 0 → 1 over weeks 5–11
        if (b.chance(0.12 + 0.4 * k)) { d += Math.floor(b.rng() * (1 + 4 * k)); continue; }   // a run of missed nights
        const late = Math.round(k * 120 + b.gauss() * (25 + 70 * k) * 1.41);              // minutes after 9 pm
        if (b.chance(0.2 + 0.4 * k)) b.checkin(d, 21 + late / 60);                          // only a quick look
        else b.sit(at(d, 21) + late, b.lognorm(30 - 14 * k, 1.35));
      }
      b.sit(at(48, 14, 30), 150);                     // catch-up binge: Sunday afternoon of week 7
      b.sit(at(75, 23, 10), 8);                       // final login: Saturday of week 11
    },
  },
  {
    id: 'return',
    name: 'Break and return',
    tagline: 'Weekend study: long Sunday sittings in 50-minute blocks, with the odd short session midweek. Away for six weeks from week 9, then comes back on a new schedule: about 40 minutes at 6:30 most weekday mornings.',
    read:
      'Before the break the pattern is organised around Sundays: a band at 1 week, and a band at 1 hour from the blocks of 50 minutes of work and 10 of break within each long sitting. Six inactive weeks follow, producing a gap across every row except near 4 weeks, where the edges of the absence register as a patch (Part 4). After the return the 1-hour band does not reappear; instead a strong 1-day band emerges. The same learner, with similar total effort, follows a different schedule.',
    gen(b) {
      for (let d = 0; d < DAYS; d++) {
        const wd = dow(d);
        if (d < 56) {
          if (b.chance(0.04)) b.checkin(d);
          if (wd === 6 && b.chance(0.88)) b.sit(at(d, 13) + b.jitter(50), b.lognorm(220, 1.2), { on: 50, off: 10 });
          if (wd === 2 && b.chance(0.18)) b.sit(at(d, 20, 30) + b.jitter(30), b.lognorm(22, 1.3));
        } else if (d >= 98) {
          if (b.chance(0.04)) b.checkin(d);
          if (wd < 5 && b.chance(0.86)) b.sit(at(d, 6, 30) + b.jitter(8) + (b.chance(0.07) ? 60 : 0), b.lognorm(38, 1.2));
        }
      }
    },
  },
  {
    id: 'cram',
    name: 'Cramming',
    tagline: 'Assessments are due every fourth Sunday at midnight. Between deadlines: occasional check-ins and a weekend video. In the final days before each deadline, sessions start later, last longer and occur every night, ending at the deadline. Effort varies, and the fourth deadline is partly skipped.',
    read:
      'The 4-week band at the top is the deadline cycle. Each cram is a run of increasingly long late-night sessions, so a short-lived 1-day band appears before each deadline and disappears after it, with a band near 50 minutes from the 40-minute blocks within each long session. The fourth episode, in week 16, is weaker because that deadline was partly skipped. Between deadlines activity is too irregular to form a band. Short-lived rhythm recurring on a long cycle is characteristic of cramming.',
    gen(b) {
      const effort = [1, 0.85, 1.1, 0.4, 0.9, 1, 0.8];   // per deadline cycle
      for (let c = 0; c * 28 < DAYS; c++) {
        const due = c * 28 + 27, E = effort[c];          // the Sunday of every fourth week
        for (let d = c * 28; d < Math.min(due - 6, DAYS); d++) {
          if (b.chance(0.08)) b.checkin(d);
          if (dow(d) >= 5 && b.chance(0.12)) b.sit(at(d, 11) + b.jitter(90), b.lognorm(25, 1.4));
        }
        for (let k = 6; k >= 0; k--) {                   // k days before the deadline
          const d = due - k;
          if (d >= DAYS || !b.chance(Math.min(0.97, E * Math.exp(-k / 2.4)))) continue;
          const start = at(d, 20, 30) + (6 - k) * 15 + b.jitter(30);
          if (k === 0) {                                 // deadline day: an afternoon push, then right up to midnight
            b.sit(at(d, 14) + b.jitter(40), b.lognorm(110 * E, 1.3), { on: 40, off: 12 });
            b.sit(start, Math.max(30, at(d, 23, 58) - start), { on: 40, off: 10 });
          } else {
            b.sit(start, b.lognorm(60 + 200 * E * Math.exp(-k / 2), 1.25), { on: 40, off: 10 });
          }
        }
      }
    },
  },
  {
    id: 'spaced',
    name: 'Spaced review',
    tagline: 'Each new unit (every four weeks) starts with a long session, followed by short reviews about 1, 3, 7, 14 and 26 days later, so each gap is longer than the last. Reviews are sometimes a day late. Usually around 6 pm.',
    read:
      'The long first session of each unit produces a tall vertical streak every four weeks, and these align into a band at 4 weeks along the top. Between them, the short reviews are close together at first and then spread out, so the intervals between streaks widen until the next unit begins. No period under four weeks persists long enough to form a band: spaced practice is regular at the long time scale and deliberately irregular at short ones.',
    gen(b) {
      const gaps = [0, 1, 3, 7, 14, 26];             // days after unit start
      for (let u = 0; u * 28 < DAYS; u++) {
        gaps.forEach((g, j) => {
          const d = u * 28 + g + (j && b.chance(0.2) ? 1 : 0);
          if (d >= DAYS || (j && b.chance(0.08))) return;
          b.sit(at(d, 18) + b.jitter(30), j ? b.lognorm(18, 1.35) : b.lognorm(105, 1.15), j ? {} : { on: 30, off: 10 });
        });
      }
      for (let d = 0; d < DAYS; d++) if (b.chance(0.04)) b.checkin(d);
    },
  },
];

/** Study blocks → minutes studied per 5-minute bin, plus per-day totals. */
export function binBlocks(blocks) {
  const fine = new Float32Array(NBINS);
  for (const [start, len] of blocks) {
    for (let m = Math.max(0, start); m < start + len; m++) {
      const i = Math.floor(m / BIN_MIN);
      if (i >= 0 && i < NBINS) fine[i] = Math.min(BIN_MIN, fine[i] + 1);
    }
  }
  const daily = new Float32Array(DAYS);
  for (let i = 0; i < NBINS; i++) daily[Math.floor(i / BINS_PER_DAY)] += fine[i];
  return { fine, daily };
}

function simulate(i, seed) {
  const p = PERSONAS[i];
  const b = builder(mulberry32(seed * 1000 + i));
  p.gen(b);
  const blocks = b.blocks.sort((x, y) => x[0] - y[0]);
  return { id: p.id, name: p.name, tagline: p.tagline, read: p.read, blocks, ...binBlocks(blocks) };
}

export function simulatedLearners(seed = 7) {
  return PERSONAS.map((p, i) => simulate(i, seed));
}

/** One pattern on its own, identical to its entry in simulatedLearners(seed). */
export function simulateOne(id, seed = 7) {
  return simulate(PERSONAS.findIndex((p) => p.id === id), seed);
}
