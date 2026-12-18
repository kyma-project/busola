import fs from 'node:fs';
import { reportDir } from './report.js';

const read = (runner) =>
  JSON.parse(fs.readFileSync(`${reportDir}/${runner}.json`, 'utf8'));
const playwright = read('playwright');
const cypress = read('cypress');
if (
  JSON.stringify(playwright.settings) !== JSON.stringify(cypress.settings) ||
  playwright.browserVersion !== cypress.browserVersion
) {
  throw new Error(
    'Use identical settings and the same installed Chrome version for both runs',
  );
}
console.table(
  playwright.flows.map((flow) => {
    const other = cypress.flows.find((candidate) => candidate.id === flow.id);
    if (!other) throw new Error(`Missing Cypress flow: ${flow.id}`);
    return {
      flow: flow.id,
      'Playwright median (ms)': flow.medianMs.toFixed(1),
      'Cypress median (ms)': other.medianMs.toFixed(1),
      'Cypress delta (%)': ((other.medianMs / flow.medianMs - 1) * 100).toFixed(
        1,
      ),
    };
  }),
);
console.log(
  'Warm click-to-ready samples; runner startup/setup is excluded. This is a comparison baseline, not a universal framework ranking.',
);
