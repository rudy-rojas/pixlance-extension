/**
 * Filename generation (decision D-14). Produces names that are meaningful (derived from the
 * server or URL), safe on Windows, macOS and Linux, and carry the extension of the format
 * that is actually being saved.
 */

/** Windows device names that cannot be used as file names, with or without extension. */
const RESERVED_NAMES = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])$/i;
// Control characters and characters invalid on Windows/macOS/Linux file systems.
// eslint-disable-next-line no-control-regex
const INVALID_CHARS = /[\u0000-\u001f\u007f<>:"/\\|?*\u200b-\u200f\u202a-\u202e]/g;
export const MAX_BASENAME_LENGTH = 120;
export const FALLBACK_BASENAME = 'image';

export interface FilenameOptions {
  /** Appended to the base name, e.g. "-pixlance". Empty for none. */
  suffix?: string;
  /** Transliterate to ASCII (accents removed, other characters replaced). */
  ascii?: boolean;
  now?: Date;
}

/** "Café Ñandú 写真" → "Cafe Nandu __". Keeps names portable across file systems and tools. */
export function toAsciiName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/ß/g, 'ss')
    .replace(/[^\x20-\x7e]/g, '_');
}

/** Parses RFC 6266 Content-Disposition, preferring the UTF-8 `filename*` form. */
export function filenameFromContentDisposition(
  header: string | null | undefined,
): string | undefined {
  if (!header) return undefined;
  const extended = header.match(/filename\*\s*=\s*([^']*)'[^']*'([^;]+)/i);
  if (extended?.[2]) {
    try {
      return decodeURIComponent(extended[2].trim().replace(/^"|"$/g, ''));
    } catch {
      /* fall through to the plain form */
    }
  }
  const plain = header.match(/filename\s*=\s*("([^"]*)"|[^;]+)/i);
  const value = plain?.[2] ?? plain?.[1];
  return value?.trim() || undefined;
}

/** Last path segment of an http(s) URL, decoded; undefined for data:/blob: or empty paths. */
export function filenameFromUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return undefined;
    const segment = parsed.pathname.split('/').filter(Boolean).pop();
    if (!segment) return undefined;
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  } catch {
    return undefined;
  }
}

/** Removes a trailing extension ("photo.final.jpg" → "photo.final"). */
export function stripExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

export function sanitizeBaseName(name: string): string {
  let result = name.normalize('NFC').replace(INVALID_CHARS, '_').replace(/\s+/g, ' ').trim();
  // Leading dots create hidden files; trailing dots/spaces are stripped by Windows.
  result = result.replace(/^[.\s]+/, '').replace(/[.\s]+$/, '');
  if (result.length > MAX_BASENAME_LENGTH) {
    result = Array.from(result).slice(0, MAX_BASENAME_LENGTH).join('').trim();
  }
  if (RESERVED_NAMES.test(result)) result = `_${result}`;
  return result;
}

function timestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-` +
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

export interface FilenameSource {
  contentDisposition?: string | null;
  /** Final URL after redirects, if known. */
  finalUrl?: string;
  /** URL the user right-clicked. */
  srcUrl: string;
}

/** Chooses the most meaningful base name available, without extension and sanitized. */
export function baseNameFor(source: FilenameSource, now = new Date()): string {
  const candidates = [
    filenameFromContentDisposition(source.contentDisposition),
    filenameFromUrl(source.srcUrl),
    filenameFromUrl(source.finalUrl),
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const base = sanitizeBaseName(stripExtension(candidate));
    if (base) return base;
  }
  return `${FALLBACK_BASENAME}-${timestamp(now)}`;
}

export function buildFilename(
  source: FilenameSource,
  extension: string,
  options: FilenameOptions = {},
): string {
  const suffix = sanitizeBaseName(options.suffix ?? '');
  const safeExtension = extension.toLowerCase().replace(/[^a-z0-9]/g, '') || 'img';
  let base = baseNameFor(source, options.now);
  if (options.ascii) {
    const ascii = sanitizeBaseName(toAsciiName(base));
    // A name made only of replacement characters ("__") is meaningless: use the fallback.
    base = /[a-z0-9]/i.test(ascii)
      ? ascii
      : `${FALLBACK_BASENAME}-${timestamp(options.now ?? new Date())}`;
  }
  const finalSuffix = options.ascii ? sanitizeBaseName(toAsciiName(suffix)) : suffix;
  return `${base}${finalSuffix}.${safeExtension}`;
}

/** JPEG extensions some systems map `image/jpeg` to (Windows often registers ".jfif"). */
const ALTERNATE_JPEG_EXTENSION = /\.(jfif|jpe|pjpeg|pjp)$/i;

/**
 * Name a browser chose by itself (no name from Pixlance) normalized to the conventional
 * ".jpg" for JPEG data; undefined when no change is needed. Other formats are left alone.
 */
export function conventionalJpegName(
  filename: string,
  mime: string | undefined,
): string | undefined {
  if (!/^image\/p?jpe?g$/i.test(mime ?? '') || !ALTERNATE_JPEG_EXTENSION.test(filename)) {
    return undefined;
  }
  return filename.replace(ALTERNATE_JPEG_EXTENSION, '.jpg');
}
