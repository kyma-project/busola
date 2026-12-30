/* global cy, describe, it */
import { Pagination } from '../Pagination';
import '@ui5/webcomponents-icons/dist/AllIcons.js';

describe('Pagination', () => {
  it('Renders valid count of pages and doesn"t render ellipsis for small page count', () => {
    cy.mount(
      <Pagination
        itemsTotal={25}
        itemsPerPage={20}
        currentPage={1}
        onChangePage={cy.stub().as('onChangePage')}
        setLocalPageSize={cy.stub().as('setLocalPageSize')}
      />,
    );

    cy.get('ui5-input').should('have.attr', 'value', '1');
    cy.contains(/^2$/).should('exist');
    cy.contains(/^3$/).should('not.exist');

    cy.get('ui5-button:contains("...")').should('have.length', 0);
  });

  it('Renders correct pages with ellipsis and correct last page number for large page count', () => {
    cy.mount(
      <Pagination
        itemsTotal={90}
        itemsPerPage={10}
        currentPage={5}
        onChangePage={cy.stub().as('onChangePage')}
        setLocalPageSize={cy.stub().as('setLocalPageSize')}
      />,
    );

    cy.contains(/^1$/).should('exist');
    cy.contains(/^2$/).should('not.exist');
    cy.contains(/^3$/).should('exist');
    cy.contains(/^4$/).should('exist');
    cy.get('ui5-input').should('have.attr', 'value', '5');
    cy.contains(/^6$/).should('exist');
    cy.contains(/^7$/).should('exist');
    cy.contains(/^8$/).should('not.exist');
    cy.contains(/^9$/).should('exist');

    cy.get('ui5-button:contains("...")').should('have.length', 2);

    cy.get('[accessible-name="Last page"]').click();
    cy.get('@onChangePage').should('have.been.calledWith', 9);
  });

  it('Fire events', () => {
    cy.viewport(800, 500);
    cy.mount(
      <Pagination
        itemsTotal={200}
        itemsPerPage={20}
        currentPage={5}
        onChangePage={cy.stub().as('onChangePage')}
        setLocalPageSize={cy.stub().as('setLocalPageSize')}
      />,
    );

    cy.contains(/^6$/).click();
    cy.get('@onChangePage').should('have.been.calledWith', 6);

    cy.get('[accessible-name="Next page"]').click();
    cy.get('@onChangePage').should('have.been.calledWith', 6);

    cy.get('[accessible-name="Previous page"]').click();
    cy.get('@onChangePage').should('have.been.calledWith', 4);
  });

  it('Disables correct links', () => {
    cy.mount(
      <Pagination
        itemsTotal={60}
        itemsPerPage={20}
        currentPage={1}
        onChangePage={cy.stub().as('onChangePage')}
        setLocalPageSize={cy.stub().as('setLocalPageSize')}
      />,
    );

    cy.get('[accessible-name="Previous page"]').should('be.disabled');
    cy.get('ui5-input').should('not.be.disabled');
    cy.contains(/^2$/).should('not.be.disabled');
    cy.contains(/^3$/).should('not.be.disabled');
    cy.get('[accessible-name="Next page"]').should('not.be.disabled');

    cy.mount(
      <Pagination
        itemsTotal={60}
        itemsPerPage={20}
        currentPage={3}
        onChangePage={cy.stub().as('onChangePage')}
        setLocalPageSize={cy.stub().as('setLocalPageSize')}
      />,
    );

    cy.get('[accessible-name="Previous page"]').should('not.be.disabled');
    cy.get('[accessible-name="Next page"]').should('be.disabled');

    cy.mount(
      <Pagination
        itemsTotal={60}
        itemsPerPage={20}
        currentPage={2}
        onChangePage={cy.stub().as('onChangePage')}
        setLocalPageSize={cy.stub().as('setLocalPageSize')}
      />,
    );

    cy.get('[accessible-name="Previous page"]').should('not.be.disabled');
    cy.get('[accessible-name="Next page"]').should('not.be.disabled');
  });

  it('Disables First page button on first page and navigates to last page on Last page button click', () => {
    cy.mount(
      <Pagination
        itemsTotal={60}
        itemsPerPage={20}
        currentPage={1}
        onChangePage={cy.stub().as('onChangePage')}
        setLocalPageSize={cy.stub().as('setLocalPageSize')}
      />,
    );

    cy.get('[accessible-name="First page"]').should('be.disabled');
    cy.get('[accessible-name="Last page"]').should('not.be.disabled').click();
    cy.get('@onChangePage').should('have.been.calledWith', 3);
  });

  it('Disables Last page button and navigates to first page when on last page', () => {
    cy.mount(
      <Pagination
        itemsTotal={60}
        itemsPerPage={20}
        currentPage={3}
        onChangePage={cy.stub().as('onChangePage')}
        setLocalPageSize={cy.stub().as('setLocalPageSize')}
      />,
    );

    cy.get('[accessible-name="Last page"]').should('be.disabled');
    cy.get('[accessible-name="First page"]').should('not.be.disabled').click();

    cy.get('@onChangePage').should('have.been.calledWith', 1);
  });
});
