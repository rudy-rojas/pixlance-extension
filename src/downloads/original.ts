/**
 * "Download Original" (spec §6.2). The file is saved byte-for-byte as served; only its name
 * and extension are derived from the detected format. Loading strategy (decision D-08):
 *   1. extension-context fetch (data:, http(s): with host permission);
 *   2. fetch inside the clicked frame (blob:, cookie/referrer-protected images);
 *   3. for http(s) only: let the browser download the URL itself — still the server's own
 *      file, never a re-encoded copy.
 */
import { processingHost } from '../browser/processing-host';
import { PixlanceError, type ErrorCode } from '../shared/errors';
import type { ImageActionRequest } from '../background/actions';
import type { FileResult, JobResult } from '../image/pipeline';
import { fetchFromPage } from './page-source';
import { startDownload } from './manager';

/** Failures where reading the image from the page context may still succeed. */
const PAGE_RETRY_CODES: ReadonlySet<ErrorCode> = new Set([
  'fetch_failed',
  'http_error',
  'access_denied',
  'permission_required',
]);

/**
 * Failures where letting the browser download the URL itself is safe. HTTP errors are
 * excluded: the browser would save the server's error page and call it an image.
 */
const BROWSER_FALLBACK_CODES: ReadonlySet<ErrorCode> = new Set([
  'fetch_failed',
  'access_denied',
  'permission_required',
]);

export interface DownloadPreferences {
  saveAs: boolean;
  filenameSuffix: string;
}

export interface OriginalOutcome {
  /** "file" when Pixlance verified and saved the bytes; "browser" for the URL fallback. */
  mode: 'file' | 'browser';
  result?: FileResult;
}

export async function obtainOriginal(
  request: ImageActionRequest,
  filenameSuffix: string,
): Promise<JobResult> {
  const job = { kind: 'original' as const, srcUrl: request.srcUrl, filenameSuffix };
  const isBlob = request.srcUrl.startsWith('blob:');
  let result: JobResult | undefined = isBlob ? undefined : await processingHost.run(job);
  if (!result || (!result.ok && PAGE_RETRY_CODES.has(result.code))) {
    const prefetched = await fetchFromPage(request);
    if (prefetched) result = await processingHost.run({ ...job, prefetched });
  }
  return result ?? { ok: false, code: 'fetch_failed', message: 'The image could not be read.' };
}

export async function downloadOriginal(
  request: ImageActionRequest,
  preferences: DownloadPreferences,
): Promise<OriginalOutcome> {
  const result = await obtainOriginal(request, preferences.filenameSuffix);
  if (result.ok) {
    await startDownload({
      url: result.objectUrl,
      filename: result.filename,
      saveAs: preferences.saveAs,
      release: true,
    });
    return { mode: 'file', result };
  }
  const isHttp = /^https?:/.test(request.srcUrl);
  if (isHttp && BROWSER_FALLBACK_CODES.has(result.code)) {
    await startDownload({ url: request.srcUrl, saveAs: preferences.saveAs });
    return { mode: 'browser' };
  }
  throw new PixlanceError(result.code, result.message);
}
