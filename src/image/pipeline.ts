/**
 * Image processing pipeline. Runs in a context with DOM APIs: the offscreen document on
 * Chromium, the event page on Firefox (decision D-04). The background talks to it only
 * through the ProcessingHost, using JSON-serializable jobs and results.
 */
import { PixlanceError, toPixlanceError, type ErrorCode } from '../shared/errors';
import { OBJECT_URL_TTL_MS } from '../shared/limits';
import { detectFormat, type Detection, type DetectionSource } from './detect';
import { formatInfo, type DetectedFormat } from './formats';
import { detectAnimation } from './animation';
import { convertImage, type ConversionOptions, type ConversionTarget } from './convert';
import {
  fetchSource,
  fromPrefetched,
  type PrefetchedSource,
  type SourceData,
} from '../downloads/source';
import { buildFilename } from '../downloads/filename';

interface JobBase {
  srcUrl: string;
  prefetched?: PrefetchedSource;
  filenameSuffix?: string;
  asciiFilenames?: boolean;
}

export interface OriginalJob extends JobBase {
  kind: 'original';
}

export interface ConvertJob extends JobBase {
  kind: 'convert';
  target: ConversionTarget;
  options: ConversionOptions;
  /** Save the original instead when the source already is the target format (D-07). */
  skipIfSameFormat: boolean;
}

export type Job = OriginalJob | ConvertJob;

/**
 * Why a conversion request produced the original file instead:
 * - `animated`: conversion would discard frames (D-03);
 * - `same_format`: the source already has the requested format (D-07).
 */
export type OriginalReason = 'animated' | 'same_format';

export interface FileResult {
  ok: true;
  objectUrl: string;
  filename: string;
  mime: string;
  size: number;
  /** Format of the file being saved. */
  format: DetectedFormat;
  /** Format of the source image. */
  sourceFormat: DetectedFormat;
  detectedBy: DetectionSource;
  finalUrl: string;
  sourceOrigin: SourceData['origin'];
  converted: boolean;
  keptOriginal?: OriginalReason;
  width?: number;
  height?: number;
  /** JPEG output: transparent areas were filled with the background colour. */
  flattened?: boolean;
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

function identify(source: SourceData): Detection {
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
  return detection;
}

function fileResult(
  job: Job,
  source: SourceData,
  detection: Detection,
  output: { bytes: Uint8Array; format: DetectedFormat },
  extra: Partial<FileResult> = {},
): FileResult {
  const filename = buildFilename(
    {
      contentDisposition: source.contentDisposition,
      finalUrl: source.finalUrl,
      srcUrl: job.srcUrl,
    },
    output.format.extension,
    { suffix: job.filenameSuffix, ascii: job.asciiFilenames },
  );
  return {
    ok: true,
    objectUrl: createObjectUrl(output.bytes, output.format.mime),
    filename,
    mime: output.format.mime,
    size: output.bytes.length,
    format: output.format,
    sourceFormat: detection.format,
    detectedBy: detection.source,
    finalUrl: source.finalUrl,
    sourceOrigin: source.origin,
    converted: false,
    ...extra,
  };
}

async function runOriginal(job: OriginalJob): Promise<FileResult> {
  const source = await loadSource(job);
  const detection = identify(source);
  // Original bytes are saved untouched; only the label (MIME/extension) is corrected.
  return fileResult(job, source, detection, { bytes: source.bytes, format: detection.format });
}

async function runConvert(job: ConvertJob): Promise<FileResult> {
  const source = await loadSource(job);
  const detection = identify(source);
  const original = { bytes: source.bytes, format: detection.format };

  if (detectAnimation(source.bytes, detection.format.id).animated) {
    return fileResult(job, source, detection, original, { keptOriginal: 'animated' });
  }
  if (job.skipIfSameFormat && detection.format.id === job.target) {
    return fileResult(job, source, detection, original, { keptOriginal: 'same_format' });
  }

  const output = await convertImage(source.bytes, detection.format.id, job.target, job.options);
  return fileResult(
    job,
    source,
    detection,
    { bytes: output.bytes, format: formatInfo(job.target) },
    {
      converted: true,
      width: output.width,
      height: output.height,
      flattened: output.flattened,
    },
  );
}

export async function runJob(job: Job): Promise<JobResult> {
  try {
    switch (job.kind) {
      case 'original':
        return await runOriginal(job);
      case 'convert':
        return await runConvert(job);
    }
  } catch (error) {
    const failure = toPixlanceError(error);
    return { ok: false, code: failure.code, message: failure.message };
  }
}
