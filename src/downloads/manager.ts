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
/** URL → conflict action for downloads whose file name the browser chooses itself. */
const browserNamed = new Map<string, 'uniquify' | 'overwrite'>();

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
  if (!options.filename) browserNamed.set(options.url, options.conflictAction ?? 'uniquify');
  try {
    id = await api.downloads.download({
      url: options.url,
      ...(options.filename ? { filename: options.filename } : {}),
      conflictAction: options.conflictAction ?? 'uniquify',
      saveAs: options.saveAs ?? false,
    });
  } catch (cause) {
    browserNamed.delete(options.url);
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
 * Chromium only. When Pixlance hands a download to the browser without a name (original
 * download fallback), Chrome derives the extension from the operating system, which on many
 * Windows systems turns JPEG into ".jfif". Rename those to ".jpg"; never touch downloads
 * that other extensions or the user started.
 */
export function listenForBrowserChosenNames(): void {
  const event = api.downloads.onDeterminingFilename as
    typeof chrome.downloads.onDeterminingFilename | undefined;
  if (!event) return; // Firefox has no such event and already prefers ".jpg".
  event.addListener((item, suggest) => {
    if (item.byExtensionId !== api.runtime.id) return;
    const conflictAction = browserNamed.get(item.url) ?? browserNamed.get(item.finalUrl);
    if (!conflictAction) return;
    browserNamed.delete(item.url);
    browserNamed.delete(item.finalUrl);
    const filename = conventionalJpegName(item.filename, item.mime);
    if (filename) suggest({ filename, conflictAction });
  });
}
