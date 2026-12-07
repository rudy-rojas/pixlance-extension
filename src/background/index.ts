/**
 * Background entry point.
 * Chromium: MV3 service worker. Firefox: MV3 event page (see decision D-02).
 * Listeners must be registered synchronously at top level so the browser can wake the
 * background for events after it has been suspended.
 */
import { api } from '../browser/api';
import { TARGET } from '../browser/target';
import { logger } from '../shared/logger';
import { toPixlanceError } from '../shared/errors';
import { loadSettings, onSettingsChanged } from '../settings/store';
import { translatorFor } from '../localization/runtime';
import { createMenuManager } from './menu';
import { buildRequest, dispatch, type ImageActionRequest } from './actions';
import { installTestHooks } from './test-hooks';
import { registerDefaultHandlers } from './handlers';
import { listenForBrowserChosenNames, listenForDownloadCompletion } from '../downloads/manager';
import { hasHostAccess } from '../browser/permissions';

const menuManager = createMenuManager(api.contextMenus, api.runtime);

async function registerMenus(): Promise<void> {
  const settings = await loadSettings();
  await menuManager.register(translatorFor(settings.language), settings.quickDownload);
}

async function handleMenuClick(
  info: chrome.contextMenus.OnClickData,
  tab?: chrome.tabs.Tab,
): Promise<ImageActionRequest | undefined> {
  const request = buildRequest(info, tab);
  if (!request) return undefined;
  await dispatch(request);
  return request;
}

registerDefaultHandlers();
listenForDownloadCompletion();
listenForBrowserChosenNames();

api.runtime.onInstalled.addListener((details) => {
  logger.info(`installed (${details.reason}) on ${TARGET}, v${api.runtime.getManifest().version}`);
  registerMenus().catch((error) => logger.error('menu registration failed', error));
  // Firefox lets users withhold website access; explain it right after installation (D-11).
  if (details.reason === 'install') {
    void hasHostAccess().then((granted) => {
      if (!granted) void api.runtime.openOptionsPage();
    });
  }
});

api.runtime.onStartup.addListener(() => {
  registerMenus().catch((error) => logger.error('menu registration failed', error));
});

api.contextMenus.onClicked.addListener((info, tab) => {
  handleMenuClick(info, tab).catch((error) => {
    logger.error('menu action failed', toPixlanceError(error));
  });
});

// Language or quick-download changes rebuild the menu immediately (no restart needed).
onSettingsChanged((settings) => {
  menuManager
    .register(translatorFor(settings.language), settings.quickDownload)
    .catch((error) => logger.warn('menu update failed', error));
});

// The toolbar button opens the settings page (decision D-12).
api.action.onClicked.addListener(() => {
  api.runtime.openOptionsPage().catch((error) => logger.warn('cannot open settings', error));
});

// Development builds only; the whole block is removed from production bundles.
if (__DEV__) {
  installTestHooks({ registerMenus, handleMenuClick, menuTitles: () => menuManager.titles() });
}
