/**
 * Website (host) access (decision D-11). Chromium grants `<all_urls>` at install; Firefox MV3
 * lets users withhold or revoke it, so Pixlance checks and, from a user click, requests it.
 */
import { api } from './api';

const ALL_SITES: chrome.permissions.Permissions = { origins: ['<all_urls>'] };

export async function hasHostAccess(): Promise<boolean> {
  try {
    return await api.permissions.contains(ALL_SITES);
  } catch {
    return false;
  }
}

/** Must be called from a user gesture (e.g. a button click handler). */
export async function requestHostAccess(): Promise<boolean> {
  try {
    return await api.permissions.request(ALL_SITES);
  } catch {
    return false;
  }
}

export function onHostAccessChanged(listener: () => void): void {
  api.permissions.onAdded.addListener(listener);
  api.permissions.onRemoved.addListener(listener);
}
