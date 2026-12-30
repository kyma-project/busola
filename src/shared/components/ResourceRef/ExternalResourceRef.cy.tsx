/* global cy, describe, it */
import { authDataAtom } from 'state/authDataAtom';
import { ExternalResourceRef } from './ExternalResourceRef';

const fakeAuthData = { token: 'fake-token' };

const mockNamespaces = {
  items: [
    { metadata: { name: 'default' } },
    { metadata: { name: 'kube-system' } },
  ],
};

const mockResources = [
  { metadata: { name: 'my-secret', namespace: 'default' } },
  { metadata: { name: 'other-secret', namespace: 'kube-system' } },
];

function mountWithAuth(props = {}) {
  cy.intercept('GET', '/backend/api/v1/namespaces', mockNamespaces).as(
    'getNamespaces',
  );
  cy.mount(
    <ExternalResourceRef
      title="Secret Reference"
      loading={false}
      resources={mockResources}
      setValue={() => {}}
      defaultOpen
      nestingLevel={0}
      noSection
      index={0}
      value={undefined}
      {...props}
    />,
    { initializeJotai: [[authDataAtom, fakeAuthData]] },
  );
}

describe('ExternalResourceRef', () => {
  it('renders namespace and name inputs populated with the referenced resource', () => {
    mountWithAuth({ value: { namespace: 'default', name: 'my-secret' } });
    cy.wait('@getNamespaces');

    cy.get('ui5-combobox').should('have.length', 2);
    cy.get('ui5-combobox[id$="namespace-combobox-0"]').should(
      'have.attr',
      'value',
      'default',
    );
    cy.get('ui5-combobox[id$="name-combobox-0"]').should(
      'have.attr',
      'value',
      'my-secret',
    );
  });

  describe('handles missing ref gracefully', () => {
    it('renders without crashing when value is null', () => {
      mountWithAuth({ value: null });
      cy.wait('@getNamespaces');

      cy.get('ui5-combobox').should('have.length', 2);
    });

    it('renders with empty namespace and name inputs when value is not provided', () => {
      mountWithAuth({ value: undefined });
      cy.wait('@getNamespaces');

      cy.get('ui5-combobox[id$="namespace-combobox-0"]').should(
        'have.attr',
        'value',
        '',
      );
      cy.get('ui5-combobox[id$="name-combobox-0"]').should(
        'have.attr',
        'value',
        '',
      );
    });

    it('shows a spinner while loading', () => {
      mountWithAuth({
        loading: true,
        value: { namespace: 'default', name: 'my-secret' },
      });

      cy.get('ui5-busy-indicator').should('exist');
    });

    it('shows an error message strip when resources cannot be fetched', () => {
      mountWithAuth({
        error: { message: 'Not found' },
        value: { namespace: 'default', name: 'my-secret' },
      });

      cy.wait('@getNamespaces');
      cy.get('ui5-message-strip').should('exist');
    });
  });
});
