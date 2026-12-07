/** Large-image scenarios shared by the Chromium-family and Firefox suites. */
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { largeImages } from './server';
import type { ActionOutcome } from './conversion-cases';

export interface LargeRunner {
  origin: string;
  run(action: string, url: string): Promise<ActionOutcome>;
}

export const LARGE_SCENARIOS: Array<[string, (runner: LargeRunner) => Promise<void>]> = [
  [
    'multi-megabyte data: URL original is saved byte-identical',
    async (runner) => {
      const png = (await largeImages())['noise.png']!;
      expect(png.length).toBeGreaterThan(3_000_000);
      const outcome = await runner.run(
        'original',
        `data:image/png;base64,${png.toString('base64')}`,
      );
      expect(outcome.download?.state).toBe('complete');
      expect(readFileSync(outcome.download!.path).equals(png)).toBe(true);
    },
  ],
  [
    '20-megapixel photo converts to WebP and PNG at full size',
    async (runner) => {
      const started = Date.now();
      const webp = await runner.run('webp', `${runner.origin}/gen/large.jpg`);
      const webpMs = Date.now() - started;
      expect(webp.download?.state).toBe('complete');
      const meta = await sharp(readFileSync(webp.download!.path)).metadata();
      expect([meta.format, meta.width, meta.height]).toEqual(['webp', 5000, 4000]);
      const png = await runner.run('png', `${runner.origin}/gen/large.jpg`);
      expect(png.download?.state).toBe('complete');
      const pngMeta = await sharp(readFileSync(png.download!.path)).metadata();
      expect([pngMeta.format, pngMeta.width, pngMeta.height]).toEqual(['png', 5000, 4000]);
      console.log(`20 MP → WebP in ${webpMs} ms`);
      expect(webpMs).toBeLessThan(30_000);
    },
  ],
  [
    'images beyond canvas limits: conversion refused clearly, original still saved',
    async (runner) => {
      const converted = await runner.run('jpg', `${runner.origin}/gen/too-wide.png`);
      expect(converted.badge).toBe('!');
      expect(converted.title).toMatch(/too large/i);
      expect(converted.download).toBeUndefined();
      const original = await runner.run('original', `${runner.origin}/gen/too-wide.png`);
      expect(original.download?.state).toBe('complete');
      const images = await largeImages();
      expect(readFileSync(original.download!.path).equals(images['too-wide.png']!)).toBe(true);
    },
  ],
];
