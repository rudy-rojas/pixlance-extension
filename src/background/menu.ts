/**
 * Pixlance context menu on images.
 *
 * Menus are rebuilt from scratch (`removeAll` then `create`) on install, update and browser
 * startup. Rebuilds are serialized so overlapping events (e.g. onInstalled and onStartup
 * firing together) can never create duplicate items. Titles are re-applied when the UI
 * language changes.
 */
import { IMAGE_ACTIONS, ROOT_MENU_ID, menuIdFor, type ImageAction } from './actions';
import type { MessageKey, Translator } from '../localization/i18n';

type ContextMenusApi = Pick<typeof chrome.contextMenus, 'create' | 'removeAll' | 'update'>;
type RuntimeApi = Pick<typeof chrome.runtime, 'lastError'>;

export const MENU_TITLE_KEYS: Record<ImageAction, MessageKey> = {
  original: 'menuOriginal',
  jpg: 'menuJpg',
  png: 'menuPng',
  webp: 'menuWebp',
  info: 'menuInfo',
};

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

  const enqueue = (task: () => Promise<void>): Promise<void> => {
    const run = queue.then(task, task);
    // Keep the chain alive even if a task fails; the caller still sees the rejection.
    queue = run.catch(() => undefined);
    return run;
  };

  return {
    register(t: Translator): Promise<void> {
      return enqueue(async () => {
        await menus.removeAll();
        await create(menus, runtime, {
          id: ROOT_MENU_ID,
          title: t('menuRoot'),
          contexts: CONTEXTS,
        });
        for (const action of IMAGE_ACTIONS) {
          await create(menus, runtime, {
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
        for (const action of IMAGE_ACTIONS) {
          await menus.update(menuIdFor(action), { title: t(MENU_TITLE_KEYS[action]) });
        }
      });
    },
  };
}
