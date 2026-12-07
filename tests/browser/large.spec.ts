import { expect, test } from './fixtures';
import { defaultRoutes, largeRoutes, startServer } from './server';
import { runMenuAction } from './helpers';
import { LARGE_SCENARIOS } from './large-cases';

let server: Awaited<ReturnType<typeof startServer>>;
test.beforeAll(async () => {
  server = await startServer({ ...defaultRoutes(), ...(await largeRoutes()) });
});
test.afterAll(async () => {
  await server.close();
});
test.setTimeout(120_000);

for (const [name, scenario] of LARGE_SCENARIOS) {
  test(`large: ${name}`, async ({ serviceWorker }) => {
    await scenario({
      origin: server.origin,
      run: (action, url) => runMenuAction(serviceWorker, action, url),
    });
  });
}

test('temporary download URLs are released after downloads complete', async ({ serviceWorker }) => {
  for (const action of ['original', 'webp', 'png']) {
    const outcome = await runMenuAction(serviceWorker, action, `${server.origin}/gen/large.jpg`);
    expect(outcome.download?.state).toBe('complete');
  }
  // The offscreen document reports how many object URLs it still holds.
  await expect
    .poll(
      () =>
        serviceWorker.evaluate(async () => {
          const status = (await chrome.runtime.sendMessage({
            target: 'pixlance-offscreen',
            type: 'status',
          })) as { liveObjectUrls: number } | undefined;
          return status?.liveObjectUrls ?? 0;
        }),
      { timeout: 10_000 },
    )
    .toBe(0);
});
