import jsyaml from 'js-yaml';

export function chooseComboboxOption(selector, optionText, force = false) {
  const combobox = () => cy.get(`ui5-combobox${selector}`);

  // wait for the specific option to be registered before typing
  combobox().find(`ui5-cb-item[text*="${optionText}"]`).should('exist');

  let opened = false;
  combobox().then(($combobox) => {
    $combobox[0].addEventListener('open', () => (opened = true), {
      once: true,
    });
  });

  cy.get(`ui5-combobox${selector}`)
    .find('input')
    .should('not.be.disabled')
    .click()
    .clear()
    .type(optionText)
    .then(($input) => {
      // A late popover "open" event from the previous combobox can steal focus mid-typing;
      // this combobox's own refocus then selects the whole value and the next keys replace it.
      // If that happened, set the value directly.
      if (!$input.val().startsWith(optionText)) {
        const input = $input[0];
        input.value = optionText;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });

  // UI5 can report "open" late and then moves the focus back to this combobox,
  // even if the test is already typing into the next field.
  cy.wrap(null, { log: false }).should(() => {
    expect(opened, 'combobox finished opening').to.equal(true);
  });

  cy.get('ui5-cb-item:visible').contains(optionText).click({ force: force });
}

export function chooseSelectOption(optionText, force = true) {
  // clicking the ui5-option host often misses; the inner <li> is the real target
  cy.get('ui5-option:visible').contains(optionText).find('li').click({ force });

  cy.get('ui5-option:visible').should('not.exist');
}

export function useCategory(category) {
  before(() => {
    cy.getLeftNav().contains(category).click();
  });

  after(() => {
    cy.getLeftNav().contains(category).click();
  });
}

// The app downloads these files from GitHub, whose file server sometimes refuses it.
// Answer with the copies in this repo instead. Not with cy.intercept: it sometimes holds back
// the other requests to the same endpoint for 2s, and deleting a module depends on their timing.
export function useLocalModuleFiles() {
  const files = {};

  const answerWithLocalFiles = (win) => {
    const { fetch } = win;
    win.fetch = (url, options) => {
      const name =
        String(url).endsWith('/modules/community-resource') &&
        JSON.parse(options.body).link.split('/fixtures/community-modules/')[1];
      return files[name]
        ? Promise.resolve(win.Response.json(files[name]))
        : fetch.call(win, url, options);
    };
  };

  before(() => {
    ['busola-1-0-31.yaml', 'busola-1-0-32.yaml'].forEach((name) => {
      cy.fixture(`community-modules/${name}`).then((content) => {
        files[name] = jsyaml.loadAll(content);
      });
    });
    Cypress.on('window:before:load', answerWithLocalFiles);
  });

  after(() => Cypress.off('window:before:load', answerWithLocalFiles));
}

export const grantClipboardPermissions = () => {
  cy.wrap(
    Cypress.automation('remote:debugger:protocol', {
      command: 'Browser.grantPermissions',
      params: {
        permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
        origin: window.location.origin,
      },
    }),
  );
};
