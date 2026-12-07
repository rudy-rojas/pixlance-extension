/**
 * Image format detection.
 *
 * The file signature ("magic bytes") is authoritative because URLs and even Content-Type
 * headers are frequently wrong (CDNs serving WebP from ".jpg" URLs, misconfigured servers).
 * Content-Type is used only when the signature is not recognised, and the URL extension only
 * as a last resort (spec §6.2: never infer the format solely from the URL).
 */
import {
  essenceOf,
  formatFromExtension,
  formatFromMime,
  formatInfo,
  type DetectedFormat,
  type KnownFormat,
} from './formats';

const ascii = (bytes: Uint8Array, start: number, length: number): string =>
  String.fromCharCode(...bytes.subarray(start, start + length));

const startsWith = (bytes: Uint8Array, signature: readonly number[], offset = 0): boolean =>
  bytes.length >= offset + signature.length &&
  signature.every((value, index) => bytes[offset + index] === value);

const AVIF_BRANDS = new Set(['avif', 'avis']);
const HEIC_BRANDS = new Set(['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'mif1', 'msf1']);
const SVG_SNIFF_BYTES = 4096;

/** Reads the ISO-BMFF `ftyp` box brands (major + compatible). */
function ftypBrands(bytes: Uint8Array): string[] {
  if (bytes.length < 16 || ascii(bytes, 4, 4) !== 'ftyp') return [];
  const boxSize = Math.min(
    ((bytes[0]! << 24) | (bytes[1]! << 16) | (bytes[2]! << 8) | bytes[3]!) >>> 0,
    bytes.length,
  );
  const brands = [ascii(bytes, 8, 4)];
  for (let offset = 16; offset + 4 <= boxSize; offset += 4) brands.push(ascii(bytes, offset, 4));
  return brands;
}

function looksLikeSvg(bytes: Uint8Array): boolean {
  const head = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, SVG_SNIFF_BYTES))
    .replace(/^\uFEFF/, '')
    .trimStart();
  if (!head.startsWith('<')) return false;
  // Skip XML declaration, comments and doctype before the root element.
  const withoutProlog = head.replace(
    /^(<\?xml[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>|\s)+/i,
    '',
  );
  return /^<svg[\s>]/i.test(withoutProlog);
}

/** Identifies a format from its leading bytes, or returns undefined. */
export function detectBySignature(bytes: Uint8Array): KnownFormat | undefined {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (bytes.length >= 6 && /^GIF8[79]a$/.test(ascii(bytes, 0, 6))) return 'gif';
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') {
    return 'webp';
  }
  const brands = ftypBrands(bytes);
  if (brands.some((brand) => AVIF_BRANDS.has(brand))) return 'avif';
  if (brands.some((brand) => HEIC_BRANDS.has(brand))) return 'heic';
  if (startsWith(bytes, [0xff, 0x0a])) return 'jxl';
  if (startsWith(bytes, [0x00, 0x00, 0x00, 0x0c, 0x4a, 0x58, 0x4c, 0x20, 0x0d, 0x0a, 0x87, 0x0a])) {
    return 'jxl';
  }
  if (startsWith(bytes, [0x49, 0x49, 0x2a, 0x00]) || startsWith(bytes, [0x4d, 0x4d, 0x00, 0x2a])) {
    return 'tiff';
  }
  if (bytes.length >= 14 && ascii(bytes, 0, 2) === 'BM') return 'bmp';
  // ICO/CUR: reserved 0, type 1 (icon) or 2 (cursor), at least one image.
  if (bytes.length >= 6 && bytes[0] === 0 && bytes[1] === 0 && bytes[3] === 0 && bytes[4]! > 0) {
    if (bytes[2] === 1) return 'ico';
    if (bytes[2] === 2) return 'cur';
  }
  if (looksLikeSvg(bytes)) return 'svg';
  return undefined;
}

export type DetectionSource = 'signature' | 'mime' | 'extension';

export interface Detection {
  format: DetectedFormat;
  source: DetectionSource;
  /** True when the URL extension or Content-Type disagreed with the detected format. */
  mismatch: boolean;
}

export interface DetectionInput {
  bytes: Uint8Array;
  contentType?: string | null;
  url?: string;
}

export function urlExtension(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const { protocol, pathname } = new URL(url);
    if (protocol === 'data:' || protocol === 'blob:') return undefined;
    const last = pathname.split('/').pop() ?? '';
    const dot = last.lastIndexOf('.');
    return dot > 0 ? decodeURIComponent(last.slice(dot + 1)).toLowerCase() : undefined;
  } catch {
    return undefined;
  }
}

/** MIME type of a `data:` URL, e.g. "image/png" for "data:image/png;base64,…". */
export function dataUrlMime(url: string | undefined): string | undefined {
  const match = url?.match(/^data:([^;,]*)/i);
  return match?.[1] ? match[1].toLowerCase() : undefined;
}

const TEXTUAL_TYPES = /^(text\/|application\/(json|xml|xhtml\+xml|javascript))/;

/**
 * Determines the real format of downloaded bytes. Returns undefined when the data cannot be
 * reliably identified as an image.
 */
export function detectFormat({ bytes, contentType, url }: DetectionInput): Detection | undefined {
  const declaredMime = essenceOf(contentType) || dataUrlMime(url) || '';
  const fromMime = formatFromMime(declaredMime);
  const fromExtension = formatFromExtension(urlExtension(url));

  const fromSignature = detectBySignature(bytes);
  if (fromSignature) {
    const mismatch =
      (fromMime !== undefined && fromMime !== fromSignature) ||
      (fromExtension !== undefined && fromExtension !== fromSignature);
    return { format: formatInfo(fromSignature), source: 'signature', mismatch };
  }

  // No recognised signature: an HTML/text body is an error page, never an image.
  if (TEXTUAL_TYPES.test(declaredMime)) return undefined;
  if (bytes.length === 0) return undefined;

  if (fromMime) return { format: formatInfo(fromMime), source: 'mime', mismatch: false };

  if (declaredMime.startsWith('image/')) {
    // An image type Pixlance does not know: keep the server's own type and a safe extension.
    const subtype = declaredMime.slice('image/'.length).replace(/^x-/, '').replace(/\+.*$/, '');
    const extension = subtype.replace(/[^a-z0-9]/g, '').slice(0, 8) || 'img';
    return {
      format: { id: 'other', mime: declaredMime, extension, label: subtype.toUpperCase() },
      source: 'mime',
      mismatch: false,
    };
  }

  // Generic types (application/octet-stream, missing header): fall back to the URL extension.
  if (fromExtension) {
    return { format: formatInfo(fromExtension), source: 'extension', mismatch: false };
  }
  return undefined;
}
