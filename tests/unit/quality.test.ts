import { describe, expect, it } from 'vitest';
import {
  PRESET_QUALITY,
  QUALITY_PRESETS,
  conversionOptions,
  effectiveQuality,
} from '../../src/settings/quality';
import { DEFAULT_SETTINGS, invalidFields, normalizeSettings } from '../../src/settings/schema';

describe('quality presets', () => {
  it('offers six presets plus custom, defaulting to Balanced', () => {
    expect(QUALITY_PRESETS).toEqual([
      'minimum',
      'low',
      'balanced',
      'high',
      'very_high',
      'maximum',
      'custom',
    ]);
    expect(DEFAULT_SETTINGS.qualityPreset).toBe('balanced');
  });

  it('increase monotonically for JPG and WebP', () => {
    const fixed = QUALITY_PRESETS.filter((p) => p !== 'custom') as Array<
      keyof typeof PRESET_QUALITY
    >;
    for (let i = 1; i < fixed.length; i++) {
      expect(PRESET_QUALITY[fixed[i]!].jpeg).toBeGreaterThan(PRESET_QUALITY[fixed[i - 1]!].jpeg);
      expect(PRESET_QUALITY[fixed[i]!].webp).toBeGreaterThan(PRESET_QUALITY[fixed[i - 1]!].webp);
    }
  });

  it('uses independent custom JPG and WebP values only for the custom preset', () => {
    const custom = {
      ...DEFAULT_SETTINGS,
      qualityPreset: 'custom' as const,
      customJpegQuality: 77,
      customWebpQuality: 33,
    };
    expect(effectiveQuality(custom)).toEqual({ jpeg: 77, webp: 33 });
    expect(effectiveQuality({ ...custom, qualityPreset: 'high' })).toEqual(PRESET_QUALITY.high);
  });

  it('maps to encoder options', () => {
    expect(conversionOptions(DEFAULT_SETTINGS)).toEqual({
      jpegQuality: 0.82,
      webpQuality: 0.8,
      pngLevel: 6,
      jpegBackground: '#ffffff',
      svgScale: 1,
      flattenTransparency: false,
    });
    expect(
      conversionOptions({ ...DEFAULT_SETTINGS, preserveTransparency: false }).flattenTransparency,
    ).toBe(true);
    expect(conversionOptions({ ...DEFAULT_SETTINGS, pngCompression: 'smallest' }).pngLevel).toBe(9);
    expect(conversionOptions({ ...DEFAULT_SETTINGS, pngCompression: 'fast' }).pngLevel).toBe(3);
  });
});

describe('settings validation', () => {
  it('rejects invalid values field by field', () => {
    const input = {
      qualityPreset: 'ultra',
      customJpegQuality: 0,
      customWebpQuality: 101,
      pngCompression: 'max',
      jpegBackground: 'red',
      svgScale: 3,
      skipSameFormat: 'yes',
      language: 'es',
    };
    const result = normalizeSettings(input);
    expect(result).toEqual({ ...DEFAULT_SETTINGS, language: 'es' });
    expect(invalidFields(input).sort()).toEqual(
      [
        'customJpegQuality',
        'customWebpQuality',
        'jpegBackground',
        'pngCompression',
        'qualityPreset',
        'skipSameFormat',
        'svgScale',
      ].sort(),
    );
  });

  it('rejects fractional and non-numeric quality', () => {
    expect(normalizeSettings({ customJpegQuality: 50.5 }).customJpegQuality).toBe(82);
    expect(normalizeSettings({ customJpegQuality: '50' }).customJpegQuality).toBe(82);
    expect(normalizeSettings({ customJpegQuality: 1 }).customJpegQuality).toBe(1);
    expect(normalizeSettings({ customWebpQuality: 100 }).customWebpQuality).toBe(100);
  });

  it('accepts valid values and normalizes colour case', () => {
    const result = normalizeSettings({
      qualityPreset: 'custom',
      customJpegQuality: 64,
      pngCompression: 'smallest',
      jpegBackground: '#FFAA00',
      svgScale: 4,
      skipSameFormat: false,
    });
    expect(result).toMatchObject({
      qualityPreset: 'custom',
      customJpegQuality: 64,
      pngCompression: 'smallest',
      jpegBackground: '#ffaa00',
      svgScale: 4,
      skipSameFormat: false,
    });
  });
});
