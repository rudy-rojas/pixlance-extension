/** Firefox: the settings page renders, validates, saves and switches language. */
import { test, expect } from '@playwright/test';
import { By, until } from 'selenium-webdriver';
import firefox from 'selenium-webdriver/firefox.js';
import { ADDON_ID, closeFirefox, harness, launchFirefox, type FirefoxSession } from './driver';

let session: FirefoxSession;

test.describe.configure({ mode: 'serial' });
test.setTimeout(120_000);

test.beforeAll(async () => {
  session = await launchFirefox();
  const { driver } = session;
  // Open the real options page the same privileged way as the harness.
  const firefoxDriver = driver as unknown as { setContext(context: string): Promise<void> };
  await driver.switchTo().newWindow('tab');
  await firefoxDriver.setContext(firefox.Context.CHROME);
  await driver.executeScript(
    `const host = WebExtensionPolicy.getByID(arguments[0]).mozExtensionHostname;
     gBrowser.selectedBrowser.fixupAndLoadURIString('moz-extension://' + host + '/options/index.html', {
       triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
     });`,
    ADDON_ID,
  );
  await firefoxDriver.setContext(firefox.Context.CONTENT);
  await driver.wait(until.elementLocated(By.css('body[data-ready="true"]')), 15_000);
});
test.afterAll(async () => {
  await closeFirefox(session);
});

const stored = () =>
  harness<Record<string, unknown>>(
    session.driver,
    `return (await browser.storage.sync.get('pixlance.settings'))['pixlance.settings'] ?? {};`,
  );

test('renders all sections with the version and the repository', async () => {
  const { driver } = session;
  expect(await driver.getTitle()).toBe('Pixlance settings');
  const headings = await driver.findElements(By.css('section h2'));
  expect(await Promise.all(headings.map((h) => h.getText()))).toEqual([
    'General',
    'Image quality',
    'Format conversion',
    'Language',
    'Advanced',
    'About',
  ]);
  expect(await driver.findElement(By.id('version')).getText()).toMatch(/^\d+\.\d+\.\d+$/);
  const repository = await driver.findElement(By.id('repository'));
  expect(await repository.getAttribute('href')).toBe(
    'https://github.com/rudy-rojas/pixlance-extension',
  );
  expect(await repository.getText()).toBe('github.com/rudy-rojas/pixlance-extension');
  expect(await driver.findElement(By.id('copyright')).getText()).toBe(
    '© 2026 Rudy Rojas Gutierrez · MIT License',
  );
});

test('validates and saves custom quality', async () => {
  const { driver } = session;
  await driver.findElement(By.css('#setting-qualityPreset option[value="custom"]')).click();
  const input = await driver.findElement(By.id('setting-customJpegQuality'));
  // Keystrokes do not reach inputs in this headless tab (opened from the privileged context),
  // so the value is set and a change event dispatched; this exercises the same validation and
  // save path. Real typing is covered by the Chromium-family suite.
  const typeValue = async (value: string) => {
    await driver.executeScript(
      `const input = arguments[0]; input.value = arguments[1];
       input.dispatchEvent(new Event('change', { bubbles: true }));`,
      input,
      value,
    );
  };
  await typeValue('0');
  expect(await input.getAttribute('aria-invalid')).toBe('true');
  expect((await stored()).customJpegQuality).toBe(82); // the invalid 0 was not saved
  await typeValue('64');
  await driver.wait(async () => (await stored()).customJpegQuality === 64, 5_000);
  expect((await stored()).qualityPreset).toBe('custom');
});

test('switches language immediately', async () => {
  const { driver } = session;
  await driver.findElement(By.css('#setting-language option[value="es"]')).click();
  await driver.wait(until.titleIs('Ajustes de Pixlance'), 5_000);
  expect(await driver.findElement(By.id('language-title')).getText()).toBe('Idioma');
});

test('shows website access status', async () => {
  const text = await session.driver.findElement(By.id('host-access')).getText();
  expect(text.length).toBeGreaterThan(0);
});
