import assert from "node:assert/strict";
import { test } from "node:test";
import { analysisSettings } from "../src/learner.js";
import { bandIndices, biggestPeak, MULTI_DAY_BAND } from "../src/rhythms.js";
import { periodGrid, spectrum, supportedPeriods } from "../src/wavelet.js";

test("a 56-day window supports 39 periods from 3 to 242 hours", () => {
  const { periods } = analysisSettings(56);
  assert.equal(periods.length, 39);
  assert.equal(periods[0], 3);
  assert.equal(Math.round(periods[periods.length - 1]), 242);
});

test("shorter records support shorter periods", () => {
  const longest = (days) => Math.max(...supportedPeriods(days * 24, periodGrid())) / 24;
  assert.equal(longest(28).toFixed(1), "5.7");
  assert.equal(longest(21).toFixed(1), "4.5");
});

test("a spectrum is a set of shares that sum to one", () => {
  const { windowHours, periods } = analysisSettings();
  const hours = Array.from({ length: 40 }, (_, k) => 20 + k * 30);
  const total = spectrum(hours, windowHours, periods).shares.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - 1) < 1e-6);
});

test("a planted 3.5-day rhythm is the biggest multi-day peak", () => {
  const { windowHours, periods } = analysisSettings();
  const hours = [];
  for (let start = 19; start + 2 < windowHours; start += 84) hours.push(start, start + 1);
  const { shares } = spectrum(hours, windowHours, periods);
  const peak = biggestPeak(shares, bandIndices(periods, MULTI_DAY_BAND));
  assert.ok(Math.abs(Math.log2(periods[peak.index] / 84)) <= 1 / 6);
});

test("a learner with no variation has no spectrum", () => {
  const { windowHours, periods } = analysisSettings();
  assert.equal(spectrum([], windowHours, periods), null);
});
