/// <reference types="cypress" />

context('Test Companion Chat Behavior', () => {
  Cypress.skipAfterFail();

  before(() => {
    cy.setBusolaFeature('KYMA_COMPANION', true);
    cy.loginAndSelectCluster();
    cy.goToNamespaceDetails('default');
    cy.wait(500);
  });

  beforeEach(() => {
    cy.mockPromptSuggestions();
    cy.mockChatResponse();
    cy.mockFollowups();
  });

  it('core chat functionality works correctly', () => {
    cy.openCompanion();
    cy.get('.kyma-companion').as('companion');

    cy.get('@companion')
      .find('.chat-loading-screen')
      .find('.chat-loading-indicator')
      .should('be.visible');

    cy.get('@companion')
      .find('.chat-list > .context-group')
      .should('have.length', 1)
      .eq(0)
      .find('.context-label')
      .contains('Namespace - default');

    cy.waitForBubbles();

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 1)
      .eq(0)
      .find('.message-context > *')
      .should('have.length', 2)
      .eq(1)
      .should('be.visible')
      .should('have.class', 'bubbles-container');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 1)
      .eq(0)
      .find('.message-context > *')
      .should('have.length', 2)
      .eq(0)
      .should('be.visible')
      .should('have.class', 'message-container')
      .should('have.class', 'left-aligned')
      .should('contain.text', 'Hi, I am your Kyma assistant!');

    cy.wait('@getPromptSuggestions').then((interception) => {
      const { body } = interception.request;
      expect(body.resourceName).to.deep.equal('default');
      expect(body.resourceType).to.deep.equal('Namespace');
      expect(body.groupVersion).to.deep.equal('v1');
      expect(body.namespace).to.deep.equal('');
      expect(body).to.have.property('clusterUrl');
      expect(body).to.have.property('certificateAuthorityData');
      expect(body).to.have.property('clientCertificateData');
      expect(body).to.have.property('clientKeyData');
    });

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 1)
      .eq(0)
      .find('.message-context > *')
      .should('have.length', 2)
      .eq(0)
      .should('be.visible')
      .should('have.class', 'message-container')
      .should('have.class', 'left-aligned')
      .should('contain.text', 'Hi, I am your Kyma assistant!');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 1)
      .eq(0)
      .find('.message-context > *')
      .should('have.length', 2)
      .eq(1)
      .should('have.class', 'bubbles-container')
      .find('ui5-button.bubble-button')
      .should('have.length', 5)
      .each((button, index) => {
        cy.wrap(button)
          .should('be.visible')
          .should('contain.text', `suggestion${index + 1}`);
      });

    cy.clickSuggestion(0);

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .should('have.length', 3)
      .eq(1)
      .should('be.visible')
      .should('have.class', 'message-container')
      .should('have.class', 'right-aligned')
      .should('contain.text', 'suggestion1');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .should('have.length', 3)
      .eq(2)
      .should('be.visible')
      .should('have.class', 'tasks-list');

    cy.wait('@getChatResponse').then((interception) => {
      const { body } = interception.request;
      expect(body.resourceName).to.deep.equal('default');
      expect(body.resourceType).to.deep.equal('Namespace');
      expect(body.groupVersion).to.deep.equal('v1');
      expect(body.namespace).to.deep.equal('');
      expect(body.query).to.deep.equal('suggestion1');
      expect(body.sessionId).to.deep.equal('test-id');
    });
    cy.wait(250);

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .should('have.length', 4)
      .eq(3)
      .should('be.visible')
      .should('have.class', 'ai-busy-indicator');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .should('have.length', 4)
      .eq(2)
      .should('be.visible')
      .should('have.class', 'left-aligned')
      .should('contain.text', 'Hello, this is an AI response');

    cy.wait('@getFollowUpSuggestions').then((interception) => {
      expect(interception.request.body['sessionId']).to.equal('test-id');
    });
    cy.waitForBubbles();

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .should('have.length', 4)
      .eq(3)
      .should('have.class', 'bubbles-container')
      .find('ui5-button.bubble-button')
      .should('have.length', 5)
      .each((button, index) => {
        cy.wrap(button)
          .should('be.visible')
          .should('contain.text', `followup${index + 1}`);
      });

    cy.clickSuggestion(2);

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .should('have.length', 5)
      .eq(3)
      .should('be.visible')
      .should('have.class', 'message-container')
      .should('have.class', 'right-aligned')
      .should('contain.text', 'followup3');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .should('have.length', 5)
      .eq(4)
      .should('be.visible')
      .should('have.class', 'tasks-list');

    cy.wait('@getChatResponse').then((interception) => {
      const { body } = interception.request;
      expect(body.resourceName).to.deep.equal('default');
      expect(body.resourceType).to.deep.equal('Namespace');
      expect(body.groupVersion).to.deep.equal('v1');
      expect(body.namespace).to.deep.equal('');
      expect(body.query).to.deep.equal('followup3');
      expect(body.sessionId).to.deep.equal('test-id');
    });
    cy.wait(250);

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .should('have.length', 6)
      .eq(5)
      .should('be.visible')
      .should('have.class', 'ai-busy-indicator');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .should('have.length', 6)
      .eq(4)
      .should('be.visible')
      .should('have.class', 'left-aligned')
      .should('contain.text', 'Hello, this is an AI response');

    cy.wait('@getFollowUpSuggestions').then((interception) => {
      expect(interception.request.body['sessionId']).to.equal('test-id');
    });
    cy.waitForBubbles();

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .should('have.length', 6)
      .eq(5)
      .should('have.class', 'bubbles-container')
      .find('ui5-button.bubble-button')
      .should('have.length', 5)
      .each((button, index) => {
        cy.wrap(button)
          .should('be.visible')
          .should('contain.text', `followup${index + 1}`);
      });
  });

  it('chat history remains when navigating', () => {
    cy.get('.kyma-companion').as('companion');

    cy.get('@companion')
      .find('.chat-list > .context-group')
      .should('have.length', 1)
      .eq(0)
      .find('.context-label')
      .contains('Namespace - default');

    cy.navigateTo('Configuration', 'Service Accounts');
    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .should('have.length', 6);

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .eq(0)
      .should('be.visible')
      .should('have.class', 'message-container')
      .should('have.class', 'left-aligned')
      .should('contain.text', 'Hi, I am your Kyma assistant!');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .eq(1)
      .should('be.visible')
      .should('have.class', 'message-container')
      .should('have.class', 'right-aligned')
      .should('contain.text', 'suggestion1');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .eq(2)
      .should('be.visible')
      .should('have.class', 'left-aligned')
      .should('contain.text', 'Hello, this is an AI response');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .eq(3)
      .should('be.visible')
      .should('have.class', 'message-container')
      .should('have.class', 'right-aligned')
      .should('contain.text', 'followup3');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .eq(4)
      .should('be.visible')
      .should('have.class', 'left-aligned')
      .should('contain.text', 'Hello, this is an AI response');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 2)
      .eq(1)
      .find('.message-context > *')
      .eq(5)
      .should('have.class', 'bubbles-container')
      .find('ui5-button.bubble-button')
      .should('have.length', 5)
      .each((button, index) => {
        cy.wrap(button)
          .should('be.visible')
          .should('contain.text', `followup${index + 1}`);
      });
  });

  it('context of requests updates after navigation', () => {
    cy.get('.kyma-companion').as('companion');

    cy.get('@companion')
      .find('.chat-list > .context-group')
      .should('have.length', 1)
      .eq(0)
      .find('.context-label')
      .contains('Namespace - default');

    cy.clickSuggestion(4);

    cy.get('@companion')
      .find('.chat-list > .context-group')
      .should('have.length', 2)
      .eq(1)
      .find('.context-label')
      .contains('ServiceAccount');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 3)
      .eq(2)
      .find('.message-context > *')
      .should('have.length', 2)
      .eq(0)
      .should('be.visible')
      .should('have.class', 'message-container')
      .should('have.class', 'right-aligned')
      .should('contain.text', 'followup5');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 3)
      .eq(2)
      .find('.message-context > *')
      .eq(1)
      .should('be.visible')
      .should('have.class', 'tasks-list');

    cy.wait('@getChatResponse').then((interception) => {
      const { body } = interception.request;
      expect(body.resourceName).to.deep.equal('');
      expect(body.resourceType).to.deep.equal('ServiceAccount');
      expect(body.groupVersion).to.deep.equal('v1');
      expect(body.namespace).to.deep.equal('default');
      expect(body.query).to.deep.equal('followup5');
      expect(body.sessionId).to.deep.equal('test-id');
    });
    cy.waitForBubbles();
  });

  it('resetting chat works correctly', () => {
    cy.intercept('POST', '/backend/ai-chat/suggestions', (req) => {
      req.reply({
        delay: 500,
        body: {
          promptSuggestions: [
            `resetSuggestion1`,
            `resetSuggestion2`,
            `resetSuggestion3`,
            `resetSuggestion4`,
            `resetSuggestion5`,
          ],
          conversationId: `reset-id`,
        },
      });
    }).as('getPromptSuggestions');

    cy.get('.kyma-companion').as('companion');
    cy.resetCompanion();

    cy.get('@companion')
      .find('.chat-list > .context-group')
      .should('have.length', 1)
      .eq(0)
      .find('.context-label')
      .contains('ServiceAccount');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 1)
      .eq(0)
      .find('.message-context > *')
      .eq(1)
      .should('be.visible')
      .should('have.class', 'bubbles-container');

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 1)
      .eq(0)
      .find('.message-context > *')
      .should('have.length', 2)
      .eq(0)
      .should('be.visible')
      .should('have.class', 'message-container')
      .should('have.class', 'left-aligned')
      .should('contain.text', 'Hi, I am your Kyma assistant!');

    cy.wait('@getPromptSuggestions').then((interception) => {
      const { body } = interception.request;
      expect(body.resourceName).to.deep.equal('');
      expect(body.resourceType).to.deep.equal('ServiceAccount');
      expect(body.groupVersion).to.deep.equal('v1');
      expect(body.namespace).to.deep.equal('default');
    });
    cy.waitForBubbles();

    cy.get('@companion')
      .find('.chat-list > *')
      .should('have.length', 1)
      .eq(0)
      .find('.message-context > *')
      .should('have.length', 2)
      .eq(1)
      .should('have.class', 'bubbles-container')
      .find('ui5-button.bubble-button')
      .should('have.length', 5)
      .each((button, index) => {
        cy.wrap(button)
          .should('be.visible')
          .should('contain.text', `resetSuggestion${index + 1}`);
      });
  });

  it('disables input and reset button while loading', () => {
    cy.closeCompanion();
    cy.openCompanion();
    cy.get('.kyma-companion').as('companion');

    cy.get('@companion')
      .find('.chat-loading-screen')
      .find('.chat-loading-indicator')
      .should('be.visible');

    cy.get('@companion')
      .find('ui5-textarea[placeholder="Message Joule..."]')
      .find('textarea')
      .should('be.visible')
      .should('not.be.disabled');

    cy.get('@companion')
      .find('ui5-button[tooltip="Reset"]')
      .should('not.exist');

    cy.closeCompanion();
    cy.openCompanion();

    cy.get('@companion')
      .find('.chat-loading-screen')
      .find('.chat-loading-indicator')
      .should('be.visible');

    cy.get('@companion')
      .find('ui5-textarea[placeholder="Message Joule..."]')
      .find('textarea')
      .should('be.visible')
      .should('not.be.disabled');

    cy.clickSuggestion(0);

    cy.get('@companion')
      .find('ui5-button[tooltip="Reset"]')
      .should('be.visible')
      .should('be.disabled');

    cy.wait('@getPromptSuggestions');
    cy.waitForBubbles();

    cy.get('@companion')
      .find('ui5-textarea[placeholder="Message Joule..."]')
      .find('textarea')
      .should('be.visible')
      .should('not.be.disabled');

    cy.get('@companion')
      .find('ui5-button[tooltip="Reset"]')
      .should('be.visible')
      .should('not.be.disabled');

    cy.clickSuggestion(3);

    cy.get('@companion')
      .find('ui5-textarea[placeholder="Message Joule..."]')
      .find('textarea')
      .should('be.visible')
      .should('be.disabled');

    cy.get('@companion')
      .find('ui5-button[tooltip="Reset"]')
      .should('be.visible')
      .should('be.disabled');

    cy.wait('@getChatResponse');
    cy.wait(250);

    cy.get('@companion')
      .find('ui5-textarea[placeholder="Message Joule..."]')
      .find('textarea')
      .should('be.visible')
      .should('be.disabled');

    cy.get('@companion')
      .find('ui5-button[tooltip="Reset"]')
      .should('be.visible')
      .should('be.disabled');

    cy.wait('@getFollowUpSuggestions');
    cy.waitForBubbles();

    cy.get('@companion')
      .find('ui5-textarea[placeholder="Message Joule..."]')
      .find('textarea')
      .should('be.visible')
      .should('not.be.disabled');

    cy.get('@companion')
      .find('ui5-button[tooltip="Reset"]')
      .should('be.visible')
      .should('not.be.disabled');
  });

  it('place button works correctly for create', () => {
    cy.mockChatResponseWithPlaceNew();
    cy.resetCompanion();
    cy.get('.kyma-companion').as('companion');

    cy.get('@companion')
      .find('ui5-textarea[placeholder="Message Joule..."]')
      .find('textarea')
      .click()
      .type('Create Deployment{enter}');

    cy.get('@companion').find('ui5-button[accessible-name="Place"]').click();

    // Check if redirected to Deployment Create Form
    cy.contains('ui5-dynamic-page-title', 'Create Deployment').should(
      'be.visible',
    );

    cy.saveChanges('Create');
    cy.contains('Deployment created').should('be.visible');
    cy.contains('ui5-dynamic-page-title', 'test-deployment').should(
      'be.visible',
    );

    cy.closeMidColumn();
  });

  it('place button works correctly for edit', () => {
    cy.mockChatResponseWithPlaceEdit();
    cy.resetCompanion();
    cy.get('.kyma-companion').as('companion');

    cy.get('@companion')
      .find('ui5-textarea[placeholder="Message Joule..."]')
      .find('textarea')
      .click()
      .type('Create Deployment{enter}');

    cy.get('@companion').find('ui5-button[accessible-name="Replace"]').click();
    cy.wait(1000);

    // Check if redirected to correct Deployment Edit From
    cy.contains('ui5-dynamic-page-title', 'test-deployment').should(
      'be.visible',
    );

    cy.saveChanges('Edit');

    cy.contains('Deployment updated').should('be.visible');

    cy.inspectTab('View');

    cy.contains('ui5-form-item', 'Replicas').contains('2').should('be.visible');

    cy.closeMidColumn();
    cy.deleteFromGenericList('Deployment', 'test-deployment');
  });

  it('place button works should not be present for incorrect namespace', () => {
    cy.mockChatResponseWithIncorrectPlaceNew();
    cy.resetCompanion();
    cy.get('.kyma-companion').as('companion');

    cy.get('@companion')
      .find('ui5-textarea[placeholder="Message Joule..."]')
      .find('textarea')
      .click()
      .type('Create Deployment{enter}');

    // the button would come with the answer, so wait until it's rendered
    cy.wait('@mockChatResponseWithIncorrectPlaceNew');
    cy.wait('@getFollowUpSuggestions');
    cy.waitForBubbles();

    cy.get('@companion')
      .find('ui5-button[accessible-name="Place"]')
      .should('not.exist');
  });

  it('place button should not be present for incorrect resource', () => {
    cy.mockChatResponseWithIncorrectPlaceEdit();
    cy.resetCompanion();
    cy.get('.kyma-companion').as('companion');

    cy.get('@companion')
      .find('ui5-textarea[placeholder="Message Joule..."]')
      .find('textarea')
      .click()
      .type('Create Deployment{enter}');

    // the button would come with the answer, so wait until it's rendered
    cy.wait('@mockChatResponseWithIncorrectPlaceEdit');
    cy.wait('@getFollowUpSuggestions');
    cy.waitForBubbles();

    cy.get('@companion')
      .find('ui5-button[accessible-name="Replace"]')
      .should('not.exist');
  });
});
