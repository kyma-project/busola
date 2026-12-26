const { defineConfig } = require('cypress');

module.exports = defineConfig({
  includeShadowDom: true,
  defaultCommandTimeout: 10000,
  execTimeout: 10000,
  taskTimeout: 10000,
  pageLoadTimeout: 10000,
  requestTimeout: 10000,
  responseTimeout: 10000,
  fixturesFolder: 'fixtures',
  chromeWebSecurity: false,
  viewportWidth: 1500,
  viewportHeight: 1500,
  scrollBehavior: false,
  video: true,
  watchForFileChanges: false,
  screenshotsFolder: process?.env?.ARTIFACTS
    ? `${process.env?.ARTIFACTS}/screenshots`
    : 'cypress/screenshots',
  videosFolder: process?.env?.ARTIFACTS
    ? `${process.env?.ARTIFACTS}/videos`
    : 'cypress/videos',
  experimentalInteractiveRunEvents: true,
  numTestsKeptInMemory: 0,
  experimentalMemoryManagement: true,
  e2e: {
    includeShadowDom: true,
    testIsolation: false,
    experimentalRunAllSpecs: true,
    allowCypressEnv: false,
    setupNodeEvents(on, config) {
      return require('./plugins')(on, config);
    },
    specPattern: 'tests/**/*.spec.js',
    // these two run in the smoke tests, see cypress-smoke.js
    excludeSpecPattern: [
      'tests/kyma-namespace/test-check-extensions.spec.js',
      'tests/kyma-namespace/test-smoke-service-management.spec.js',
    ],
    supportFile: 'support/index.js',
  },
});
