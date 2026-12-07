/**
 * Pixlance context menu on images.
 *
 * Menus are rebuilt from scratch (`removeAll` then `create`) on install, update and browser
 * startup. Rebuilds are serialized so overlapping events (e.g. onInstalled and onStartup
 * firing together) can never create duplicate items. Titles are re-applied when the UI
 * language changes.
 */
import { MENU_ACTIONS, ROOT_MENU_ID, menuIdFor, type ImageAction } from './actions';
import type { MessageKey, Translator } from '../localization/i18n';
import type { QuickDownload } from '../settings/schema';

type ContextMenusApi = Pick<typeof chrome.contextMenus, 'create' | 'removeAll' | 'update'>;
type RuntimeApi = Pick<typeof chrome.runtime, 'lastError'>;

export const MENU_TITLE_KEYS: Record<Exclude<ImageAction, 'quick'>, MessageKey> = {
  original: 'menuOriginal',
  jpg: 'menuJpg',
  png: 'menuPng',
  webp: 'menuWebp',
  info: 'menuInfo',
};

const QUICK_FORMAT_KEYS: Record<Exclude<QuickDownload, 'off'>, MessageKey> = {
  original: 'formatOriginal',
  jpg: 'formatJpg',
  png: 'formatPng',
  webp: 'formatWebp',
};

const QUICK_SEPARATOR_ID = 'pixlance-quick-separator';

function quickTitle(t: Translator, quick: Exclude<QuickDownload, 'off'>): string {
  return t('menuQuick', { format: t(QUICK_FORMAT_KEYS[quick]) });
}

const CONTEXTS: chrome.contextMenus.CreateProperties['contexts'] = ['image'];

function create(
  menus: ContextMenusApi,
  runtime: RuntimeApi,
  properties: chrome.contextMenus.CreateProperties,
): Promise<void> {
  return new Promise((resolve, reject) => {
    menus.create(properties, () => {
      const error = runtime.lastError;
      if (error) reject(new Error(`contextMenus.create(${properties.id}): ${error.message}`));
      else resolve();
    });
  });
}

export function createMenuManager(menus: ContextMenusApi, runtime: RuntimeApi) {
  let queue: Promise<void> = Promise.resolve();
  /** Current item titles by id, kept for diagnostics and localization tests. */
  const titles = new Map<string, string>();
  const add = async (properties: chrome.contextMenus.CreateProperties) => {
    await create(menus, runtime, properties);
    if (properties.title) titles.set(String(properties.id), properties.title);
  };

  const enqueue = (task: () => Promise<void>): Promise<void> => {
    const run = queue.then(task, task);
    // Keep the chain alive even if a task fails; the caller still sees the rejection.
    queue = run.catch(() => undefined);
    return run;
  };

  return {
    /** Rebuilds the menu; `quick` adds the optional "Quick download" entry on top. */
    register(t: Translator, quick: QuickDownload = 'off'): Promise<void> {
      return enqueue(async () => {
        await menus.removeAll();
        titles.clear();
        await add({
          id: ROOT_MENU_ID,
          title: t('menuRoot'),
          contexts: CONTEXTS,
        });
        if (quick !== 'off') {
          await add({
            id: menuIdFor('quick'),
            parentId: ROOT_MENU_ID,
            title: quickTitle(t, quick),
            contexts: CONTEXTS,
          });
          await add({
            id: QUICK_SEPARATOR_ID,
            parentId: ROOT_MENU_ID,
            type: 'separator',
            contexts: CONTEXTS,
          });
        }
        for (const action of MENU_ACTIONS) {
          await add({
            id: menuIdFor(action),
            parentId: ROOT_MENU_ID,
            title: t(MENU_TITLE_KEYS[action]),
            contexts: CONTEXTS,
          });
        }
      });
    },

    retitle(t: Translator): Promise<void> {
      return enqueue(async () => {
        await menus.update(ROOT_MENU_ID, { title: t('menuRoot') });
        titles.set(ROOT_MENU_ID, t('menuRoot'));
        for (const action of MENU_ACTIONS) {
          await menus.update(menuIdFor(action), { title: t(MENU_TITLE_KEYS[action]) });
          titles.set(menuIdFor(action), t(MENU_TITLE_KEYS[action]));
        }
      });
    },

    /** Waits for pending rebuilds, then returns the current titles by item id. */
    async titles(): Promise<Record<string, string>> {
      await queue;
      return Object.fromEntries(titles);
    },
  };
}
