// Scratch folders for scripts. They live in the project's .cache/ (gitignored), never in the
// system Temp folder: Windows walks that folder file by file at every sign-in, and browser
// profiles and node_modules copies left there once made signing in take minutes (see
// tests/temp-guard.ts). Each folder is removed when the script ends, also after an error or
// Ctrl+C; if the process is killed outright, the next run removes it.

import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const CACHE = path.join(ROOT, '.cache');

const owned = new Set();

const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};

export function removeDir(dir) {
  // Windows keeps a closed browser's files locked for a moment.
  rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}

process.on('exit', () => {
  for (const dir of owned) {
    try {
      removeDir(dir);
    } catch (error) {
      console.error(`Could not remove ${dir}: ${error.message}`);
    }
  }
});

const onInterrupt = [];
/** Registers async work (such as closing a browser) to finish before exiting on Ctrl+C. */
export const beforeInterruptExit = (fn) => onInterrupt.push(fn);
let interrupted = false;
// Without a handler, Ctrl+C ends Node without running 'exit' handlers.
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
  process.on(signal, async () => {
    if (interrupted) return;
    interrupted = true;
    await Promise.allSettled(onInterrupt.map((fn) => fn()));
    process.exit(130);
  });
}

/**
 * Creates .cache/<area>/<name>-<pid>-XXXXXX, removed when the process exits. Folders of earlier
 * runs whose process is gone (it was killed) are removed first. With
 * redirectTemp, the process and everything it starts (browsers, npm) use it as their Temp folder.
 */
export function scratchDir(area, name, { redirectTemp = false } = {}) {
  const base = path.join(CACHE, area);
  mkdirSync(base, { recursive: true });
  for (const entry of readdirSync(base)) {
    const pid = Number(entry.slice(name.length + 1).split('-')[0]);
    if (entry.startsWith(`${name}-`) && !isAlive(pid)) removeDir(path.join(base, entry));
  }
  const dir = mkdtempSync(path.join(base, `${name}-${process.pid}-`));
  owned.add(dir);
  if (redirectTemp) {
    const tmp = path.join(dir, 'tmp');
    mkdirSync(tmp);
    process.env.TMP = process.env.TEMP = process.env.TMPDIR = tmp;
  }
  return dir;
}
