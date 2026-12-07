/**
 * Quality management (spec §6.4, decision D-06).
 *
 * Presets map to encoder quality for the lossy formats (JPEG, WebP). PNG is always lossless:
 * its separate compression option only trades encoding time for file size. Quality settings
 * apply to conversions only — original downloads are never re-encoded.
 */
import type { PngCompressionLevel } from '../image/png-encoder';
import type { ConversionOptions } from '../image/convert';

export const QUALITY_PRESETS = [
  'minimum',
  'low',
  'balanced',
  'high',
  'very_high',
  'maximum',
  'custom',
] as const;
export type QualityPreset = (typeof QUALITY_PRESETS)[number];
export type FixedQualityPreset = Exclude<QualityPreset, 'custom'>;

/** Quality per preset on the 1–100 scale shown to users. */
export const PRESET_QUALITY: Record<FixedQualityPreset, { jpeg: number; webp: number }> = {
  minimum: { jpeg: 40, webp: 40 },
  low: { jpeg: 60, webp: 60 },
  balanced: { jpeg: 82, webp: 80 },
  high: { jpeg: 90, webp: 88 },
  very_high: { jpeg: 95, webp: 94 },
  maximum: { jpeg: 100, webp: 100 },
};

export const DEFAULT_QUALITY_PRESET: QualityPreset = 'balanced';
export const MIN_QUALITY = 1;
export const MAX_QUALITY = 100;

export const PNG_COMPRESSION_OPTIONS = ['fast', 'balanced', 'smallest'] as const;
export type PngCompression = (typeof PNG_COMPRESSION_OPTIONS)[number];

/** zlib levels: 3 is quick with decent ratio, 6 is zlib's default, 9 is the smallest. */
export const PNG_LEVELS: Record<PngCompression, PngCompressionLevel> = {
  fast: 3,
  balanced: 6,
  smallest: 9,
};
export const DEFAULT_PNG_COMPRESSION: PngCompression = 'balanced';

/** Default background behind transparent pixels when saving as JPEG. */
export const DEFAULT_JPEG_BACKGROUND = '#ffffff';

export const SVG_SCALES = [1, 2, 4] as const;
export type SvgScale = (typeof SVG_SCALES)[number];
export const DEFAULT_SVG_SCALE: SvgScale = 1;

export interface QualitySettings {
  preserveTransparency: boolean;
  qualityPreset: QualityPreset;
  /** Used when the preset is "custom" (1–100). */
  customJpegQuality: number;
  /** Used when the preset is "custom" (1–100). */
  customWebpQuality: number;
  pngCompression: PngCompression;
  jpegBackground: string;
  svgScale: SvgScale;
}

/** Effective 1–100 quality values for the current settings. */
export function effectiveQuality(settings: QualitySettings): { jpeg: number; webp: number } {
  return settings.qualityPreset === 'custom'
    ? { jpeg: settings.customJpegQuality, webp: settings.customWebpQuality }
    : PRESET_QUALITY[settings.qualityPreset];
}

/** Translates user settings into encoder options (0–1 quality scale for canvas encoders). */
export function conversionOptions(settings: QualitySettings): ConversionOptions {
  const quality = effectiveQuality(settings);
  return {
    jpegQuality: quality.jpeg / MAX_QUALITY,
    webpQuality: quality.webp / MAX_QUALITY,
    pngLevel: PNG_LEVELS[settings.pngCompression],
    jpegBackground: settings.jpegBackground,
    svgScale: settings.svgScale,
    flattenTransparency: !settings.preserveTransparency,
  };
}

export function isValidQuality(value: unknown): value is number {
  return (
    Number.isInteger(value) && (value as number) >= MIN_QUALITY && (value as number) <= MAX_QUALITY
  );
}

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}
