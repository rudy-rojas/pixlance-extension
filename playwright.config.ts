import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
import type { ExtensionOptions } from './tests/browser/fixtures';
import { redirectTemp } from './tests/temp-guard';

// Browsers, drivers and tests of this run write temporary files to .cache/test-tmp/, never to the
// system Temp folder; global teardown fails the run if anything is left (tests/temp-guard.ts).
redirectTemp();

/**
 * Browser tests.
 * - chromium: Playwright's Chromium with dist/chromium loaded (default, always available).
 * - edge / brave: the same suite in the installed branded browsers (if present).
 * - firefox: real installed Firefox via WebDriver with dist/firefox (tests/firefox).
 * Branded Google Chrome ≥137 ignores --load-extension, so it is verified manually.
 */
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BRAVE = 'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe';

const branded = [
  { name: 'edge', path: process.env.PIXLANCE_EDGE ?? EDGE },
  { name: 'brave', path: process.env.PIXLANCE_BRAVE ?? BRAVE },
].filter((b) => existsSync(b.path));

export default defineConfig<ExtensionOptions>({
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  globalSetup: './tests/global-setup.ts',
  globalTeardown: './tests/global-teardown.ts',
  projects: [
    { name: 'chromium', testDir: 'tests/browser' },
    ...branded.map((b) => ({
      name: b.name,
      testDir: 'tests/browser',
      use: { extensionBrowserPath: b.path },
    })),
    { name: 'firefox', testDir: 'tests/firefox' },
  ],
});
