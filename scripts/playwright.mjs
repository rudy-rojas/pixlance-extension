// Runs the Playwright CLI with its compilation cache inside the project.
//   node scripts/playwright.mjs test [playwright options]   (npm run test:browser / test:browsers)
//
// Playwright compiles playwright.config.ts and every spec into a cache folder that it picks when
// it starts, before the config runs: setting PLAYWRIGHT_TRANSFORM_CACHE_DIR in the config is too
// late, and the cache lands in %TEMP%\playwright-transform-cache. It must be set here instead.
// See "Temporary files" in docs/development/contributing.md.

import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');

const child = spawn(process.execPath, [cli, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: {
    ...process.env,
    PLAYWRIGHT_TRANSFORM_CACHE_DIR:
      process.env.PLAYWRIGHT_TRANSFORM_CACHE_DIR ?? path.join(root, '.cache', 'pw-transform'),
  },
});
// Ctrl+C reaches the runner directly (same console); wait for it to finish its teardown.
process.on('SIGINT', () => {});
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
