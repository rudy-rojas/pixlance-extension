/**
 * "Image Information" (spec §6.5, decision D-13): opens a compact extension window that
 * analyses the right-clicked image locally. Only the request parameters travel in the URL.
 */
import { api } from '../browser/api';
import type { ImageActionRequest } from './actions';

export const INFO_PAGE = 'info/index.html';
const WINDOW_SIZE = { width: 480, height: 560 };

export function infoPageUrl(request: ImageActionRequest): string {
  const params = new URLSearchParams({ src: request.srcUrl });
  if (request.tabId !== undefined) params.set('tab', String(request.tabId));
  if (request.frameId !== undefined) params.set('frame', String(request.frameId));
  if (request.pageUrl) params.set('page', request.pageUrl);
  return `${api.runtime.getURL(INFO_PAGE)}?${params.toString()}`;
}

export async function showImageInformation(request: ImageActionRequest): Promise<void> {
  await api.windows.create({ url: infoPageUrl(request), type: 'popup', ...WINDOW_SIZE });
}
