/**
 * Settings page (spec §7). Built from a declarative field list so every control is labelled,
 * described and validated the same way. Changes are validated, saved immediately and take
 * effect without restarting the browser; a live region announces the result.
 */
import { api } from '../../browser/api';
import { hasHostAccess, onHostAccessChanged, requestHostAccess } from '../../browser/permissions';
import {
  SUPPORTED_LANGUAGES,
  createTranslator,
  type Language,
  type MessageKey,
  type Translator,
} from '../../localization/i18n';
import { activeLanguage } from '../../localization/runtime';
import {
  DEFAULT_SETTINGS,
  isValidSuffix,
  normalizeSettings,
  type Settings,
} from '../../settings/schema';
import { effectiveQuality, isValidQuality } from '../../settings/quality';
import {
  loadSettings,
  onSettingsChanged,
  resetSettings,
  updateSettings,
} from '../../settings/store';
import { clear, el, uid } from '../dom';

type SettingKey = Exclude<keyof Settings, 'version'>;

interface Option {
  value: string;
  label: MessageKey;
}

type Field =
  | {
      kind: 'select';
      key: SettingKey;
      label: MessageKey;
      help?: MessageKey;
      options: Option[];
      numeric?: boolean;
    }
  | { kind: 'toggle'; key: SettingKey; label: MessageKey; help?: MessageKey }
  | { kind: 'quality'; key: 'customJpegQuality' | 'customWebpQuality'; label: MessageKey }
  | { kind: 'color'; key: 'jpegBackground'; label: MessageKey; help?: MessageKey }
  | { kind: 'suffix'; key: 'filenameSuffix'; label: MessageKey; help?: MessageKey }
  | { kind: 'note'; text: MessageKey; label?: MessageKey }
  | { kind: 'custom'; render: (t: Translator, settings: Settings) => Node };

interface Section {
  id: string;
  title: MessageKey;
  intro?: MessageKey;
  fields: Field[];
}

const opt = (value: string, label: MessageKey): Option => ({ value, label });

const SECTIONS: Section[] = [
  {
    id: 'general',
    title: 'navGeneral',
    intro: 'generalIntro',
    fields: [
      {
        kind: 'select',
        key: 'quickDownload',
        label: 'quickDownloadLabel',
        help: 'quickDownloadHelp',
        options: [
          opt('off', 'formatOff'),
          opt('original', 'formatOriginal'),
          opt('jpg', 'formatJpg'),
          opt('png', 'formatPng'),
          opt('webp', 'formatWebp'),
        ],
      },
      {
        kind: 'toggle',
        key: 'skipSameFormat',
        label: 'skipSameFormatLabel',
        help: 'skipSameFormatHelp',
      },
      { kind: 'toggle', key: 'saveAs', label: 'saveAsLabel', help: 'saveAsHelp' },
      {
        kind: 'select',
        key: 'filenameStyle',
        label: 'filenameStyleLabel',
        options: [opt('original', 'filenameStyleOriginal'), opt('suffix', 'filenameStyleSuffix')],
      },
      {
        kind: 'suffix',
        key: 'filenameSuffix',
        label: 'filenameSuffixLabel',
        help: 'filenameSuffixHelp',
      },
      {
        kind: 'select',
        key: 'notifications',
        label: 'notificationsLabel',
        help: 'notificationsHelp',
        options: [
          opt('off', 'notificationsOff'),
          opt('errors', 'notificationsErrors'),
          opt('all', 'notificationsAll'),
        ],
      },
    ],
  },
  {
    id: 'quality',
    title: 'navQuality',
    intro: 'qualityIntro',
    fields: [
      {
        kind: 'select',
        key: 'qualityPreset',
        label: 'qualityPresetLabel',
        options: [
          opt('minimum', 'presetMinimum'),
          opt('low', 'presetLow'),
          opt('balanced', 'presetBalanced'),
          opt('high', 'presetHigh'),
          opt('very_high', 'presetVeryHigh'),
          opt('maximum', 'presetMaximum'),
          opt('custom', 'presetCustom'),
        ],
      },
      {
        kind: 'custom',
        render: (t, s) => {
          const q = effectiveQuality(s);
          return el('p', { className: 'summary', id: 'quality-summary' }, t('qualityEffective', q));
        },
      },
      { kind: 'quality', key: 'customJpegQuality', label: 'customJpegLabel' },
      { kind: 'quality', key: 'customWebpQuality', label: 'customWebpLabel' },
      { kind: 'note', text: 'lossyExplanation' },
      {
        kind: 'select',
        key: 'pngCompression',
        label: 'pngCompressionLabel',
        help: 'pngHelp',
        options: [
          opt('fast', 'pngFast'),
          opt('balanced', 'pngBalanced'),
          opt('smallest', 'pngSmallest'),
        ],
      },
    ],
  },
  {
    id: 'conversion',
    title: 'navConversion',
    intro: 'conversionIntro',
    fields: [
      {
        kind: 'color',
        key: 'jpegBackground',
        label: 'jpegBackgroundLabel',
        help: 'jpegBackgroundHelp',
      },
      {
        kind: 'toggle',
        key: 'preserveTransparency',
        label: 'preserveTransparencyLabel',
        help: 'preserveTransparencyHelp',
      },
      { kind: 'note', label: 'animatedLabel', text: 'animatedInfo' },
      {
        kind: 'select',
        key: 'svgScale',
        label: 'svgScaleLabel',
        help: 'svgHelp',
        numeric: true,
        options: [opt('1', 'svgScale1'), opt('2', 'svgScale2'), opt('4', 'svgScale4')],
      },
    ],
  },
  {
    id: 'language',
    title: 'navLanguage',
    fields: [
      {
        kind: 'select',
        key: 'language',
        label: 'languageLabel',
        options: [
          opt('auto', 'languageAuto'),
          ...SUPPORTED_LANGUAGES.map((lang) => opt(lang, `language_${lang}` as MessageKey)),
        ],
      },
      {
        kind: 'custom',
        render: (t) =>
          el(
            'p',
            { className: 'summary' },
            t('languageDetected', { language: api.i18n.getUILanguage() }),
          ),
      },
    ],
  },
  {
    id: 'advanced',
    title: 'navAdvanced',
    fields: [
      {
        kind: 'select',
        key: 'conflictAction',
        label: 'conflictActionLabel',
        options: [opt('uniquify', 'conflictUniquify'), opt('overwrite', 'conflictOverwrite')],
      },
      {
        kind: 'toggle',
        key: 'asciiFilenames',
        label: 'asciiFilenamesLabel',
        help: 'asciiFilenamesHelp',
      },
      {
        kind: 'toggle',
        key: 'browserFallback',
        label: 'browserFallbackLabel',
        help: 'browserFallbackHelp',
      },
      { kind: 'custom', render: (t) => renderHostAccess(t) },
      { kind: 'custom', render: (t) => renderReset(t) },
    ],
  },
  {
    id: 'about',
    title: 'navAbout',
    intro: 'aboutIntro',
    fields: [
      {
        kind: 'custom',
        render: (t) =>
          el(
            'div',
            { className: 'field' },
            el('span', { className: 'label' }, t('versionLabel')),
            el('span', { id: 'version' }, api.runtime.getManifest().version),
          ),
      },
      { kind: 'custom', render: (t) => renderRepository(t) },
      {
        kind: 'custom',
        render: (t) => el('p', { id: 'copyright', className: 'summary' }, t('copyrightNotice')),
      },
    ],
  },
];

/**
 * Link to the project's source code. The address comes from the manifest's homepage_url
 * (one place to change it, and no remote URL in the code bundles).
 */
function renderRepository(t: Translator): Node {
  const url = api.runtime.getManifest().homepage_url;
  if (!url || !/^https:\/\//.test(url)) return document.createDocumentFragment();
  return el(
    'div',
    { className: 'field' },
    el('span', { className: 'label' }, t('repositoryLabel')),
    el(
      'a',
      { id: 'repository', href: url, target: '_blank', rel: 'noopener noreferrer' },
      url.replace(/^https:\/\//, ''),
    ),
    el('p', { className: 'help' }, t('repositoryHelp')),
  );
}

let settings: Settings = { ...DEFAULT_SETTINGS };
let t: Translator = createTranslator('en');
let statusRegion: HTMLElement;

function announce(message: string, isError = false): void {
  statusRegion.textContent = message;
  statusRegion.dataset.state = isError ? 'error' : 'ok';
}

async function save(patch: Partial<Settings>): Promise<void> {
  settings = await updateSettings(patch);
  announce(t('statusSaved'));
  refreshDependentState();
}

/** Shows or hides controls whose relevance depends on other settings. */
function refreshDependentState(): void {
  const custom = settings.qualityPreset === 'custom';
  for (const key of ['customJpegQuality', 'customWebpQuality']) {
    document
      .querySelector<HTMLElement>(`[data-field="${key}"]`)
      ?.toggleAttribute('hidden', !custom);
  }
  document
    .querySelector<HTMLElement>('[data-field="filenameSuffix"]')
    ?.toggleAttribute('hidden', settings.filenameStyle !== 'suffix');
  const summary = document.getElementById('quality-summary');
  if (summary) summary.textContent = t('qualityEffective', effectiveQuality(settings));
}

function fieldShell(
  key: string,
  labelText: string,
  control: HTMLElement,
  help?: string,
  error?: HTMLElement,
): HTMLElement {
  const controlId = control.id || uid(key);
  control.id = controlId;
  const helpId = help ? `${controlId}-help` : undefined;
  if (helpId) control.setAttribute('aria-describedby', helpId);
  return el(
    'div',
    { className: 'field', 'data-field': key },
    el('label', { for: controlId, className: 'label' }, labelText),
    control,
    help ? el('p', { className: 'help', id: helpId }, help) : null,
    error ?? null,
  );
}

function renderField(field: Field): Node {
  switch (field.kind) {
    case 'select': {
      const select = el('select', { id: `setting-${field.key}` });
      for (const option of field.options) {
        const node = el('option', { value: option.value }, t(option.label));
        node.selected = String(settings[field.key]) === option.value;
        select.append(node);
      }
      select.addEventListener('change', () => {
        const value = field.numeric ? Number(select.value) : select.value;
        void save({ [field.key]: value } as Partial<Settings>);
      });
      return fieldShell(field.key, t(field.label), select, field.help && t(field.help));
    }
    case 'toggle': {
      const input = el('input', { type: 'checkbox', id: `setting-${field.key}`, role: 'switch' });
      input.checked = Boolean(settings[field.key]);
      input.addEventListener('change', () => {
        void save({ [field.key]: input.checked } as Partial<Settings>);
      });
      const helpId = field.help ? `setting-${field.key}-help` : undefined;
      if (helpId) input.setAttribute('aria-describedby', helpId);
      return el(
        'div',
        { className: 'field toggle', 'data-field': field.key },
        el('label', { className: 'toggle-label' }, input, el('span', {}, t(field.label))),
        field.help ? el('p', { className: 'help', id: helpId }, t(field.help)) : null,
      );
    }
    case 'quality':
    case 'suffix': {
      const isQuality = field.kind === 'quality';
      const input = el('input', {
        id: `setting-${field.key}`,
        type: isQuality ? 'number' : 'text',
        ...(isQuality ? { min: 1, max: 100, step: 1, inputmode: 'numeric' } : { maxlength: 30 }),
      });
      input.value = String(settings[field.key]);
      const error = el('p', {
        className: 'error',
        id: `setting-${field.key}-error`,
        role: 'alert',
        hidden: true,
      });
      input.addEventListener('change', () => {
        const value = isQuality ? Number(input.value) : input.value;
        const valid = isQuality ? isValidQuality(value) : isValidSuffix(value);
        error.hidden = valid;
        input.setAttribute('aria-invalid', String(!valid));
        if (!valid) {
          const reason = t(isQuality ? 'qualityRangeError' : 'suffixError');
          error.textContent = reason;
          announce(t('statusInvalid', { reason }), true);
          return;
        }
        void save({ [field.key]: value } as Partial<Settings>);
      });
      input.setAttribute('aria-errormessage', error.id);
      return fieldShell(
        field.key,
        t(field.label),
        input,
        field.kind === 'suffix' && field.help ? t(field.help) : undefined,
        error,
      );
    }
    case 'color': {
      const input = el('input', { type: 'color', id: `setting-${field.key}` });
      input.value = settings.jpegBackground;
      input.addEventListener('change', () => void save({ jpegBackground: input.value }));
      return fieldShell(field.key, t(field.label), input, field.help && t(field.help));
    }
    case 'note':
      return el(
        'div',
        { className: 'field note' },
        field.label ? el('span', { className: 'label' }, t(field.label)) : null,
        el('p', { className: 'help' }, t(field.text)),
      );
    case 'custom':
      return field.render(t, settings);
  }
}

function renderHostAccess(tr: Translator): Node {
  const container = el('div', {
    className: 'field',
    id: 'host-access',
    'data-field': 'hostAccess',
  });
  const render = async () => {
    const granted = await hasHostAccess();
    clear(container);
    container.append(
      el('span', { className: 'label' }, tr('hostAccessLabel')),
      el(
        'p',
        { className: granted ? 'help' : 'help warning' },
        tr(granted ? 'hostAccessGranted' : 'hostAccessMissing'),
      ),
    );
    if (!granted) {
      container.append(
        el(
          'button',
          {
            type: 'button',
            id: 'grant-access',
            onclick: () => {
              void requestHostAccess().then(render);
            },
          },
          tr('hostAccessGrant'),
        ),
      );
    }
  };
  void render();
  return container;
}

function renderReset(tr: Translator): Node {
  let armed = false;
  const button = el(
    'button',
    { type: 'button', id: 'reset', className: 'danger' },
    tr('resetButton'),
  );
  button.addEventListener('click', async () => {
    // Two-step confirmation without blocking browser dialogs.
    if (!armed) {
      armed = true;
      button.textContent = tr('resetConfirm');
      return;
    }
    settings = await resetSettings();
    render();
    announce(t('resetDone'));
    document.getElementById('reset')?.focus();
  });
  button.addEventListener('blur', () => {
    armed = false;
    button.textContent = tr('resetButton');
  });
  return el(
    'div',
    { className: 'field' },
    el('span', { className: 'label' }, tr('resetLabel')),
    el('p', { className: 'help' }, tr('resetHelp')),
    button,
  );
}

function render(): void {
  const language: Language = activeLanguage(settings.language);
  t = createTranslator(language);
  document.documentElement.lang = language;
  document.title = t('optionsTitle');

  const root = document.getElementById('app')!;
  clear(root);
  statusRegion = el('p', { id: 'status', role: 'status', 'aria-live': 'polite' });

  const nav = el(
    'nav',
    { 'aria-label': t('optionsTitle') },
    el('ul', {}, ...SECTIONS.map((s) => el('li', {}, el('a', { href: `#${s.id}` }, t(s.title))))),
  );
  const main = el(
    'main',
    {},
    ...SECTIONS.map((section) =>
      el(
        'section',
        { id: section.id, 'aria-labelledby': `${section.id}-title` },
        el('h2', { id: `${section.id}-title` }, t(section.title)),
        section.intro ? el('p', { className: 'intro' }, t(section.intro)) : null,
        ...section.fields.map(renderField),
      ),
    ),
  );
  root.append(
    el(
      'header',
      {},
      el('img', { src: '../icons/icon-48.png', alt: '', width: 40, height: 40 }),
      el(
        'div',
        {},
        el('h1', {}, t('optionsTitle')),
        el('p', { className: 'tagline' }, t('privacyNote')),
      ),
    ),
    el('div', { className: 'layout' }, nav, main),
    statusRegion,
  );
  refreshDependentState();
}

async function init(): Promise<void> {
  settings = await loadSettings();
  render();
  // Keep the page in sync with changes made elsewhere (another tab, sync, reset).
  onSettingsChanged((next) => {
    const languageChanged = next.language !== settings.language;
    settings = normalizeSettings(next);
    if (languageChanged) render();
    else refreshDependentState();
  });
  onHostAccessChanged(() => render());
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  document.body.dataset.ready = 'true';
}

void init();
