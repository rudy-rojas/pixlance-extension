/**
 * Behaviour of General / Conversion / Advanced settings, shared by the Chromium-family and
 * Firefox suites. Each scenario changes settings through storage and checks the effect on a
 * real download.
 */
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { fixtureBytes } from './server';
import type { ActionOutcome } from './conversion-cases';

export interface SettingsRunner {
  origin: string;
  setSettings(settings: Record<string, unknown>): Promise<void>;
  run(action: string, url: string): Promise<ActionOutcome>;
  notificationCount(): Promise<number>;
  clearNotifications(): Promise<void>;
}

const fx = (runner: SettingsRunner, file: string) => `${runner.origin}/fx/${file}`;

export const SETTINGS_SCENARIOS: Array<[string, (runner: SettingsRunner) => Promise<void>]> = [
  [
    'filename suffix is applied when enabled',
    async (runner) => {
      await runner.setSettings({ filenameStyle: 'suffix', filenameSuffix: '-pixlance' });
      const converted = await runner.run('webp', fx(runner, 'photo.jpg'));
      expect(converted.download?.requestedName).toBe('photo-pixlance.webp');
      const original = await runner.run('original', fx(runner, 'alpha.png'));
      expect(original.download?.requestedName).toBe('alpha-pixlance.png');
      await runner.setSettings({ filenameStyle: 'original', filenameSuffix: '-pixlance' });
      expect((await runner.run('original', fx(runner, 'alpha.png'))).download?.requestedName).toBe(
        'alpha.png',
      );
    },
  ],
  [
    'ASCII file names transliterate accents',
    async (runner) => {
      await runner.setSettings({ asciiFilenames: true });
      const outcome = await runner.run('original', `${runner.origin}/img/attachment`);
      expect(outcome.download?.requestedName).toBe('vacaciones en la playa.jpg');
      const accented = await runner.run('png', `${runner.origin}/img/caf%C3%A9.jpg`);
      expect(accented.download?.requestedName).toBe('cafe.png');
    },
  ],
  [
    'transparency can be flattened for PNG and WebP',
    async (runner) => {
      await runner.setSettings({ preserveTransparency: true });
      const kept = await runner.run('png', fx(runner, 'alpha.webp'));
      expect((await sharp(readFileSync(kept.download!.path)).metadata()).hasAlpha).toBe(true);
      await runner.setSettings({ preserveTransparency: false, jpegBackground: '#000000' });
      const flat = await runner.run('png', fx(runner, 'alpha.webp'));
      const bytes = readFileSync(flat.download!.path);
      const meta = await sharp(bytes).metadata();
      expect(meta.hasAlpha).toBe(false);
      const { data, info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
      const corner = (info.width - 1) * info.channels; // nearly transparent → close to black
      expect(data[corner]! + data[corner + 1]! + data[corner + 2]!).toBeLessThan(60);
    },
  ],
  [
    'quick download uses the configured format',
    async (runner) => {
      await runner.setSettings({ quickDownload: 'webp' });
      const outcome = await runner.run('quick', fx(runner, 'photo.jpg'));
      expect(outcome.download?.requestedName).toBe('photo.webp');
      const bytes = readFileSync(outcome.download!.path);
      expect((await sharp(bytes).metadata()).format).toBe('webp');
      await runner.setSettings({ quickDownload: 'original' });
      const original = await runner.run('quick', fx(runner, 'photo.jpg'));
      expect(readFileSync(original.download!.path).equals(fixtureBytes('photo.jpg'))).toBe(true);
    },
  ],
  [
    'notifications follow the feedback setting',
    async (runner) => {
      await runner.clearNotifications();
      await runner.setSettings({ notifications: 'off' });
      await runner.run('original', `${runner.origin}/img/missing.png`);
      expect(await runner.notificationCount()).toBe(0);
      await runner.setSettings({ notifications: 'errors' });
      await runner.run('original', fx(runner, 'photo.jpg'));
      expect(await runner.notificationCount()).toBe(0);
      await runner.run('original', `${runner.origin}/img/missing.png`);
      expect(await runner.notificationCount()).toBe(1);
      await runner.clearNotifications();
      await runner.setSettings({ notifications: 'all' });
      await runner.run('original', fx(runner, 'photo.jpg'));
      expect(await runner.notificationCount()).toBe(1);
      await runner.clearNotifications();
    },
  ],
  [
    'browser fallback can be disabled',
    async (runner) => {
      // Nothing listens on port 9: the network request fails outright.
      const unreachable = 'http://127.0.0.1:9/unreachable.png';
      await runner.setSettings({ browserFallback: false });
      const blocked = await runner.run('original', unreachable);
      expect(blocked.badge).toBe('!');
      expect(blocked.download).toBeUndefined();
      await runner.setSettings({ browserFallback: true });
      const fallback = await runner.run('original', unreachable);
      expect(fallback.badge).toBe('✓');
      expect(fallback.title).toMatch(/browser is downloading/i);
      expect(fallback.download?.url).toBe(unreachable);
    },
  ],
];
