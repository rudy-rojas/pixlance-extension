/**
 * Lossless PNG encoder with selectable compression level (decision D-05).
 *
 * The native `canvas.toBlob('image/png')` ignores any compression setting, so the PNG
 * "compression level" preference would be cosmetic without this encoder. Pixels are written
 * exactly as provided (8-bit RGBA, or RGB when every pixel is opaque); compression level only
 * changes file size and encoding time, never image data.
 */
import { zlibSync } from 'fflate';

export type PngCompressionLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

const SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const COLOR_TYPE_RGB = 2;
const COLOR_TYPE_RGBA = 6;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array, start: number, end: number): number {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ data[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out, 4, 8 + data.length));
  return out;
}

export function isFullyOpaque(rgba: Uint8Array | Uint8ClampedArray): boolean {
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] !== 255) return false;
  return true;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/**
 * Applies the PNG filter that minimises the sum of absolute differences for each row (the
 * standard libpng heuristic), which usually gives the best compression.
 */
function filterRows(raw: Uint8Array, width: number, height: number, bpp: number): Uint8Array {
  const stride = width * bpp;
  const out = new Uint8Array(height * (stride + 1));
  const candidate = new Uint8Array(stride);
  const best = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const row = y * stride;
    const prev = row - stride;
    let bestFilter = 0;
    let bestScore = Infinity;
    for (let filter = 0; filter <= 4; filter++) {
      let score = 0;
      for (let x = 0; x < stride; x++) {
        const cur = raw[row + x]!;
        const left = x >= bpp ? raw[row + x - bpp]! : 0;
        const up = y > 0 ? raw[prev + x]! : 0;
        const upLeft = y > 0 && x >= bpp ? raw[prev + x - bpp]! : 0;
        let value: number;
        switch (filter) {
          case 0:
            value = cur;
            break;
          case 1:
            value = cur - left;
            break;
          case 2:
            value = cur - up;
            break;
          case 3:
            value = cur - ((left + up) >> 1);
            break;
          default:
            value = cur - paeth(left, up, upLeft);
        }
        value &= 0xff;
        candidate[x] = value;
        score += value < 128 ? value : 256 - value;
        if (score >= bestScore) break;
      }
      if (score < bestScore) {
        bestScore = score;
        bestFilter = filter;
        best.set(candidate);
      }
    }
    const outRow = y * (stride + 1);
    out[outRow] = bestFilter;
    out.set(best, outRow + 1);
  }
  return out;
}

export interface PngEncodeOptions {
  level: PngCompressionLevel;
  /** Drop the alpha channel when every pixel is opaque (smaller, identical image). */
  dropOpaqueAlpha?: boolean;
}

export function encodePng(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  options: PngEncodeOptions,
): Uint8Array {
  if (rgba.length !== width * height * 4) {
    throw new Error(`Expected ${width * height * 4} RGBA bytes, got ${rgba.length}.`);
  }
  const opaque = (options.dropOpaqueAlpha ?? true) && isFullyOpaque(rgba);
  const bpp = opaque ? 3 : 4;
  let raw: Uint8Array;
  if (opaque) {
    raw = new Uint8Array(width * height * 3);
    for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
      raw[j] = rgba[i]!;
      raw[j + 1] = rgba[i + 1]!;
      raw[j + 2] = rgba[i + 2]!;
    }
  } else {
    raw =
      rgba instanceof Uint8Array ? rgba : new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.length);
  }
  // Level 0 stores data uncompressed; filtering would only cost time.
  const filtered =
    options.level === 0
      ? addNoneFilter(raw, width * bpp, height)
      : filterRows(raw, width, height, bpp);
  const idat = zlibSync(filtered, { level: options.level });

  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header[8] = 8; // bit depth
  header[9] = opaque ? COLOR_TYPE_RGB : COLOR_TYPE_RGBA;
  // compression, filter and interlace methods are 0

  const parts = [
    SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', idat),
    chunk('IEND', new Uint8Array()),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function addNoneFilter(raw: Uint8Array, stride: number, height: number): Uint8Array {
  const out = new Uint8Array(height * (stride + 1));
  for (let y = 0; y < height; y++)
    out.set(raw.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  return out;
}
