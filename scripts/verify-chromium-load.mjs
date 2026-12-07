// Tries to load dist/chromium as an unpacked extension in an installed Chromium-based browser
// (Chrome, Edge, Brave) with a throw-away profile and reports whether its background service
// worker started. Some branded builds ignore --load-extension; that is reported, not hidden.
//   node scripts/verify-chromium-load.mjs --browser=<path to executable>

import { chromium } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const browserArg = process.argv.find((a) => a.startsWith('--browser='));
if (!browserArg) {
  console.error('Usage: node scripts/verify-chromium-load.mjs --browser=<executable>');
  process.exit(2);
}
const executablePath = browserArg.slice('--browser='.length);
const dist = path.resolve('dist/chromium');
const profile = mkdtempSync(path.join(os.tmpdir(), 'pixlance-verify-'));
const WAIT_MS = 15_000;

let context;
try {
  context = await chromium.launchPersistentContext(profile, {
    executablePath,
    headless: false,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
  });
  const version = context.browser()?.version() ?? 'unknown';
  const worker =
    context.serviceWorkers().find((w) => w.url().startsWith('chrome-extension://')) ??
    (await context.waitForEvent('serviceworker', { timeout: WAIT_MS }).catch(() => undefined));
  if (!worker) {
    console.log(`NOT LOADED: ${executablePath} (${version}) did not start the extension.`);
    process.exitCode = 1;
  } else {
    const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
    console.log(
      `PASS: ${executablePath} (${version}) loaded "${manifest.name}" ${manifest.version} — ${worker.url()}`,
    );
  }
} catch (error) {
  console.log(`ERROR: ${executablePath}: ${error.message.split('\n')[0]}`);
  process.exitCode = 1;
} finally {
  await context?.close();
  rmSync(profile, { recursive: true, force: true });
}
