/// <reference types="cypress" />

import jsyaml from 'js-yaml';

const configRequest = {
  method: 'GET',
  url: '/backend/api/v1/namespaces/kube-public/configmaps/busola-config',
};

const config__withTerminal = {
  data: {
    config: JSON.stringify({
      config: {
        features: {
          TERMINAL: { isEnabled: true },
        },
      },
    }),
  },
};

const NAMESPACE_NAME = 'terminal-debug-test';
const POD_NAME = 'nginx-debug';
const CONTAINER_NAME = 'nginx';

context('Test Busola Terminal debug container', () => {
  Cypress.skipAfterFail();

  before(() => {
    cy.intercept(configRequest, config__withTerminal);
    cy.loginAndSelectCluster();

    cy.goToClusterOverview();

    cy.contains('ui5-button', 'Upload YAML').click();

    cy.loadFiles('test-terminal-debug-pod.yaml').then((resources) => {
      const input = resources.map((r) => jsyaml.dump(r)).join('\n---\n');
      cy.pasteToMonaco(input);
    });

    cy.get('ui5-dialog')
      .contains('ui5-button', 'Upload')
      .should('be.visible')
      .click();

    cy.get('ui5-dialog')
      .find('.status-message-success')
      .should('have.length', 1);
  });

  after(() => {
    cy.loginAndSelectCluster();
    cy.navigateTo('Namespaces');
    cy.deleteFromGenericList('Namespace', NAMESPACE_NAME, {
      clearSearch: false,
      checkIfResourceIsRemoved: false,
      selectSearchResult: true,
      searchInPlainTableText: true,
    });
  });

  it('Shows a Debug button for a running container', () => {
    cy.intercept(configRequest, config__withTerminal);
    cy.loginAndSelectCluster();

    cy.navigateTo('Namespaces');
    cy.typeInSearch(NAMESPACE_NAME);
    cy.clickListLink(NAMESPACE_NAME);
    cy.navigateTo('Workloads', 'Pods');

    cy.get('ui5-table-row', { timeout: 60000 })
      .contains(POD_NAME)
      .parents('ui5-table-row')
      .should('contain.text', 'Running');

    cy.get('ui5-table-row').contains(POD_NAME).click();

    cy.get(`ui5-button[accessible-name="debug-container-${CONTAINER_NAME}"]`)
      .should('be.visible')
      .and('not.have.attr', 'disabled');
  });

  it('Attaches a debug container and connects the terminal to it', () => {
    cy.intercept({
      method: 'PATCH',
      url: `**/api/v1/namespaces/${NAMESPACE_NAME}/pods/${POD_NAME}/ephemeralcontainers`,
    }).as('addEphemeralContainer');

    cy.stubTerminalWebSocket(
      `/ws/api/v1/namespaces/${NAMESPACE_NAME}/pods/${POD_NAME}/attach`,
    );

    cy.get(
      `ui5-button[accessible-name="debug-container-${CONTAINER_NAME}"]`,
    ).click();

    cy.get('.terminal-card').should('be.visible');

    cy.wait('@addEphemeralContainer').then(({ request, response }) => {
      expect(response.statusCode).to.eq(200);
      const body =
        typeof request.body === 'string'
          ? JSON.parse(request.body)
          : request.body;
      const [container] = body.spec.ephemeralContainers;
      expect(container.name).to.match(/^debugger-/);
      expect(container.targetContainerName).to.eq(CONTAINER_NAME);
      expect(container.image).to.contain('busola-dev-toolbox');
    });

    cy.get('.xterm-rows', { timeout: 150000 }).should(
      'contain.text',
      'Connected to terminal',
    );
    cy.get('.terminal-card__status').should('not.exist');
  });

  it('Accepts keyboard input and displays output from the debug shell', () => {
    cy.sendTerminalEnter();

    cy.get('.xterm-rows', { timeout: 5000 }).should(
      'contain.text',
      'bin  etc  usr',
    );
  });

  it('Closes the terminal', () => {
    cy.get('[accessible-name="close-terminal"]').click();
    cy.get('.terminal-card').should('not.exist');
  });
});
