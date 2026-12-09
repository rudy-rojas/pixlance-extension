/**
 * Firefox functional tests: same scenarios as the Chromium suite, run in the real installed
 * Firefox with the Firefox build (event page + in-process processing host).
 */
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fixtureBytes, startServer } from '../browser/server';
import { closeFirefox, harness, launchFirefox, type FirefoxSession } from './driver';

interface Outcome {
  badge: string;
  title: string;
  download?: { path: string; requestedName?: string; state: string; url: string };
}

let session: FirefoxSession;
let server: Awaited<ReturnType<typeof startServer>>;

test.describe.configure({ mode: 'serial' });
test.setTimeout(120_000);

test.beforeAll(async () => {
  server = await startServer();
  session = await launchFirefox();
  console.log(`Firefox ${session.version}`);
});
test.afterAll(async () => {
  try {
    await closeFirefox(session);
  } finally {
    await server?.close();
  }
});

const run = (action: string, srcUrl: string, options: object = {}) =>
  harness<Outcome>(
    session.driver,
    'return globalThis.pixlanceHarness.run(...args);',
    action,
    srcUrl,
    options,
  );

test('menus register without duplicates', async () => {
  await harness(session.driver, 'await globalThis.pixlanceHarness.registerMenus();');
  await harness(
    session.driver,
    'await Promise.all([globalThis.pixlanceHarness.registerMenus(), globalThis.pixlanceHarness.registerMenus()]);',
  );
});

const cases: Array<[string, string, string]> = [
  ['/img/alpha.png', 'alpha.png', 'alpha.png'],
  ['/img/photo.jpg?w=100&fmt=x', 'photo.jpg', 'photo.jpg'],
  ['/img/photo.avif', 'photo.avif', 'photo.avif'],
  ['/img/animated.gif', 'animated.gif', 'animated.gif'],
  ['/img/sized.svg', 'sized.svg', 'sized.svg'],
  ['/img/disguised.jpg', 'alpha.png', 'disguised.png'],
  ['/img/noext', 'photo.webp', 'noext.webp'],
  ['/img/attachment', 'photo.jpg', 'vacaciones en la playa.jpg'],
  ['/redirect/to-avif', 'photo.avif', 'to-avif.avif'],
];

for (const [path, fixture, expectedName] of cases) {
  test(`original ${path} → ${expectedName}`, async () => {
    const outcome = await run('original', `${server.origin}${path}`);
    expect(outcome.badge).toBe('✓');
    expect(outcome.download?.state).toBe('complete');
    expect(outcome.download?.url.startsWith('blob:moz-extension://')).toBe(true);
    expect(outcome.download?.requestedName).toBe(expectedName);
    expect(readFileSync(outcome.download!.path).equals(fixtureBytes(fixture))).toBe(true);
  });
}

test('data: URL image', async () => {
  const bytes = fixtureBytes('alpha.png');
  const outcome = await run('original', `data:image/png;base64,${bytes.toString('base64')}`);
  expect(outcome.download?.state).toBe('complete');
  expect(outcome.download?.requestedName).toMatch(/^image-\d{8}-\d{6}\.png$/);
  expect(readFileSync(outcome.download!.path).equals(bytes)).toBe(true);
});

for (const [path, message] of [
  ['/img/missing.png', 'returned an error'],
  ['/img/fake.png', 'did not return an image'],
] as const) {
  test(`${path} reports an error and saves nothing`, async () => {
    const outcome = await run('original', `${server.origin}${path}`);
    expect(outcome.badge).toBe('!');
    expect(outcome.title).toContain(message);
    expect(outcome.download).toBeUndefined();
  });
}

test('blob: image is read from its page', async () => {
  const { driver } = session;
  const harnessHandle = await driver.getWindowHandle();
  await driver.switchTo().newWindow('tab');
  await driver.get(`${server.origin}/page.html`);
  const blobUrl = await driver.executeAsyncScript<string>(`
    const done = arguments[0];
    fetch('/img/photo.jpg').then(r => r.blob()).then(b => done(URL.createObjectURL(b)));`);
  await driver.switchTo().window(harnessHandle);
  const tabId = await harness<number>(
    driver,
    'return globalThis.pixlanceHarness.findTab(args[0]);',
    `${server.origin}/page.html`,
  );
  const outcome = await run('original', blobUrl, { tabId, frameId: 0 });
  expect(outcome.download?.state).toBe('complete');
  expect(outcome.download?.requestedName).toMatch(/^image-\d{8}-\d{6}\.jpg$/);
  expect(readFileSync(outcome.download!.path).equals(fixtureBytes('photo.jpg'))).toBe(true);
});
