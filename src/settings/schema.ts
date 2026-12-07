/**
 * Settings schema, defaults and validation. Every value read from storage passes through
 * `normalizeSettings`, so corrupted or outdated data can never reach feature code: invalid
 * fields fall back to their defaults individually.
 */
import { isLanguage, type LanguagePreference } from '../localization/i18n';

export const SETTINGS_STORAGE_KEY = 'pixlance.settings';
export const SETTINGS_VERSION = 1;

export interface Settings {
  version: number;
  language: LanguagePreference;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  version: SETTINGS_VERSION,
  language: 'auto',
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function normalizeSettings(raw: unknown): Settings {
  const input = isRecord(raw) ? raw : {};
  const language =
    input.language === 'auto' || isLanguage(input.language)
      ? (input.language as LanguagePreference)
      : DEFAULT_SETTINGS.language;
  return { version: SETTINGS_VERSION, language };
}
