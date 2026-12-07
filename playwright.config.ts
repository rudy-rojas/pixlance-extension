import { defineConfig } from '@playwright/test';

/**
 * Browser tests. Extension tests load dist/chromium into Playwright's Chromium, which
 * (unlike branded Chrome) still allows loading unpacked extensions from the command line.
 */
export default defineConfig({
  testDir: 'tests/browser',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
});
