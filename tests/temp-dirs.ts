/**
 * Temporary directories for browser tests: profiles and download folders. They are made in the
 * run's Temp folder, which playwright.config.ts points inside the project (see temp-guard.ts),
 * and removed when their browser closes; any still present when the process exits are removed
 * then. Global teardown fails the run if one is left anyway.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const pending = new Set<string>();

process.on('exit', () => {
  for (const dir of pending) {
    try {
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      // Global teardown reports and removes it.
    }
  }
});

/** Creates an empty directory in the run's Temp folder, to be removed later. */
export function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  pending.add(dir);
  return dir;
}

/** Removes a directory from makeTempDir; if it is still locked, it is retried at exit. */
export function removeTempDir(dir: string): void {
  try {
    // A browser can hold its profile files for a moment after closing.
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    pending.delete(dir);
  } catch {
    // Left in `pending`: the exit handler tries again.
  }
}
