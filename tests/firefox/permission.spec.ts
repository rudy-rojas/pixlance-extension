/**
 * Firefox lets users withhold website access. Without it, Pixlance must explain the cause
 * (and still save originals through the browser when that fallback is enabled).
 * Runs in its own browser session because the permission cannot be re-granted without a
 * user gesture.
 */
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { startServer } from '../browser/server';
import type { ActionOutcome } from '../browser/conversion-cases';
import { closeFirefox, harness, launchFirefox, type FirefoxSession } from './driver';

let session: FirefoxSession;
let server: Awaited<ReturnType<typeof startServer>>;

test.describe.configure({ mode: 'serial' });
test.setTimeout(120_000);

test.beforeAll(async () => {
  server = await startServer();
  session = await launchFirefox();
});
test.afterAll(async () => {
  try {
    await closeFirefox(session);
  } finally {
    await server?.close();
  }
});

const call = <T>(body: string, ...args: unknown[]) => harness<T>(session.driver, body, ...args);
const en = JSON.parse(readFileSync('src/localization/locales/en.json', 'utf8')) as Record<
  string,
  string
>;

test('without website access, conversions explain the missing permission', async () => {
  const removed = await call<boolean>(
    "return browser.permissions.remove({ origins: ['<all_urls>'] });",
  );
  expect(removed).toBe(true);
  expect(
    await call<boolean>("return browser.permissions.contains({ origins: ['<all_urls>'] });"),
  ).toBe(false);
  const outcome = await call<ActionOutcome>(
    'return globalThis.pixlanceHarness.run(...args);',
    'png',
    `${server.origin}/fx/photo.jpg`,
    {},
  );
  expect(outcome.badge).toBe('!');
  expect(outcome.title).toBe(en.error_permission_required);
});

test('without website access, originals still download through the browser', async () => {
  await call('return globalThis.pixlanceHarness.setSettings({ browserFallback: true });');
  const outcome = await call<ActionOutcome>(
    'return globalThis.pixlanceHarness.run(...args);',
    'original',
    `${server.origin}/fx/photo.jpg`,
    {},
  );
  expect(outcome.badge).toBe('✓');
  expect(outcome.download?.state).toBe('complete');
  expect(readFileSync(outcome.download!.path).length).toBeGreaterThan(0);
});
