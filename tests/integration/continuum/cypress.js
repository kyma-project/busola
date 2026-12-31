// This is a basic custom support file for using Continuum's JavaScript SDK with Cypress
// Lots of functionality is already available to you here out of the box, but we encourage you to add your own custom commands!

const {
  Continuum,
  ReportManagementStrategy,
  ModuleManagementStrategy,
} = require('@continuum/continuum-javascript-professional');

const accessEngineFilePath =
  `${__dirname}/../node_modules/@continuum/continuum-javascript-professional/AccessEngine.professional.js`.replace(
    /^\//,
    '',
  ); // versions of Cypress prior to 5 include a leading forward slash in __dirname

const setUpContinuum = (configFilePath) => {
  // Using the Continuum JavaScript SDK requires us to load the following files before invoking `Continuum.setUp`:
  // * the Continuum configuration file (continuum.conf.js) specified by `configFilePath`
  // * Access Engine (AccessEngine.professional.js), the underlying accessibility testing engine Continuum uses
  // Normally code outside the Continuum JavaScript SDK is not required to do this, but Cypress' design essentially forces our hand

  // Reuse the catalog we already fetched once in plugins/index.js. If we don't stub it here,
  // the SDK fetches it again for every spec and setUp times out whenever CI egress is slow.
  // The 60s is needed because taskTimeout is only 10s globally. If the prefetch returned null
  // we let the stub fail right away, otherwise setUp would sit on the SDK's own 60s timeout.
  cy.task('getBestPracticeCatalog', null, { timeout: 60000 }).then(
    (catalog) => {
      cy.intercept(
        'GET',
        '**/api/cont/bestpractices*',
        catalog
          ? { statusCode: 200, body: catalog }
          : { forceNetworkError: true },
      );
    },
  );

  return cy.env(['ACC_AMP_TOKEN']).then(({ ACC_AMP_TOKEN }) =>
    cy
      .readFile(configFilePath)
      .then((configFileContents) => {
        window.eval(configFileContents);
        if (window.LevelAccess_AccessContinuumConfiguration) {
          window.LevelAccess_AccessContinuumConfiguration.ampApiToken =
            ACC_AMP_TOKEN;
        }
      })
      .window()
      .then((windowUnderTest) =>
        cy
          .readFile(accessEngineFilePath)
          .then((accessEngineFileContents) =>
            windowUnderTest.eval(
              Continuum.createInjectableAccessEngineCode(
                accessEngineFileContents,
              ),
            ),
          )
          .then(() => Continuum.setUp(null, configFilePath, windowUnderTest)),
      ),
  );
};

const runAllAccessibilityTests = () =>
  // We verify Access Engine is loaded, loading it again only if necessary, before running our accessibility tests using `Continuum.runAllTests`

  cy
    .window()
    .then((windowUnderTest) =>
      cy.then(() => {
        if (!windowUnderTest.LevelAccess_Continuum_AccessEngine) {
          return cy
            .readFile(accessEngineFilePath)
            .then((accessEngineFileContents) =>
              windowUnderTest.eval(
                Continuum.createInjectableAccessEngineCode(
                  accessEngineFileContents,
                ),
              ),
            );
        }
      }),
    )
    .then(() => Continuum.runAllTests());

const printAccessibilityTestResults = () => {
  const accessibilityConcerns = Continuum.getAccessibilityConcerns();

  if (accessibilityConcerns.length > 0) {
    // print out some information about each accessibility concern,
    // highlighting offending elements along the way
    accessibilityConcerns.forEach((accessibilityConcern) => {
      // if the element to highlight is in shadow DOM, highlight its shadow root nearest the light DOM;
      // there's an outstanding defect preventing us from directly highlighting elements in shadow DOM: https://github.com/cypress-io/cypress/issues/8843
      const modifiedAccessibilityConcernPath =
        accessibilityConcern.path?.split('|:host>')[0]; // "|:host>" in the path indicates the element is in shadow DOM

      if (modifiedAccessibilityConcernPath) {
        let originalNodeBorder;
        cy.get(modifiedAccessibilityConcernPath)
          .then((node) => {
            originalNodeBorder = node.css('border');
            node.css('border', '2px solid magenta');
          })
          .log(
            `Accessibility Concern: ${accessibilityConcern.attribute} [${accessibilityConcern.bestPracticeDetailsUrl}](${accessibilityConcern.bestPracticeDetailsUrl})`,
          )
          .get(modifiedAccessibilityConcernPath, { log: false })
          .then((node) => {
            node.css('border', originalNodeBorder);
          });
      }
    });
  } else {
    cy.log('No accessibility concerns found');
  }
};

const failIfAnyAccessibilityConcerns = () => {
  expect(
    Continuum.getAccessibilityConcerns(),
    'no accessibility concerns',
  ).to.have.lengthOf(0);
};

const submitAccessibilityConcernsToAMP = (
  reportTitle = 'Busola ACC',
  moduleName,
) => {
  cy.env(['ACC_AMP_TOKEN']).then(({ ACC_AMP_TOKEN }) => {
    if (!ACC_AMP_TOKEN) {
      return;
    }
    const accessibilityConcerns = Continuum.getAccessibilityConcerns();
    if (accessibilityConcerns.length <= 0) {
      return;
    }

    cy.log('Submitting accessibility concerns to AMP...');

    cy.title({ log: false }).then((pageTitle) => {
      cy.url({ log: false }).then({ timeout: 30000 }, async (pageUrl) => {
        const ampReportingService = Continuum.AMPReportingService;

        await ampReportingService.setActiveOrganization(10274); // ID of AMP organization to submit test results to
        await ampReportingService.setActiveAsset(38893); // ID of AMP asset to submit test results to
        await ampReportingService.setActiveReportByName(reportTitle);
        await ampReportingService.setActiveModuleByName(
          moduleName ?? pageTitle,
          pageUrl,
        );
        await ampReportingService.setActiveReportManagementStrategy(
          ReportManagementStrategy.APPEND,
        );
        await ampReportingService.setActiveModuleManagementStrategy(
          ModuleManagementStrategy.APPEND,
        );
        await ampReportingService.submitAccessibilityConcernsToAMP(
          accessibilityConcerns,
        );

        cy.log(
          `Accessibility concerns submitted to AMP: ${ampReportingService.activeModule.getAMPUrl()}`,
        );
      });
    });
  });
};

// Accumulates one entry per dumpAccessibilityConcerns call so that several views audited in a
// single spec end up in one concerns.json. This is module-level state: Cypress reloads the support
// file for every spec, so the array resets per spec file — fine for the audit skill, which runs a
// single generated spec. The whole file is rewritten on each call (cheap at this scale).
let accessibilityDumpEntries = [];

const dumpAccessibilityConcerns = (label) => {
  cy.env(['ACC_DUMP_DIR']).then(({ ACC_DUMP_DIR: dumpDir }) => {
    if (!dumpDir) {
      return;
    }

    const concerns = Continuum.getAccessibilityConcerns();

    cy.url({ log: false }).then((url) =>
      cy.title({ log: false }).then((title) => {
        accessibilityDumpEntries.push({
          label: label ?? title,
          url,
          title,
          concerns,
        });
        cy.writeFile(`${dumpDir}/concerns.json`, accessibilityDumpEntries, {
          log: false,
        });
      }),
    );
  });
};

Cypress.Commands.add('setUpContinuum', setUpContinuum);
Cypress.Commands.add('runAllAccessibilityTests', runAllAccessibilityTests);
Cypress.Commands.add(
  'printAccessibilityTestResults',
  printAccessibilityTestResults,
);
Cypress.Commands.add(
  'failIfAnyAccessibilityConcerns',
  failIfAnyAccessibilityConcerns,
);
Cypress.Commands.add(
  'submitAccessibilityConcernsToAMP',
  submitAccessibilityConcernsToAMP,
);
Cypress.Commands.add('dumpAccessibilityConcerns', dumpAccessibilityConcerns);
