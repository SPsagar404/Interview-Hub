import { defineConfig } from '@playwright/test';

// Needs the API running with seeded data, and a production build of this app.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  use: { baseURL: 'http://localhost:3000', channel: 'chrome' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 900 } } },
    { name: 'phone', use: { viewport: { width: 375, height: 800 }, hasTouch: true, isMobile: true } },
  ],
  webServer: { command: 'pnpm start', url: 'http://localhost:3000', reuseExistingServer: true },
});
