import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { readSettings, viewport } from '../report.js';

const { port } = readSettings();
export default defineConfig({
  testDir: '.',
  testMatch: 'user-flow.spec.js',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 120000,
  expect: { timeout: 15000 },
  reporter: 'list',
  outputDir: '../reports/playwright-artifacts',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    browserName: 'chromium',
    channel: 'chrome',
    headless: true,
    viewport,
    trace: 'off',
    video: 'off',
    screenshot: 'off',
  },
  webServer: {
    command: 'node server.js',
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    url: `http://127.0.0.1:${port}/__perf/health`,
    reuseExistingServer: true,
  },
});
