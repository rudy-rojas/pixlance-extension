/**
 * File names as they land on disk. Other browser tests run with Playwright's download
 * interception, which stores files under random names, so they can only check the name
 * Pixlance *requests*. Here the browser's own download handling is restored (CDP
 * Browser.setDownloadBehavior "default" + a download folder in the profile preferences) so the
 * browser's final naming decision is verified: Chromium may ignore a requested name (for
 * example when an onDeterminingFilename listener does not suggest it again) and then falls
 * back to the blob id plus the operating system's extension for the MIME type (".jfif" for
 * JPEG on many Windows systems).
 */
import { chromium, type BrowserContext, type Worker } from '@playwright/test';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { makeTempDir, removeTempDir } from '../temp-dirs';
import { CHROMIUM_DIST, expect, test } from './fixtures';
import { fixtureBytes } from './server';

type Hooks = { handleMenuClick: (info: unknown, tab?: unknown) => Promise<unknown> };
declare const __pixlanceTest: Hooks;

const JPEG_SIGNATURE = 'ffd8ff';

interface Session {
  context: BrowserContext;
  worker: Worker;
  profile: string;
  downloads: string;
}

async function launch(browserPath: string | undefined): Promise<Session> {
  const profile = makeTempDir('pixlance-real-');
  const downloads = makeTempDir('pixlance-real-dl-');
  mkdirSync(path.join(profile, 'Default'), { recursive: true });
  writeFileSync(
    path.join(profile, 'Default', 'Preferences'),
    JSON.stringify({ download: { default_directory: downloads, prompt_for_download: false } }),
  );
  const context = await chromium.launchPersistentContext(profile, {
    ...(browserPath
      ? { executablePath: browserPath, ignoreDefaultArgs: ['--disable-extensions'] }
      : { channel: 'chromium' }),
    args: [`--disable-extensions-except=${CHROMIUM_DIST}`, `--load-extension=${CHROMIUM_DIST}`],
  });
  const session = { context, profile, downloads };
  try {
    const worker =
      context.serviceWorkers().find((w) => w.url().startsWith('chrome-extension://')) ??
      (await context.waitForEvent('serviceworker'));
    const page = context.pages()[0] ?? (await context.newPage());
    const cdp = await context.newCDPSession(page);
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'default' });
    return { ...session, worker };
  } catch (error) {
    await close(session);
    throw error;
  }
}

/** Closes the browser, then removes its profile and download folder. */
async function close(session: Pick<Session, 'context' | 'profile' | 'downloads'>): Promise<void> {
  await session.context.close();
  removeTempDir(session.profile);
  removeTempDir(session.downloads);
}

/** Runs a menu action and waits until the browser reports the download finished. */
async function run(session: Session, action: string, srcUrl: string): Promise<string> {
  const state = await session.worker.evaluate(
    async ({ action, srcUrl }) => {
      const [previous] = await chrome.downloads.search({ orderBy: ['-startTime'], limit: 1 });
      await __pixlanceTest.handleMenuClick({
        menuItemId: `pixlance-${action}`,
        editable: false,
        mediaType: 'image',
        pageUrl: 'http://127.0.0.1/',
        srcUrl,
        frameId: 0,
      });
      const deadline = Date.now() + 20_000;
      while (Date.now() < deadline) {
        const [latest] = await chrome.downloads.search({ orderBy: ['-startTime'], limit: 1 });
        if (latest && latest.id !== previous?.id && latest.state !== 'in_progress') {
          return latest.state;
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      return 'timeout';
    },
    { action, srcUrl },
  );
  return state;
}

const filesIn = (dir: string): string[] =>
  readdirSync(dir)
    .filter((f) => !/\.(crdownload|tmp)$/.test(f))
    .sort();
const signature = (file: string): string => readFileSync(file).subarray(0, 3).toString('hex');

let server: http.Server;
let origin = '';

test.beforeAll(async () => {
  const webp = fixtureBytes('alpha.webp');
  const jpeg = fixtureBytes('photo.jpg');
  server = http.createServer((req, res) => {
    const url = req.url ?? '/';
    // Like many CDNs: no extension in the URL, real name only in Content-Disposition.
    if (url.startsWith('/content/abc123')) {
      res.writeHead(200, {
        'content-type': 'image/webp',
        'content-disposition': 'inline; filename="42908fbc.webp"; filename*=UTF-8\'\'42908fbc.webp',
      });
      res.end(webp);
      return;
    }
    // Refuses extension and page reads but serves the browser's own download request, so
    // Download Original falls back to a download the browser names itself.
    if (url.startsWith('/guarded/photo')) {
      if (req.headers['sec-fetch-mode'] !== 'navigate') {
        req.socket.destroy();
        return;
      }
      res.writeHead(200, { 'content-type': 'image/jpeg' });
      res.end(jpeg);
      return;
    }
    if (url === '/fx/alpha.png') {
      res.writeHead(200, { 'content-type': 'image/png' });
      res.end(fixtureBytes('alpha.png'));
      return;
    }
    res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test.describe('real downloads keep the names Pixlance chooses', () => {
  let session: Session;

  test.beforeEach(async ({ extensionBrowserPath }) => {
    session = await launch(extensionBrowserPath);
  });

  test.afterEach(async () => {
    await close(session);
  });

  test('Download as JPG saves a .jpg named after the server file, even twice', async () => {
    expect(await run(session, 'jpg', `${origin}/content/abc123`)).toBe('complete');
    expect(await run(session, 'jpg', `${origin}/content/abc123`)).toBe('complete');
    expect(filesIn(session.downloads)).toEqual(['42908fbc (1).jpg', '42908fbc.jpg']);
    for (const file of filesIn(session.downloads)) {
      expect(signature(path.join(session.downloads, file))).toBe(JPEG_SIGNATURE);
    }
  });

  test('Download as PNG/WebP and Download Original use the real name and format', async () => {
    expect(await run(session, 'png', `${origin}/content/abc123`)).toBe('complete');
    expect(await run(session, 'original', `${origin}/content/abc123`)).toBe('complete');
    expect(await run(session, 'jpg', `${origin}/fx/alpha.png`)).toBe('complete');
    expect(filesIn(session.downloads)).toEqual(['42908fbc.png', '42908fbc.webp', 'alpha.jpg']);
  });

  test('an original the browser downloads itself is named .jpg, never .jfif', async () => {
    expect(await run(session, 'original', `${origin}/guarded/photo`)).toBe('complete');
    const files = filesIn(session.downloads);
    expect(files).toEqual(['photo.jpg']);
    expect(existsSync(path.join(session.downloads, 'photo.jfif'))).toBe(false);
  });
});
