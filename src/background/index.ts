/**
 * Background entry point.
 * Chromium: MV3 service worker. Firefox: MV3 event page (see decision D-02).
 * Listeners must be registered synchronously at top level so the browser can wake the
 * background for events after it has been suspended.
 */
import { api } from '../browser/api';
import { TARGET } from '../browser/target';
import { logger } from '../shared/logger';

api.runtime.onInstalled.addListener((details) => {
  logger.info(
    `installed (${details.reason}) on ${TARGET}, version ${api.runtime.getManifest().version}`,
  );
});

api.runtime.onStartup.addListener(() => {
  logger.debug('browser startup');
});
