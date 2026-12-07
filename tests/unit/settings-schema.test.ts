import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, normalizeSettings } from '../../src/settings/schema';

describe('settings normalization', () => {
  it('returns defaults for missing or corrupted data', () => {
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings('garbage')).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({ language: 'klingon' })).toEqual(DEFAULT_SETTINGS);
  });
  it('keeps valid values', () => {
    expect(normalizeSettings({ language: 'es' }).language).toBe('es');
  });
});
