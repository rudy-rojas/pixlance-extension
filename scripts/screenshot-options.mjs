// Captures the settings page (light and dark, desktop and narrow) for visual review and
// store listing assets. Output: the directory given as the first argument.
//   node scripts/screenshot-options.mjs <output-dir> [language]

import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { beforeInterruptExit, scratchDir } from './lib/scratch.mjs';

const outDir = path.resolve(process.argv[2] ?? 'screenshots');
const language = process.argv[3] ?? 'en';
mkdirSync(outDir, { recursive: true });
const dist = path.resolve('dist/chromium');

// Profile and browser temporary files go to .cache/screenshots/, removed at exit
// (see scripts/lib/scratch.mjs).
const profile = path.join(scratchDir('screenshots', 'run', { redirectTemp: true }), 'profile');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
  viewport: { width: 1280, height: 900 },
});
beforeInterruptExit(() => context.close());
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  await worker.evaluate(
    (lang) => chrome.storage.sync.set({ 'pixlance.settings': { language: lang } }),
    language,
  );
  const page = await context.newPage();
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const [label, width] of [
      ['desktop', 1280],
      ['narrow', 420],
    ]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`chrome-extension://${id}/options/index.html`);
      await page.locator('body[data-ready="true"]').waitFor();
      const file = path.join(outDir, `options-${language}-${scheme}-${label}.png`);
      await page.screenshot({ path: file, fullPage: label === 'desktop' });
      console.log(file);
    }
  }
} finally {
  await context.close();
}
