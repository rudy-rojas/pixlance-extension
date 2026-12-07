/**
 * Conversion scenarios shared by the Chromium-family and Firefox suites, with validation of
 * the produced files using an independent decoder (sharp/libvips).
 */
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { fixtureBytes } from './server';

export type Action = 'jpg' | 'png' | 'webp';

export interface ConversionCase {
  name: string;
  fixture: string;
  action: Action;
  expect:
    | {
        kind: 'converted';
        format: 'jpeg' | 'png' | 'webp';
        filename: string;
        width: number;
        height: number;
        alpha: boolean;
        /** Compare pixels with the decoded source (lossless outputs only). */
        lossless?: boolean;
        /** Expected RGB at the top-right pixel (fully transparent in alpha fixtures). */
        cornerRgb?: [number, number, number];
      }
    | { kind: 'original'; filename: string; message: RegExp }
    | { kind: 'error'; message: RegExp };
}

export const CONVERSION_CASES: ConversionCase[] = [
  // Transparency: PNG/WebP keep alpha, JPG is flattened onto white.
  {
    name: 'PNG+alpha → JPG',
    fixture: 'alpha.png',
    action: 'jpg',
    expect: {
      kind: 'converted',
      format: 'jpeg',
      filename: 'alpha.jpg',
      width: 64,
      height: 48,
      alpha: false,
      cornerRgb: [255, 255, 255],
    },
  },
  {
    name: 'PNG+alpha → WebP',
    fixture: 'alpha.png',
    action: 'webp',
    expect: {
      kind: 'converted',
      format: 'webp',
      filename: 'alpha.webp',
      width: 64,
      height: 48,
      alpha: true,
    },
  },
  {
    name: 'WebP lossless+alpha → PNG',
    fixture: 'alpha.webp',
    action: 'png',
    expect: {
      kind: 'converted',
      format: 'png',
      filename: 'alpha.png',
      width: 64,
      height: 48,
      alpha: true,
      lossless: true,
    },
  },
  // Common raster sources.
  {
    name: 'JPG → PNG',
    fixture: 'photo.jpg',
    action: 'png',
    expect: {
      kind: 'converted',
      format: 'png',
      filename: 'photo.png',
      width: 64,
      height: 48,
      alpha: false,
    },
  },
  {
    name: 'JPG → WebP',
    fixture: 'photo.jpg',
    action: 'webp',
    expect: {
      kind: 'converted',
      format: 'webp',
      filename: 'photo.webp',
      width: 64,
      height: 48,
      alpha: false,
    },
  },
  {
    name: 'WebP → JPG',
    fixture: 'photo.webp',
    action: 'jpg',
    expect: {
      kind: 'converted',
      format: 'jpeg',
      filename: 'photo.jpg',
      width: 64,
      height: 48,
      alpha: false,
    },
  },
  {
    name: 'AVIF → JPG',
    fixture: 'photo.avif',
    action: 'jpg',
    expect: {
      kind: 'converted',
      format: 'jpeg',
      filename: 'photo.jpg',
      width: 64,
      height: 48,
      alpha: false,
    },
  },
  {
    name: 'AVIF+alpha → PNG',
    fixture: 'alpha.avif',
    action: 'png',
    expect: {
      kind: 'converted',
      format: 'png',
      filename: 'alpha.png',
      width: 64,
      height: 48,
      alpha: true,
    },
  },
  {
    name: 'static GIF → PNG',
    fixture: 'static.gif',
    action: 'png',
    expect: {
      kind: 'converted',
      format: 'png',
      filename: 'static.png',
      width: 64,
      height: 48,
      alpha: false,
      lossless: true,
    },
  },
  {
    name: 'BMP → WebP',
    fixture: 'photo.bmp',
    action: 'webp',
    expect: {
      kind: 'converted',
      format: 'webp',
      filename: 'photo.webp',
      width: 64,
      height: 48,
      alpha: false,
    },
  },
  {
    name: 'ICO → PNG',
    fixture: 'icon.ico',
    action: 'png',
    expect: {
      kind: 'converted',
      format: 'png',
      filename: 'icon.png',
      width: 32,
      height: 32,
      alpha: true,
    },
  },
  // SVG rasterized at intrinsic size.
  {
    name: 'SVG (width/height) → PNG',
    fixture: 'sized.svg',
    action: 'png',
    expect: {
      kind: 'converted',
      format: 'png',
      filename: 'sized.png',
      width: 120,
      height: 80,
      alpha: false,
    },
  },
  {
    name: 'SVG (viewBox only) → JPG',
    fixture: 'viewbox-only.svg',
    action: 'jpg',
    expect: {
      kind: 'converted',
      format: 'jpeg',
      filename: 'viewbox-only.jpg',
      width: 300,
      height: 150,
      alpha: false,
    },
  },
  // Animated images are only saved in their original format (D-03).
  {
    name: 'animated GIF → JPG keeps original',
    fixture: 'animated.gif',
    action: 'jpg',
    expect: { kind: 'original', filename: 'animated.gif', message: /animat/i },
  },
  {
    name: 'animated WebP → PNG keeps original',
    fixture: 'animated.webp',
    action: 'png',
    expect: { kind: 'original', filename: 'animated.webp', message: /animat/i },
  },
  {
    name: 'APNG → WebP keeps original',
    fixture: 'animated.png',
    action: 'webp',
    expect: { kind: 'original', filename: 'animated.png', message: /animat/i },
  },
  // Same format: no needless recompression (D-07).
  {
    name: 'JPG → JPG keeps original',
    fixture: 'photo.jpg',
    action: 'jpg',
    expect: { kind: 'original', filename: 'photo.jpg', message: /already/i },
  },
  // Unsupported or invalid sources fail clearly.
  {
    name: 'TIFF → JPG (no browser decoder)',
    fixture: 'photo.tiff',
    action: 'jpg',
    expect: { kind: 'error', message: /could not be decoded/i },
  },
  {
    name: 'truncated PNG → JPG',
    fixture: 'truncated.png',
    action: 'jpg',
    expect: { kind: 'error', message: /could not be decoded/i },
  },
  {
    name: 'HTML → PNG',
    fixture: 'not-image.html',
    action: 'png',
    expect: { kind: 'error', message: /did not return an image/i },
  },
];

export interface ActionOutcome {
  badge: string;
  title: string;
  download?: { path: string; requestedName?: string; state: string; url?: string };
}

/**
 * The top-right pixel of the alpha fixtures has alpha ≈ 8/255 (not fully transparent), so it
 * keeps a trace of its colour after compositing on white, plus JPEG error.
 */
const CORNER_TOLERANCE = 16;

/** Pixel comparison with a tolerance for canvas premultiplied-alpha rounding. */
async function expectSamePixels(output: Buffer, fixture: string): Promise<void> {
  const decode = (input: Buffer) =>
    sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [a, b] = await Promise.all([decode(output), decode(fixtureBytes(fixture))]);
  expect(a.info.width).toBe(b.info.width);
  let maxDiff = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const alpha = b.data[i + 3]!;
    expect(Math.abs(a.data[i + 3]! - alpha)).toBe(0);
    if (alpha < 128) continue; // colour of nearly transparent pixels is not recoverable exactly
    for (let c = 0; c < 3; c++)
      maxDiff = Math.max(maxDiff, Math.abs(a.data[i + c]! - b.data[i + c]!));
  }
  expect(maxDiff).toBeLessThanOrEqual(2);
}

export async function verifyCase(testCase: ConversionCase, outcome: ActionOutcome): Promise<void> {
  const spec = testCase.expect;
  if (spec.kind === 'error') {
    expect(outcome.badge).toBe('!');
    expect(outcome.title).toMatch(spec.message);
    expect(outcome.download).toBeUndefined();
    return;
  }
  expect(outcome.badge).toBe('✓');
  expect(outcome.download?.state).toBe('complete');
  expect(outcome.download?.requestedName).toBe(spec.filename);
  const bytes = readFileSync(outcome.download!.path);
  if (spec.kind === 'original') {
    expect(outcome.title).toMatch(spec.message);
    expect(bytes.equals(fixtureBytes(testCase.fixture))).toBe(true);
    return;
  }
  const meta = await sharp(bytes).metadata();
  expect(meta.format).toBe(spec.format);
  expect([meta.width, meta.height]).toEqual([spec.width, spec.height]);
  expect(meta.hasAlpha).toBe(spec.alpha);
  if (spec.lossless) await expectSamePixels(bytes, testCase.fixture);
  if (spec.cornerRgb) {
    const { data, info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
    const i = (info.width - 1) * info.channels;
    for (let c = 0; c < 3; c++)
      expect(Math.abs(data[i + c]! - spec.cornerRgb[c]!)).toBeLessThanOrEqual(CORNER_TOLERANCE);
  }
}
