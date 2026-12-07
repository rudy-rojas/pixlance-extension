/**
 * Download feedback on the toolbar icon (decision D-12). The badge needs no permission and
 * works the same in all target browsers. The icon tooltip carries the localized detail.
 */
import { api } from '../browser/api';
import type { Translator } from '../localization/i18n';

const BADGE_CLEAR_MS = 4000;
const COLORS = { working: '#4F46E5', success: '#15803D', error: '#B91C1C' } as const;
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

export const feedback = {
  async working(t: Translator): Promise<void> {
    await setBadge('…', COLORS.working, t('feedbackWorking'));
  },
  async success(t: Translator, detail: string): Promise<void> {
    await setBadge('✓', COLORS.success, detail);
    scheduleClear(t);
  },
  async error(t: Translator, detail: string): Promise<void> {
    await setBadge('!', COLORS.error, detail);
    scheduleClear(t);
  },
};
