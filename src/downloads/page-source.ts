/** Runs `pageFetchImage` inside the frame the user right-clicked. */
import { api } from '../browser/api';
import { pageFetchImage, type PageFetchResult } from '../content/page-fetch';
import { MAX_SOURCE_BYTES } from '../shared/limits';
import { logger } from '../shared/logger';
import type { ImageActionRequest } from '../background/actions';
import type { PrefetchedSource } from './source';

export async function fetchFromPage(
  request: ImageActionRequest,
): Promise<PrefetchedSource | undefined> {
  if (request.tabId === undefined) return undefined;
  try {
    const [injection] = await api.scripting.executeScript({
      target: {
        tabId: request.tabId,
        ...(request.frameId !== undefined ? { frameIds: [request.frameId] } : {}),
      },
      func: pageFetchImage,
      args: [request.srcUrl, MAX_SOURCE_BYTES],
    });
    const result = injection?.result as PageFetchResult | undefined;
    if (!result?.ok) {
      logger.debug('page fetch failed', result);
      return undefined;
    }
    return {
      base64: result.base64,
      contentType: result.contentType,
      contentDisposition: result.contentDisposition,
      finalUrl: result.finalUrl,
    };
  } catch (error) {
    // No access to the frame (e.g. restricted page) — caller falls back further.
    logger.debug('page fetch injection failed', error);
    return undefined;
  }
}
