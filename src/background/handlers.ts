/**
 * Wires each menu action to its feature module and to user feedback.
 */
import { registerActionHandler, type ImageAction, type ImageActionRequest } from './actions';
import { logger } from '../shared/logger';
import { toPixlanceError } from '../shared/errors';
import { loadSettings } from '../settings/store';
import { filenameSuffixFor, type Settings } from '../settings/schema';
import { conversionOptions } from '../settings/quality';
import { translatorFor } from '../localization/runtime';
import { errorMessageKey, type Translator } from '../localization/i18n';
import { feedback } from '../downloads/feedback';
import {
  downloadConverted,
  downloadOriginal,
  type DownloadOutcome,
  type DownloadPreferences,
} from '../downloads/original';
import type { ConversionTarget } from '../image/convert';
import { showImageInformation } from './info';

/** Runs an action with feedback; errors are reported to the user, not rethrown. */
async function runWithFeedback(
  t: Translator,
  settings: Settings,
  task: () => Promise<string>,
): Promise<void> {
  await feedback.working(t);
  try {
    await feedback.success(t, await task(), settings.notifications);
  } catch (error) {
    const failure = toPixlanceError(error);
    logger.warn(`action failed [${failure.code}]: ${failure.message}`);
    await feedback.error(t, t(errorMessageKey(failure.code)), settings.notifications);
  }
}

/** Describes what was saved, including why a conversion kept the original file. */
export function describeOutcome(t: Translator, outcome: DownloadOutcome): string {
  const result = outcome.result;
  if (!result) return t('feedbackSavedByBrowser');
  const params = { filename: result.filename, format: result.sourceFormat.label };
  if (result.keptOriginal === 'animated') return t('feedbackAnimatedOriginal', params);
  if (result.keptOriginal === 'same_format') return t('feedbackSameFormat', params);
  if (result.flattened) return t('feedbackFlattened', params);
  return t('feedbackSaved', params);
}

export function preferencesFrom(settings: Settings): DownloadPreferences {
  return {
    saveAs: settings.saveAs,
    filenameSuffix: filenameSuffixFor(settings),
    asciiFilenames: settings.asciiFilenames,
    conflictAction: settings.conflictAction,
    browserFallback: settings.browserFallback,
  };
}

type DownloadAction = Extract<ImageAction, 'original' | 'jpg' | 'png' | 'webp'>;

const CONVERSION_TARGETS: Record<Exclude<DownloadAction, 'original'>, ConversionTarget> = {
  jpg: 'jpeg',
  png: 'png',
  webp: 'webp',
};

async function performDownload(request: ImageActionRequest, action: DownloadAction) {
  const settings = await loadSettings();
  const t = translatorFor(settings.language);
  await runWithFeedback(t, settings, async () => {
    const preferences = preferencesFrom(settings);
    const outcome =
      action === 'original'
        ? await downloadOriginal(request, preferences)
        : await downloadConverted(
            request,
            {
              target: CONVERSION_TARGETS[action],
              skipIfSameFormat: settings.skipSameFormat,
              options: conversionOptions(settings),
            },
            preferences,
          );
    return describeOutcome(t, outcome);
  });
}

export function registerDefaultHandlers(): void {
  for (const action of ['original', 'jpg', 'png', 'webp'] as const) {
    registerActionHandler(action, (request) => performDownload(request, action));
  }

  // "Quick download" uses the format chosen in settings (decision D-25).
  registerActionHandler('quick', async (request) => {
    const { quickDownload } = await loadSettings();
    if (quickDownload !== 'off') await performDownload(request, quickDownload);
  });

  registerActionHandler('info', async (request) => {
    const settings = await loadSettings();
    const t = translatorFor(settings.language);
    try {
      await showImageInformation(request);
    } catch (error) {
      const failure = toPixlanceError(error);
      logger.warn(`info window failed [${failure.code}]: ${failure.message}`);
      await feedback.error(t, t(errorMessageKey(failure.code)), settings.notifications);
    }
  });
}
