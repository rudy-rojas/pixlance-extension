/** Firefox: the shared conversion scenarios on the real installed browser. */
import { test } from '@playwright/test';
import { startServer } from '../browser/server';
import { CONVERSION_CASES, verifyCase, type ActionOutcome } from '../browser/conversion-cases';
import { closeFirefox, harness, launchFirefox, type FirefoxSession } from './driver';

let session: FirefoxSession;
let server: Awaited<ReturnType<typeof startServer>>;
let tabId: number;

test.describe.configure({ mode: 'serial' });
test.setTimeout(120_000);

test.beforeAll(async () => {
  server = await startServer();
  session = await launchFirefox();
  // A real right-click always comes from a tab: open the page the images "belong" to.
  const harnessHandle = await session.driver.getWindowHandle();
  await session.driver.switchTo().newWindow('tab');
  await session.driver.get(`${server.origin}/page.html`);
  await session.driver.switchTo().window(harnessHandle);
  tabId = await harness<number>(
    session.driver,
    'return globalThis.pixlanceHarness.findTab(args[0]);',
    `${server.origin}/page.html`,
  );
});
test.afterAll(async () => {
  try {
    await closeFirefox(session);
  } finally {
    await server?.close();
  }
});

for (const testCase of CONVERSION_CASES) {
  test(`convert: ${testCase.name}`, async () => {
    const outcome = await harness<ActionOutcome>(
      session.driver,
      'return globalThis.pixlanceHarness.run(...args);',
      testCase.action,
      `${server.origin}/fx/${testCase.fixture}`,
      { tabId, frameId: 0, pageUrl: `${server.origin}/page.html` },
    );
    await verifyCase(testCase, outcome);
  });
}
