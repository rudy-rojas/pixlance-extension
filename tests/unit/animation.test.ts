import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { detectAnimation } from '../../src/image/animation';
import { detectBySignature } from '../../src/image/detect';

const check = (file: string) => {
  const bytes = new Uint8Array(readFileSync(`tests/fixtures/images/${file}`));
  return detectAnimation(bytes, detectBySignature(bytes) ?? 'other');
};

describe('animation detection on real files', () => {
  it.each([
    ['animated.gif', true, 3],
    ['animated.webp', true, 3],
    ['animated.png', true, 3],
    ['static.gif', false, 1],
    ['photo.webp', false, 1],
    ['alpha.webp', false, 1],
    ['alpha.png', false, 1],
    ['photo.jpg', false, 1],
    ['photo.avif', false, 1],
  ])('%s → animated=%s frames=%s', (file, animated, frames) => {
    expect(check(file)).toEqual({ animated, frames });
  });

  it('does not claim to know about SVG animation', () => {
    expect(check('sized.svg')).toEqual({ animated: false });
  });

  it('survives truncated input', () => {
    const gif = new Uint8Array(readFileSync('tests/fixtures/images/animated.gif')).subarray(0, 50);
    expect(() => detectAnimation(gif, 'gif')).not.toThrow();
  });
});
