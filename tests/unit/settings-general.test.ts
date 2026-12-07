import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  filenameSuffixFor,
  isValidSuffix,
  normalizeSettings,
} from '../../src/settings/schema';
import { buildFilename, toAsciiName } from '../../src/downloads/filename';

describe('general and advanced settings', () => {
  it('has safe defaults', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({
      quickDownload: 'off',
      skipSameFormat: true,
      saveAs: false,
      filenameStyle: 'original',
      notifications: 'errors',
      preserveTransparency: true,
      language: 'auto',
      conflictAction: 'uniquify',
      asciiFilenames: false,
      browserFallback: true,
    });
  });

  it('validates enums and booleans', () => {
    const result = normalizeSettings({
      quickDownload: 'gif',
      notifications: 'loud',
      conflictAction: 'prompt',
      saveAs: 1,
      filenameStyle: 'random',
    });
    expect(result.quickDownload).toBe('off');
    expect(result.notifications).toBe('errors');
    expect(result.conflictAction).toBe('uniquify');
    expect(result.saveAs).toBe(false);
    expect(result.filenameStyle).toBe('original');
    expect(normalizeSettings({ quickDownload: 'webp' }).quickDownload).toBe('webp');
  });

  it('validates the filename suffix', () => {
    expect(isValidSuffix('-pixlance')).toBe(true);
    expect(isValidSuffix(' (copia)')).toBe(true);
    expect(isValidSuffix('_edición')).toBe(true);
    expect(isValidSuffix('a/b')).toBe(false);
    expect(isValidSuffix('x'.repeat(31))).toBe(false);
    expect(isValidSuffix('.hidden')).toBe(false);
    expect(isValidSuffix('<script>')).toBe(false);
    expect(normalizeSettings({ filenameSuffix: 'a:b' }).filenameSuffix).toBe('-pixlance');
  });

  it('applies the suffix only when the style asks for it', () => {
    expect(filenameSuffixFor({ ...DEFAULT_SETTINGS })).toBe('');
    expect(filenameSuffixFor({ ...DEFAULT_SETTINGS, filenameStyle: 'suffix' })).toBe('-pixlance');
  });
});

describe('ASCII file names', () => {
  it('transliterates accents and replaces other characters', () => {
    expect(toAsciiName('Café Ñandú straße')).toBe('Cafe Nandu strasse');
    expect(toAsciiName('写真')).toBe('__');
  });
  it('is applied by buildFilename when requested', () => {
    const source = { srcUrl: 'https://x.test/Pingüino%20feliz.png' };
    expect(buildFilename(source, 'jpg')).toBe('Pingüino feliz.jpg');
    expect(buildFilename(source, 'jpg', { ascii: true })).toBe('Pinguino feliz.jpg');
    expect(buildFilename({ srcUrl: 'https://x.test/日本.png' }, 'png', { ascii: true })).toMatch(
      /^image-\d{8}-\d{6}\.png$/,
    );
    expect(buildFilename(source, 'jpg', { ascii: true, suffix: '-edición' })).toBe(
      'Pinguino feliz-edicion.jpg',
    );
  });
});
