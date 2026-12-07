import { describe, expect, it } from 'vitest';
import { base64ToBytes, bytesToBase64, formatBytes } from '../../src/shared/bytes';
import { ERROR_CODES } from '../../src/shared/errors';
import { CATALOGS, errorMessageKey, SUPPORTED_LANGUAGES } from '../../src/localization/i18n';

describe('base64', () => {
  it('round-trips binary data larger than one chunk', () => {
    const bytes = new Uint8Array(100_000).map((_, i) => (i * 31) & 255);
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
  });
});

describe('formatBytes', () => {
  it('formats sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5 MB');
  });
});

describe('error messages', () => {
  it('every error code has a localized message in every language', () => {
    for (const language of SUPPORTED_LANGUAGES) {
      for (const code of ERROR_CODES) {
        expect(CATALOGS[language], `${language}: ${code}`).toHaveProperty(errorMessageKey(code));
      }
    }
  });
});
