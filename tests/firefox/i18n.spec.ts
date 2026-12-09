/** Firefox: menu titles and feedback follow the selected language. */
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { startServer } from '../browser/server';
import type { ActionOutcome } from '../browser/conversion-cases';
import { closeFirefox, harness, launchFirefox, type FirefoxSession } from './driver';

type Catalog = Record<string, string>;
const catalog = (lang: string): Catalog =>
  JSON.parse(readFileSync(`src/localization/locales/${lang}.json`, 'utf8')) as Catalog;
const en = catalog('en');
const es = catalog('es');

let session: FirefoxSession;
let server: Awaited<ReturnType<typeof startServer>>;

test.describe.configure({ mode: 'serial' });
test.setTimeout(120_000);

test.beforeAll(async () => {
  server = await startServer();
  session = await launchFirefox();
});
test.afterAll(async () => {
  try {
    await closeFirefox(session);
  } finally {
    await server?.close();
  }
});

const call = <T>(body: string, ...args: unknown[]) => harness<T>(session.driver, body, ...args);
const menu = async () => {
  await call('return globalThis.pixlanceHarness.registerMenus();');
  return call<Record<string, string>>('return globalThis.pixlanceHarness.menuTitles();');
};

test('menu titles in English and Spanish', async () => {
  const uiLanguage = await call<string>('return browser.i18n.getUILanguage();');
  console.log(`Firefox UI language: ${uiLanguage}`);
  await call('return globalThis.pixlanceHarness.setSettings({ language: "en" });');
  expect((await menu())['pixlance-original']).toBe(en.menuOriginal);
  await call('return globalThis.pixlanceHarness.setSettings({ language: "es" });');
  const titles = await menu();
  expect(titles['pixlance-original']).toBe(es.menuOriginal);
  expect(titles['pixlance-info']).toBe(es.menuInfo);
});

test('feedback in Spanish', async () => {
  await call('return globalThis.pixlanceHarness.setSettings({ language: "es" });');
  const outcome = await call<ActionOutcome>(
    'return globalThis.pixlanceHarness.run(...args);',
    'original',
    `${server.origin}/img/missing.png`,
    {},
  );
  expect(outcome.title).toBe(es.error_http_error);
});
