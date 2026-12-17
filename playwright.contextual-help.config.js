import { defineConfig } from '@playwright/test'

// The real app with made-up people: every API call is answered inside the test.
export default defineConfig({
  testDir: './tests/accessibility',
  testMatch: ['department-help.spec.js'],
  timeout: 1_800_000,
  expect: { timeout: 20_000 },
  fullyParallel: true,
  workers: 4,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:5197', browserName: 'chromium', channel: 'chrome' },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --config tests/vite.po-approval.config.js --host 127.0.0.1 --port 5197 --strictPort',
    url: 'http://127.0.0.1:5197/',
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
