/**
 * Image Information window (spec §6.5, decision D-13). Receives a request id in the query
 * string, takes the stored request (image URL, tab, frame) from session storage, reads the
 * image locally and lists its properties.
 */
import { createTranslator, errorMessageKey, type MessageKey } from '../../localization/i18n';
import { activeLanguage } from '../../localization/runtime';
import { loadSettings } from '../../settings/store';
import { fetchSource, fromPrefetched, type SourceData } from '../../downloads/source';
import { fetchFromPage } from '../../downloads/page-source';
import { inspectImage, type ImageInfo, type TriState } from '../../image/inspect';
import { toPixlanceError, type ErrorCode } from '../../shared/errors';
import { formatBytes } from '../../shared/bytes';
import { parseSourceUrl } from '../../shared/url';
import { takeInfoRequest } from '../../background/info';
import { clear, el } from '../dom';

/** Errors after which reading the image from its page may still work. */
const PAGE_RETRY: ReadonlySet<ErrorCode> = new Set([
  'fetch_failed',
  'http_error',
  'access_denied',
  'permission_required',
]);
const MAX_URL_DISPLAY = 300;

interface Params {
  src: string;
  tabId?: number;
  frameId?: number;
  pageUrl?: string;
}

async function readParams(): Promise<Params | undefined> {
  const id = new URLSearchParams(location.search).get('id');
  const request = id ? await takeInfoRequest(id) : undefined;
  if (!request) return undefined;
  // Same validation as the context menu: only http(s), data: and blob: sources.
  const src = parseSourceUrl(request.srcUrl).href;
  return { src, tabId: request.tabId, frameId: request.frameId, pageUrl: request.pageUrl };
}

async function loadImage(params: Params): Promise<SourceData> {
  let firstError: unknown;
  if (!params.src.startsWith('blob:')) {
    try {
      return await fetchSource(params.src);
    } catch (error) {
      firstError = error;
      if (!PAGE_RETRY.has(toPixlanceError(error).code)) throw error;
    }
  }
  const prefetched = await fetchFromPage({
    action: 'info',
    srcUrl: params.src,
    tabId: params.tabId,
    frameId: params.frameId,
    pageUrl: params.pageUrl,
    incognito: false,
  });
  if (prefetched) return fromPrefetched(prefetched);
  throw firstError ?? toPixlanceError(new Error('The image could not be read.'));
}

function displayUrl(url: string, t: ReturnType<typeof createTranslator>): string {
  if (url.startsWith('data:')) return t('infoDataUrl');
  if (url.startsWith('blob:')) return t('infoBlobUrl');
  return url.length > MAX_URL_DISPLAY ? `${url.slice(0, MAX_URL_DISPLAY)}…` : url;
}

async function main(): Promise<void> {
  const settings = await loadSettings();
  const language = activeLanguage(settings.language);
  const t = createTranslator(language);
  document.documentElement.lang = language;
  document.title = t('infoTitle');
  const root = document.getElementById('app')!;
  const params = await readParams().catch(() => undefined);

  const header = el('h1', {}, t('infoTitle'));
  const status = el('p', { id: 'info-status', role: 'status' }, t('infoLoading'));
  root.append(header, status);
  if (!params) {
    status.textContent = t('error_unsupported_source');
    status.dataset.state = 'error';
    return;
  }

  let info: ImageInfo;
  try {
    info = await inspectImage(await loadImage(params));
  } catch (error) {
    const code = toPixlanceError(error).code;
    status.textContent = t(errorMessageKey(code));
    status.dataset.state = 'error';
    document.body.dataset.ready = 'true';
    return;
  }

  const unknown = t('infoUnknown');
  const tri = (value: TriState, yes: MessageKey, no: MessageKey) =>
    value === 'unknown' ? unknown : t(value === 'yes' ? yes : no);
  const filename = (() => {
    try {
      const segment = new URL(info.finalUrl).pathname.split('/').filter(Boolean).pop();
      return segment && /^https?:/.test(info.finalUrl) ? decodeURIComponent(segment) : unknown;
    } catch {
      return unknown;
    }
  })();

  const rows: Array<[string, MessageKey, string]> = [
    ['filename', 'infoFilename', filename],
    ['format', 'infoFormat', info.format.label],
    ['mime', 'infoMime', info.format.mime],
    ['declared-mime', 'infoDeclaredMime', info.declaredMime ?? unknown],
    [
      'dimensions',
      'infoDimensions',
      info.width && info.height
        ? t('infoPixels', { width: info.width, height: info.height })
        : unknown,
    ],
    [
      'size',
      'infoSize',
      t('infoSizeValue', {
        size: formatBytes(info.size, language),
        bytes: info.size.toLocaleString(language),
      }),
    ],
    ['transparency', 'infoTransparency', tri(info.transparency, 'infoYes', 'infoNo')],
    [
      'animation',
      'infoAnimation',
      info.animated === 'yes' && info.frames
        ? t('infoAnimatedFrames', { frames: info.frames })
        : tri(info.animated, 'infoYes', 'infoNo'),
    ],
    ['source', 'infoSource', displayUrl(params.src, t)],
  ];
  if (info.finalUrl !== params.src && /^https?:/.test(info.finalUrl)) {
    rows.push(['final-url', 'infoFinalUrl', displayUrl(info.finalUrl, t)]);
  }

  const list = el('dl', {});
  for (const [id, label, value] of rows) {
    list.append(el('dt', {}, t(label)), el('dd', { 'data-info': id }, value));
  }
  clear(root);
  root.append(header, list);
  if (info.mismatch) {
    root.append(
      el(
        'p',
        { className: 'note', 'data-info': 'mismatch' },
        t('infoMismatch', { format: info.format.label }),
      ),
    );
  }
  if (info.animated === 'yes') {
    root.append(el('p', { className: 'note' }, t('animatedInfo')));
  }
  root.append(
    el('button', { type: 'button', id: 'close', onclick: () => window.close() }, t('infoClose')),
  );
  document.body.dataset.ready = 'true';
}

main().catch(() => {
  document.body.dataset.ready = 'true';
});
