import type { Page } from '@playwright/test';
import { test } from './fixtures';
import { startServer } from './server';
import { INFO_SCENARIOS, type InfoView } from './info-cases';

type Hooks = { handleMenuClick: (info: unknown, tab?: unknown) => Promise<unknown> };
declare const __pixlanceTest: Hooks;

let server: Awaited<ReturnType<typeof startServer>>;
test.beforeAll(async () => {
  server = await startServer();
});
test.afterAll(async () => {
  await server.close();
});

async function readView(page: Page): Promise<InfoView> {
  await page.locator('body[data-ready="true"]').waitFor();
  return page.evaluate(() => ({
    fields: Object.fromEntries(
      [...document.querySelectorAll<HTMLElement>('[data-info]')].map((node) => [
        node.dataset.info!,
        node.textContent ?? '',
      ]),
    ),
    status: document.getElementById('info-status')?.textContent ?? undefined,
  }));
}

for (const [name, scenario] of INFO_SCENARIOS) {
  test(`info: ${name}`, async ({ context, serviceWorker }) => {
    await scenario({
      origin: server.origin,
      // Trigger the real menu action; it opens the information window.
      open: async (url) => {
        // A real right-click comes from a tab; open the page the image belongs to.
        const pageUrl = `${server.origin}/page.html`;
        const source = await context.newPage();
        await source.goto(pageUrl);
        const opened = context.waitForEvent('page');
        await serviceWorker.evaluate(
          async ({ srcUrl, pageUrl }) => {
            const [tab] = await chrome.tabs.query({ url: pageUrl });
            return __pixlanceTest.handleMenuClick(
              {
                menuItemId: 'pixlance-info',
                editable: false,
                mediaType: 'image',
                pageUrl,
                srcUrl,
                frameId: 0,
              },
              tab,
            );
          },
          { srcUrl: url, pageUrl },
        );
        const page = await opened;
        const view = await readView(page);
        await page.close();
        await source.close();
        return view;
      },
    });
  });
}
