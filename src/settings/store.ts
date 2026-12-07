/**
 * Settings persistence. Uses `storage.sync` so preferences follow the user's browser account
 * and falls back to `storage.local` when sync is unavailable (decision D-18). The schema and
 * validation live in `schema.ts`; this module only reads, writes and notifies.
 */
import { api } from '../browser/api';
import { logger } from '../shared/logger';
import { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY, normalizeSettings, type Settings } from './schema';

type Area = chrome.storage.StorageArea;

async function readFrom(area: Area): Promise<unknown> {
  const stored = await area.get(SETTINGS_STORAGE_KEY);
  return stored[SETTINGS_STORAGE_KEY];
}

function primaryArea(): Area {
  return api.storage.sync ?? api.storage.local;
}

export async function loadSettings(): Promise<Settings> {
  try {
    return normalizeSettings(await readFrom(primaryArea()));
  } catch (error) {
    logger.warn('sync storage unavailable, using local storage', error);
    return normalizeSettings(await readFrom(api.storage.local));
  }
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  const normalized = normalizeSettings(settings);
  try {
    await primaryArea().set({ [SETTINGS_STORAGE_KEY]: normalized });
  } catch (error) {
    logger.warn('sync storage write failed, using local storage', error);
    await api.storage.local.set({ [SETTINGS_STORAGE_KEY]: normalized });
  }
  return normalized;
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  return saveSettings({ ...(await loadSettings()), ...patch });
}

export async function resetSettings(): Promise<Settings> {
  return saveSettings(DEFAULT_SETTINGS);
}

/** Calls `listener` with normalized settings whenever they change in any context. */
export function onSettingsChanged(listener: (settings: Settings) => void): void {
  api.storage.onChanged.addListener((changes) => {
    const change = changes[SETTINGS_STORAGE_KEY];
    if (change) listener(normalizeSettings(change.newValue));
  });
}
