/**
 * Wires each menu action to its feature module and to user feedback.
 */
import { registerActionHandler, type ImageAction } from './actions';
import { logger } from '../shared/logger';
import { toPixlanceError } from '../shared/errors';
import { loadSettings } from '../settings/store';
import {
  BALANCED_JPEG_QUALITY,
  BALANCED_PNG_LEVEL,
  BALANCED_WEBP_QUALITY,
  DEFAULT_JPEG_BACKGROUND,
  DEFAULT_SVG_SCALE,
} from '../settings/quality';
import { translatorFor } from '../localization/runtime';
import { errorMessageKey, type Translator } from '../localization/i18n';
import { feedback } from '../downloads/feedback';
import { downloadConverted, downloadOriginal, type DownloadOutcome } from '../downloads/original';
import type { ConversionTarget } from '../image/convert';

/** Runs an action with badge feedback; errors are reported to the user, not rethrown. */
async function runWithFeedback(t: Translator, task: () => Promise<string>): Promise<void> {
  await feedback.working(t);
  try {
    await feedback.success(t, await task());
  } catch (error) {
    const failure = toPixlanceError(error);
    logger.warn(`action failed [${failure.code}]: ${failure.message}`);
    await feedback.error(t, t(errorMessageKey(failure.code)));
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

const CONVERSION_TARGETS: Record<Extract<ImageAction, 'jpg' | 'png' | 'webp'>, ConversionTarget> = {
  jpg: 'jpeg',
  png: 'png',
  webp: 'webp',
};

export function registerDefaultHandlers(): void {
  registerActionHandler('original', async (request) => {
    const settings = await loadSettings();
    const t = translatorFor(settings.language);
    await runWithFeedback(t, async () =>
      describeOutcome(t, await downloadOriginal(request, { saveAs: false, filenameSuffix: '' })),
    );
  });

  for (const [action, target] of Object.entries(CONVERSION_TARGETS)) {
    registerActionHandler(action as ImageAction, async (request) => {
      const settings = await loadSettings();
      const t = translatorFor(settings.language);
      await runWithFeedback(t, async () =>
        describeOutcome(
          t,
          await downloadConverted(
            request,
            {
              target,
              skipIfSameFormat: true,
              options: {
                jpegQuality: BALANCED_JPEG_QUALITY,
                webpQuality: BALANCED_WEBP_QUALITY,
                pngLevel: BALANCED_PNG_LEVEL,
                jpegBackground: DEFAULT_JPEG_BACKGROUND,
                svgScale: DEFAULT_SVG_SCALE,
              },
            },
            { saveAs: false, filenameSuffix: '' },
          ),
        ),
      );
    });
  }

  registerActionHandler('info', async (request) => {
    logger.info(`action "info" requested for ${request.srcUrl.slice(0, 120)}`);
  });
}
