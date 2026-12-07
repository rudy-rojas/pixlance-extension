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

/** Optional "Quick download" menu entry (decision D-25); "off" keeps the five-item menu. */
export const QUICK_DOWNLOAD_OPTIONS = ['off', 'original', 'jpg', 'png', 'webp'] as const;
export type QuickDownload = (typeof QUICK_DOWNLOAD_OPTIONS)[number];

export const FILENAME_STYLES = ['original', 'suffix'] as const;
export type FilenameStyle = (typeof FILENAME_STYLES)[number];

export const NOTIFICATION_MODES = ['off', 'errors', 'all'] as const;
export type NotificationMode = (typeof NOTIFICATION_MODES)[number];

export const CONFLICT_ACTIONS = ['uniquify', 'overwrite'] as const;
export type ConflictAction = (typeof CONFLICT_ACTIONS)[number];

export const MAX_SUFFIX_LENGTH = 30;
/** Letters, digits, space, dot, dash, underscore and parentheses (any script). */
const SUFFIX_PATTERN = /^[\p{L}\p{N} ._()-]*$/u;

export interface Settings extends QualitySettings {
  version: number;
  // General
  quickDownload: QuickDownload;
  /** "Prefer original format": keep the original when it already has the target format. */
  skipSameFormat: boolean;
  /** Ask where to save each file (browser "Save as" dialog). */
  saveAs: boolean;
  filenameStyle: FilenameStyle;
  filenameSuffix: string;
  notifications: NotificationMode;
  // Format conversion
  /** Keep alpha in PNG/WebP outputs; when false every format is flattened. */
  preserveTransparency: boolean;
  // Language
  language: LanguagePreference;
  // Advanced
  conflictAction: ConflictAction;
  /** Replace accented and non-Latin characters in filenames with ASCII. */
  asciiFilenames: boolean;
  /** Let the browser download the URL itself when Pixlance cannot read an original. */
  browserFallback: boolean;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  version: SETTINGS_VERSION,
  quickDownload: 'off',
  skipSameFormat: true,
  saveAs: false,
  filenameStyle: 'original',
  filenameSuffix: '-pixlance',
  notifications: 'errors',
  qualityPreset: DEFAULT_QUALITY_PRESET,
  customJpegQuality: PRESET_QUALITY.balanced.jpeg,
  customWebpQuality: PRESET_QUALITY.balanced.webp,
  pngCompression: DEFAULT_PNG_COMPRESSION,
  jpegBackground: DEFAULT_JPEG_BACKGROUND,
  svgScale: DEFAULT_SVG_SCALE,
  preserveTransparency: true,
  language: 'auto',
  conflictAction: 'uniquify',
  asciiFilenames: false,
  browserFallback: true,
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

export function isValidSuffix(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= MAX_SUFFIX_LENGTH &&
    SUFFIX_PATTERN.test(value) &&
    !/^\.|\.$/.test(value)
  );
}

export function normalizeSettings(raw: unknown): Settings {
  const input = isRecord(raw) ? raw : {};
  const d = DEFAULT_SETTINGS;
  return {
    version: SETTINGS_VERSION,
    quickDownload: oneOf(QUICK_DOWNLOAD_OPTIONS, input.quickDownload, d.quickDownload),
    skipSameFormat: pick(input.skipSameFormat, isBoolean, d.skipSameFormat),
    saveAs: pick(input.saveAs, isBoolean, d.saveAs),
    filenameStyle: oneOf(FILENAME_STYLES, input.filenameStyle, d.filenameStyle),
    filenameSuffix: pick(input.filenameSuffix, isValidSuffix, d.filenameSuffix),
    notifications: oneOf(NOTIFICATION_MODES, input.notifications, d.notifications),
    qualityPreset: oneOf(QUALITY_PRESETS, input.qualityPreset, d.qualityPreset),
    customJpegQuality: pick(input.customJpegQuality, isValidQuality, d.customJpegQuality),
    customWebpQuality: pick(input.customWebpQuality, isValidQuality, d.customWebpQuality),
    pngCompression: oneOf(PNG_COMPRESSION_OPTIONS, input.pngCompression, d.pngCompression),
    jpegBackground: pick(input.jpegBackground, isHexColor, d.jpegBackground).toLowerCase(),
    svgScale: oneOf(SVG_SCALES, input.svgScale, d.svgScale),
    preserveTransparency: pick(input.preserveTransparency, isBoolean, d.preserveTransparency),
    language: pick(input.language, (v) => v === 'auto' || isLanguage(v), d.language),
    conflictAction: oneOf(CONFLICT_ACTIONS, input.conflictAction, d.conflictAction),
    asciiFilenames: pick(input.asciiFilenames, isBoolean, d.asciiFilenames),
    browserFallback: pick(input.browserFallback, isBoolean, d.browserFallback),
  };
}

/** Returns the names of stored fields whose values are invalid and were replaced. */
export function invalidFields(raw: unknown): string[] {
  if (!isRecord(raw)) return [];
  const normalized = normalizeSettings(raw) as unknown as Record<string, unknown>;
  return Object.keys(raw).filter((key) => {
    if (!(key in normalized) || key === 'version') return false;
    const stored = raw[key];
    const kept = normalized[key];
    return typeof stored === 'string' && typeof kept === 'string'
      ? stored.toLowerCase() !== kept.toLowerCase()
      : stored !== kept;
  });
}

/** Suffix appended to file names according to the filename preferences. */
export function filenameSuffixFor(settings: Settings): string {
  return settings.filenameStyle === 'suffix' ? settings.filenameSuffix : '';
}
