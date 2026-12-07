/**
 * Runtime localization.
 *
 * `browser.i18n` always follows the browser UI language and cannot be overridden, which makes
 * manual language selection impossible with it alone (decision D-10). Pixlance therefore ships
 * its own catalogs and only uses `_locales` for manifest metadata. Adding a language means
 * adding a JSON catalog and registering it in `CATALOGS`; no core logic changes.
 */
import en from './locales/en.json';
import es from './locales/es.json';
import type { ErrorCode } from '../shared/errors';

export type MessageKey = keyof typeof en;
export type Catalog = Record<MessageKey, string>;

export const CATALOGS = { en, es } as const satisfies Record<string, Catalog>;

export type Language = keyof typeof CATALOGS;
export type LanguagePreference = Language | 'auto';

export const DEFAULT_LANGUAGE: Language = 'en';
export const SUPPORTED_LANGUAGES = Object.keys(CATALOGS) as Language[];

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && value in CATALOGS;
}

/**
 * Picks the language to display: an explicit preference wins; otherwise the browser UI
 * language (e.g. "es-419" → "es") when supported; otherwise English.
 */
export function resolveLanguage(preference: LanguagePreference, uiLanguage: string): Language {
  if (preference !== 'auto' && isLanguage(preference)) return preference;
  const primary = uiLanguage.toLowerCase().split(/[-_]/)[0];
  return isLanguage(primary) ? primary : DEFAULT_LANGUAGE;
}

export type MessageParams = Record<string, string | number>;
export type Translator = (key: MessageKey, params?: MessageParams) => string;

/** Replaces `{name}` placeholders; unknown placeholders are left visible to surface bugs. */
export function formatMessage(template: string, params?: MessageParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** Catalog key holding the user-facing message for an error code. */
export function errorMessageKey(code: ErrorCode): MessageKey {
  return `error_${code}` as MessageKey;
}

export function createTranslator(language: Language): Translator {
  const catalog: Catalog = CATALOGS[language];
  const fallback: Catalog = CATALOGS[DEFAULT_LANGUAGE];
  return (key, params) => formatMessage(catalog[key] ?? fallback[key] ?? key, params);
}
