/**
 * Starts browser downloads and releases the temporary object URL once the browser has
 * finished reading it (revoking earlier would break the download, especially in Firefox).
 */
import { api } from '../browser/api';
import { processingHost } from '../browser/processing-host';
import { PixlanceError } from '../shared/errors';
import { logger } from '../shared/logger';
import { conventionalJpegName } from './filename';

const pendingReleases = new Map<number, string>();
interface NamingRequest {
  /** Name Pixlance chose; undefined when the browser picks it (original fallback). */
  filename?: string;
  conflictAction: 'uniquify' | 'overwrite';
}

/** Download URL → naming Pixlance wants, read back by the onDeterminingFilename listener. */
const pendingNames = new Map<string, NamingRequest>();

export interface DownloadOptions {
  url: string;
  filename?: string;
  saveAs?: boolean;
  conflictAction?: 'uniquify' | 'overwrite';
  /** Object URL created by the processing host that must be released afterwards. */
  release?: boolean;
}

export async function startDownload(options: DownloadOptions): Promise<number> {
  let id: number;
  pendingNames.set(options.url, {
    ...(options.filename ? { filename: options.filename } : {}),
    conflictAction: options.conflictAction ?? 'uniquify',
  });
  try {
    id = await api.downloads.download({
      url: options.url,
      ...(options.filename ? { filename: options.filename } : {}),
      conflictAction: options.conflictAction ?? 'uniquify',
      saveAs: options.saveAs ?? false,
    });
  } catch (cause) {
    pendingNames.delete(options.url);
    if (options.release) await processingHost.release(options.url);
    // A user cancelling the "Save as" dialog is not an error worth reporting.
    if (/cancel/i.test(String(cause))) return -1;
    throw new PixlanceError('download_failed', 'The browser refused the download.', { cause });
  }
  if (options.release) pendingReleases.set(id, options.url);
  return id;
}

/** Registered at top level of the background so it survives service-worker restarts. */
export function listenForDownloadCompletion(): void {
  api.downloads.onChanged.addListener((delta) => {
    const state = delta.state?.current;
    if (state !== 'complete' && state !== 'interrupted') return;
    const url = pendingReleases.get(delta.id);
    if (!url) return;
    pendingReleases.delete(delta.id);
    processingHost.release(url).catch((error) => logger.debug('release failed', error));
  });
}

/**
 * Chromium only. Once an extension listens to onDeterminingFilename, Chrome no longer applies
 * the `filename` that extension passed to downloads.download(): the listener must suggest it
 * again, or Chrome falls back to its own name (for blob: URLs a random id, with the extension
 * Windows maps the MIME type to, e.g. ".jfif" for JPEG). So every Pixlance download gets its
 * name suggested here. Downloads Pixlance hands to the browser without a name keep the
 * browser's choice, with JPEG normalized to ".jpg". Downloads started by the user or by
 * other extensions are never touched.
 */
export function listenForBrowserChosenNames(): void {
  const event = api.downloads.onDeterminingFilename as
    typeof chrome.downloads.onDeterminingFilename | undefined;
  if (!event) return; // Firefox has no such event; it applies the requested name directly.
  event.addListener((item, suggest) => {
    if (item.byExtensionId !== api.runtime.id) return;
    const request = pendingNames.get(item.url) ?? pendingNames.get(item.finalUrl);
    if (!request) return;
    pendingNames.delete(item.url);
    pendingNames.delete(item.finalUrl);
    const filename = request.filename ?? conventionalJpegName(item.filename, item.mime);
    if (filename) suggest({ filename, conflictAction: request.conflictAction });
  });
}
