/**
 * "Image Information" (spec §6.5, decision D-13): opens a compact extension window that
 * analyses the right-clicked image locally.
 *
 * The request is handed over through `storage.session` (memory-only, extension contexts
 * only) under a random id rather than in the window URL: `data:` image URLs can be several
 * megabytes, beyond browser URL length limits.
 */
import { api } from '../browser/api';
import type { ImageActionRequest } from './actions';

export const INFO_PAGE = 'info/index.html';
export const INFO_REQUEST_PREFIX = 'pixlance.info.';
const WINDOW_SIZE = { width: 480, height: 560 };

export async function showImageInformation(request: ImageActionRequest): Promise<void> {
  const id = crypto.randomUUID();
  await api.storage.session.set({ [`${INFO_REQUEST_PREFIX}${id}`]: request });
  const url = `${api.runtime.getURL(INFO_PAGE)}?id=${id}`;
  await api.windows.create({ url, type: 'popup', ...WINDOW_SIZE });
}

/** Reads and removes a pending request (used by the information page). */
export async function takeInfoRequest(id: string): Promise<ImageActionRequest | undefined> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return undefined;
  const key = `${INFO_REQUEST_PREFIX}${id}`;
  const stored = await api.storage.session.get(key);
  await api.storage.session.remove(key);
  return stored[key] as ImageActionRequest | undefined;
}
