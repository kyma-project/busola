import { defineConfig } from 'cypress';
import { fileURLToPath } from 'node:url';
import {
  readSettings,
  viewport,
  reportDir,
  clearReport,
  writeReport,
} from '../report.js';

const settings = readSettings();
export default defineConfig({
  viewportWidth: viewport.width,
  viewportHeight: viewport.height,
  video: false,
  screenshotOnRunFailure: false,
  retries: 0,
  defaultCommandTimeout: 15000,
  numTestsKeptInMemory: 0,
  expose: { settings },
  e2e: {
    baseUrl: `http://127.0.0.1:${settings.port}`,
    specPattern: fileURLToPath(new URL('./user-flow.cy.js', import.meta.url)),
    supportFile: false,
    fixturesFolder: false,
    includeShadowDom: true,
    allowCypressEnv: false,
    testIsolation: true,
    setupNodeEvents(on) {
      on('task', {
        clearReport() {
          clearReport('cypress');
          return null;
        },
        writeReport(report) {
          writeReport({ ...report, runner: 'cypress', settings });
          return null;
        },
      });
    },
  },
  screenshotsFolder: `${reportDir}/cypress-artifacts`,
});
