/**
 * Translates a context-menu click into a typed image action request and dispatches it to the
 * handler registered for that action. Handlers are registered by feature modules.
 */
import { PixlanceError } from '../shared/errors';
import { parseSourceUrl } from '../shared/url';

/** The five standard menu entries required by spec §6.1, in menu order. */
export const MENU_ACTIONS = ['original', 'jpg', 'png', 'webp', 'info'] as const;
/** All actions, including the optional "Quick download" entry (decision D-25). */
export const IMAGE_ACTIONS = [...MENU_ACTIONS, 'quick'] as const;
export type ImageAction = (typeof IMAGE_ACTIONS)[number];

export interface ImageActionRequest {
  action: ImageAction;
  /** Exact URL the browser reports for the right-clicked image (never substituted). */
  srcUrl: string;
  pageUrl?: string;
  frameUrl?: string;
  tabId?: number;
  frameId?: number;
  /** Whether the tab is a private/incognito window (downloads must respect it). */
  incognito: boolean;
}

export type ActionHandler = (request: ImageActionRequest) => Promise<void>;

const MENU_ID_PREFIX = 'pixlance-';
export const ROOT_MENU_ID = `${MENU_ID_PREFIX}root`;

export function menuIdFor(action: ImageAction): string {
  return `${MENU_ID_PREFIX}${action}`;
}

export function actionForMenuId(menuItemId: string | number): ImageAction | undefined {
  const id = String(menuItemId);
  if (!id.startsWith(MENU_ID_PREFIX)) return undefined;
  const action = id.slice(MENU_ID_PREFIX.length);
  return (IMAGE_ACTIONS as readonly string[]).includes(action)
    ? (action as ImageAction)
    : undefined;
}

export function buildRequest(
  info: chrome.contextMenus.OnClickData,
  tab: chrome.tabs.Tab | undefined,
): ImageActionRequest | undefined {
  const action = actionForMenuId(info.menuItemId);
  if (!action) return undefined;
  if (info.mediaType && info.mediaType !== 'image') {
    throw new PixlanceError('unsupported_source', `Menu used on ${info.mediaType}, not an image.`);
  }
  const url = parseSourceUrl(info.srcUrl);
  return {
    action,
    srcUrl: url.href,
    pageUrl: info.pageUrl,
    frameUrl: info.frameUrl,
    tabId: tab?.id !== undefined && tab.id >= 0 ? tab.id : undefined,
    frameId: info.frameId,
    incognito: tab?.incognito ?? false,
  };
}

const handlers = new Map<ImageAction, ActionHandler>();

export function registerActionHandler(action: ImageAction, handler: ActionHandler): void {
  handlers.set(action, handler);
}

export async function dispatch(request: ImageActionRequest): Promise<void> {
  const handler = handlers.get(request.action);
  if (!handler) {
    throw new PixlanceError('internal', `No handler registered for action "${request.action}".`);
  }
  await handler(request);
}
