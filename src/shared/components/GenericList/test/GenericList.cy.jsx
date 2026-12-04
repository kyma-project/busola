/* global cy, describe, it */
import { GenericList } from '../GenericList';

const defaultNotFoundText = 'components.generic-list.messages.not-found';

const mockHeaderRenderer = () => ['Id', 'Name', 'description'];
const mockEntryRenderer = (entry) => [entry.id, entry.name, entry.description];

const mockEntries = [
  {
    id: '1',
    name: 'first_entry',
    description: 'testdescription1',
    metadata: { labels: { label1: 'val1' } },
  },
  {
    id: '2',
    name: 'second_entry',
    description: 'testdescription2',
    metadata: { labels: { label1: 'val2' } },
  },
  {
    id: '3',
    name: 'THIRD_ENTRY',
    description: 'testdescription3',
    metadata: { labels: { label1: 'otherval' } },
  },
];

describe('GenericList', () => {
  describe('Actions', () => {
    it('Calls action handler when action button is clicked', () => {
      const handler = cy.stub().as('actionHandler');
      const actions = [{ name: 'delete', handler }];

      cy.mount(
        <GenericList
          entries={[mockEntries[0]]}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
          actions={actions}
        />,
      );

      cy.get('[accessible-name="delete"]').click();
      cy.get('@actionHandler').should('have.been.calledWith', mockEntries[0]);
    });

    it("Renders actions button when 'actions' prop is provided", () => {
      const actions = [{ name: 'testaction', handler: () => {} }];

      cy.mount(
        <GenericList
          headerRenderer={() => []}
          rowRenderer={() => []}
          actions={actions}
          entries={mockEntries}
        />,
      );

      cy.get('[accessible-name="testaction"]').should(
        'have.length',
        mockEntries.length,
      );
    });

    it("Skips rendering actions when 'actions' prop passes skipAction() call", () => {
      const actions = [
        { name: 'skip it', handler: () => {}, skipAction: () => true },
        {
          name: 'no skipping here',
          handler: () => {},
          skipAction: () => false,
        },
      ];

      cy.mount(
        <GenericList
          headerRenderer={() => []}
          rowRenderer={() => []}
          actions={actions}
          entries={[{ id: '23' }]}
        />,
      );

      cy.get('[accessible-name="skip it"]').should('not.exist');
      cy.get('[accessible-name="no skipping here"]').should('exist');
    });

    it('Renders extra column in header when only actions are set', () => {
      const actions = [{ name: 'testaction', handler: () => {} }];
      cy.mount(
        <GenericList
          headerRenderer={() => []}
          rowRenderer={() => []}
          actions={actions}
          entries={mockEntries}
        />,
      );

      cy.get('[aria-label="actions-column"]').should('exist');

      cy.mount(
        <GenericList
          headerRenderer={() => []}
          rowRenderer={() => []}
          entries={mockEntries}
        />,
      );

      cy.get('[aria-label="actions-column"]').should('not.exist');
    });
  });

  it('Renders entries', () => {
    cy.mount(
      <GenericList
        entries={mockEntries}
        headerRenderer={mockHeaderRenderer}
        rowRenderer={mockEntryRenderer}
      />,
    );

    mockEntries.forEach((entry) => {
      Object.keys(entry)
        .filter((key) => key !== 'metadata')
        .forEach((key) => {
          cy.contains(entry[key]).should('exist');
        });
    });
  });

  it('Renders custom data using custom entryRenderer', () => {
    const customEntryRenderer = (entry) => [entry.name, 'maskopatol'];

    cy.mount(
      <GenericList
        entries={[mockEntries[0]]}
        headerRenderer={mockHeaderRenderer}
        rowRenderer={customEntryRenderer}
      />,
    );

    cy.contains(mockEntries[0].name).should('exist');
    cy.contains('maskopatol').should('exist');
  });

  it('Renders collapse entries with collapse control', () => {
    const mockCollapseEntryRenderer = (entry) => ({
      cells: [entry.id, entry.name, entry.description],
      collapseContent: (
        <td colSpan="4" data-testid="collapse-content">
          {entry.name}
        </td>
      ),
      showCollapseControl: entry.id !== '3',
    });

    cy.mount(
      <GenericList
        entries={mockEntries}
        headerRenderer={mockHeaderRenderer}
        rowRenderer={mockCollapseEntryRenderer}
      />,
    );

    mockEntries.forEach((entry) => {
      Object.keys(entry)
        .filter((key) => key !== 'metadata')
        .forEach((key) => {
          cy.contains(entry[key]).should('exist');
        });
    });

    cy.get('[data-testid="collapse-button-close"]').should('have.length', 2);

    cy.get('[data-testid="collapse-button-close"]').first().click();

    cy.get('[data-testid="collapse-button-close"]').should('have.length', 1);
    cy.get('[data-testid="collapse-button-open"]').should('have.length', 1);
    cy.get('ui5-table-row[data-testid="collapse-content"]').should(
      'have.length',
      1,
    );
  });

  it('Renders collapse entries without collapse control', () => {
    const mockCollapseEntryRenderer = (entry) => ({
      cells: [entry.id, entry.name, entry.description],
      collapseContent: (
        <td colSpan="4" data-testid="collapse-content">
          {entry.name}
        </td>
      ),
      withCollapseControl: false,
    });

    cy.mount(
      <GenericList
        entries={mockEntries}
        headerRenderer={mockHeaderRenderer}
        rowRenderer={mockCollapseEntryRenderer}
      />,
    );

    cy.get('[data-testid="collapse-button-close"]').should('have.length', 0);
    cy.get('[data-testid="collapse-button-open"]').should('have.length', 0);

    cy.get('ui5-table-row[data-testid="collapse-content"]').should(
      'have.length',
      3,
    );
  });

  it('Renders headers', () => {
    cy.mount(
      <GenericList
        entries={mockEntries}
        headerRenderer={mockHeaderRenderer}
        rowRenderer={mockEntryRenderer}
      />,
    );

    mockHeaderRenderer().forEach((header) => {
      cy.contains(header).should('exist');
    });
  });

  it("Doesn't render header with showHeader set to false", () => {
    cy.mount(
      <GenericList
        entries={[]}
        headerRenderer={mockHeaderRenderer}
        rowRenderer={mockEntryRenderer}
        showHeader={false}
      />,
    );

    cy.get('ui5-table-header-row').should('have.length', 1);
    cy.contains(defaultNotFoundText).should('exist');
  });

  it('Renders extraHeaderContent', () => {
    const content = 'wow this is so extra!';

    cy.mount(
      <GenericList
        entries={mockEntries}
        headerRenderer={mockHeaderRenderer}
        rowRenderer={mockEntryRenderer}
        extraHeaderContent={<span>{content}</span>}
      />,
    );

    cy.contains(content).should('exist');
  });

  it('Renders with minimal props', () => {
    cy.mount(
      <GenericList
        title=""
        entries={[]}
        headerRenderer={() => []}
        rowRenderer={() => []}
      />,
    );

    cy.contains(defaultNotFoundText).should('exist');
  });

  it('Renders custom notFoundMessage props', () => {
    const notFoundMessage = 'abcd';

    cy.mount(
      <GenericList
        title=""
        entries={[]}
        headerRenderer={() => []}
        rowRenderer={() => []}
        notFoundMessage={notFoundMessage}
      />,
    );

    cy.contains(notFoundMessage).should('exist');
  });

  it('Renders title', () => {
    const title = 'title';

    cy.mount(
      <GenericList
        title={title}
        entries={[]}
        headerRenderer={() => []}
        rowRenderer={() => []}
      />,
    );

    cy.contains(title).should('exist');
  });

  describe('Pagination', () => {
    const manyEntries = Array.from({ length: 25 }, (_, i) => ({
      id: `${i}`,
      name: `entry_${i}`,
      description: `desc_${i}`,
      metadata: { labels: {} },
    }));

    it('Keeps pagination visible when autoHide is true and all entries fit on one page', () => {
      // Even with a page size larger than total entries, pagination should
      // remain visible so the user can change the page size back.
      cy.mount(
        <GenericList
          entries={manyEntries}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
          pagination={{ autoHide: true, itemsPerPage: Number.MAX_SAFE_INTEGER }}
        />,
      );

      cy.get('.pagination').should('exist');
    });

    it('Hides pagination with autoHide when entries fit the smallest page size', () => {
      const fewEntries = mockEntries; // only 3 entries

      cy.mount(
        <GenericList
          entries={fewEntries}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
          pagination={{ autoHide: true }}
        />,
      );

      // Pagination should not be visible since 3 entries <= smallest page size (10)
      cy.get('.pagination').should('not.exist');
    });
  });

  describe('Sorting', () => {
    const sortEntries = [
      { id: '1', name: 'bravo', description: 'd1', metadata: { labels: {} } },
      { id: '2', name: 'alpha', description: 'd2', metadata: { labels: {} } },
      { id: '3', name: 'charlie', description: 'd3', metadata: { labels: {} } },
    ];
    const nameSort = (a, b) => a.name.localeCompare(b.name);

    const rowNames = () => cy.get('ui5-table-row');

    it('Defaults to first sortBy key ascending when no initialSort is given', () => {
      cy.mount(
        <GenericList
          entries={sortEntries}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
          sortBy={{ name: nameSort }}
          pagination={{ autoHide: true }}
        />,
      );

      // ascending by name: alpha, bravo, charlie
      rowNames().eq(0).should('contain.text', 'alpha');
      rowNames().eq(1).should('contain.text', 'bravo');
      rowNames().eq(2).should('contain.text', 'charlie');
    });

    it('Honors initialSort order on first mount', () => {
      cy.mount(
        <GenericList
          entries={sortEntries}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
          sortBy={{ name: nameSort }}
          initialSort={{ name: 'name', order: 'DESC' }}
          pagination={{ autoHide: true }}
        />,
      );

      // descending by name: charlie, bravo, alpha
      rowNames().eq(0).should('contain.text', 'charlie');
      rowNames().eq(1).should('contain.text', 'bravo');
      rowNames().eq(2).should('contain.text', 'alpha');
    });

    it('Opens sort modal when sort button is clicked', () => {
      cy.mount(
        <GenericList
          entries={sortEntries}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
          sortBy={{ name: nameSort }}
          pagination={{ autoHide: true }}
        />,
      );

      cy.get('[accessible-name="open-sort-modal"]').click();
      cy.get('[accessible-name="sortOrderList"]').should('exist');
    });

    it('Toggles sort to DESC order via sort modal', () => {
      cy.mount(
        <GenericList
          entries={sortEntries}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
          sortBy={{ name: nameSort }}
          pagination={{ autoHide: true }}
        />,
      );

      // initial ASC order: alpha, bravo, charlie
      rowNames().eq(0).should('contain.text', 'alpha');

      cy.get('[accessible-name="open-sort-modal"]').click();
      cy.get('ui5-radio-button[value="DESC"]').click();
      cy.get('.sorting-modal').contains('common.buttons.ok').click();

      // DESC order: charlie, bravo, alpha
      rowNames().eq(0).should('contain.text', 'charlie');
      rowNames().eq(2).should('contain.text', 'alpha');
    });
  });

  describe('Search/filter interactions', () => {
    it('Filters entries matching search query', () => {
      cy.mount(
        <GenericList
          entries={mockEntries}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
        />,
      );

      cy.get('ui5-input[type="Search"]').find('input').type('first_entry');

      cy.contains('first_entry').should('exist');
      cy.contains('second_entry').should('not.exist');
      cy.contains('THIRD_ENTRY').should('not.exist');
    });

    it('Shows no-results illustration when query matches nothing', () => {
      cy.mount(
        <GenericList
          entries={mockEntries}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
        />,
      );

      cy.get('ui5-input[type="Search"]').find('input').type('zzzzz_no_match');

      cy.get('ui5-illustrated-message[name="NoSearchResults"]').should('exist');
      cy.get('ui5-table-row').should('have.length', 0);
    });

    it('Shows all entries when search query is cleared', () => {
      cy.mount(
        <GenericList
          entries={mockEntries}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
        />,
      );

      cy.get('ui5-input[type="Search"]').find('input').type('first_entry');
      cy.contains('second_entry').should('not.exist');

      cy.get('ui5-input[type="Search"]').find('input').clear();

      cy.contains('first_entry').should('exist');
      cy.contains('second_entry').should('exist');
      cy.contains('THIRD_ENTRY').should('exist');
    });

    it('Search is case-insensitive', () => {
      cy.mount(
        <GenericList
          entries={mockEntries}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
        />,
      );

      cy.get('ui5-input[type="Search"]').find('input').type('third');

      cy.contains('THIRD_ENTRY').should('exist');
      cy.contains('first_entry').should('not.exist');
      cy.contains('second_entry').should('not.exist');
    });
  });

  describe('Search', () => {
    it('Shows search field by default', () => {
      cy.mount(
        <GenericList
          entries={mockEntries}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
        />,
      );

      cy.get('[type="Search"]').should('exist');
    });

    it("Doesn't show search field when showSearchField is set to false", () => {
      cy.mount(
        <GenericList
          entries={mockEntries}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
          searchSettings={{
            showSearchField: false,
          }}
        />,
      );

      cy.get('[type="Search"]').should('not.exist');
    });

    it('Shows server error message if dataError prop is true', () => {
      const serverErrorMessage = {
        message: 'Something failed',
        originalMessage: '',
      };

      cy.mount(
        <GenericList
          entries={[]}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
          serverDataError={serverErrorMessage}
        />,
      );

      cy.contains(new RegExp(serverErrorMessage.message, 'i')).should('exist');
    });

    it('Shows Spinner if dataLoading prop is true', () => {
      cy.mount(
        <GenericList
          entries={[]}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
          serverDataLoading={true}
        />,
      );

      cy.get('[aria-label="Loading"]').should('exist');
    });
  });

  describe('Row selection', () => {
    it('Applies row-selected class to entry matching customSelectedEntry', () => {
      cy.mount(
        <GenericList
          entries={mockEntries}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
          customSelectedEntry="first_entry"
        />,
      );

      cy.get('ui5-table-row.row-selected').should('have.length', 1);
      cy.get('ui5-table-row.row-selected').should(
        'contain.text',
        'first_entry',
      );
    });

    it('No row is highlighted when customSelectedEntry is not set', () => {
      cy.mount(
        <GenericList
          entries={mockEntries}
          headerRenderer={mockHeaderRenderer}
          rowRenderer={mockEntryRenderer}
        />,
      );

      cy.get('ui5-table-row.row-selected').should('have.length', 0);
    });
  });
});
