import { test } from './fixtures';
import { startServer } from './server';
import { runMenuAction } from './helpers';
import { SETTINGS_SCENARIOS } from './settings-cases';

let server: Awaited<ReturnType<typeof startServer>>;
test.beforeAll(async () => {
  server = await startServer();
});
test.afterAll(async () => {
  await server.close();
});

for (const [name, scenario] of SETTINGS_SCENARIOS) {
  test(`settings: ${name}`, async ({ serviceWorker }) => {
    await scenario({
      origin: server.origin,
      setSettings: (settings) =>
        serviceWorker.evaluate(
          (value) => chrome.storage.sync.set({ 'pixlance.settings': value }),
          settings,
        ),
      run: (action, url) => runMenuAction(serviceWorker, action, url),
      notificationCount: () =>
        serviceWorker.evaluate(async () => Object.keys(await chrome.notifications.getAll()).length),
      clearNotifications: () =>
        serviceWorker.evaluate(async () => {
          for (const id of Object.keys(await chrome.notifications.getAll())) {
            await chrome.notifications.clear(id);
          }
        }),
    });
  });
}
