/** Firefox: large-image scenarios on the real installed browser. */
import { test } from '@playwright/test';
import { defaultRoutes, largeRoutes, startServer } from '../browser/server';
import type { ActionOutcome } from '../browser/conversion-cases';
import { LARGE_SCENARIOS } from '../browser/large-cases';
import { closeFirefox, harness, launchFirefox, type FirefoxSession } from './driver';

let session: FirefoxSession;
let server: Awaited<ReturnType<typeof startServer>>;

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);

test.beforeAll(async () => {
  server = await startServer({ ...defaultRoutes(), ...(await largeRoutes()) });
  session = await launchFirefox();
});
test.afterAll(async () => {
  try {
    await closeFirefox(session);
  } finally {
    await server?.close();
  }
});

for (const [name, scenario] of LARGE_SCENARIOS) {
  test(`large: ${name}`, async () => {
    await scenario({
      origin: server.origin,
      run: (action, url) =>
        harness<ActionOutcome>(
          session.driver,
          'return globalThis.pixlanceHarness.run(...args);',
          action,
          url,
          {},
        ),
    });
  });
}
