import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { readDimensions } from '../../src/image/dimensions';
import { detectBySignature } from '../../src/image/detect';

const bytes = (file: string) => new Uint8Array(readFileSync(`tests/fixtures/images/${file}`));
const dims = (file: string) => {
  const b = bytes(file);
  return readDimensions(b, detectBySignature(b) ?? 'other');
};

describe('header dimensions on real files', () => {
  it.each([
    ['photo.jpg', 64, 48],
    ['alpha.png', 64, 48],
    ['animated.png', 64, 48],
    ['photo.webp', 64, 48], // VP8 (lossy)
    ['alpha.webp', 64, 48], // VP8L (lossless)
    ['animated.webp', 64, 48], // VP8X
    ['static.gif', 64, 48],
    ['animated.gif', 64, 48],
    ['photo.bmp', 64, 48],
    ['icon.ico', 32, 32],
    ['photo.tiff', 64, 48],
    ['detail.png', 256, 192],
  ])('%s → %i×%i', (file, width, height) => {
    expect(dims(file)).toEqual({ width, height });
  });

  it('handles progressive JPEG and odd sizes', async () => {
    const jpg = await sharp({ create: { width: 333, height: 77, channels: 3, background: '#888' } })
      .jpeg({ progressive: true })
      .toBuffer();
    expect(readDimensions(new Uint8Array(jpg), 'jpeg')).toEqual({ width: 333, height: 77 });
  });

  it('reports unknown rather than guessing', () => {
    expect(readDimensions(bytes('truncated.png').subarray(0, 20), 'png')).toBeUndefined();
    expect(readDimensions(bytes('random.bin'), 'jpeg')).toBeUndefined();
    expect(readDimensions(bytes('photo.avif'), 'avif')).toBeUndefined();
    expect(readDimensions(bytes('random.bin'), 'other')).toBeUndefined();
  });
});
