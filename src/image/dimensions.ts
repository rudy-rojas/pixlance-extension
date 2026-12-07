/**
 * Image dimensions read from file headers, without decoding pixels. Works even for formats the
 * browser cannot decode (e.g. TIFF) and avoids loading huge images just to report their size.
 * Returns undefined whenever the header is missing or malformed — callers report "unknown".
 */
import type { KnownFormat } from './formats';

export interface Dimensions {
  width: number;
  height: number;
}

const u16be = (b: Uint8Array, o: number) => (b[o]! << 8) | b[o + 1]!;
const u16le = (b: Uint8Array, o: number) => b[o]! | (b[o + 1]! << 8);
const u24le = (b: Uint8Array, o: number) => b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16);
const u32be = (b: Uint8Array, o: number) =>
  ((b[o]! << 24) | (b[o + 1]! << 16) | (b[o + 2]! << 8) | b[o + 3]!) >>> 0;
const u32le = (b: Uint8Array, o: number) =>
  (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24)) >>> 0;
const i32le = (b: Uint8Array, o: number) => u32le(b, o) | 0;
const ascii = (b: Uint8Array, o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));

const valid = (width: number, height: number): Dimensions | undefined =>
  width > 0 && height > 0 ? { width, height } : undefined;

function png(b: Uint8Array): Dimensions | undefined {
  if (b.length < 24 || ascii(b, 12, 4) !== 'IHDR') return undefined;
  return valid(u32be(b, 16), u32be(b, 20));
}

function gif(b: Uint8Array): Dimensions | undefined {
  return b.length >= 10 ? valid(u16le(b, 6), u16le(b, 8)) : undefined;
}

/** Scans JPEG markers for a Start-Of-Frame segment. */
function jpeg(b: Uint8Array): Dimensions | undefined {
  let offset = 2;
  while (offset + 9 < b.length) {
    if (b[offset] !== 0xff) return undefined;
    const marker = b[offset + 1]!;
    if (marker === 0xff) {
      offset++; // fill byte
      continue;
    }
    const isSof =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) return valid(u16be(b, offset + 7), u16be(b, offset + 5));
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    offset += 2 + u16be(b, offset + 2);
  }
  return undefined;
}

function webp(b: Uint8Array): Dimensions | undefined {
  if (b.length < 30) return undefined;
  const chunk = ascii(b, 12, 4);
  if (chunk === 'VP8X') return valid(u24le(b, 24) + 1, u24le(b, 27) + 1);
  if (chunk === 'VP8 ') return valid(u16le(b, 26) & 0x3fff, u16le(b, 28) & 0x3fff);
  if (chunk === 'VP8L' && b[20] === 0x2f) {
    const bits = u32le(b, 21);
    return valid((bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1);
  }
  return undefined;
}

function bmp(b: Uint8Array): Dimensions | undefined {
  if (b.length < 26) return undefined;
  const headerSize = u32le(b, 14);
  if (headerSize === 12) return valid(u16le(b, 18), u16le(b, 20)); // OS/2 BITMAPCOREHEADER
  return valid(Math.abs(i32le(b, 18)), Math.abs(i32le(b, 22))); // negative height = top-down
}

/** ICO/CUR: largest entry; a stored 0 means 256. */
function ico(b: Uint8Array): Dimensions | undefined {
  const count = b.length >= 6 ? u16le(b, 4) : 0;
  let best: Dimensions | undefined;
  for (let i = 0; i < count && 6 + i * 16 + 2 <= b.length; i++) {
    const width = b[6 + i * 16] || 256;
    const height = b[7 + i * 16] || 256;
    if (!best || width * height > best.width * best.height) best = { width, height };
  }
  return best;
}

/** TIFF: first IFD's ImageWidth (256) and ImageLength (257) tags. */
function tiff(b: Uint8Array): Dimensions | undefined {
  if (b.length < 8) return undefined;
  const le = b[0] === 0x49;
  const r16 = (o: number) => (le ? u16le(b, o) : u16be(b, o));
  const r32 = (o: number) => (le ? u32le(b, o) : u32be(b, o));
  const ifd = r32(4);
  if (ifd + 2 > b.length) return undefined;
  let width = 0;
  let height = 0;
  const entries = r16(ifd);
  for (let i = 0; i < entries; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > b.length) break;
    const tag = r16(entry);
    const type = r16(entry + 2);
    const value = type === 3 ? r16(entry + 8) : r32(entry + 8);
    if (tag === 256) width = value;
    if (tag === 257) height = value;
  }
  return valid(width, height);
}

const READERS: Partial<Record<KnownFormat, (b: Uint8Array) => Dimensions | undefined>> = {
  png,
  gif,
  jpeg,
  webp,
  bmp,
  ico,
  cur: ico,
  tiff,
};

export function readDimensions(
  bytes: Uint8Array,
  format: KnownFormat | 'other',
): Dimensions | undefined {
  if (format === 'other') return undefined;
  try {
    return READERS[format]?.(bytes);
  } catch {
    return undefined;
  }
}
