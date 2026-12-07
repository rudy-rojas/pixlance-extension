/**
 * Typed errors. `code` maps to a localized user message (`error_<code>` catalog keys), while
 * `message` stays an English developer description.
 */
export const ERROR_CODES = [
  'unsupported_source',
  'invalid_url',
  'fetch_failed',
  'http_error',
  'access_denied',
  'not_an_image',
  'unknown_format',
  'too_large',
  'decode_failed',
  'encode_failed',
  'download_failed',
  'permission_required',
  'internal',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export class PixlanceError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'PixlanceError';
    this.code = code;
  }
}

export function toPixlanceError(error: unknown): PixlanceError {
  if (error instanceof PixlanceError) return error;
  const message = error instanceof Error ? error.message : String(error);
  return new PixlanceError('internal', message, { cause: error });
}
