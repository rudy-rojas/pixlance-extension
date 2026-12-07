/**
 * Chromium offscreen document: executes pipeline jobs on behalf of the service worker.
 * Only messages addressed to this document are handled; everything else is ignored.
 */
import { api } from '../browser/api';
import {
  OFFSCREEN_TARGET,
  type OffscreenMessage,
  type OffscreenStatus,
} from '../browser/processing-host';
import { liveObjectUrlCount, releaseObjectUrl, runJob } from '../image/pipeline';

function isOffscreenMessage(message: unknown): message is OffscreenMessage {
  return (
    typeof message === 'object' &&
    message !== null &&
    (message as { target?: unknown }).target === OFFSCREEN_TARGET
  );
}

api.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (!isOffscreenMessage(message)) return false;
  switch (message.type) {
    case 'run':
      runJob(message.job).then(sendResponse);
      return true; // async response
    case 'release':
      releaseObjectUrl(message.objectUrl);
      sendResponse(true);
      return false;
    case 'status':
      sendResponse({ liveObjectUrls: liveObjectUrlCount() } satisfies OffscreenStatus);
      return false;
  }
});
