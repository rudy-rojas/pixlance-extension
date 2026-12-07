/** Local HTTP server serving image fixtures with controllable headers, for browser tests. */
import http from 'node:http';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';

export const fixtureBytes = (name: string): Buffer => readFileSync(`tests/fixtures/images/${name}`);

const FIXTURE_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
  tiff: 'image/tiff',
  svg: 'image/svg+xml',
  html: 'text/html',
};

interface Route {
  status?: number;
  body?: Buffer | string;
  headers?: Record<string, string>;
}

/** Path → response. Query strings are ignored for routing. */
export function defaultRoutes(): Record<string, Route> {
  const img = (file: string, type: string, extra: Record<string, string> = {}): Route => ({
    body: fixtureBytes(file),
    headers: { 'content-type': type, ...extra },
  });
  return {
    '/img/alpha.png': img('alpha.png', 'image/png'),
    '/img/photo.jpg': img('photo.jpg', 'image/jpeg'),
    '/img/photo.avif': img('photo.avif', 'image/avif'),
    '/img/animated.gif': img('animated.gif', 'image/gif'),
    '/img/sized.svg': img('sized.svg', 'image/svg+xml'),
    // Lies about its type: PNG bytes served as JPEG from a .jpg URL.
    '/img/disguised.jpg': img('alpha.png', 'image/jpeg'),
    // No extension and a generic type: WebP bytes.
    '/img/noext': img('photo.webp', 'application/octet-stream'),
    '/img/attachment': img('photo.jpg', 'image/jpeg', {
      'content-disposition': `attachment; filename*=UTF-8''vacaciones%20en%20la%20playa.jpg`,
    }),
    '/img/café.jpg': img('photo.jpg', 'image/jpeg'),
    '/redirect/to-avif': { status: 302, headers: { location: '/img/photo.avif?v=2' } },
    '/img/missing.png': {
      status: 404,
      body: '<h1>Not found</h1>',
      headers: { 'content-type': 'text/html' },
    },
    '/img/fake.png': {
      body: '<!doctype html><p>login</p>',
      headers: { 'content-type': 'text/html' },
    },
    '/img/truncated.png': img('truncated.png', 'image/png'),
    '/page.html': {
      body: '<!doctype html><title>t</title><img id="i" src="/img/alpha.png">',
      headers: { 'content-type': 'text/html' },
    },
  };
}

export async function startServer(routes = defaultRoutes()) {
  const server = http.createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
    // /fx/<file> serves any fixture with the MIME type matching its extension.
    const fixture = path.startsWith('/fx/') ? path.slice(4) : undefined;
    const route =
      routes[path] ??
      (fixture && /^[\w.-]+$/.test(fixture)
        ? {
            body: fixtureBytes(fixture),
            headers: {
              'content-type':
                FIXTURE_TYPES[fixture.split('.').pop()!] ?? 'application/octet-stream',
            },
          }
        : undefined);
    if (!route) {
      res.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
      return;
    }
    res.writeHead(route.status ?? 200, { 'cache-control': 'no-store', ...route.headers });
    res.end(route.body ?? '');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

let largeCache: Record<string, Buffer> | undefined;

/** Large synthetic images generated once per test process (not committed). */
export async function largeImages(): Promise<Record<string, Buffer>> {
  if (largeCache) return largeCache;
  const sharp = (await import('sharp')).default;
  const noise = (width: number, height: number) =>
    sharp({
      create: {
        width,
        height,
        channels: 3,
        background: '#808080',
        noise: { type: 'gaussian', mean: 128, sigma: 40 },
      },
    });
  largeCache = {
    // 20 megapixels: realistic camera-sized photo.
    'large.jpg': await noise(5000, 4000).jpeg({ quality: 85 }).toBuffer(),
    // Multi-megabyte PNG used as a data: URL (beyond URL length limits of windows/tabs).
    'noise.png': await noise(1400, 1000).png().toBuffer(),
    // Wider than the 16384 px canvas limit.
    'too-wide.png': await sharp({
      create: { width: 20000, height: 64, channels: 3, background: '#3366cc' },
    })
      .png()
      .toBuffer(),
  };
  return largeCache;
}

export async function largeRoutes(): Promise<Record<string, Route>> {
  const images = await largeImages();
  return {
    '/gen/large.jpg': { body: images['large.jpg'], headers: { 'content-type': 'image/jpeg' } },
    '/gen/too-wide.png': { body: images['too-wide.png'], headers: { 'content-type': 'image/png' } },
  };
}
