/**
 * Animation detection from file structure (no decoding). Used to enforce decision D-03:
 * animated images are only ever saved in their original format.
 *
 * Frames are counted rather than trusting flags alone, so a GIF or WebP that merely declares
 * animation support but has a single frame is treated as a still image.
 */
import type { KnownFormat } from './formats';

const ascii = (bytes: Uint8Array, start: number, length: number): string =>
  String.fromCharCode(...bytes.subarray(start, start + length));

const u32be = (b: Uint8Array, o: number): number =>
  ((b[o]! << 24) | (b[o + 1]! << 16) | (b[o + 2]! << 8) | b[o + 3]!) >>> 0;

const u32le = (b: Uint8Array, o: number): number =>
  (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24)) >>> 0;

/** Counts image descriptors in a GIF, stopping as soon as a second frame is found. */
export function gifFrameCount(bytes: Uint8Array, stopAt = Infinity): number {
  if (bytes.length < 13) return 0;
  let offset = 13;
  const packed = bytes[10]!;
  if (packed & 0x80) offset += 3 * (1 << ((packed & 0x07) + 1)); // global color table
  let frames = 0;
  const skipSubBlocks = () => {
    while (offset < bytes.length) {
      const size = bytes[offset++]!;
      if (size === 0) return;
      offset += size;
    }
  };
  while (offset < bytes.length) {
    const block = bytes[offset++];
    if (block === 0x3b) break; // trailer
    if (block === 0x21) {
      offset++; // extension label
      skipSubBlocks();
    } else if (block === 0x2c) {
      frames++;
      if (frames >= stopAt) return frames;
      if (offset + 9 > bytes.length) break;
      const localPacked = bytes[offset + 8]!;
      offset += 9;
      if (localPacked & 0x80) offset += 3 * (1 << ((localPacked & 0x07) + 1));
      offset++; // LZW minimum code size
      skipSubBlocks();
    } else {
      break; // corrupt stream
    }
  }
  return frames;
}

/** APNG: an `acTL` chunk before the first `IDAT` declares the number of frames. */
export function pngFrameCount(bytes: Uint8Array): number {
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const length = u32be(bytes, offset);
    const type = ascii(bytes, offset + 4, 4);
    if (type === 'acTL' && offset + 12 <= bytes.length) return u32be(bytes, offset + 8);
    if (type === 'IDAT' || type === 'IEND') return 1;
    offset += 12 + length;
  }
  return 1;
}

/** Animated WebP stores one `ANMF` chunk per frame inside the RIFF container. */
export function webpFrameCount(bytes: Uint8Array): number {
  let offset = 12;
  let frames = 0;
  while (offset + 8 <= bytes.length) {
    const type = ascii(bytes, offset, 4);
    const size = u32le(bytes, offset + 4);
    if (type === 'ANMF') frames++;
    offset += 8 + size + (size & 1);
  }
  return frames === 0 ? 1 : frames;
}

/** AVIF image sequences use the `avis` brand. */
export function isAvifSequence(bytes: Uint8Array): boolean {
  if (bytes.length < 16 || ascii(bytes, 4, 4) !== 'ftyp') return false;
  const boxSize = Math.min(u32be(bytes, 0), bytes.length);
  if (ascii(bytes, 8, 4) === 'avis') return true;
  for (let offset = 16; offset + 4 <= boxSize; offset += 4) {
    if (ascii(bytes, offset, 4) === 'avis') return true;
  }
  return false;
}

export interface AnimationInfo {
  animated: boolean;
  /** Number of frames when it can be determined from the file structure. */
  frames?: number;
}

export function detectAnimation(bytes: Uint8Array, format: KnownFormat | 'other'): AnimationInfo {
  switch (format) {
    case 'gif': {
      const frames = gifFrameCount(bytes);
      return { animated: frames > 1, frames };
    }
    case 'png': {
      const frames = pngFrameCount(bytes);
      return { animated: frames > 1, frames };
    }
    case 'webp': {
      const frames = webpFrameCount(bytes);
      return { animated: frames > 1, frames };
    }
    case 'avif':
      return isAvifSequence(bytes) ? { animated: true } : { animated: false, frames: 1 };
    case 'jpeg':
    case 'bmp':
    case 'ico':
    case 'cur':
    case 'tiff':
      return { animated: false, frames: 1 };
    default:
      // SVG (SMIL/CSS), JPEG XL and unknown formats: animation is not detectable reliably.
      return { animated: false };
  }
}
