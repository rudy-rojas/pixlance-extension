import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { detectBySignature, detectFormat, urlExtension } from '../../src/image/detect';

const fixture = (name: string) => new Uint8Array(readFileSync(`tests/fixtures/images/${name}`));

describe('signature detection on real fixtures', () => {
  it.each([
    ['photo.jpg', 'jpeg'],
    ['alpha.png', 'png'],
    ['animated.png', 'png'],
    ['photo.webp', 'webp'],
    ['animated.webp', 'webp'],
    ['photo.avif', 'avif'],
    ['static.gif', 'gif'],
    ['animated.gif', 'gif'],
    ['photo.bmp', 'bmp'],
    ['icon.ico', 'ico'],
    ['photo.tiff', 'tiff'],
    ['sized.svg', 'svg'],
    ['viewbox-only.svg', 'svg'],
  ])('%s → %s', (file, format) => {
    expect(detectBySignature(fixture(file))).toBe(format);
  });

  it('does not recognise non-images', () => {
    expect(detectBySignature(fixture('not-image.html'))).toBeUndefined();
    expect(detectBySignature(fixture('random.bin'))).toBeUndefined();
    expect(detectBySignature(new Uint8Array())).toBeUndefined();
  });

  it('detects SVG after a BOM, XML declaration, comments and doctype', () => {
    const svg = new TextEncoder().encode(
      '﻿<?xml version="1.0"?>\n<!-- c -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "x">\n<svg xmlns="http://www.w3.org/2000/svg"/>',
    );
    expect(detectBySignature(svg)).toBe('svg');
    expect(detectBySignature(new TextEncoder().encode('<html><svg></svg></html>'))).toBeUndefined();
  });
});

describe('detectFormat precedence', () => {
  it('trusts the signature over a misleading extension and Content-Type', () => {
    const result = detectFormat({
      bytes: fixture('alpha.png'),
      contentType: 'image/jpeg',
      url: 'https://cdn.example.com/photo.jpg?w=200',
    });
    expect(result?.format.id).toBe('png');
    expect(result?.format.extension).toBe('png');
    expect(result?.source).toBe('signature');
    expect(result?.mismatch).toBe(true);
  });

  it('reports no mismatch when everything agrees', () => {
    const result = detectFormat({
      bytes: fixture('photo.webp'),
      contentType: 'image/webp; charset=binary',
      url: 'https://x.test/a.webp',
    });
    expect(result).toMatchObject({ source: 'signature', mismatch: false });
  });

  it('rejects HTML error pages even when the URL looks like an image', () => {
    expect(
      detectFormat({
        bytes: fixture('not-image.html'),
        contentType: 'text/html; charset=utf-8',
        url: 'https://x.test/image.png',
      }),
    ).toBeUndefined();
  });

  it('keeps unknown image types labelled by the server', () => {
    const result = detectFormat({
      bytes: fixture('random.bin'),
      contentType: 'image/x-portable-anymap',
      url: 'https://x.test/file',
    });
    expect(result?.format).toMatchObject({ id: 'other', mime: 'image/x-portable-anymap' });
    expect(result?.format.extension).toMatch(/^[a-z0-9]{1,8}$/);
  });

  it('uses the URL extension only for generic binary responses', () => {
    expect(
      detectFormat({
        bytes: fixture('random.bin'),
        contentType: 'application/octet-stream',
        url: 'https://x.test/pic.heic',
      })?.source,
    ).toBe('extension');
    expect(
      detectFormat({
        bytes: fixture('random.bin'),
        contentType: 'application/octet-stream',
        url: 'https://x.test/file',
      }),
    ).toBeUndefined();
  });

  it('uses the MIME type of data: URLs when the signature is unknown', () => {
    expect(
      detectFormat({ bytes: fixture('random.bin'), url: 'data:image/heic;base64,AAAA' })?.format.id,
    ).toBe('heic');
  });
});

describe('urlExtension', () => {
  it('ignores query strings, fragments and data/blob URLs', () => {
    expect(urlExtension('https://x.test/a/b.JPEG?x=1.png#y.gif')).toBe('jpeg');
    expect(urlExtension('https://x.test/a/noext')).toBeUndefined();
    expect(urlExtension('data:image/png;base64,AA')).toBeUndefined();
    expect(urlExtension('blob:https://x.test/uuid')).toBeUndefined();
  });
});
