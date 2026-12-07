/**
 * ProcessingHost hides where image work happens (decision D-04):
 * - Chromium: the MV3 service worker has no DOM, so jobs run in an offscreen document.
 * - Firefox: the MV3 event page has a DOM, so jobs run in-process.
 */
import { api } from './api';
import { OFFSCREEN_IDLE_MS } from '../shared/limits';
import { logger } from '../shared/logger';
import type { Job, JobResult } from '../image/pipeline';

export interface ProcessingHost {
  run(job: Job): Promise<JobResult>;
  release(objectUrl: string): Promise<void>;
}

export const OFFSCREEN_TARGET = 'pixlance-offscreen';
const OFFSCREEN_PATH = 'offscreen/index.html';

export type OffscreenMessage =
  | { target: typeof OFFSCREEN_TARGET; type: 'run'; job: Job }
  | { target: typeof OFFSCREEN_TARGET; type: 'release'; objectUrl: string }
  | { target: typeof OFFSCREEN_TARGET; type: 'status' };

export interface OffscreenStatus {
  liveObjectUrls: number;
}

function createOffscreenHost(): ProcessingHost {
  let creating: Promise<void> | undefined;
  let activeJobs = 0;
  let outstandingUrls = 0;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;

  async function ensureDocument(): Promise<void> {
    const url = api.runtime.getURL(OFFSCREEN_PATH);
    const contexts = await api.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT' as chrome.runtime.ContextType],
      documentUrls: [url],
    });
    if (contexts.length > 0) return;
    creating ??= api.offscreen
      .createDocument({
        url: OFFSCREEN_PATH,
        reasons: ['BLOBS', 'DOM_PARSER'] as chrome.offscreen.Reason[],
        justification: 'Decode and convert images locally and create files to download.',
      })
      .finally(() => {
        creating = undefined;
      });
    await creating;
  }

  function scheduleClose(): void {
    if (idleTimer) clearTimeout(idleTimer);
    if (activeJobs > 0 || outstandingUrls > 0) return;
    idleTimer = setTimeout(() => {
      if (activeJobs > 0 || outstandingUrls > 0) return;
      api.offscreen.closeDocument().catch(() => undefined);
    }, OFFSCREEN_IDLE_MS);
  }

  async function send<T>(message: OffscreenMessage): Promise<T> {
    await ensureDocument();
    return (await api.runtime.sendMessage(message)) as T;
  }

  return {
    async run(job) {
      activeJobs++;
      if (idleTimer) clearTimeout(idleTimer);
      try {
        const result = await send<JobResult>({ target: OFFSCREEN_TARGET, type: 'run', job });
        if (result.ok) outstandingUrls++;
        return result;
      } finally {
        activeJobs--;
        scheduleClose();
      }
    },
    async release(objectUrl) {
      outstandingUrls = Math.max(0, outstandingUrls - 1);
      try {
        await send({ target: OFFSCREEN_TARGET, type: 'release', objectUrl });
      } catch (error) {
        logger.debug('release skipped', error);
      }
      scheduleClose();
    },
  };
}

function createInProcessHost(): ProcessingHost {
  // Loaded lazily so the module graph stays identical for both targets.
  const pipeline = import('../image/pipeline');
  return {
    async run(job) {
      return (await pipeline).runJob(job);
    },
    async release(objectUrl) {
      (await pipeline).releaseObjectUrl(objectUrl);
    },
  };
}

// `__TARGET__` is replaced at build time, so esbuild drops the other implementation and the
// Firefox bundle never references the Chromium-only offscreen API (and vice versa).
export const processingHost: ProcessingHost =
  __TARGET__ === 'firefox' ? createInProcessHost() : createOffscreenHost();
