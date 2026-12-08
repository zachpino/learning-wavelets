import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { hoursSinceEpoch } from "./series.js";

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows;
  const names = header.map((name) => name.trim());
  return body.map((cells) => Object.fromEntries(names.map((name, k) => [name, (cells[k] ?? "").trim()])));
}

export function readCohort({ learners, events, courses }) {
  const records = new Map();
  for (const row of parseCsv(readFileSync(learners, "utf8"))) {
    records.set(row.learner, {
      id: row.learner,
      group: row.group,
      course: row.course,
      planStart: row.plan_start ? hoursSinceEpoch(row.plan_start) : null,
      events: [],
      completions: [],
    });
  }
  for (const row of parseCsv(readFileSync(events, "utf8"))) {
    const record = records.get(row.learner);
    if (!record) continue;
    const t = hoursSinceEpoch(row.timestamp);
    record.events.push(t);
    if (row.item) record.completions.push({ t, item: row.item });
  }
  return {
    learners: [...records.values()].filter((record) => record.events.length),
    courses: courses && existsSync(courses) ? JSON.parse(readFileSync(courses, "utf8")) : {},
  };
}

export function readCohortFrom(directory) {
  return readCohort({
    learners: join(directory, "learners.csv"),
    events: join(directory, "events.csv"),
    courses: join(directory, "courses.json"),
  });
}
