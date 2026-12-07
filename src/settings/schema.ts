/**
 * Settings schema, defaults and validation. Every value read from storage passes through
 * `normalizeSettings`, so corrupted or outdated data can never reach feature code: invalid
 * fields are rejected individually and fall back to their defaults.
 */
import { isLanguage, type LanguagePreference } from '../localization/i18n';
import {
  DEFAULT_JPEG_BACKGROUND,
  DEFAULT_PNG_COMPRESSION,
  DEFAULT_QUALITY_PRESET,
  DEFAULT_SVG_SCALE,
  PNG_COMPRESSION_OPTIONS,
  PRESET_QUALITY,
  QUALITY_PRESETS,
  SVG_SCALES,
  isHexColor,
  isValidQuality,
  type QualitySettings,
} from './quality';

export const SETTINGS_STORAGE_KEY = 'pixlance.settings';
export const SETTINGS_VERSION = 1;

export interface Settings extends QualitySettings {
  version: number;
  language: LanguagePreference;
  /** Save the original file instead of re-encoding when the format already matches (D-07). */
  skipSameFormat: boolean;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  version: SETTINGS_VERSION,
  language: 'auto',
  qualityPreset: DEFAULT_QUALITY_PRESET,
  customJpegQuality: PRESET_QUALITY.balanced.jpeg,
  customWebpQuality: PRESET_QUALITY.balanced.webp,
  pngCompression: DEFAULT_PNG_COMPRESSION,
  jpegBackground: DEFAULT_JPEG_BACKGROUND,
  svgScale: DEFAULT_SVG_SCALE,
  skipSameFormat: true,
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function oneOf<T>(allowed: readonly T[], value: unknown, fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function pick<T>(value: unknown, valid: (v: unknown) => boolean, fallback: T): T {
  return valid(value) ? (value as T) : fallback;
}

const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';

export function normalizeSettings(raw: unknown): Settings {
  const input = isRecord(raw) ? raw : {};
  const d = DEFAULT_SETTINGS;
  return {
    version: SETTINGS_VERSION,
    language: pick(input.language, (v) => v === 'auto' || isLanguage(v), d.language),
    qualityPreset: oneOf(QUALITY_PRESETS, input.qualityPreset, d.qualityPreset),
    customJpegQuality: pick(input.customJpegQuality, isValidQuality, d.customJpegQuality),
    customWebpQuality: pick(input.customWebpQuality, isValidQuality, d.customWebpQuality),
    pngCompression: oneOf(PNG_COMPRESSION_OPTIONS, input.pngCompression, d.pngCompression),
    jpegBackground: pick(input.jpegBackground, isHexColor, d.jpegBackground).toLowerCase(),
    svgScale: oneOf(SVG_SCALES, input.svgScale, d.svgScale),
    skipSameFormat: pick(input.skipSameFormat, isBoolean, d.skipSameFormat),
  };
}

/** Returns the names of fields whose stored values were invalid and replaced by defaults. */
export function invalidFields(raw: unknown): string[] {
  if (!isRecord(raw)) return [];
  const normalized = normalizeSettings(raw) as unknown as Record<string, unknown>;
  return Object.keys(raw).filter(
    (key) => key in normalized && key !== 'version' && normalized[key] !== raw[key],
  );
}
