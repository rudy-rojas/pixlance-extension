/** Firefox: the shared quality scenarios on the real installed browser. */
import { test } from '@playwright/test';
import { startServer } from '../browser/server';
import type { ActionOutcome } from '../browser/conversion-cases';
import { QUALITY_SCENARIOS } from '../browser/quality-cases';
import { harness, launchFirefox, type FirefoxSession } from './driver';

let session: FirefoxSession;
let server: Awaited<ReturnType<typeof startServer>>;

test.describe.configure({ mode: 'serial' });
test.setTimeout(120_000);

test.beforeAll(async () => {
  server = await startServer();
  session = await launchFirefox();
});
test.afterAll(async () => {
  await session?.driver.quit();
  await server?.close();
});

for (const [name, scenario] of QUALITY_SCENARIOS) {
  test(`quality: ${name}`, async () => {
    await scenario({
      origin: server.origin,
      setSettings: (settings) =>
        harness(
          session.driver,
          'return globalThis.pixlanceHarness.setSettings(args[0]);',
          settings,
        ),
      run: (action, fixture) =>
        harness<ActionOutcome>(
          session.driver,
          'return globalThis.pixlanceHarness.run(...args);',
          action,
          `${server.origin}/fx/${fixture}`,
          {},
        ),
    });
  });
}
