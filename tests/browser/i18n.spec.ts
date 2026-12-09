/**
 * Localization in the real browser: automatic detection from the browser UI language,
 * manual override, menus, feedback, settings page and manifest metadata.
 */
import { chromium, type BrowserContext, type Worker } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { makeTempDir, removeTempDir } from '../temp-dirs';
import { CHROMIUM_DIST, expect, test } from './fixtures';
import { startServer } from './server';
import { runMenuAction } from './helpers';

type Catalog = Record<string, string>;
const catalog = (lang: string): Catalog =>
  JSON.parse(readFileSync(`src/localization/locales/${lang}.json`, 'utf8')) as Catalog;
const en = catalog('en');
const es = catalog('es');

type Hooks = {
  menuTitles: () => Promise<Record<string, string>>;
  registerMenus: () => Promise<void>;
};
declare const __pixlanceTest: Hooks;

async function launchWithUiLanguage(
  language: string,
  browserPath: string | undefined,
): Promise<{ context: BrowserContext; worker: Worker; close: () => Promise<void> }> {
  const userDataDir = makeTempDir('pixlance-lang-');
  const context = await chromium.launchPersistentContext(userDataDir, {
    ...(browserPath
      ? { executablePath: browserPath, ignoreDefaultArgs: ['--disable-extensions'] }
      : { channel: 'chromium' }),
    locale: language,
    args: [
      `--lang=${language}`,
      `--disable-extensions-except=${CHROMIUM_DIST}`,
      `--load-extension=${CHROMIUM_DIST}`,
    ],
  });
  // The profile can only be removed once the browser has exited, which close() waits for.
  const close = async () => {
    await context.close();
    removeTempDir(userDataDir);
  };
  try {
    const worker =
      context.serviceWorkers().find((w) => w.url().startsWith('chrome-extension://')) ??
      (await context.waitForEvent('serviceworker'));
    return { context, worker, close };
  } catch (error) {
    await close();
    throw error;
  }
}

const menuTitles = (worker: Worker) =>
  worker.evaluate(async () => {
    await __pixlanceTest.registerMenus();
    return __pixlanceTest.menuTitles();
  });

const EXPECTED_MENU = (catalog: Catalog) => ({
  'pixlance-root': catalog.menuRoot,
  'pixlance-original': catalog.menuOriginal,
  'pixlance-jpg': catalog.menuJpg,
  'pixlance-png': catalog.menuPng,
  'pixlance-webp': catalog.menuWebp,
  'pixlance-info': catalog.menuInfo,
});

test('a Spanish browser gets Spanish automatically; manual choice overrides it', async ({
  extensionBrowserPath,
}) => {
  const { context, worker, close } = await launchWithUiLanguage('es', extensionBrowserPath);
  try {
    const uiLanguage = await worker.evaluate(() => chrome.i18n.getUILanguage());
    test.skip(!uiLanguage.startsWith('es'), `browser ignored --lang (reports ${uiLanguage})`);

    // Manifest metadata comes from _locales.
    expect(await worker.evaluate(() => chrome.runtime.getManifest().name)).toBe(es.extName);
    // Menu, automatic mode.
    expect(await menuTitles(worker)).toEqual(EXPECTED_MENU(es));
    // Settings page, automatic mode.
    const id = new URL(worker.url()).host;
    const page = await context.newPage();
    await page.goto(`chrome-extension://${id}/options/index.html`);
    await expect(page).toHaveTitle(es.optionsTitle!);
    // Manual override to English updates page and menu without a restart.
    await page.selectOption('#setting-language', 'en');
    await expect(page).toHaveTitle(en.optionsTitle!);
    await expect.poll(() => menuTitles(worker)).toEqual(EXPECTED_MENU(en));
  } finally {
    await close();
  }
});

test('an unsupported browser language falls back to English', async ({ extensionBrowserPath }) => {
  const { worker, close } = await launchWithUiLanguage('ja', extensionBrowserPath);
  try {
    const uiLanguage = await worker.evaluate(() => chrome.i18n.getUILanguage());
    test.skip(!uiLanguage.startsWith('ja'), `browser ignored --lang (reports ${uiLanguage})`);
    expect(await menuTitles(worker)).toEqual(EXPECTED_MENU(en));
    expect(await worker.evaluate(() => chrome.runtime.getManifest().name)).toBe(en.extName);
  } finally {
    await close();
  }
});

test('Spanish settings page shows no English-only text', async ({
  page,
  extensionId,
  serviceWorker,
}) => {
  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({ 'pixlance.settings': { language: 'es' } }),
  );
  await page.goto(`chrome-extension://${extensionId}/options/index.html`);
  await expect(page).toHaveTitle(es.optionsTitle!);
  const texts = await page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const value = walker.currentNode.textContent?.trim();
      if (value) out.push(value);
    }
    return out;
  });
  const englishOnly = new Set(
    Object.entries(en)
      .filter(([key, value]) => es[key] !== value)
      .map(([, value]) => value),
  );
  expect(texts.filter((text) => englishOnly.has(text))).toEqual([]);
  expect(texts.length).toBeGreaterThan(40);
});

test('feedback and errors follow the selected language', async ({ serviceWorker }) => {
  const server = await startServer();
  try {
    await serviceWorker.evaluate(() =>
      chrome.storage.sync.set({ 'pixlance.settings': { language: 'es' } }),
    );
    const ok = await runMenuAction(serviceWorker, 'original', `${server.origin}/img/alpha.png`);
    expect(ok.title).toBe(es.feedbackSaved!.replace('{filename}', 'alpha.png'));
    const failed = await runMenuAction(
      serviceWorker,
      'original',
      `${server.origin}/img/missing.png`,
    );
    expect(failed.title).toBe(es.error_http_error);
    const animated = await runMenuAction(serviceWorker, 'png', `${server.origin}/img/animated.gif`);
    expect(animated.title).toContain('animado');
  } finally {
    await server.close();
  }
});
