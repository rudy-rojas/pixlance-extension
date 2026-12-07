import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error -- plain ESM build helper without type declarations
import { buildManifest, findForbiddenKeys, mergeManifest } from '../../scripts/lib/manifest.mjs';

const readJson = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const base = readJson('manifests/base.json');

describe('manifest generation', () => {
  it('merges objects deeply and concatenates arrays without duplicates', () => {
    const merged = mergeManifest({ a: { b: 1 }, list: ['x'] }, { a: { c: 2 }, list: ['x', 'y'] });
    expect(merged).toEqual({ a: { b: 1, c: 2 }, list: ['x', 'y'] });
  });

  it('builds a Chromium manifest with a service worker and no Firefox keys', () => {
    const manifest = buildManifest({
      base,
      overlay: readJson('manifests/chromium/manifest.json'),
      version: '1.2.3',
      target: 'chromium',
    });
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.version).toBe('1.2.3');
    expect(manifest.background).toEqual({ service_worker: 'background.js' });
    expect(manifest.browser_specific_settings).toBeUndefined();
  });

  it('builds a Firefox manifest with an event page, gecko id and data consent', () => {
    const manifest = buildManifest({
      base,
      overlay: readJson('manifests/firefox/manifest.json'),
      version: '1.2.3',
      target: 'firefox',
    });
    expect(manifest.background).toEqual({ scripts: ['background.js'] });
    expect(manifest.browser_specific_settings.gecko.id).toMatch(/^[\w.-]*@[\w.-]+$/);
    expect(manifest.browser_specific_settings.gecko.data_collection_permissions).toEqual({
      required: ['none'],
    });
    expect(manifest.minimum_chrome_version).toBeUndefined();
  });

  it('rejects keys unsupported by the target', () => {
    expect(findForbiddenKeys({ background: { service_worker: 'x' } }, 'firefox')).toEqual([
      'background.service_worker',
    ]);
    expect(findForbiddenKeys({ permissions: ['offscreen'] }, 'firefox')).toEqual([
      'permissions:offscreen',
    ]);
    expect(() =>
      buildManifest({
        base,
        overlay: { background: { scripts: ['a.js'] } },
        version: '1.0.0',
        target: 'chromium',
      }),
    ).toThrow(/unsupported keys/);
  });
});
