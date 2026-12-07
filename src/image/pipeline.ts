/**
 * Image processing pipeline. Runs in a context with DOM APIs: the offscreen document on
 * Chromium, the event page on Firefox (decision D-04). The background talks to it only
 * through the ProcessingHost, using JSON-serializable jobs and results.
 */
import { PixlanceError, toPixlanceError, type ErrorCode } from '../shared/errors';
import { OBJECT_URL_TTL_MS } from '../shared/limits';
import { detectFormat, type DetectionSource } from './detect';
import type { DetectedFormat } from './formats';
import {
  fetchSource,
  fromPrefetched,
  type PrefetchedSource,
  type SourceData,
} from '../downloads/source';
import { buildFilename } from '../downloads/filename';

export interface OriginalJob {
  kind: 'original';
  srcUrl: string;
  prefetched?: PrefetchedSource;
  filenameSuffix?: string;
}

export type Job = OriginalJob;

export interface FileResult {
  ok: true;
  objectUrl: string;
  filename: string;
  mime: string;
  size: number;
  format: DetectedFormat;
  detectedBy: DetectionSource;
  finalUrl: string;
  sourceOrigin: SourceData['origin'];
}

export interface JobFailure {
  ok: false;
  code: ErrorCode;
  message: string;
}

export type JobResult = FileResult | JobFailure;

const liveUrls = new Map<string, ReturnType<typeof setTimeout>>();

function createObjectUrl(bytes: Uint8Array, mime: string): string {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
  // Safety net: revoke even if the download never reports completion.
  liveUrls.set(
    url,
    setTimeout(() => releaseObjectUrl(url), OBJECT_URL_TTL_MS),
  );
  return url;
}

export function releaseObjectUrl(url: string): void {
  const timer = liveUrls.get(url);
  if (timer !== undefined) clearTimeout(timer);
  liveUrls.delete(url);
  URL.revokeObjectURL(url);
}

export function liveObjectUrlCount(): number {
  return liveUrls.size;
}

async function loadSource(job: Job): Promise<SourceData> {
  return job.prefetched ? fromPrefetched(job.prefetched) : fetchSource(job.srcUrl);
}

async function runOriginal(job: OriginalJob): Promise<FileResult> {
  const source = await loadSource(job);
  const detection = detectFormat({
    bytes: source.bytes,
    contentType: source.contentType,
    url: source.finalUrl,
  });
  if (!detection) {
    throw new PixlanceError(
      source.bytes.length === 0 || /^text\//.test(source.contentType ?? '')
        ? 'not_an_image'
        : 'unknown_format',
      `Could not identify an image (content-type: ${source.contentType ?? 'none'}).`,
    );
  }
  const filename = buildFilename(
    {
      contentDisposition: source.contentDisposition,
      finalUrl: source.finalUrl,
      srcUrl: job.srcUrl,
    },
    detection.format.extension,
    { suffix: job.filenameSuffix },
  );
  // Original bytes are saved untouched; only the label (MIME/extension) is corrected.
  return {
    ok: true,
    objectUrl: createObjectUrl(source.bytes, detection.format.mime),
    filename,
    mime: detection.format.mime,
    size: source.bytes.length,
    format: detection.format,
    detectedBy: detection.source,
    finalUrl: source.finalUrl,
    sourceOrigin: source.origin,
  };
}

export async function runJob(job: Job): Promise<JobResult> {
  try {
    switch (job.kind) {
      case 'original':
        return await runOriginal(job);
    }
  } catch (error) {
    const failure = toPixlanceError(error);
    return { ok: false, code: failure.code, message: failure.message };
  }
}
