/**
 * Fails the run if the tests left anything behind: files in the run's Temp folder, automation
 * folders in the system Temp folder, or running browsers. Cleans them up either way, so a leak is
 * reported once instead of piling up (see temp-guard.ts for why this matters).
 */
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import {
  killTree,
  leakCandidates,
  removeDir,
  removeSystemTransformCacheWrites,
  runTemp,
  systemTemp,
  testProcesses,
} from './temp-guard';

export default function globalTeardown(): void {
  const problems: string[] = [];

  // Not a failure: starting Playwright directly (npx, an editor) is legitimate. The cache it
  // wrote to the system Temp folder is removed so that it cannot pile up.
  const systemCache = removeSystemTransformCacheWrites();
  if (systemCache) {
    console.warn(
      `Playwright was started without scripts/playwright.mjs and compiled the tests into ` +
        `${systemCache}; removed what this run wrote there. Use npm run test:browser or ` +
        `npm run test:browsers.`,
    );
  }

  const processes = testProcesses(new Date(process.env.PIXLANCE_RUN_START ?? Date.now()));
  if (processes.length) {
    problems.push(
      `${processes.length} browser process(es) still running: ` +
        processes.map((p) => `${p.name} (${p.pid})`).join(', '),
    );
    for (const p of processes) killTree(p.pid);
  }

  const runDir = runTemp();
  const left = existsSync(runDir) ? readdirSync(runDir) : [];
  if (left.length) problems.push(`left in ${runDir}: ${left.join(', ')}`);
  try {
    removeDir(runDir);
  } catch (error) {
    problems.push(`could not remove ${runDir}: ${(error as Error).message}`);
  }

  const baseline = new Set<string>(JSON.parse(process.env.PIXLANCE_TEMP_BASELINE ?? '[]'));
  const fresh = leakCandidates(systemTemp()).filter((name) => !baseline.has(name));
  if (fresh.length) {
    problems.push(`left in ${systemTemp()}: ${fresh.join(', ')}`);
    for (const name of fresh) {
      try {
        removeDir(path.join(systemTemp(), name));
      } catch (error) {
        problems.push(`could not remove ${name}: ${(error as Error).message}`);
      }
    }
  }

  if (problems.length) {
    throw new Error(
      `Browser tests leaked temporary files or processes (cleaned up now):\n- ${problems.join('\n- ')}`,
    );
  }
}
