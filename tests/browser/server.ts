/** Local HTTP server serving image fixtures with controllable headers, for browser tests. */
import http from 'node:http';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';

export const fixtureBytes = (name: string): Buffer => readFileSync(`tests/fixtures/images/${name}`);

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
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    const route = routes[path];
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
