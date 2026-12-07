/**
 * Loads the bytes of the right-clicked image from an extension context (offscreen document
 * or Firefox event page). With host permissions the request is not subject to the page's
 * CORS policy. Redirects are followed and the final URL is recorded.
 */
import { PixlanceError } from '../shared/errors';
import { FETCH_TIMEOUT_MS, MAX_SOURCE_BYTES } from '../shared/limits';
import { base64ToBytes } from '../shared/bytes';

export interface SourceData {
  bytes: Uint8Array;
  contentType: string | null;
  contentDisposition: string | null;
  finalUrl: string;
  /** How the bytes were obtained, for diagnostics and the information window. */
  origin: 'extension' | 'page' | 'inline';
}

/** Bytes fetched inside the page by `pageFetchImage` and forwarded to the pipeline. */
export interface PrefetchedSource {
  base64: string;
  contentType: string | null;
  contentDisposition: string | null;
  finalUrl: string;
}

function tooLarge(size: number): PixlanceError {
  return new PixlanceError('too_large', `Image is ${size} bytes; limit is ${MAX_SOURCE_BYTES}.`);
}

export function fromPrefetched(prefetched: PrefetchedSource): SourceData {
  const bytes = base64ToBytes(prefetched.base64);
  if (bytes.length > MAX_SOURCE_BYTES) throw tooLarge(bytes.length);
  return {
    bytes,
    contentType: prefetched.contentType,
    contentDisposition: prefetched.contentDisposition,
    finalUrl: prefetched.finalUrl,
    origin: 'page',
  };
}

/** Reads a response body while enforcing the size limit, without trusting Content-Length. */
async function readLimited(response: Response): Promise<Uint8Array> {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_SOURCE_BYTES) throw tooLarge(declared);
  if (!response.body) return new Uint8Array(await response.arrayBuffer());
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_SOURCE_BYTES) {
      await reader.cancel();
      throw tooLarge(total);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

export async function fetchSource(srcUrl: string): Promise<SourceData> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(srcUrl, {
      credentials: 'include',
      redirect: 'follow',
      cache: 'force-cache',
      signal: controller.signal,
    });
  } catch (cause) {
    clearTimeout(timer);
    throw new PixlanceError('fetch_failed', `Network request failed for the image.`, { cause });
  }
  try {
    if (response.status === 401 || response.status === 403) {
      throw new PixlanceError('access_denied', `Server refused access (HTTP ${response.status}).`);
    }
    if (!response.ok) {
      throw new PixlanceError('http_error', `Server answered HTTP ${response.status}.`);
    }
    const bytes = await readLimited(response);
    if (bytes.length === 0 && !srcUrl.startsWith('data:')) {
      // Observed in Chromium: extension-context fetches of some types (e.g. image/tiff) yield
      // an empty 204 although the page receives the file. Treat it as a read failure so the
      // page-context fallback can run instead of reporting "not an image".
      throw new PixlanceError('fetch_failed', `Empty response (HTTP ${response.status}).`);
    }
    return {
      bytes,
      contentType: response.headers.get('content-type'),
      contentDisposition: response.headers.get('content-disposition'),
      finalUrl: response.url || srcUrl,
      origin: srcUrl.startsWith('data:') ? 'inline' : 'extension',
    };
  } finally {
    clearTimeout(timer);
  }
}
