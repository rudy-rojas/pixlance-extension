import { expect, test } from './fixtures';

type Hooks = {
  registerMenus: () => Promise<void>;
  handleMenuClick: (info: unknown, tab?: unknown) => Promise<unknown>;
};
declare const __pixlanceTest: Hooks;

test('menus are registered on install and re-registration never duplicates them', async ({
  serviceWorker,
}) => {
  const result = await serviceWorker.evaluate(async () => {
    // Overlapping registrations (install + startup) must serialize without duplicate-id errors.
    await Promise.all([__pixlanceTest.registerMenus(), __pixlanceTest.registerMenus()]);
    // Proves the root item exists: creating it again must be rejected by Chrome.
    const duplicateError = await new Promise<string | undefined>((resolve) =>
      chrome.contextMenus.create({ id: 'pixlance-root', title: 'x', contexts: ['image'] }, () =>
        resolve(chrome.runtime.lastError?.message),
      ),
    );
    return { duplicateError };
  });
  expect(result.duplicateError).toMatch(/duplicate id/i);
});

test('a menu click produces the exact image request for the clicked frame', async ({
  serviceWorker,
}) => {
  const request = await serviceWorker.evaluate(async () =>
    __pixlanceTest.handleMenuClick(
      {
        menuItemId: 'pixlance-webp',
        editable: false,
        mediaType: 'image',
        pageUrl: 'https://example.com/gallery',
        frameUrl: 'https://example.com/frame',
        srcUrl: 'https://images.example.com/cat.jpg?size=large#x',
        frameId: 5,
      },
      { id: 42, incognito: false },
    ),
  );
  expect(request).toEqual({
    action: 'webp',
    srcUrl: 'https://images.example.com/cat.jpg?size=large#x',
    pageUrl: 'https://example.com/gallery',
    frameUrl: 'https://example.com/frame',
    tabId: 42,
    frameId: 5,
    incognito: false,
  });
});
