import { describe, expect, it } from 'vitest';
import { createMenuManager } from '../../src/background/menu';
import { createTranslator } from '../../src/localization/i18n';

/** In-memory stand-in for chrome.contextMenus that enforces unique ids like browsers do. */
function fakeMenus() {
  const items = new Map<string, chrome.contextMenus.CreateProperties>();
  const runtime: { lastError: chrome.runtime.LastError | undefined } = { lastError: undefined };
  const api = {
    create(props: chrome.contextMenus.CreateProperties, callback?: () => void) {
      // Simulate asynchronous browser registration.
      setTimeout(() => {
        runtime.lastError = items.has(props.id!)
          ? { message: `Cannot create item with duplicate id ${props.id}` }
          : undefined;
        if (!runtime.lastError) items.set(props.id!, props);
        callback?.();
        runtime.lastError = undefined;
      }, 0);
      return props.id!;
    },
    async removeAll() {
      items.clear();
    },
    async update(id: string | number, props: Omit<chrome.contextMenus.CreateProperties, 'id'>) {
      const item = items.get(String(id));
      if (!item) throw new Error(`No item ${id}`);
      items.set(String(id), { ...item, ...props } as chrome.contextMenus.CreateProperties);
    },
  };
  return { api: api as unknown as typeof chrome.contextMenus, runtime, items };
}

describe('menu manager', () => {
  it('creates a Pixlance submenu with five image items', async () => {
    const { api, runtime, items } = fakeMenus();
    await createMenuManager(api, runtime as typeof chrome.runtime).register(createTranslator('en'));
    expect([...items.keys()]).toEqual([
      'pixlance-root',
      'pixlance-original',
      'pixlance-jpg',
      'pixlance-png',
      'pixlance-webp',
      'pixlance-info',
    ]);
    expect(items.get('pixlance-root')?.title).toBe('Pixlance');
    expect(items.get('pixlance-original')?.parentId).toBe('pixlance-root');
    for (const item of items.values()) expect(item.contexts).toEqual(['image']);
  });

  it('never duplicates items when registration runs concurrently or repeatedly', async () => {
    const { api, runtime, items } = fakeMenus();
    const manager = createMenuManager(api, runtime as typeof chrome.runtime);
    const t = createTranslator('en');
    await Promise.all([manager.register(t), manager.register(t), manager.register(t)]);
    await manager.register(t);
    expect(items.size).toBe(6);
  });

  it('retitles items for another language', async () => {
    const { api, runtime, items } = fakeMenus();
    const manager = createMenuManager(api, runtime as typeof chrome.runtime);
    await manager.register(createTranslator('en'));
    await manager.retitle(createTranslator('es'));
    expect(items.get('pixlance-original')?.title).toBe('Descargar original');
    expect(items.get('pixlance-info')?.title).toBe('Información de la imagen');
  });
});
