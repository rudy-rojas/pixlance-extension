import { test } from './fixtures';
import { startServer } from './server';
import { runMenuAction } from './helpers';
import { QUALITY_SCENARIOS } from './quality-cases';

let server: Awaited<ReturnType<typeof startServer>>;
test.beforeAll(async () => {
  server = await startServer();
});
test.afterAll(async () => {
  await server.close();
});

for (const [name, scenario] of QUALITY_SCENARIOS) {
  test(`quality: ${name}`, async ({ serviceWorker }) => {
    await scenario({
      origin: server.origin,
      setSettings: (settings) =>
        serviceWorker.evaluate(
          (value) => chrome.storage.sync.set({ 'pixlance.settings': value }),
          settings,
        ),
      run: (action, fixture) =>
        runMenuAction(serviceWorker, action, `${server.origin}/fx/${fixture}`),
    });
  });
}
