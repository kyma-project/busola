import { test, expect } from '@playwright/test';
import { seedBrowser, armFlow } from '../browser.js';
import { cluster, createFlows } from '../fixtures.js';
import { readSettings, clearReport, writeReport } from '../report.js';

const settings = readSettings();
const results = [];
test.beforeAll(() => clearReport('playwright'));
test.afterAll(async ({ browser }) =>
  writeReport({
    runner: 'playwright',
    browserVersion: browser.version(),
    settings,
    flows: results,
  }),
);

for (const flow of createFlows(settings.items)) {
  test(flow.id, async ({ page, request }) => {
    expect(await (await request.get('/__perf/health')).json()).toEqual(
      settings,
    );
    await page.addInitScript(seedBrowser, { cluster });
    const durationsMs = [];
    for (let i = 0; i <= settings.samples; i++) {
      // Reload/setup is outside the measurement. Iteration zero warms the exact
      // flow, including native Monaco and extension detail chunks/data sources.
      await page.goto(flow.path);
      const row = page.locator('ui5-table-row').filter({ hasText: flow.name });
      await expect(row).toBeVisible();
      await page.evaluate(armFlow, { flow });
      await row.click();
      await page.waitForFunction(() => Boolean(window.__flowSample), null, {
        timeout: 15000,
      });
      const sample = await page.evaluate(() => window.__flowSample);
      expect(sample.id).toBe(flow.id);
      expect(sample.durationMs).toBeGreaterThanOrEqual(settings.apiDelayMs);
      if (i) durationsMs.push(sample.durationMs);
    }
    results.push({ id: flow.id, durationsMs });
  });
}
