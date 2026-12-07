/**
 * Encoder quality defaults (decision D-06). Values are the "Balanced" preset, the product
 * default. Presets and user overrides are layered on top in later settings work.
 */
import type { PngCompressionLevel } from '../image/png-encoder';

/** JPEG quality for the Balanced preset (0–1 scale used by canvas encoders). */
export const BALANCED_JPEG_QUALITY = 0.82;
/** WebP quality for the Balanced preset. */
export const BALANCED_WEBP_QUALITY = 0.8;
/** zlib level for the Balanced PNG compression option. */
export const BALANCED_PNG_LEVEL: PngCompressionLevel = 6;
/** Default background behind transparent pixels when saving as JPEG. */
export const DEFAULT_JPEG_BACKGROUND = '#ffffff';
/** Default SVG rasterization scale. */
export const DEFAULT_SVG_SCALE = 1;
