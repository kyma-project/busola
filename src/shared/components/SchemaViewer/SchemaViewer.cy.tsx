/* global cy, describe, it */
import { SchemaViewer } from './SchemaViewer';

const simpleSchema = {
  openAPIV3Schema: {
    type: 'object',
    description: 'A simple test resource',
    properties: {
      spec: {
        type: 'object',
        description: 'Desired state of the resource',
      },
    },
  },
};

const nestedSchema = {
  openAPIV3Schema: {
    type: 'object',
    description: 'A nested resource',
    properties: {
      spec: {
        type: 'object',
        properties: {
          replicas: {
            type: 'integer',
            description: 'Number of desired replicas',
          },
          config: {
            type: 'object',
            properties: {
              timeout: {
                type: 'integer',
              },
            },
          },
        },
      },
    },
  },
};

const emptySchema = {
  openAPIV3Schema: {},
};

describe('SchemaViewer', () => {
  describe('tree rendering', () => {
    it('renders the schema panel with top-level properties and description', () => {
      cy.mount(<SchemaViewer name="test-crd" schema={simpleSchema} />);

      cy.get('ui5-panel').should('exist');
      cy.get('.schema-viewer').should('exist');
      cy.get('.schema-viewer .object-details').should('exist');
      cy.contains('schema.fields.properties').should('exist');
      cy.get('.schema-viewer .description').should(
        'contain.text',
        'A simple test resource',
      );
    });

    it('renders a nested schema tree with property entries', () => {
      cy.mount(<SchemaViewer name="test-crd" schema={nestedSchema} />);

      cy.get('.schema-viewer').should('exist');
      cy.contains('schema.fields.properties').should('exist');
      cy.contains('spec').should('exist');
    });
  });

  describe('expand/collapse nodes', () => {
    it('shows expandable properties by default at root level', () => {
      cy.mount(<SchemaViewer name="test-crd" schema={simpleSchema} />);
      cy.get('.schema-viewer ul').should('exist');
    });

    it('re-expands a previously collapsed node when clicked again', () => {
      cy.mount(<SchemaViewer name="test-crd" schema={nestedSchema} />);

      cy.get('.schema-viewer dd.expandable').first().click();
      cy.get('.schema-viewer ul').should('not.exist');

      cy.get('.schema-viewer dd.expandable').first().click();
      cy.get('.schema-viewer ul').should('exist');
    });
  });

  it('renders the panel without expandable or typed entries when schema has no properties', () => {
    cy.mount(<SchemaViewer name="test-crd" schema={emptySchema} />);

    cy.get('ui5-panel').should('exist');
    cy.get('.schema-viewer').should('exist');
    cy.get('.schema-viewer dd').should('not.exist');
    cy.get('.schema-viewer ul').should('not.exist');
  });
});
