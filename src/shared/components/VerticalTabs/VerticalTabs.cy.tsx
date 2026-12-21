/* global cy, describe, it */
import { useState } from 'react';
import { Icon } from '@ui5/webcomponents-react';
import { VerticalTabs } from './VerticalTabs';

const tabs = [
  {
    id: 1,
    title: 'First Tab',
    description: 'First tab description',
    icon: <Icon name="home" />,
  },
  {
    id: 2,
    title: 'Second Tab',
    description: 'Second tab description',
    icon: <Icon name="settings" />,
  },
  {
    id: 3,
    title: 'Third Tab',
    icon: <Icon name="filter" />,
  },
];

function ControlledVerticalTabs({
  initialTab = 1,
  onSetTabId,
}: {
  initialTab?: number;
  onSetTabId?: (id: number) => void;
}) {
  const [tabId, setTabId] = useState(initialTab);

  function handleSetTab(id: number) {
    setTabId(id);
    onSetTabId?.(id);
  }

  return (
    <VerticalTabs tabs={tabs} tabId={tabId} onSetTabId={handleSetTab}>
      <VerticalTabs.Content id={1}>
        <div data-testid="content-1">Content for First Tab</div>
      </VerticalTabs.Content>
      <VerticalTabs.Content id={2}>
        <div data-testid="content-2">Content for Second Tab</div>
      </VerticalTabs.Content>
      <VerticalTabs.Content id={3}>
        <div data-testid="content-3">Content for Third Tab</div>
      </VerticalTabs.Content>
    </VerticalTabs>
  );
}

describe('VerticalTabs', () => {
  describe('tab switching', () => {
    it('shows the content of the initially active tab', () => {
      cy.mount(<ControlledVerticalTabs initialTab={1} />);

      cy.get('[data-testid="content-1"]').should('exist');
      cy.get('[data-testid="content-2"]').should('not.exist');
      cy.get('[data-testid="content-3"]').should('not.exist');
    });

    it('switches to the clicked tab and shows its content', () => {
      cy.mount(<ControlledVerticalTabs initialTab={1} />);

      cy.contains('Second Tab').click();

      cy.get('[data-testid="content-2"]').should('exist');
      cy.get('[data-testid="content-1"]').should('not.exist');
    });

    it('calls onSetTabId with the correct id when a tab is clicked', () => {
      const onSetTabId = cy.stub().as('onSetTabId');
      cy.mount(
        <ControlledVerticalTabs initialTab={1} onSetTabId={onSetTabId} />,
      );

      cy.contains('Second Tab').click();
      cy.get('@onSetTabId').should('have.been.calledOnceWith', 2);
    });

    it('calls onActivate callback when a tab with one is clicked', () => {
      const onActivate = cy.stub().as('onActivate');
      const tabsWithActivate = [
        { id: 1, title: 'Tab A', icon: <Icon name="home" />, onActivate },
        { id: 2, title: 'Tab B', icon: <Icon name="settings" /> },
      ];
      const [tabId, setTabId] = [1, cy.stub()];

      cy.mount(
        <VerticalTabs
          tabs={tabsWithActivate}
          tabId={tabId}
          onSetTabId={setTabId as any}
        >
          <VerticalTabs.Content id={1}>A</VerticalTabs.Content>
          <VerticalTabs.Content id={2}>B</VerticalTabs.Content>
        </VerticalTabs>,
      );

      cy.contains('Tab A').click();
      cy.get('@onActivate').should('have.been.calledOnce');
    });
  });

  describe('active tab highlight', () => {
    it('marks tabs as selected', () => {
      cy.mount(<ControlledVerticalTabs initialTab={1} />);

      cy.get('ui5-li-custom').first().should('have.attr', 'selected');
      cy.contains('Second Tab').click();
      cy.get('ui5-li-custom').eq(1).should('have.attr', 'selected');
      cy.get('ui5-li-custom').first().should('not.have.attr', 'selected');
    });

    it('renders all three tabs in the sidebar list', () => {
      cy.mount(<ControlledVerticalTabs />);

      cy.get('ui5-li-custom').should('have.length', 3);
      cy.contains('First Tab').should('exist');
      cy.contains('Second Tab').should('exist');
      cy.contains('Third Tab').should('exist');
    });
  });

  it('shows only the content matching the active tab id', () => {
    cy.mount(<ControlledVerticalTabs initialTab={2} />);

    cy.get('[data-testid="content-2"]').should('exist');
    cy.get('[data-testid="content-1"]').should('not.exist');
    cy.get('[data-testid="content-3"]').should('not.exist');
    cy.contains('Third Tab').click();
    cy.get('[data-testid="content-3"]').should('exist');
    cy.get('[data-testid="content-1"]').should('not.exist');
    cy.get('[data-testid="content-2"]').should('not.exist');
  });
});
