import { test } from './fixtures';
import { startServer } from './server';
import { runMenuAction } from './helpers';
import { CONVERSION_CASES, verifyCase } from './conversion-cases';

let server: Awaited<ReturnType<typeof startServer>>;
test.beforeAll(async () => {
  server = await startServer();
});
test.afterAll(async () => {
  await server.close();
});

for (const testCase of CONVERSION_CASES) {
  test(`convert: ${testCase.name}`, async ({ context, serviceWorker }) => {
    // A real right-click always comes from a tab; include it so page fallbacks are exercised.
    const pageUrl = `${server.origin}/page.html`;
    const page = await context.newPage();
    await page.goto(pageUrl);
    const tabId = await serviceWorker.evaluate(async (url) => {
      const [tab] = await chrome.tabs.query({ url });
      return tab!.id!;
    }, pageUrl);
    const outcome = await runMenuAction(
      serviceWorker,
      testCase.action,
      `${server.origin}/fx/${testCase.fixture}`,
      { tabId, frameId: 0, pageUrl },
    );
    await verifyCase(testCase, outcome);
  });
}
