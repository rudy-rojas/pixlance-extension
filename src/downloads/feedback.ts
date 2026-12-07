/**
 * Download feedback (decision D-12):
 * - toolbar badge and tooltip, always (no permission needed, identical in all browsers);
 * - optional system notifications, controlled by the "Download feedback" setting.
 */
import { api } from '../browser/api';
import { logger } from '../shared/logger';
import type { Translator } from '../localization/i18n';
import type { NotificationMode } from '../settings/schema';

const BADGE_CLEAR_MS = 4000;
const COLORS = { working: '#4F46E5', success: '#15803D', error: '#B91C1C' } as const;
const NOTIFICATION_ICON = 'icons/icon-128.png';
let clearTimer: ReturnType<typeof setTimeout> | undefined;

async function setBadge(text: string, color: string, title: string): Promise<void> {
  if (clearTimer) clearTimeout(clearTimer);
  await Promise.all([
    api.action.setBadgeBackgroundColor({ color }),
    api.action.setBadgeText({ text }),
    api.action.setTitle({ title }),
  ]);
}

function scheduleClear(t: Translator): void {
  clearTimer = setTimeout(() => {
    void api.action.setBadgeText({ text: '' });
    void api.action.setTitle({ title: t('extName') });
  }, BADGE_CLEAR_MS);
}

async function notify(t: Translator, message: string): Promise<void> {
  try {
    await api.notifications.create({
      type: 'basic',
      iconUrl: api.runtime.getURL(NOTIFICATION_ICON),
      title: t('menuRoot'),
      // Feedback strings start with "Pixlance: "; the notification title already says it.
      message: message.replace(/^Pixlance:\s*/, ''),
    });
  } catch (error) {
    // Notifications can be disabled at OS level; the badge still reports the result.
    logger.debug('notification failed', error);
  }
}

export const feedback = {
  async working(t: Translator): Promise<void> {
    await setBadge('…', COLORS.working, t('feedbackWorking'));
  },
  async success(t: Translator, detail: string, mode: NotificationMode = 'off'): Promise<void> {
    await setBadge('✓', COLORS.success, detail);
    scheduleClear(t);
    if (mode === 'all') await notify(t, detail);
  },
  async error(t: Translator, detail: string, mode: NotificationMode = 'off'): Promise<void> {
    await setBadge('!', COLORS.error, detail);
    scheduleClear(t);
    if (mode !== 'off') await notify(t, detail);
  },
};
