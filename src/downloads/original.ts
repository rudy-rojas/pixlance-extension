/**
 * Download actions.
 *
 * "Download Original" (spec §6.2) saves the file byte-for-byte as served; only its name and
 * extension are derived from the detected format. Loading strategy (decision D-08):
 *   1. extension-context fetch (data:, http(s): with host permission);
 *   2. fetch inside the clicked frame (blob:, cookie/referrer-protected images);
 *   3. original only, http(s) only: let the browser download the URL itself — still the
 *      server's own file, never a re-encoded copy.
 * Conversions (spec §6.3) use steps 1–2; they need the bytes, so step 3 does not apply.
 */
import { processingHost } from '../browser/processing-host';
import { hasHostAccess } from '../browser/permissions';
import { PixlanceError, type ErrorCode } from '../shared/errors';
import type { ImageActionRequest } from '../background/actions';
import type { FileResult, Job, JobResult } from '../image/pipeline';
import type { ConversionOptions, ConversionTarget } from '../image/convert';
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
 * excluded: the browser would save the server's error page under an image name.
 */
const BROWSER_FALLBACK_CODES: ReadonlySet<ErrorCode> = new Set([
  'fetch_failed',
  'access_denied',
  'permission_required',
]);

export interface DownloadPreferences {
  saveAs: boolean;
  filenameSuffix: string;
  asciiFilenames: boolean;
  conflictAction: 'uniquify' | 'overwrite';
  /** Allow the browser to download the URL itself when Pixlance cannot read it. */
  browserFallback: boolean;
}

export interface DownloadOutcome {
  /** "file" when Pixlance produced the file; "browser" for the URL fallback. */
  mode: 'file' | 'browser';
  result?: FileResult;
}

/** Runs a job, retrying from the page context when the extension cannot read the image. */
export async function runWithPageFallback(
  request: ImageActionRequest,
  job: Job,
): Promise<JobResult> {
  const isBlob = request.srcUrl.startsWith('blob:');
  let result: JobResult | undefined = isBlob ? undefined : await processingHost.run(job);
  if (!result || (!result.ok && PAGE_RETRY_CODES.has(result.code))) {
    const prefetched = await fetchFromPage(request);
    if (prefetched) result = await processingHost.run({ ...job, prefetched });
  }
  result ??= { ok: false, code: 'fetch_failed', message: 'The image could not be read.' };
  // Without website access (possible in Firefox) reads fail for that reason: say so, so the
  // user is pointed to the setting that fixes it instead of a generic network error.
  if (!result.ok && result.code === 'fetch_failed' && !(await hasHostAccess())) {
    return { ok: false, code: 'permission_required', message: 'Website access not granted.' };
  }
  return result;
}

async function save(result: FileResult, preferences: DownloadPreferences): Promise<void> {
  await startDownload({
    url: result.objectUrl,
    filename: result.filename,
    saveAs: preferences.saveAs,
    conflictAction: preferences.conflictAction,
    release: true,
  });
}

export async function downloadOriginal(
  request: ImageActionRequest,
  preferences: DownloadPreferences,
): Promise<DownloadOutcome> {
  const result = await runWithPageFallback(request, {
    kind: 'original',
    srcUrl: request.srcUrl,
    filenameSuffix: preferences.filenameSuffix,
    asciiFilenames: preferences.asciiFilenames,
  });
  if (result.ok) {
    await save(result, preferences);
    return { mode: 'file', result };
  }
  const isHttp = /^https?:/.test(request.srcUrl);
  if (preferences.browserFallback && isHttp && BROWSER_FALLBACK_CODES.has(result.code)) {
    await startDownload({
      url: request.srcUrl,
      saveAs: preferences.saveAs,
      conflictAction: preferences.conflictAction,
    });
    return { mode: 'browser' };
  }
  throw new PixlanceError(result.code, result.message);
}

export interface ConversionRequest {
  target: ConversionTarget;
  options: ConversionOptions;
  skipIfSameFormat: boolean;
}

export async function downloadConverted(
  request: ImageActionRequest,
  conversion: ConversionRequest,
  preferences: DownloadPreferences,
): Promise<DownloadOutcome> {
  const result = await runWithPageFallback(request, {
    kind: 'convert',
    srcUrl: request.srcUrl,
    filenameSuffix: preferences.filenameSuffix,
    asciiFilenames: preferences.asciiFilenames,
    ...conversion,
  });
  if (!result.ok) throw new PixlanceError(result.code, result.message);
  await save(result, preferences);
  return { mode: 'file', result };
}
