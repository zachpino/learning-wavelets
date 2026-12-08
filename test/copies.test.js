import assert from "node:assert/strict";
import { test } from "node:test";
import { burstShuffleCopy, randomPlacementCopy, timeOfDayCopy } from "../src/copies.js";
import { seededRandom } from "../src/stats.js";

const WINDOW = 56 * 24;
const hours = [];
for (let day = 0; day < 50; day += 3) hours.push(day * 24 + 19, day * 24 + 20, day * 24 + 22);
for (let day = 1; day < 50; day += 7) hours.push(day * 24 + 9);
hours.sort((a, b) => a - b);

const burstLengths = (list) => {
  const lengths = [];
  let start = 0;
  for (let k = 1; k <= list.length; k++) {
    if (k === list.length || list[k] - list[k - 1] > 4) { lengths.push(list[k - 1] - list[start] + 1); start = k; }
  }
  return lengths.sort((a, b) => a - b);
};

for (const [name, copy] of [["random-placement", randomPlacementCopy], ["burst-shuffle", burstShuffleCopy], ["time-of-day", timeOfDayCopy]]) {
  test(`${name} copies keep the learner's active hours and stay in the window`, () => {
    const made = copy(hours, WINDOW, seededRandom(7));
    assert.equal(new Set(made).size, hours.length);
    assert.ok(made.every((h) => h >= 0 && h < WINDOW));
  });

  test(`${name} copies repeat with the same seed and change with another`, () => {
    const a = copy(hours, WINDOW, seededRandom(7));
    const b = copy(hours, WINDOW, seededRandom(7));
    const c = copy(hours, WINDOW, seededRandom(8));
    assert.deepEqual(a, b);
    assert.notDeepEqual(a, c);
  });
}

test("random-placement copies keep every burst intact", () => {
  const made = randomPlacementCopy(hours, WINDOW, seededRandom(3)).sort((a, b) => a - b);
  assert.ok(burstLengths(made).reduce((a, b) => a + b, 0) >= burstLengths(hours).reduce((a, b) => a + b, 0));
});

test("time-of-day copies keep each active hour's hour of day", () => {
  const byHour = (list) => list.map((h) => h % 24).sort((a, b) => a - b);
  assert.deepEqual(byHour(timeOfDayCopy(hours, WINDOW, seededRandom(5))), byHour(hours));
});
