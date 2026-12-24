import { test, expect } from '@playwright/test';
import {
  connectCluster,
  installPodRoutes,
  ADDRESS,
} from '../helpers/connect.js';
import { measureUntil } from '../helpers/measure.js';

// Pod-specific readiness: rows rendered from the mocked 'perf-pod-' dataset.
const LOAD_READY =
  "document.querySelectorAll('ui5-table-row').length > 0 && " +
  "document.body.innerText.includes('perf-pod-')";

// A fresh cold connect + navigate to the pod list, returning the measured load ms.
// Because the session is fresh, the pod-list fetch is uncached, so a fixture
// delay is on the critical path to readiness.
async function coldLoad(page) {
  await page.context().clearCookies();
  await page.goto(ADDRESS);
  await page.evaluate(() => {
    localStorage.clear();
  });
  await connectCluster(page);
  const m = page.url().match(/\/cluster\/([^/?#]+)/);
  if (!m)
    throw new Error(`could not extract cluster name from URL: ${page.url()}`);
  const podsUrl = `${ADDRESS}/cluster/${m[1]}/namespaces/default/pods`;
  return measureUntil(page, {
    action: async () => page.goto(podsUrl),
    readyScript: LOAD_READY,
  });
}

// Self-test (DoD): proves the harness measures real app timing rather than a
// constant. The only difference between the two runs is a 4000ms delay injected
// into the fixture route, so the measured load must grow by (most of) that delay.
// Slow machines hide part of it, because the page is still busy with other work
// while the response is delayed.
test('injected fixture delay increases measured timing', async ({ page }) => {
  // One full cold load: establishes the cluster session in localStorage and warms
  // the JIT. Not measured — it's the setup for the two measurements below.
  await installPodRoutes(page, { count: 50, delayMs: 0 });
  await coldLoad(page);

  // connectCluster persists the session to localStorage ("Local storage" option),
  // so direct navigation to the pods URL works without re-connecting. Measuring
  // just the pods navigation (not the full reconnect cycle) eliminates the
  // ±1000ms CI variance from the k3d cluster round-trips and multi-step wizard.
  const m = page.url().match(/\/cluster\/([^/?#]+)/);
  if (!m)
    throw new Error(`could not extract cluster name from URL: ${page.url()}`);
  const podsUrl = `${ADDRESS}/cluster/${m[1]}/namespaces/default/pods`;

  await page.goto(`${ADDRESS}/cluster/${m[1]}`);
  await page.unroute('**/backend/**');
  await installPodRoutes(page, { count: 50, delayMs: 0 });
  const fast = await measureUntil(page, {
    action: async () => page.goto(podsUrl),
    readyScript: LOAD_READY,
  });

  await page.goto(`${ADDRESS}/cluster/${m[1]}`);
  await page.unroute('**/backend/**');
  await installPodRoutes(page, { count: 50, delayMs: 4000 });
  const slow = await measureUntil(page, {
    action: async () => page.goto(podsUrl),
    readyScript: LOAD_READY,
  });

  expect(
    slow,
    `slow (${slow}ms) should exceed fast (${fast}ms) by >2000ms (injected 4000ms delay)`,
  ).toBeGreaterThan(fast + 2000);
});
