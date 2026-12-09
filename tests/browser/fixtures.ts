/**
 * Playwright fixtures that launch a Chromium-based browser with the built Pixlance extension
 * loaded and expose its background service worker and id. By default Playwright's Chromium
 * is used; projects can point `extensionBrowserPath` at an installed Edge or Brave.
 */
import { test as base, chromium, type BrowserContext, type Worker } from '@playwright/test';
import path from 'node:path';
import { makeTempDir, removeTempDir } from '../temp-dirs';

export const CHROMIUM_DIST = path.resolve('dist/chromium');

export type ExtensionOptions = { extensionBrowserPath: string | undefined };

type ExtensionFixtures = {
  context: BrowserContext;
  serviceWorker: Worker;
  extensionId: string;
};

export const test = base.extend<ExtensionFixtures & ExtensionOptions>({
  extensionBrowserPath: [undefined, { option: true }],
  context: async ({ extensionBrowserPath }, use) => {
    const userDataDir = makeTempDir('pixlance-pw-');
    const context = await chromium.launchPersistentContext(userDataDir, {
      ...(extensionBrowserPath
        ? { executablePath: extensionBrowserPath, ignoreDefaultArgs: ['--disable-extensions'] }
        : { channel: 'chromium' }),
      args: [`--disable-extensions-except=${CHROMIUM_DIST}`, `--load-extension=${CHROMIUM_DIST}`],
    });
    try {
      await use(context);
    } finally {
      await context.close();
      removeTempDir(userDataDir);
    }
  },
  serviceWorker: async ({ context }, use) => {
    const worker =
      context.serviceWorkers().find((w) => w.url().startsWith('chrome-extension://')) ??
      (await context.waitForEvent('serviceworker', {
        predicate: (w) => w.url().startsWith('chrome-extension://'),
      }));
    await use(worker);
  },
  extensionId: async ({ serviceWorker }, use) => {
    await use(new URL(serviceWorker.url()).host);
  },
});

export const expect = test.expect;
