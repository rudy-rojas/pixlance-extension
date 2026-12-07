import { describe, expect, it, vi } from 'vitest';
import {
  actionForMenuId,
  buildRequest,
  dispatch,
  menuIdFor,
  registerActionHandler,
} from '../../src/background/actions';
import { PixlanceError } from '../../src/shared/errors';

const click = (
  overrides: Partial<chrome.contextMenus.OnClickData>,
): chrome.contextMenus.OnClickData => ({
  menuItemId: 'pixlance-jpg',
  editable: false,
  pageUrl: 'https://example.com/page',
  srcUrl: 'https://cdn.example.com/a/photo?w=800',
  mediaType: 'image',
  frameId: 3,
  ...overrides,
});

describe('menu ids', () => {
  it('round-trips actions', () => {
    expect(actionForMenuId(menuIdFor('webp'))).toBe('webp');
    expect(actionForMenuId('pixlance-root')).toBeUndefined();
    expect(actionForMenuId('other-extension-item')).toBeUndefined();
  });
});

describe('buildRequest', () => {
  it('keeps the exact image URL, frame and tab', () => {
    const request = buildRequest(click({}), { id: 7, incognito: true } as chrome.tabs.Tab);
    expect(request).toEqual({
      action: 'jpg',
      srcUrl: 'https://cdn.example.com/a/photo?w=800',
      pageUrl: 'https://example.com/page',
      frameUrl: undefined,
      tabId: 7,
      frameId: 3,
      incognito: true,
    });
  });

  it('accepts data: and blob: sources', () => {
    expect(buildRequest(click({ srcUrl: 'data:image/png;base64,AAAA' }), undefined)?.srcUrl).toBe(
      'data:image/png;base64,AAAA',
    );
    expect(buildRequest(click({ srcUrl: 'blob:https://example.com/123' }), undefined)?.srcUrl).toBe(
      'blob:https://example.com/123',
    );
  });

  it('rejects missing, malformed and unsupported URLs', () => {
    const code = (fn: () => unknown) => {
      try {
        fn();
      } catch (error) {
        return (error as PixlanceError).code;
      }
      return 'no error';
    };
    expect(code(() => buildRequest(click({ srcUrl: undefined }), undefined))).toBe(
      'unsupported_source',
    );
    expect(code(() => buildRequest(click({ srcUrl: 'http://' }), undefined))).toBe('invalid_url');
    expect(code(() => buildRequest(click({ srcUrl: 'file:///C:/a.png' }), undefined))).toBe(
      'unsupported_source',
    );
    expect(code(() => buildRequest(click({ mediaType: 'video' }), undefined))).toBe(
      'unsupported_source',
    );
  });

  it('ignores menu items that are not Pixlance actions', () => {
    expect(buildRequest(click({ menuItemId: 'pixlance-root' }), undefined)).toBeUndefined();
  });

  it('drops invalid tab ids (e.g. -1 for non-tab contexts)', () => {
    expect(buildRequest(click({}), { id: -1 } as chrome.tabs.Tab)?.tabId).toBeUndefined();
  });
});

describe('dispatch', () => {
  it('calls the registered handler with the request', async () => {
    const handler = vi.fn(async () => undefined);
    registerActionHandler('png', handler);
    const request = buildRequest(click({ menuItemId: 'pixlance-png' }), undefined)!;
    await dispatch(request);
    expect(handler).toHaveBeenCalledWith(request);
  });
});
