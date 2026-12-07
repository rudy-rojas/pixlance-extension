/** Helpers that drive Pixlance actions inside the extension service worker. */
import type { Worker } from '@playwright/test';
import { readFileSync } from 'node:fs';

type Hooks = {
  handleMenuClick: (info: unknown, tab?: unknown) => Promise<unknown>;
};
declare const __pixlanceTest: Hooks;

export interface DownloadOutcome {
  badge: string;
  title: string;
  download?: {
    /** Path of the saved file (Playwright stores downloads under GUID names). */
    path: string;
    /** Filename Pixlance asked the browser to use. */
    requestedName?: string;
    mime: string;
    state: string;
    error?: string;
    url: string;
  };
}

/**
 * Simulates choosing a Pixlance menu item on an image and waits for the resulting download
 * (if any) to finish. Returns the badge state and the download record.
 */
export async function runMenuAction(
  worker: Worker,
  action: 'original' | 'jpg' | 'png' | 'webp',
  srcUrl: string,
  options: { tabId?: number; frameId?: number; pageUrl?: string } = {},
): Promise<DownloadOutcome> {
  return worker.evaluate(
    async ({ action, srcUrl, options }) => {
      // Record the filename Pixlance requests; Playwright renames files on disk.
      const scope = globalThis as unknown as {
        __requested?: Map<string, string | undefined>;
        __originalDownload?: typeof chrome.downloads.download;
      };
      if (!scope.__originalDownload) {
        scope.__requested = new Map();
        scope.__originalDownload = chrome.downloads.download.bind(chrome.downloads);
        (chrome.downloads as { download: unknown }).download = (
          opts: chrome.downloads.DownloadOptions,
        ) => {
          scope.__requested!.set(opts.url, opts.filename);
          return scope.__originalDownload!(opts);
        };
      }
      const [previous] = await chrome.downloads.search({ orderBy: ['-startTime'], limit: 1 });
      await __pixlanceTest.handleMenuClick(
        {
          menuItemId: `pixlance-${action}`,
          editable: false,
          mediaType: 'image',
          pageUrl: options.pageUrl ?? 'http://127.0.0.1/',
          srcUrl,
          frameId: options.frameId ?? 0,
        },
        options.tabId !== undefined ? { id: options.tabId, incognito: false } : undefined,
      );
      const badge = await chrome.action.getBadgeText({});
      const title = await chrome.action.getTitle({});
      const [latest] = await chrome.downloads.search({ orderBy: ['-startTime'], limit: 1 });
      if (!latest || latest.id === previous?.id) return { badge, title };
      const deadline = Date.now() + 15_000;
      let item: chrome.downloads.DownloadItem = latest;
      while (item.state === 'in_progress' && Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 100));
        item = (await chrome.downloads.search({ id: latest.id }))[0] ?? item;
      }
      return {
        badge,
        title,
        download: {
          path: item.filename,
          requestedName: scope.__requested!.get(item.url),
          mime: item.mime,
          state: item.state,
          error: item.error,
          url: item.url,
        },
      };
    },
    { action, srcUrl, options },
  );
}

export const readDownloaded = (path: string): Buffer => readFileSync(path);
export const baseName = (path: string): string => path.split(/[\\/]/).pop() ?? path;
