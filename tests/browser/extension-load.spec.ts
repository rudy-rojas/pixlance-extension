import { expect, test } from './fixtures';

test('Chromium build loads with a running background service worker', async ({
  serviceWorker,
  extensionId,
}) => {
  expect(extensionId).toMatch(/^[a-p]{32}$/);
  const manifest = await serviceWorker.evaluate(() => chrome.runtime.getManifest());
  expect(manifest.manifest_version).toBe(3);
  expect(manifest.name).toContain('Pixlance');
});

test('extension loads without errors on the extensions page', async ({ context, extensionId }) => {
  const page = await context.newPage();
  await page.goto(`chrome://extensions/?errors=${extensionId}`);
  // The errors view lists runtime/manifest errors; an empty list means a clean start.
  const errorCount = await page.evaluate(
    (id) =>
      new Promise<number>((resolve) => {
        const developerPrivate = (
          chrome as unknown as {
            developerPrivate: {
              getExtensionInfo: (
                id: string,
                cb: (info: { manifestErrors: unknown[]; runtimeErrors: unknown[] }) => void,
              ) => void;
            };
          }
        ).developerPrivate;
        developerPrivate.getExtensionInfo(id, (info) =>
          resolve(info.manifestErrors.length + info.runtimeErrors.length),
        );
      }),
    extensionId,
  );
  expect(errorCount).toBe(0);
});
