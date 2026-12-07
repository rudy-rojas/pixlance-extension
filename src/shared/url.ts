/** URL validation for image sources supplied by the browser. */
import { PixlanceError } from './errors';

export const SUPPORTED_SOURCE_SCHEMES = ['http:', 'https:', 'data:', 'blob:'] as const;
export type SourceScheme = (typeof SUPPORTED_SOURCE_SCHEMES)[number];

export function parseSourceUrl(raw: string | undefined): URL {
  if (!raw) throw new PixlanceError('unsupported_source', 'The clicked element has no image URL.');
  let url: URL;
  try {
    url = new URL(raw);
  } catch (cause) {
    throw new PixlanceError('invalid_url', `Malformed image URL: ${raw.slice(0, 200)}`, { cause });
  }
  if (!(SUPPORTED_SOURCE_SCHEMES as readonly string[]).includes(url.protocol)) {
    throw new PixlanceError('unsupported_source', `Unsupported URL scheme: ${url.protocol}`);
  }
  return url;
}

export function sourceScheme(url: URL): SourceScheme {
  return url.protocol as SourceScheme;
}
