/** Settings page UI: structure, accessibility, validation, persistence and responsiveness. */
import { chromium } from '@playwright/test';
import { makeTempDir, removeTempDir } from '../temp-dirs';
import { CHROMIUM_DIST, expect, test } from './fixtures';

const readSettings = (page: import('@playwright/test').Page): Promise<Record<string, unknown>> =>
  page.evaluate(
    async () =>
      (await chrome.storage.sync.get('pixlance.settings'))['pixlance.settings'] as Record<
        string,
        unknown
      >,
  );

test.describe('settings page', () => {
  test.beforeEach(async ({ page, extensionId }) => {
    await page.goto(`chrome-extension://${extensionId}/options/index.html`);
    await page.locator('body[data-ready="true"]').waitFor();
  });

  test('shows the six sections, the version, the repository and labelled controls', async ({
    page,
  }) => {
    await expect(page).toHaveTitle('Pixlance settings');
    await expect(page.locator('section h2')).toHaveText([
      'General',
      'Image quality',
      'Format conversion',
      'Language',
      'Advanced',
      'About',
    ]);
    const version = await page.evaluate(() => chrome.runtime.getManifest().version);
    await expect(page.locator('#version')).toHaveText(version);
    const homepage = await page.evaluate(() => chrome.runtime.getManifest().homepage_url);
    expect(homepage).toBe('https://github.com/rudy-rojas/pixlance-extension');
    const repository = page.locator('#repository');
    await expect(repository).toHaveAttribute('href', homepage!);
    await expect(repository).toHaveAttribute('target', '_blank');
    await expect(repository).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(repository).toHaveText('github.com/rudy-rojas/pixlance-extension');
    await expect(page.locator('#copyright')).toHaveText(
      '© 2026 Rudy Rojas Gutierrez · MIT License',
    );
    // Every form control has an accessible name.
    const unnamed = await page.evaluate(
      () =>
        [...document.querySelectorAll('input, select, button')].filter((control) => {
          const id = control.id;
          const labelled =
            (id && document.querySelector(`label[for="${id}"]`)) ||
            control.closest('label') ||
            control.getAttribute('aria-label') ||
            (control.tagName === 'BUTTON' && control.textContent?.trim());
          return !labelled;
        }).length,
    );
    expect(unnamed).toBe(0);
  });

  test('defaults to Balanced and reveals custom quality fields only for Custom', async ({
    page,
  }) => {
    await expect(page.locator('#setting-qualityPreset')).toHaveValue('balanced');
    await expect(page.locator('[data-field="customJpegQuality"]')).toBeHidden();
    await page.selectOption('#setting-qualityPreset', 'custom');
    await expect(page.locator('[data-field="customJpegQuality"]')).toBeVisible();
    await expect(page.locator('#status')).toHaveText('Saved');
    expect((await readSettings(page)).qualityPreset).toBe('custom');
  });

  test('rejects invalid values without saving them', async ({ page }) => {
    await page.selectOption('#setting-qualityPreset', 'custom');
    const input = page.locator('#setting-customJpegQuality');
    await input.fill('150');
    await input.press('Tab');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#setting-customJpegQuality-error')).toBeVisible();
    await expect(page.locator('#status')).toContainText('Not saved');
    expect((await readSettings(page)).customJpegQuality).toBe(82);

    await input.fill('70');
    await input.press('Tab');
    await expect(input).toHaveAttribute('aria-invalid', 'false');
    await expect(page.locator('#status')).toHaveText('Saved');
    expect((await readSettings(page)).customJpegQuality).toBe(70);
    await expect(page.locator('#quality-summary')).toContainText('JPG 70');

    await page.selectOption('#setting-filenameStyle', 'suffix');
    const suffix = page.locator('#setting-filenameSuffix');
    await suffix.fill('bad/name');
    await suffix.press('Tab');
    await expect(suffix).toHaveAttribute('aria-invalid', 'true');
    expect((await readSettings(page)).filenameSuffix).toBe('-pixlance');
  });

  test('switches the interface language immediately', async ({ page }) => {
    await page.selectOption('#setting-language', 'es');
    await expect(page).toHaveTitle('Ajustes de Pixlance');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.locator('section h2').first()).toHaveText('General');
    await expect(page.locator('#language-title')).toHaveText('Idioma');
    await page.selectOption('#setting-language', 'auto');
    await expect(page).toHaveTitle('Pixlance settings');
  });

  test('toggles, colour and selects are saved', async ({ page }) => {
    await page.check('#setting-asciiFilenames');
    await page.uncheck('#setting-preserveTransparency');
    await page.selectOption('#setting-svgScale', '2');
    await page.selectOption('#setting-pngCompression', 'smallest');
    await page.locator('#setting-jpegBackground').evaluate((input: HTMLInputElement) => {
      input.value = '#123456';
      input.dispatchEvent(new Event('change'));
    });
    await expect
      .poll(async () => readSettings(page))
      .toMatchObject({
        asciiFilenames: true,
        preserveTransparency: false,
        svgScale: 2,
        pngCompression: 'smallest',
        jpegBackground: '#123456',
      });
  });

  test('reset needs confirmation and restores defaults', async ({ page }) => {
    await page.selectOption('#setting-qualityPreset', 'maximum');
    await page.click('#reset');
    await expect(page.locator('#reset')).toHaveText('Click again to confirm');
    expect((await readSettings(page)).qualityPreset).toBe('maximum');
    await page.click('#reset');
    await expect(page.locator('#status')).toHaveText('Settings restored to defaults.');
    await expect(page.locator('#setting-qualityPreset')).toHaveValue('balanced');
    expect((await readSettings(page)).qualityPreset).toBe('balanced');
  });

  test('is usable with the keyboard', async ({ page }) => {
    await page.locator('nav a').first().focus();
    await page.keyboard.press('Tab');
    const tags = new Set<string>();
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      tags.add(await page.evaluate(() => document.activeElement?.tagName ?? ''));
    }
    expect(tags.has('SELECT')).toBe(true);
    expect(tags.has('INPUT')).toBe(true);
    // Changing a select with the keyboard saves it.
    await page.locator('#setting-notifications').focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('#status')).toHaveText('Saved');
  });

  test('uses its own typography, not the browser default for option pages', async ({ page }) => {
    // Chromium injects "body { font-size: 75% }" into extension option pages.
    const sizes = await page.evaluate(() =>
      ['body', '.label', 'nav a', 'select'].map((s) =>
        parseFloat(getComputedStyle(document.querySelector(s)!).fontSize),
      ),
    );
    for (const size of sizes) expect(size).toBeGreaterThanOrEqual(14);
  });

  test('fits a narrow window without horizontal scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 380, height: 800 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('shows that website access is granted', async ({ page }) => {
    await expect(page.locator('#host-access')).toContainText('can read images on websites');
    await expect(page.locator('#grant-access')).toHaveCount(0);
  });
});

test('settings survive a browser restart', async ({ extensionBrowserPath }) => {
  const userDataDir = makeTempDir('pixlance-restart-');
  const launch = () =>
    chromium.launchPersistentContext(userDataDir, {
      ...(extensionBrowserPath
        ? { executablePath: extensionBrowserPath, ignoreDefaultArgs: ['--disable-extensions'] }
        : { channel: 'chromium' }),
      args: [`--disable-extensions-except=${CHROMIUM_DIST}`, `--load-extension=${CHROMIUM_DIST}`],
    });
  const workerOf = async (context: import('@playwright/test').BrowserContext) =>
    context.serviceWorkers().find((w) => w.url().startsWith('chrome-extension://')) ??
    (await context.waitForEvent('serviceworker'));

  let context = await launch();
  try {
    let worker = await workerOf(context);
    await worker.evaluate(() =>
      chrome.storage.sync.set({ 'pixlance.settings': { qualityPreset: 'high', language: 'es' } }),
    );
    await context.close();

    context = await launch();
    worker = await workerOf(context);
    const stored = await worker.evaluate(
      async () => (await chrome.storage.sync.get('pixlance.settings'))['pixlance.settings'],
    );
    expect(stored).toMatchObject({ qualityPreset: 'high', language: 'es' });
  } finally {
    await context.close();
    removeTempDir(userDataDir);
  }
});
