import { describe, expect, it } from 'vitest';
import { svgIntrinsicSize, svgLengthToPx } from '../../src/image/svg';

describe('svgLengthToPx', () => {
  it('converts absolute units', () => {
    expect(svgLengthToPx('120')).toBe(120);
    expect(svgLengthToPx('120px')).toBe(120);
    expect(svgLengthToPx('1in')).toBe(96);
    expect(svgLengthToPx('72pt')).toBe(96);
    expect(svgLengthToPx('2.54cm')).toBeCloseTo(96);
  });
  it('rejects relative or invalid lengths', () => {
    expect(svgLengthToPx('100%')).toBeUndefined();
    expect(svgLengthToPx('2em')).toBeUndefined();
    expect(svgLengthToPx('-5')).toBeUndefined();
    expect(svgLengthToPx(undefined)).toBeUndefined();
  });
});

describe('svgIntrinsicSize', () => {
  it('uses width and height', () => {
    expect(svgIntrinsicSize('<svg width="120" height="80" viewBox="0 0 10 10">')).toEqual({
      width: 120,
      height: 80,
      source: 'attributes',
    });
  });
  it('derives the missing dimension from the viewBox ratio', () => {
    expect(svgIntrinsicSize(`<svg width='200' viewBox='0 0 100 50'>`)).toEqual({
      width: 200,
      height: 100,
      source: 'attributes',
    });
  });
  it('falls back to the viewBox, then a default', () => {
    expect(svgIntrinsicSize('<svg viewBox="0,0,300,150">').source).toBe('viewBox');
    expect(svgIntrinsicSize('<svg width="100%" height="100%">')).toMatchObject({
      width: 1024,
      height: 512,
      source: 'default',
    });
  });
});
