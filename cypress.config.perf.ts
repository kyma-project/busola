import { defineConfig } from 'cypress';

export default defineConfig({
  component: {
    screenshotOnRunFailure: false,
    includeShadowDom: true,
    allowCypressEnv: false,
    viewportWidth: 1280,
    viewportHeight: 720,
    devServer: {
      framework: 'react',
      bundler: 'vite',
    },
    specPattern: 'tests/performance/**/*.perf.cy.{ts,tsx}',
    supportFile: 'tests/performance/support.tsx',
    retries: {
      runMode: 0,
      openMode: 0,
    },
  },

  e2e: {
    specPattern: 'nonexistent/**',
  },
});
