/**
 * Development-only test harness page (never included in production builds).
 *
 * WebDriver cannot evaluate code inside Firefox's background event page, but it can open an
 * extension page. This page asks the background (via runtime messaging) to run exactly the
 * code path a context-menu click uses, then reports the result.
 */
import { api } from '../browser/api';
import { SETTINGS_STORAGE_KEY } from '../settings/schema';
import { TEST_MESSAGE_TYPE, type TestMessage } from '../background/test-hooks';

interface HarnessOptions {
  tabId?: number;
  frameId?: number;
  pageUrl?: string;
}

/** Calls a background test hook through runtime messaging. */
async function callHook<T>(op: TestMessage['op'], ...args: unknown[]): Promise<T> {
  const message: TestMessage = { type: TEST_MESSAGE_TYPE, op, args };
  const response = (await api.runtime.sendMessage(message)) as
    { ok: true; value: T } | { ok: false; error: string } | undefined;
  if (!response) throw new Error('Test hooks unavailable (production build?)');
  if (!response.ok) throw new Error(response.error);
  return response.value;
}

async function run(action: string, srcUrl: string, options: HarnessOptions = {}) {
  const [previous] = await api.downloads.search({ orderBy: ['-startTime'], limit: 1 });
  await callHook(
    'handleMenuClick',
    {
      menuItemId: `pixlance-${action}`,
      editable: false,
      mediaType: 'image',
      pageUrl: options.pageUrl ?? 'http://127.0.0.1/',
      srcUrl,
      frameId: options.frameId ?? 0,
    },
    options.tabId !== undefined
      ? ({ id: options.tabId, incognito: false } as chrome.tabs.Tab)
      : undefined,
  );
  const badge = await api.action.getBadgeText({});
  const title = await api.action.getTitle({});
  const [latest] = await api.downloads.search({ orderBy: ['-startTime'], limit: 1 });
  if (!latest || latest.id === previous?.id) return { badge, title };
  const deadline = Date.now() + 15_000;
  let item: chrome.downloads.DownloadItem = latest;
  while (item.state === 'in_progress' && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    item = (await api.downloads.search({ id: latest.id }))[0] ?? item;
  }
  return {
    badge,
    title,
    download: {
      path: item.filename,
      // Strip the " (n)"/"(n)" suffix the browser adds when uniquifying names, so tests see
      // the name Pixlance requested even when files share a download folder.
      requestedName: item.filename
        .split(/[\\/]/)
        .pop()
        ?.replace(/ ?\(\d+\)(?=\.[^.]+$)/, ''),
      mime: item.mime,
      state: item.state,
      error: item.error,
      url: item.url,
    },
  };
}

async function registerMenus() {
  await callHook('registerMenus');
}

async function findTab(url: string): Promise<number | undefined> {
  // Querying by URL needs the "tabs" permission in Firefox; host permissions are enough to
  // read the URL of each tab, so match manually.
  const tabs = await api.tabs.query({});
  return tabs.find((tab) => tab.url === url)?.id;
}

/** Replaces the stored settings object (validated by the extension on every read). */
async function setSettings(settings: Record<string, unknown>): Promise<void> {
  await api.storage.sync.set({ [SETTINGS_STORAGE_KEY]: settings });
}

async function menuTitles(): Promise<Record<string, string>> {
  return callHook('menuTitles');
}

async function notificationCount(): Promise<number> {
  return Object.keys(await api.notifications.getAll()).length;
}

async function clearNotifications(): Promise<void> {
  for (const id of Object.keys(await api.notifications.getAll())) await api.notifications.clear(id);
}

Object.assign(globalThis, {
  pixlanceHarness: {
    run,
    registerMenus,
    findTab,
    setSettings,
    notificationCount,
    clearNotifications,
    menuTitles,
  },
});
document.title = 'Pixlance harness ready';
