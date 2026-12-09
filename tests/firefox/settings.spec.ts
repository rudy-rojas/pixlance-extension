/** Firefox: settings behaviour scenarios on the real installed browser. */
import { test } from '@playwright/test';
import { startServer } from '../browser/server';
import type { ActionOutcome } from '../browser/conversion-cases';
import { SETTINGS_SCENARIOS } from '../browser/settings-cases';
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

for (const [name, scenario] of SETTINGS_SCENARIOS) {
  test(`settings: ${name}`, async () => {
    await scenario({
      origin: server.origin,
      setSettings: (settings) =>
        call('return globalThis.pixlanceHarness.setSettings(args[0]);', settings),
      run: (action, url) =>
        call<ActionOutcome>('return globalThis.pixlanceHarness.run(...args);', action, url, {}),
      notificationCount: () =>
        call<number>('return globalThis.pixlanceHarness.notificationCount();'),
      clearNotifications: () => call('return globalThis.pixlanceHarness.clearNotifications();'),
    });
  });
}
