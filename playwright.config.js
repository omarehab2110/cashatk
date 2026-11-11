import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'test',
  testMatch: '**/*.spec.js',
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: 'http://127.0.0.1:4262',
    viewport: { width: 1440, height: 900 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: {
    command: 'node server/main.js',
    env: { PORT: '4262', DB_FILE: ':memory:' },
    url: 'http://127.0.0.1:4262',
    reuseExistingServer: false,
  },
});
