import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  workers: 1, // all tests share one local database
  use: { baseURL: 'http://localhost:8787', trace: 'retain-on-failure' },
  projects: [{ name: 'mobile', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:8787/api/stats',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
