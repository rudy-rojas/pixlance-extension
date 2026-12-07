/** Resource limits (decision D-16). Centralized so behavior is predictable and documented. */

/** Largest source file Pixlance will read into memory. */
export const MAX_SOURCE_BYTES = 100 * 1024 * 1024;

/** Largest bitmap (width × height) Pixlance will decode for conversion. */
export const MAX_CANVAS_PIXELS = 100_000_000;

/** Largest width or height accepted by canvas implementations in all target browsers. */
export const MAX_CANVAS_DIMENSION = 16_384;

/** Object URLs for downloads are revoked after completion, or after this delay at the latest. */
export const OBJECT_URL_TTL_MS = 10 * 60 * 1000;

/** Offscreen document is closed after this much idle time (Chromium). */
export const OFFSCREEN_IDLE_MS = 30 * 1000;

/** Network timeout for fetching a source image. */
export const FETCH_TIMEOUT_MS = 60 * 1000;
