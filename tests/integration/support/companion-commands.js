import {
  incorrectResponseWithPlaceEdit,
  incorrectResponseWithPlaceNew,
  responseWithPlaceEdit,
  responseWithPlaceNew,
} from '../fixtures/test-companion-place-resource';

Cypress.Commands.add('openCompanion', () => {
  cy.get('ui5-shellbar')
    .find('ui5-shellbar-item[icon="da"]')
    .should('be.visible')
    .click();
});

Cypress.Commands.add('closeCompanion', () => {
  cy.get('.kyma-companion').find('ui5-button[tooltip="Close"]').click();
});

Cypress.Commands.add('resetCompanion', () => {
  cy.get('.kyma-companion').find('ui5-button[tooltip="Reset"]').click();
});

Cypress.Commands.add('sendPrompt', (prompt) => {
  cy.get('.kyma-companion')
    .find('ui5-textarea[placeholder="Message Joule..."]')
    .find('textarea')
    .should('be.visible')
    .type(`${prompt}{enter}`);
});

Cypress.Commands.add('clickSuggestion', (index) => {
  cy.get('.kyma-companion')
    .find('.bubbles-container')
    .find('ui5-button.bubble-button')
    .eq(index)
    .click();
});

// initial suggestions and follow-ups are rendered once their bubbles are there
Cypress.Commands.add('waitForBubbles', () => {
  cy.get('.kyma-companion')
    .find('ui5-button.bubble-button')
    .should('have.length', 5);
});

Cypress.Commands.add('testChatLength', (length) => {
  cy.get('.kyma-companion')
    .find('.chat-list')
    .find('.message-container')
    .should('have.length', length);
});

Cypress.Commands.add('mockPromptSuggestions', ({ delay = 750 } = {}) => {
  cy.intercept('POST', '/backend/ai-chat/suggestions', (req) => {
    req.reply({
      delay,
      body: {
        promptSuggestions: [
          'suggestion1',
          'suggestion2',
          'suggestion3',
          'suggestion4',
          'suggestion5',
        ],
        conversationId: 'test-id',
      },
    });
  }).as('getPromptSuggestions');
});

Cypress.Commands.add('mockChatResponse', ({ delay = 750 } = {}) => {
  cy.intercept('POST', '/backend/ai-chat/messages', (req) => {
    const mockResponse =
      JSON.stringify({
        data: {
          answer: {
            content: 'Hello, this is an AI response',
            next: '__end__',
          },
        },
      }) + '\n';

    req.reply({
      delay,
      body: mockResponse,
    });
  }).as('getChatResponse');
});

Cypress.Commands.add('mockChatResponseWithPlaceNew', () => {
  cy.intercept('POST', '/backend/ai-chat/messages', (req) => {
    const mockResponse =
      JSON.stringify({
        data: {
          answer: {
            content: responseWithPlaceNew,
            next: '__end__',
          },
        },
      }) + '\n';

    req.reply({
      delay: 750,
      body: mockResponse,
    });
  }).as('getChatResponseWithPlaceNew');
});

Cypress.Commands.add('mockChatResponseWithPlaceEdit', () => {
  cy.intercept('POST', '/backend/ai-chat/messages', (req) => {
    const mockResponse =
      JSON.stringify({
        data: {
          answer: {
            content: responseWithPlaceEdit,
            next: '__end__',
          },
        },
      }) + '\n';

    req.reply({
      delay: 750,
      body: mockResponse,
    });
  }).as('getChatResponseWithPlaceEdit');
});

Cypress.Commands.add('mockChatResponseWithIncorrectPlaceNew', () => {
  cy.intercept('POST', '/backend/ai-chat/messages', (req) => {
    const mockResponse =
      JSON.stringify({
        data: {
          answer: {
            content: incorrectResponseWithPlaceNew,
            next: '__end__',
          },
        },
      }) + '\n';

    req.reply({
      delay: 750,
      body: mockResponse,
    });
  }).as('mockChatResponseWithIncorrectPlaceNew');
});

Cypress.Commands.add('mockChatResponseWithIncorrectPlaceEdit', () => {
  cy.intercept('POST', '/backend/ai-chat/messages', (req) => {
    const mockResponse =
      JSON.stringify({
        data: {
          answer: {
            content: incorrectResponseWithPlaceEdit,
            next: '__end__',
          },
        },
      }) + '\n';

    req.reply({
      delay: 750,
      body: mockResponse,
    });
  }).as('mockChatResponseWithIncorrectPlaceEdit');
});

Cypress.Commands.add('mockFollowups', ({ delay = 750 } = {}) => {
  cy.intercept('POST', '/backend/ai-chat/followup', (req) => {
    req.reply({
      delay,
      body: {
        promptSuggestions: [
          'followup1',
          'followup2',
          'followup3',
          'followup4',
          'followup5',
        ],
      },
    });
  }).as('getFollowUpSuggestions');
});
