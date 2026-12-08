import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { analysisSettings, prepareLearner } from "../src/learner.js";
import { readCohortFrom } from "../src/read.js";
import { analyzeGroup, formatTable } from "../src/table2.js";

const folder = new URL("../data/example/", import.meta.url);

test("the example data gives the table stored with it", () => {
  const cohort = readCohortFrom(folder.pathname);
  const settings = analysisSettings();
  const results = {};
  for (const group of ["degree", "non-degree"]) {
    const learners = cohort.learners
      .filter((record) => record.group === group)
      .map((record, index) => prepareLearner(record, cohort.courses, settings, index, 1));
    results[group] = analyzeGroup(learners, settings);
  }
  assert.equal(formatTable(results), readFileSync(new URL("table.md", folder), "utf8").trim());
});
