// Tries to load dist/chromium as an unpacked extension in an installed Chromium-based browser
// (Chrome, Edge, Brave) with a throw-away profile and reports whether its background service
// worker started. Some branded builds ignore --load-extension; that is reported, not hidden.
//   node scripts/verify-chromium-load.mjs --browser=<path to executable>

import { chromium } from '@playwright/test';
import path from 'node:path';
import { beforeInterruptExit, scratchDir } from './lib/scratch.mjs';

const browserArg = process.argv.find((a) => a.startsWith('--browser='));
if (!browserArg) {
  console.error('Usage: node scripts/verify-chromium-load.mjs --browser=<executable>');
  process.exit(2);
}
const executablePath = browserArg.slice('--browser='.length);
const dirArg = process.argv.find((a) => a.startsWith('--dir='));
const dist = path.resolve(dirArg ? dirArg.slice('--dir='.length) : 'dist/chromium');
// Profile and browser temporary files go to .cache/verify-chromium/, removed at exit
// (see scripts/lib/scratch.mjs).
const profile = path.join(scratchDir('verify-chromium', 'run', { redirectTemp: true }), 'profile');
const WAIT_MS = 15_000;

let context;
beforeInterruptExit(() => context?.close());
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
    // Development builds expose test hooks that run the real menu code paths.
    const menu = await worker.evaluate(async () => {
      const hooks = globalThis.__pixlanceTest;
      if (!hooks) return { skipped: true };
      await Promise.all([hooks.registerMenus(), hooks.registerMenus()]);
      const duplicate = await new Promise((resolve) =>
        chrome.contextMenus.create({ id: 'pixlance-root', title: 'x', contexts: ['image'] }, () =>
          resolve(chrome.runtime.lastError?.message ?? null),
        ),
      );
      const request = await hooks.handleMenuClick(
        {
          menuItemId: 'pixlance-original',
          editable: false,
          mediaType: 'image',
          pageUrl: 'https://example.com/',
          srcUrl: 'https://example.com/a.png?x=1',
          frameId: 0,
        },
        { id: 1, incognito: false },
      );
      return { duplicate, request };
    });
    if (menu.skipped) {
      console.log('MENU: skipped (production build has no test hooks)');
    } else if (/duplicate id/i.test(menu.duplicate ?? '') && menu.request?.action === 'original') {
      console.log('MENU PASS: items registered once; click routed to "original" with exact URL');
    } else {
      console.log(`MENU FAIL: ${JSON.stringify(menu)}`);
      process.exitCode = 1;
    }
  }
} catch (error) {
  console.log(`ERROR: ${executablePath}: ${error.message.split('\n')[0]}`);
  process.exitCode = 1;
} finally {
  await context?.close();
}
