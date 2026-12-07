/**
 * Image Information scenarios shared by the Chromium-family and Firefox suites. A runner
 * triggers the "Image Information" action and returns what the window displays.
 */
import { expect } from '@playwright/test';
import { fixtureBytes, largeImages } from './server';

export interface InfoView {
  /** data-info id → displayed text. */
  fields: Record<string, string>;
  status?: string;
}

export interface InfoRunner {
  origin: string;
  open(url: string): Promise<InfoView>;
}

const UNKNOWN = 'Cannot be determined';
const sizeOf = (file: string) => fixtureBytes(file).length.toLocaleString('en');

export const INFO_SCENARIOS: Array<[string, (runner: InfoRunner) => Promise<void>]> = [
  [
    'PNG with transparency',
    async (runner) => {
      const view = await runner.open(`${runner.origin}/fx/alpha.png`);
      expect(view.fields).toMatchObject({
        filename: 'alpha.png',
        format: 'PNG',
        mime: 'image/png',
        'declared-mime': 'image/png',
        dimensions: '64 × 48 px',
        transparency: 'Yes',
        animation: 'No',
        source: `${runner.origin}/fx/alpha.png`,
      });
      expect(view.fields.size).toContain(`(${sizeOf('alpha.png')} bytes)`);
    },
  ],
  [
    'opaque JPEG',
    async (runner) => {
      const view = await runner.open(`${runner.origin}/fx/photo.jpg`);
      expect(view.fields).toMatchObject({ format: 'JPEG', transparency: 'No', animation: 'No' });
    },
  ],
  [
    'animated GIF reports frames; first-frame opacity proves nothing',
    async (runner) => {
      const view = await runner.open(`${runner.origin}/fx/animated.gif`);
      expect(view.fields.animation).toBe('Yes, 3 frames');
      expect(view.fields.transparency).toBe(UNKNOWN);
    },
  ],
  [
    'disguised file shows the real format and the mismatch',
    async (runner) => {
      const view = await runner.open(`${runner.origin}/img/disguised.jpg`);
      expect(view.fields).toMatchObject({
        format: 'PNG',
        mime: 'image/png',
        'declared-mime': 'image/jpeg',
      });
      expect(view.fields.mismatch).toContain('actually PNG');
    },
  ],
  [
    'TIFF: header dimensions, transparency unknown (no browser decoder)',
    async (runner) => {
      const view = await runner.open(`${runner.origin}/fx/photo.tiff`);
      expect(view.fields).toMatchObject({
        format: 'TIFF',
        dimensions: '64 × 48 px',
        transparency: UNKNOWN,
        animation: 'No',
      });
    },
  ],
  [
    'SVG and redirects',
    async (runner) => {
      const svg = await runner.open(`${runner.origin}/fx/sized.svg`);
      expect(svg.fields).toMatchObject({ format: 'SVG', mime: 'image/svg+xml' });
      const redirected = await runner.open(`${runner.origin}/redirect/to-avif`);
      expect(redirected.fields.format).toBe('AVIF');
      expect(redirected.fields['final-url']).toBe(`${runner.origin}/img/photo.avif?v=2`);
    },
  ],
  [
    'data: URL is described, not dumped',
    async (runner) => {
      const data = `data:image/png;base64,${fixtureBytes('alpha.png').toString('base64')}`;
      const view = await runner.open(data);
      expect(view.fields.source).toBe('Embedded in the page (data URL)');
      expect(view.fields.filename).toBe(UNKNOWN);
      expect(view.fields.dimensions).toBe('64 × 48 px');
    },
  ],
  [
    'multi-megabyte data: URL (too long to pass in a window address)',
    async (runner) => {
      const png = (await largeImages())['noise.png']!;
      const view = await runner.open(`data:image/png;base64,${png.toString('base64')}`);
      expect(view.fields).toMatchObject({ format: 'PNG', dimensions: '1400 × 1000 px' });
    },
  ],
  [
    'errors are explained',
    async (runner) => {
      const view = await runner.open(`${runner.origin}/img/fake.png`);
      expect(view.status).toContain('did not return an image');
      expect(view.fields).toEqual({});
    },
  ],
];
