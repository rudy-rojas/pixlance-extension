/**
 * Starts browser downloads and releases the temporary object URL once the browser has
 * finished reading it (revoking earlier would break the download, especially in Firefox).
 */
import { api } from '../browser/api';
import { processingHost } from '../browser/processing-host';
import { PixlanceError } from '../shared/errors';
import { logger } from '../shared/logger';

const pendingReleases = new Map<number, string>();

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
  try {
    id = await api.downloads.download({
      url: options.url,
      ...(options.filename ? { filename: options.filename } : {}),
      conflictAction: options.conflictAction ?? 'uniquify',
      saveAs: options.saveAs ?? false,
    });
  } catch (cause) {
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
