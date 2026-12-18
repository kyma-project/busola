/// <reference types="cypress" />

// eslint-disable-next-line @typescript-eslint/no-namespace
declare namespace Cypress {
  interface Cypress {
    skipAfterFail(options?: { skipAllSuits?: boolean }): void;
  }
  interface Chainable {
    handleExceptions(): Chainable;
    setUpContinuum(configFilePath: string): Chainable;
    loginAndSelectCluster(params?: unknown): Chainable;
    runAllAccessibilityTests(): Chainable;
    printAccessibilityTestResults(): Chainable;
    dumpAccessibilityConcerns(label: string): Chainable;
  }
}

// GENERATED, GIT-IGNORED, TEMPORARY.
// The accessibility-audit skill copies this template to
// tests/accessibility/_audit.spec.js, fills the {{PLACEHOLDER}} tokens for the
// requested view, runs it with `--spec tests/accessibility/_audit.spec.js`
// (ACC_DUMP_DIR set), then DELETES the generated file. Do not edit the generated
// copy by hand and do not commit it.
//
// Placeholders:
//   {{VIEW_LABEL}}       human-readable label for the audited view (also the dump entry label)
//   {{NAVIGATION_STEPS}} Cypress commands that navigate to and settle on the view,
//                        e.g. cy.navigateTo('Workloads', 'Pods');
//   {{VISIBLE_ASSERT}}   an assertion that the view has rendered,
//                        e.g. cy.contains('ui5-title', 'Pods').should('be.visible');
//
// MULTIPLE VIEWS: duplicate the `it(...)` block below once per requested view (each with its own
// label / navigation / assertion). All dumps in one run accumulate into a single concerns.json,
// and every view shares the same catalog-reachability state — which is what the report expects.

context('Accessibility audit', () => {
  Cypress.skipAfterFail();

  before(() => {
    cy.handleExceptions();
    cy.setUpContinuum('continuum/continuum.conf.js');
  });

  it('Audits {{VIEW_LABEL}}', () => {
    cy.loginAndSelectCluster();

    // {{NAVIGATION_STEPS}}

    // {{VISIBLE_ASSERT}}

    cy.runAllAccessibilityTests()
      .printAccessibilityTestResults()
      .dumpAccessibilityConcerns('{{VIEW_LABEL}}');
  });
});
