import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './src/tests/performance',
  globalSetup: './scripts/serve-tests.mjs',
  workers: 1,
  outputDir: 'test-results/performance',
  reporter: [
    ['list'],
    [
      'json',
      {
        outputFile:
          process.env.AUDIT_REPORT || 'reports/performance/results.json',
      },
    ],
  ],
  timeout: 180000,
  use: {
    baseURL: `http://127.0.0.1:${process.env.PLAYWRIGHT_PORT || 4174}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chrome', use: { browserName: 'chromium', channel: 'chrome' } },
    { name: 'edge', use: { browserName: 'chromium', channel: 'msedge' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit-desktop', use: { browserName: 'webkit' } },
    {
      name: 'android-emulation',
      use: {
        ...devices['Pixel 7'],
        browserName: 'chromium',
        channel: 'chrome',
      },
    },
    {
      name: 'ios-emulation',
      use: { ...devices['iPhone 13'], browserName: 'webkit' },
    },
  ],
});
