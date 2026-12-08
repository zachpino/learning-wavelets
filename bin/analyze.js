#!/usr/bin/env node
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { analysisSettings, prepareLearner } from "../src/learner.js";
import { readCohort, readCohortFrom } from "../src/read.js";
import { analyzeGroup, formatTable, toPlainResults } from "../src/table2.js";

const USAGE = `Usage:
  node bin/analyze.js --data <folder with learners.csv, events.csv, courses.json>
  node bin/analyze.js --learners <file> --events <file> [--courses <file>]

Options:
  --window <days>   analysis window from each learner's first active day (default 56)
  --seed <number>   seed for the randomized copies (default 1)
  --out <file>      also write the full results as JSON`;

const { values } = parseArgs({
  options: {
    data: { type: "string" },
    learners: { type: "string" },
    events: { type: "string" },
    courses: { type: "string" },
    window: { type: "string", default: "56" },
    seed: { type: "string", default: "1" },
    out: { type: "string" },
    help: { type: "boolean", default: false },
  },
});

if (values.help || !(values.data || (values.learners && values.events))) {
  console.log(USAGE);
  process.exit(values.help ? 0 : 1);
}

const cohort = values.data ? readCohortFrom(values.data) : readCohort(values);
const settings = analysisSettings(Number(values.window));
const seed = Number(values.seed);

const groups = new Map();
for (const record of cohort.learners) {
  if (!groups.has(record.group)) groups.set(record.group, []);
  groups.get(record.group).push(record);
}

const results = {};
for (const [group, records] of groups) {
  process.stderr.write(`${group}: ${records.length} learners\n`);
  const learners = records.map((record, index) => prepareLearner(record, cohort.courses, settings, index, seed));
  results[group] = analyzeGroup(learners, settings);
}

console.log(formatTable(results));
if (values.out) writeFileSync(values.out, JSON.stringify(toPlainResults(results), null, 2));
