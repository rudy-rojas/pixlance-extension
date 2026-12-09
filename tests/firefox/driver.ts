/**
 * Launches the locally installed Firefox through WebDriver (geckodriver, fetched by Selenium
 * Manager), installs the development build of Pixlance as a temporary add-on, and opens the
 * dev-only harness page that can drive the background event page.
 */
import { Builder, until, type WebDriver } from 'selenium-webdriver';
import firefox from 'selenium-webdriver/firefox.js';
import { zipSync } from 'fflate';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeTempDir, removeTempDir } from '../temp-dirs';

export const ADDON_ID = 'pixlance@image-downloader';
/** Fixed internal UUID so the harness URL is predictable. */
export const ADDON_UUID = '6f1d9a52-4c0e-4f7b-9d7e-8a5c2b1e3f40';
export const HARNESS_URL = `moz-extension://${ADDON_UUID}/testing/index.html`;

export const FIREFOX_PATH =
  process.env.PIXLANCE_FIREFOX ?? 'C:\\Program Files\\Mozilla Firefox\\firefox.exe';

function zipDirectory(dir: string): string {
  const files: Record<string, Uint8Array> = {};
  const walk = (current: string) => {
    for (const entry of readdirSync(current)) {
      const full = path.join(current, entry);
      if (statSync(full).isDirectory()) walk(full);
      else files[path.relative(dir, full).split(path.sep).join('/')] = readFileSync(full);
    }
  };
  walk(dir);
  const out = path.join(makeTempDir('pixlance-xpi-'), 'pixlance.xpi');
  writeFileSync(out, zipSync(files));
  return out;
}

export interface FirefoxSession {
  driver: WebDriver;
  downloadDir: string;
  version: string;
}

export async function launchFirefox(): Promise<FirefoxSession> {
  // Removed by closeFirefox, after the specs have checked its files.
  const downloadDir = makeTempDir('pixlance-ff-downloads-');
  const options = new firefox.Options()
    .setBinary(FIREFOX_PATH)
    .addArguments('-headless')
    .setPreference('extensions.webextensions.uuids', JSON.stringify({ [ADDON_ID]: ADDON_UUID }))
    .setPreference('browser.download.folderList', 2)
    .setPreference('browser.download.dir', downloadDir)
    .setPreference('browser.download.useDownloadDir', true)
    .setPreference('browser.download.always_ask_before_handling_new_types', false)
    .setPreference('browser.download.alwaysOpenPanel', false);
  // geckodriver must explicitly allow the privileged (chrome) context used below.
  const service = new firefox.ServiceBuilder().addArguments('--allow-system-access');
  // If creating the session fails, Selenium stops geckodriver itself. Any later failure must
  // quit the driver here: the caller never gets it, and Firefox would keep running.
  let driver: WebDriver | undefined;
  try {
    driver = await new Builder()
      .forBrowser('firefox')
      .setFirefoxOptions(options)
      .setFirefoxService(service)
      .build();
    return await openHarness(driver, downloadDir);
  } catch (error) {
    await driver?.quit().catch(() => undefined);
    removeFirefoxLeftovers(downloadDir);
    throw error;
  }
}

/**
 * Firefox keeps notification icons in <Temp>/notificationimages and leaves the folder behind when
 * it quits. It is removed only from the run's own Temp folder (see tests/temp-guard.ts), never
 * from the system one, which a Firefox the user runs may share.
 */
function removeFirefoxLeftovers(downloadDir: string): void {
  removeTempDir(downloadDir);
  if (process.env.PIXLANCE_TEST_TMP && os.tmpdir() === process.env.PIXLANCE_TEST_TMP) {
    removeTempDir(path.join(os.tmpdir(), 'notificationimages'));
  }
}

/** Quits Firefox (geckodriver then deletes its profile) and removes the download folder. */
export async function closeFirefox(session: FirefoxSession | undefined): Promise<void> {
  if (!session) return;
  try {
    await session.driver.quit();
  } finally {
    removeFirefoxLeftovers(session.downloadDir);
  }
}

async function openHarness(driver: WebDriver, downloadDir: string): Promise<FirefoxSession> {
  const xpi = zipDirectory(path.resolve('dist/firefox'));
  try {
    await (
      driver as unknown as { installAddon(p: string, temporary: boolean): Promise<string> }
    ).installAddon(xpi, true);
  } finally {
    // Selenium sends the file's bytes to geckodriver, so the local copy is no longer needed.
    removeTempDir(path.dirname(xpi));
  }
  const capabilities = await driver.getCapabilities();
  // WebDriver refuses to navigate content to moz-extension: URLs, so the harness tab is opened
  // from the privileged browser context instead.
  const firefoxDriver = driver as unknown as { setContext(context: string): Promise<void> };
  await firefoxDriver.setContext(firefox.Context.CHROME);
  await driver.executeScript(
    `gBrowser.selectedBrowser.fixupAndLoadURIString(arguments[0], {
       triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
     });`,
    HARNESS_URL,
  );
  await firefoxDriver.setContext(firefox.Context.CONTENT);
  try {
    await driver.wait(until.titleIs('Pixlance harness ready'), 15_000);
  } catch (error) {
    const url = await driver.getCurrentUrl().catch(() => '?');
    const title = await driver.getTitle().catch(() => '?');
    throw new Error(`Harness did not start (url=${url}, title=${title})`, {
      cause: error,
    });
  }
  return { driver, downloadDir, version: String(capabilities.get('browserVersion')) };
}

/** Runs an async function in the harness page and returns its result. */
export async function harness<T>(driver: WebDriver, body: string, ...args: unknown[]): Promise<T> {
  return driver
    .executeAsyncScript<T>(
      `const done = arguments[arguments.length - 1];
     const args = Array.prototype.slice.call(arguments, 0, -1);
     (async (...args) => { ${body} })(...args)
       .then((value) => done({ ok: true, value }), (error) => done({ ok: false, error: String(error) }));`,
      ...args,
    )
    .then((result) => {
      const r = result as unknown as { ok: boolean; value: T; error: string };
      if (!r.ok) throw new Error(r.error);
      return r.value;
    });
}
