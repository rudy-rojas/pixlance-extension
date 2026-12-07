import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { encodePng, type PngCompressionLevel } from '../../src/image/png-encoder';

const W = 97; // odd sizes exercise row filters at edges
const H = 41;

function pattern(alpha: boolean): Uint8Array {
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      data[i] = (x * 7 + y * 3) & 255;
      data[i + 1] = (x * x + y) & 255;
      data[i + 2] = (y * 11) & 255;
      data[i + 3] = alpha ? (x * 5 + y * 2) & 255 : 255;
    }
  }
  return data;
}

/** Decodes with an independent PNG implementation (libpng via sharp). */
async function decode(png: Uint8Array) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), info };
}

describe('PNG encoder', () => {
  for (const alpha of [true, false]) {
    for (const level of [0, 1, 6, 9] as PngCompressionLevel[]) {
      it(`is lossless (alpha=${alpha}, level=${level})`, async () => {
        const pixels = pattern(alpha);
        const png = encodePng(pixels, W, H, { level });
        const decoded = await decode(png);
        expect(decoded.info.width).toBe(W);
        expect(decoded.info.height).toBe(H);
        expect(Buffer.from(decoded.data).equals(Buffer.from(pixels))).toBe(true);
      });
    }
  }

  it('stores opaque images as RGB and translucent ones as RGBA', async () => {
    expect((await sharp(encodePng(pattern(false), W, H, { level: 6 })).metadata()).channels).toBe(
      3,
    );
    expect((await sharp(encodePng(pattern(true), W, H, { level: 6 })).metadata()).channels).toBe(4);
  });

  it('higher levels never produce larger files than level 1 on compressible data', () => {
    const pixels = pattern(true);
    const fast = encodePng(pixels, W, H, { level: 1 }).length;
    const best = encodePng(pixels, W, H, { level: 9 }).length;
    const stored = encodePng(pixels, W, H, { level: 0 }).length;
    expect(best).toBeLessThanOrEqual(fast);
    expect(fast).toBeLessThan(stored);
  });

  it('rejects mismatched buffers', () => {
    expect(() => encodePng(new Uint8Array(10), 2, 2, { level: 6 })).toThrow();
  });
});
