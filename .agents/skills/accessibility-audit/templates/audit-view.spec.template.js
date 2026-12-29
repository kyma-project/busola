/// <reference types="cypress" />

// GENERATED, GIT-IGNORED, TEMPORARY.
// The accessibility-audit skill copies this template to
// tests/accessibility/_audit.spec.js, fills the {{PLACEHOLDER}} tokens for the
// requested view, runs it with `--spec tests/accessibility/_audit.spec.js`
// (ACC_DUMP_DIR set), then DELETES the generated file. Do not edit the generated
// copy by hand and do not commit it.
//
// READ-ONLY toward the cluster: never create, edit, or delete resources here (no
// createNamespace / loadFiles / saveChanges). Audit what already exists.
//
// Placeholders:
//   {{VIEW_LABEL_JSON}}  the view label as a JSON string literal (the output of JSON.stringify(label),
//                        quotes included), e.g. "User's roles". Also the dump entry label.
//   {{NAVIGATION_STEPS}} Cypress commands that navigate to and settle on the view,
//                        e.g. cy.navigateTo('Cluster Overview');
//                        namespaced view: enter an EXISTING namespace first, e.g.
//                        cy.goToNamespaceDetails('my-ns'); cy.navigateTo('Workloads', 'Pods');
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

  it('Audits ' + {{VIEW_LABEL_JSON}}, () => {
    cy.loginAndSelectCluster();

    // {{NAVIGATION_STEPS}}

    // {{VISIBLE_ASSERT}}

    cy.runAllAccessibilityTests()
      .printAccessibilityTestResults()
      .dumpAccessibilityConcerns({{VIEW_LABEL_JSON}});
  });
});
