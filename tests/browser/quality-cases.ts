/**
 * Quality-management scenarios shared by the Chromium-family and Firefox suites. Each runner
 * provides `setSettings` and `run`; checks use an independent decoder (sharp).
 */
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { fixtureBytes } from './server';
import type { ActionOutcome } from './conversion-cases';

export interface QualityRunner {
  origin: string;
  setSettings(settings: Record<string, unknown>): Promise<void>;
  run(action: 'original' | 'jpg' | 'png' | 'webp', fixture: string): Promise<ActionOutcome>;
}

async function savedFile(outcome: ActionOutcome): Promise<Buffer> {
  expect(outcome.download?.state).toBe('complete');
  return readFileSync(outcome.download!.path);
}

async function sizeAt(
  runner: QualityRunner,
  preset: string,
  action: 'jpg' | 'webp',
): Promise<number> {
  await runner.setSettings({ qualityPreset: preset });
  const bytes = await savedFile(await runner.run(action, 'detail.png'));
  const meta = await sharp(bytes).metadata();
  // Quality never changes resolution.
  expect([meta.width, meta.height]).toEqual([256, 192]);
  return bytes.length;
}

export const QUALITY_SCENARIOS: Array<[string, (runner: QualityRunner) => Promise<void>]> = [
  [
    'JPG size grows with the quality preset (minimum < balanced < maximum)',
    async (runner) => {
      const sizes = [];
      for (const preset of ['minimum', 'balanced', 'maximum']) {
        sizes.push(await sizeAt(runner, preset, 'jpg'));
      }
      expect(sizes[0]).toBeLessThan(sizes[1]!);
      expect(sizes[1]).toBeLessThan(sizes[2]!);
    },
  ],
  [
    'WebP size grows with the quality preset (minimum < balanced < maximum)',
    async (runner) => {
      const sizes = [];
      for (const preset of ['minimum', 'balanced', 'maximum']) {
        sizes.push(await sizeAt(runner, preset, 'webp'));
      }
      expect(sizes[0]).toBeLessThan(sizes[1]!);
      expect(sizes[1]).toBeLessThan(sizes[2]!);
    },
  ],
  [
    'custom quality is independent for JPG and WebP',
    async (runner) => {
      await runner.setSettings({
        qualityPreset: 'custom',
        customJpegQuality: 95,
        customWebpQuality: 10,
      });
      const jpg = (await savedFile(await runner.run('jpg', 'detail.png'))).length;
      const webp = (await savedFile(await runner.run('webp', 'detail.png'))).length;
      await runner.setSettings({
        qualityPreset: 'custom',
        customJpegQuality: 10,
        customWebpQuality: 95,
      });
      const jpgLow = (await savedFile(await runner.run('jpg', 'detail.png'))).length;
      const webpHigh = (await savedFile(await runner.run('webp', 'detail.png'))).length;
      expect(jpgLow).toBeLessThan(jpg);
      expect(webpHigh).toBeGreaterThan(webp);
    },
  ],
  [
    'PNG stays lossless at every compression level; "smallest" wins on compressible images',
    async (runner) => {
      const pngSizes = async (fixture: string, checkPixels: boolean) => {
        const source = await sharp(fixtureBytes(fixture)).ensureAlpha().raw().toBuffer();
        const sizes: number[] = [];
        for (const pngCompression of ['fast', 'smallest']) {
          await runner.setSettings({ pngCompression, skipSameFormat: false });
          const bytes = await savedFile(await runner.run('png', fixture));
          if (checkPixels) {
            expect((await sharp(bytes).ensureAlpha().raw().toBuffer()).equals(source)).toBe(true);
          }
          sizes.push(bytes.length);
        }
        return sizes as [number, number];
      };
      // Noise-like photo data is nearly incompressible: levels give practically equal sizes
      // (zlib level 9 is not guaranteed to beat level 3 by even a byte on such data).
      const [noisyFast, noisySmallest] = await pngSizes('detail.png', true);
      expect(Math.abs(noisySmallest - noisyFast) / noisyFast).toBeLessThan(0.01);
      // Smooth graphics compress well and the higher level helps.
      const [smoothFast, smoothSmallest] = await pngSizes('opaque.png', true);
      expect(smoothSmallest).toBeLessThan(smoothFast);
    },
  ],
  [
    'original downloads ignore quality settings',
    async (runner) => {
      await runner.setSettings({ qualityPreset: 'minimum', pngCompression: 'fast' });
      for (const fixture of ['detail.png', 'photo.jpg', 'photo.webp']) {
        const bytes = await savedFile(await runner.run('original', fixture));
        expect(bytes.equals(fixtureBytes(fixture))).toBe(true);
      }
    },
  ],
  [
    'JPG background colour is configurable',
    async (runner) => {
      await runner.setSettings({ jpegBackground: '#ff0000' });
      const bytes = await savedFile(await runner.run('jpg', 'alpha.png'));
      const { data, info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
      const i = (info.width - 1) * info.channels; // top-right pixel, alpha ≈ 8/255 in source
      expect(data[i]!).toBeGreaterThan(220);
      expect(data[i + 1]!).toBeLessThan(40);
      expect(data[i + 2]!).toBeLessThan(60);
    },
  ],
  [
    'same-format re-encoding can be enabled',
    async (runner) => {
      await runner.setSettings({ skipSameFormat: false, qualityPreset: 'minimum' });
      const outcome = await runner.run('jpg', 'photo.jpg');
      const bytes = await savedFile(outcome);
      expect(bytes.equals(fixtureBytes('photo.jpg'))).toBe(false);
      expect((await sharp(bytes).metadata()).format).toBe('jpeg');
    },
  ],
  [
    'invalid stored settings fall back to safe defaults',
    async (runner) => {
      await runner.setSettings({
        qualityPreset: 'ultra',
        customJpegQuality: 500,
        pngCompression: 9,
      });
      const outcome = await runner.run('jpg', 'detail.png');
      const bytes = await savedFile(outcome);
      expect((await sharp(bytes).metadata()).format).toBe('jpeg');
      await runner.setSettings({ qualityPreset: 'balanced' });
      const balanced = await savedFile(await runner.run('jpg', 'detail.png'));
      expect(bytes.length).toBe(balanced.length);
    },
  ],
];
