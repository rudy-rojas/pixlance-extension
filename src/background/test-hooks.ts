/**
 * Development-only hooks that let automated browser tests drive the same code paths a real
 * context-menu click uses (native menus cannot be clicked by automation tools). Production
 * builds define `__DEV__ = false`, so esbuild removes this code entirely.
 *
 * - Chromium tests evaluate `globalThis.__pixlanceTest` directly in the service worker.
 * - Firefox tests drive an extension page that sends `pixlance-test` runtime messages, so
 *   the work runs in the background's own context exactly like a real menu click.
 */
import { api } from '../browser/api';
import type { ImageActionRequest } from './actions';

export interface TestHooks {
  registerMenus: () => Promise<void>;
  handleMenuClick: (
    info: chrome.contextMenus.OnClickData,
    tab?: chrome.tabs.Tab,
  ) => Promise<ImageActionRequest | undefined>;
  menuTitles: () => Promise<Record<string, string>>;
}

export const TEST_MESSAGE_TYPE = 'pixlance-test';

export interface TestMessage {
  type: typeof TEST_MESSAGE_TYPE;
  op: keyof TestHooks;
  args: unknown[];
}

/**
 * Must be called inside an `if (__DEV__)` block: esbuild then removes the call and, with no
 * remaining references, this whole module from production bundles (verified by
 * scripts/check-bundle.mjs).
 */
export function installTestHooks(hooks: TestHooks): void {
  (globalThis as typeof globalThis & { __pixlanceTest?: TestHooks }).__pixlanceTest = hooks;
  api.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    const test = message as Partial<TestMessage> | null;
    if (test?.type !== TEST_MESSAGE_TYPE || sender.id !== api.runtime.id || !test.op) return false;
    const fn = hooks[test.op] as (...args: unknown[]) => Promise<unknown>;
    fn(...(test.args ?? [])).then(
      (value) => sendResponse({ ok: true, value }),
      (error: unknown) => sendResponse({ ok: false, error: String(error) }),
    );
    return true;
  });
}
