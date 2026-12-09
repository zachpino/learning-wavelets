// Where learner activity comes from.
//   'simulated'           → built-in synthetic learners (js/data/personas.js)
//   'data/sessions.csv'   → a CSV of learner_id,timestamp[,minutes] (see js/data/loader.js)
//
// To try the CSV path with the bundled sample: `node scripts/export-sample.mjs`
// then set DATA_SOURCE = 'data/sessions.csv'.
export const DATA_SOURCE = 'simulated';
