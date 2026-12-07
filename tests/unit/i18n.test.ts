import { describe, expect, it } from 'vitest';
import {
  CATALOGS,
  createTranslator,
  formatMessage,
  resolveLanguage,
  SUPPORTED_LANGUAGES,
} from '../../src/localization/i18n';

describe('language resolution', () => {
  it('uses an explicit preference', () => {
    expect(resolveLanguage('es', 'en-US')).toBe('es');
  });
  it('follows the browser language in auto mode', () => {
    expect(resolveLanguage('auto', 'es-419')).toBe('es');
    expect(resolveLanguage('auto', 'es_ES')).toBe('es');
    expect(resolveLanguage('auto', 'en-GB')).toBe('en');
  });
  it('falls back to English for unsupported languages', () => {
    expect(resolveLanguage('auto', 'ja-JP')).toBe('en');
    expect(resolveLanguage('auto', '')).toBe('en');
  });
});

describe('catalogs', () => {
  it('have identical keys in every language', () => {
    const reference = Object.keys(CATALOGS.en).sort();
    for (const language of SUPPORTED_LANGUAGES) {
      expect(Object.keys(CATALOGS[language]).sort(), language).toEqual(reference);
    }
  });
  it('have no empty messages and matching placeholders', () => {
    const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const language of SUPPORTED_LANGUAGES) {
      const catalog = CATALOGS[language] as Record<string, string>;
      for (const [key, text] of Object.entries(catalog)) {
        expect(text.trim(), `${language}.${key}`).not.toBe('');
        expect(placeholders(text), `${language}.${key}`).toEqual(
          placeholders((CATALOGS.en as Record<string, string>)[key] ?? ''),
        );
      }
    }
  });
});

describe('formatting', () => {
  it('replaces known placeholders only', () => {
    expect(formatMessage('{a} and {b}', { a: 1 })).toBe('1 and {b}');
  });
  it('translates', () => {
    expect(createTranslator('es')('extName')).toContain('Pixlance');
  });
});
