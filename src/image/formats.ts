/** Image format catalogue: canonical MIME type and file extension per format. */

export const IMAGE_FORMATS = {
  jpeg: { mime: 'image/jpeg', extension: 'jpg', label: 'JPEG' },
  png: { mime: 'image/png', extension: 'png', label: 'PNG' },
  gif: { mime: 'image/gif', extension: 'gif', label: 'GIF' },
  webp: { mime: 'image/webp', extension: 'webp', label: 'WebP' },
  avif: { mime: 'image/avif', extension: 'avif', label: 'AVIF' },
  heic: { mime: 'image/heic', extension: 'heic', label: 'HEIC/HEIF' },
  bmp: { mime: 'image/bmp', extension: 'bmp', label: 'BMP' },
  ico: { mime: 'image/x-icon', extension: 'ico', label: 'ICO' },
  cur: { mime: 'image/x-icon', extension: 'cur', label: 'CUR' },
  tiff: { mime: 'image/tiff', extension: 'tiff', label: 'TIFF' },
  jxl: { mime: 'image/jxl', extension: 'jxl', label: 'JPEG XL' },
  svg: { mime: 'image/svg+xml', extension: 'svg', label: 'SVG' },
} as const;

export type KnownFormat = keyof typeof IMAGE_FORMATS;

/** A format Pixlance could not name but that the server labelled as an image. */
export interface OtherFormat {
  id: 'other';
  mime: string;
  extension: string;
  label: string;
}

export interface FormatInfo {
  id: KnownFormat;
  mime: string;
  extension: string;
  label: string;
}

export type DetectedFormat = FormatInfo | OtherFormat;

export function formatInfo(id: KnownFormat): FormatInfo {
  return { id, ...IMAGE_FORMATS[id] };
}

/** Aliases seen in the wild, including legacy and non-standard MIME types. */
const MIME_ALIASES: Record<string, KnownFormat> = {
  'image/jpeg': 'jpeg',
  'image/jpg': 'jpeg',
  'image/pjpeg': 'jpeg',
  'image/png': 'png',
  'image/apng': 'png',
  'image/x-png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/heic': 'heic',
  'image/heif': 'heic',
  'image/bmp': 'bmp',
  'image/x-bmp': 'bmp',
  'image/x-ms-bmp': 'bmp',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'image/tiff': 'tiff',
  'image/jxl': 'jxl',
  'image/svg+xml': 'svg',
};

const EXTENSION_ALIASES: Record<string, KnownFormat> = {
  jpg: 'jpeg',
  jpeg: 'jpeg',
  jpe: 'jpeg',
  jfif: 'jpeg',
  png: 'png',
  apng: 'png',
  gif: 'gif',
  webp: 'webp',
  avif: 'avif',
  heic: 'heic',
  heif: 'heic',
  bmp: 'bmp',
  ico: 'ico',
  cur: 'cur',
  tif: 'tiff',
  tiff: 'tiff',
  jxl: 'jxl',
  svg: 'svg',
};

/** Strips parameters (`; charset=…`) and lowercases a Content-Type value. */
export function essenceOf(contentType: string | null | undefined): string {
  return (contentType ?? '').split(';')[0]!.trim().toLowerCase();
}

export function formatFromMime(contentType: string | null | undefined): KnownFormat | undefined {
  return MIME_ALIASES[essenceOf(contentType)];
}

export function formatFromExtension(extension: string | undefined): KnownFormat | undefined {
  return extension ? EXTENSION_ALIASES[extension.toLowerCase()] : undefined;
}
