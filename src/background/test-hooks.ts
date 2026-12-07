/**
 * Development-only hooks that let automated browser tests drive the same code paths a real
 * context-menu click uses (native menus cannot be clicked by automation tools). Production
 * builds define `__DEV__ = false`, so esbuild removes this code entirely.
 */
import type { ImageActionRequest } from './actions';

export interface TestHooks {
  registerMenus: () => Promise<void>;
  handleMenuClick: (
    info: chrome.contextMenus.OnClickData,
    tab?: chrome.tabs.Tab,
  ) => Promise<ImageActionRequest | undefined>;
}

export function installTestHooks(hooks: TestHooks): void {
  if (!__DEV__) return;
  (globalThis as typeof globalThis & { __pixlanceTest?: TestHooks }).__pixlanceTest = hooks;
}
