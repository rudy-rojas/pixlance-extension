/**
 * Wires each menu action to its feature module and to user feedback.
 * Conversion and information handlers are attached by the phases that implement them.
 */
import { IMAGE_ACTIONS, registerActionHandler, type ImageAction } from './actions';
import { logger } from '../shared/logger';
import { toPixlanceError } from '../shared/errors';
import { loadSettings } from '../settings/store';
import { translatorFor } from '../localization/runtime';
import { errorMessageKey, type Translator } from '../localization/i18n';
import { feedback } from '../downloads/feedback';
import { downloadOriginal } from '../downloads/original';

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

const IMPLEMENTED: ReadonlySet<ImageAction> = new Set(['original']);

export function registerDefaultHandlers(): void {
  registerActionHandler('original', async (request) => {
    const settings = await loadSettings();
    const t = translatorFor(settings.language);
    await runWithFeedback(t, async () => {
      const outcome = await downloadOriginal(request, { saveAs: false, filenameSuffix: '' });
      return outcome.result
        ? t('feedbackSaved', { filename: outcome.result.filename })
        : t('feedbackSavedByBrowser');
    });
  });

  for (const action of IMAGE_ACTIONS.filter((a) => !IMPLEMENTED.has(a))) {
    registerActionHandler(action, async (request) => {
      logger.info(`action "${action}" requested for ${request.srcUrl.slice(0, 120)}`);
    });
  }
}
