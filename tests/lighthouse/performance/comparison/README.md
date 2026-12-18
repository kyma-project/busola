# User-flow performance: Playwright vs. Cypress

A small E2E comparison, not a Lighthouse audit or component test. Both runners
drive the same production Busola build in the same installed **headless Chrome**,
using the same viewport, fixture API, and browser-side clock.

## Layout

Each runner has its own directory containing its configuration and tests:

```text
comparison/
├── playwright/
│   ├── playwright.config.js
│   └── user-flow.spec.js
├── cypress/
│   ├── cypress.config.js
│   └── user-flow.cy.js
├── browser.js
├── fixtures.js
├── report.js
├── server.js
├── compare.js
└── reports/
```

The root helpers and fixture server are shared so both suites measure the same
flows with the same data and timing boundaries. `reports/` is generated.

## Flows

1. **Native ConfigMap list → details:** wait for the correct title and the actual
   value rendered in the read-only Monaco editor.
2. **Extension list → details:** run real JSONata/widget rendering, then wait for
   the resolved value and a related-resource data source containing the expected
   number of ConfigMaps. Extension processing is not stubbed.

The loopback-only fixture server never connects to a real cluster. Its credentials
are dummy values. List size defaults to 1,000; detail responses have a fixed 50 ms
delay, which each measured duration must include.

This fixture server supplies mocked API responses and disables SSO. The results
measure frontend transitions, not backend performance, and do not cover frontend
login/SSO journeys. See the
[performance testing study](../../../../docs/contributor/performance-testing-study.md)
for frontend readiness, mocked-response profiles, and login/SSO coverage.

## Run

Install root dependencies and the existing Playwright test dependencies if needed:

```sh
npm ci
npm ci --prefix tests/lighthouse
npm run build
```

Start the common fixture server in a separate terminal:

```sh
npm run user-flow:serve
```

Then run the runners **sequentially**, not concurrently:

```sh
npm run user-flow:playwright
npm run user-flow:cypress
npm run user-flow:compare
```

Playwright can also start/stop the fixture server automatically when none is
running. Cypress expects it to be running. Neither suite affects the existing
Lighthouse or component-test commands. No new dependencies are needed.

Set the same environment variables for the server and both runners to vary the
comparison:

- `FLOW_SAMPLES`: measured repetitions per flow (default **5**).
- `FLOW_ITEMS`: list/data-source size (default **1000**).
- `FLOW_API_DELAY_MS`: detail-response delay (default **50**).
- `FLOW_PORT`: fixture-server port (default **8088**).

Each flow has one unmeasured warm-up, then the configured number of samples.
Reload, authentication setup, and assertions are outside the timed interval.
The report's `warm` mode means a primed **HTTP cache**: each sample reloads the
application, so this is not a fully warmed, persistent SPA runtime. Use the same
production build for both runners; after rebuilding, rerun both.
Timing begins in a capturing **click listener inside the application window**;
it ends when the expected URL, title, and data are present for two consecutive
animation frames. This provides a paint opportunity, but is not an exact paint
timestamp or a measurement of every control on the page. No fixed readiness
sleeps, runner-queue timing, coverage, retries, screenshots, or video are used.

JSON reports under `reports/` contain raw samples, medians, browser version, and
fixture settings. Comparison rejects mismatched settings/browser versions. These
are warm interaction baselines, **not cold-load benchmarks or CI budget gates**.
Alternate runner order and repeat whole runs before drawing conclusions; five
samples are too few for a meaningful p95.
