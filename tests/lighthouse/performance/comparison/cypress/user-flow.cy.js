/* global Cypress, cy, describe, it, before, after, expect */
import { seedBrowser, armFlow } from '../browser.js';
import { cluster, createFlows } from '../fixtures.js';

const settings = Cypress.expose('settings');
const results = [];
describe('User-flow performance comparison', () => {
  before(() => {
    cy.task('clearReport');
    cy.request('/__perf/health').its('body').should('deep.equal', settings);
  });
  after(() =>
    cy.task('writeReport', {
      browserVersion: Cypress.browser.version,
      flows: results,
    }),
  );

  for (const flow of createFlows(settings.items)) {
    it(flow.id, () => {
      const durationsMs = [];
      for (let i = 0; i <= settings.samples; i++) {
        cy.visit(flow.path, {
          onBeforeLoad: (win) => seedBrowser({ cluster, win }),
        });
        cy.contains('ui5-table-row', flow.name).should('be.visible');
        cy.window().then((win) => armFlow({ flow, win }));
        cy.contains('ui5-table-row', flow.name).click();
        cy.window()
          .should((win) => expect(win.__flowSample).to.exist)
          .then((win) => {
            const sample = win.__flowSample;
            expect(sample.id).to.equal(flow.id);
            expect(sample.durationMs).to.be.at.least(settings.apiDelayMs);
            if (i) durationsMs.push(sample.durationMs);
          });
      }
      cy.then(() => results.push({ id: flow.id, durationsMs }));
    });
  }
});
