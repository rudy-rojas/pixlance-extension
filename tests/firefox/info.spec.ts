/** Firefox: Image Information window opened by the real action. */
import { test } from '@playwright/test';
import { By, until } from 'selenium-webdriver';
import { startServer } from '../browser/server';
import { INFO_SCENARIOS, type InfoView } from '../browser/info-cases';
import { closeFirefox, harness, launchFirefox, type FirefoxSession } from './driver';

let session: FirefoxSession;
let server: Awaited<ReturnType<typeof startServer>>;
let harnessHandle: string;
let tabId: number;

test.describe.configure({ mode: 'serial' });
test.setTimeout(120_000);

test.beforeAll(async () => {
  server = await startServer();
  session = await launchFirefox();
  harnessHandle = await session.driver.getWindowHandle();
  // A real right-click comes from a tab; open the page the images belong to.
  await session.driver.switchTo().newWindow('tab');
  await session.driver.get(`${server.origin}/page.html`);
  await session.driver.switchTo().window(harnessHandle);
  tabId = await harness<number>(
    session.driver,
    'return globalThis.pixlanceHarness.findTab(args[0]);',
    `${server.origin}/page.html`,
  );
});
test.afterAll(async () => {
  try {
    await closeFirefox(session);
  } finally {
    await server?.close();
  }
});

async function open(url: string): Promise<InfoView> {
  const { driver } = session;
  const before = new Set(await driver.getAllWindowHandles());
  await harness(session.driver, 'return globalThis.pixlanceHarness.run(...args);', 'info', url, {
    tabId,
    frameId: 0,
    pageUrl: `${server.origin}/page.html`,
  });
  await driver.wait(async () => (await driver.getAllWindowHandles()).length > before.size, 10_000);
  const handle = (await driver.getAllWindowHandles()).find((h) => !before.has(h))!;
  await driver.switchTo().window(handle);
  await driver.wait(until.elementLocated(By.css('body[data-ready="true"]')), 15_000);
  const view = await driver.executeScript<InfoView>(`return {
    fields: Object.fromEntries([...document.querySelectorAll('[data-info]')].map((n) => [n.dataset.info, n.textContent])),
    status: document.getElementById('info-status')?.textContent ?? undefined,
  };`);
  await driver.close();
  await driver.switchTo().window(harnessHandle);
  return view;
}

for (const [name, scenario] of INFO_SCENARIOS) {
  test(`info: ${name}`, async () => {
    await scenario({ origin: server.origin, open });
  });
}
