import { expect, test } from './fixtures';
import { fixtureBytes, startServer } from './server';
import { readDownloaded, runMenuAction } from './helpers';

let server: Awaited<ReturnType<typeof startServer>>;
test.beforeAll(async () => {
  server = await startServer();
});
test.afterAll(async () => {
  await server.close();
});

const cases: Array<[string, string, string]> = [
  ['/img/alpha.png', 'alpha.png', 'alpha.png'],
  ['/img/photo.jpg?w=100&fmt=x', 'photo.jpg', 'photo.jpg'],
  ['/img/photo.avif', 'photo.avif', 'photo.avif'],
  ['/img/animated.gif', 'animated.gif', 'animated.gif'],
  ['/img/sized.svg', 'sized.svg', 'sized.svg'],
  // Misleading URL extension and Content-Type: the real format (PNG) wins.
  ['/img/disguised.jpg', 'alpha.png', 'disguised.png'],
  // Extensionless URL with a generic Content-Type: detected as WebP from its bytes.
  ['/img/noext', 'photo.webp', 'noext.webp'],
  ['/img/attachment', 'photo.jpg', 'vacaciones en la playa.jpg'],
  // Redirect: bytes come from the target, name from the clicked URL.
  ['/redirect/to-avif', 'photo.avif', 'to-avif.avif'],
];

for (const [path, fixture, expectedName] of cases) {
  test(`original ${path} is saved byte-identical as ${expectedName}`, async ({ serviceWorker }) => {
    const outcome = await runMenuAction(serviceWorker, 'original', `${server.origin}${path}`);
    expect(outcome.badge).toBe('✓');
    expect(outcome.download?.state).toBe('complete');
    expect(outcome.download?.url.startsWith('blob:chrome-extension://')).toBe(true);
    expect(outcome.download!.requestedName).toBe(expectedName);
    expect(readDownloaded(outcome.download!.path).equals(fixtureBytes(fixture))).toBe(true);
  });
}

test('data: URL images are saved byte-identical', async ({ serviceWorker }) => {
  const bytes = fixtureBytes('alpha.png');
  const outcome = await runMenuAction(
    serviceWorker,
    'original',
    `data:image/png;base64,${bytes.toString('base64')}`,
  );
  expect(outcome.download?.state).toBe('complete');
  expect(outcome.download!.requestedName).toMatch(/^image-\d{8}-\d{6}\.png$/);
  expect(readDownloaded(outcome.download!.path).equals(bytes)).toBe(true);
});

for (const [path, message] of [
  ['/img/missing.png', 'returned an error'],
  ['/img/fake.png', 'did not return an image'],
  ['/img/truncated.png', null],
] as const) {
  test(`${path} is handled without saving a wrong file`, async ({ serviceWorker }) => {
    const outcome = await runMenuAction(serviceWorker, 'original', `${server.origin}${path}`);
    if (message) {
      expect(outcome.badge).toBe('!');
      expect(outcome.title).toContain(message);
      expect(outcome.download).toBeUndefined();
    } else {
      // A truncated PNG still has a PNG signature: it is the server's original file and is
      // saved as such (original downloads never alter or validate pixel data).
      expect(outcome.download?.state).toBe('complete');
      expect(readDownloaded(outcome.download!.path).equals(fixtureBytes('truncated.png'))).toBe(
        true,
      );
    }
  });
}

test('blob: images are read from the page that owns them', async ({ context, serviceWorker }) => {
  const page = await context.newPage();
  await page.goto(`${server.origin}/page.html`);
  const blobUrl = await page.evaluate(async () => {
    const response = await fetch('/img/photo.jpg');
    return URL.createObjectURL(await response.blob());
  });
  const tabId = await serviceWorker.evaluate(async (url) => {
    const [tab] = await chrome.tabs.query({ url });
    return tab!.id!;
  }, `${server.origin}/page.html`);
  const outcome = await runMenuAction(serviceWorker, 'original', blobUrl, {
    tabId,
    frameId: 0,
    pageUrl: `${server.origin}/page.html`,
  });
  expect(outcome.download?.state).toBe('complete');
  expect(outcome.download!.requestedName).toMatch(/^image-\d{8}-\d{6}\.jpg$/);
  expect(readDownloaded(outcome.download!.path).equals(fixtureBytes('photo.jpg'))).toBe(true);
});
