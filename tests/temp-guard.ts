/**
 * Keeps browser tests out of the system Temp folder.
 *
 * Every browser launch writes a profile: our Chromium user data dirs (`pixlance-*`),
 * geckodriver's `rust_mozprofile*`, web-ext's `firefox-profile*`, Playwright's
 * `playwright-artifacts-*`. Left behind in `%TEMP%` they once reached 3,500 folders and 580,000
 * files in a day, and Windows walks that folder file by file at every sign-in (and the antivirus
 * opens each file): signing in took 4–7 minutes.
 *
 * So `playwright.config.ts` points TMP/TEMP/TMPDIR of the whole run, inherited by every worker,
 * browser and driver, at a per-run folder in the project's `.cache/test-tmp/`. Global setup
 * notes what the system Temp folder holds; global teardown fails the run if anything was left in
 * the run folder or in the system Temp folder, or if a browser the tests started is still
 * running, and then removes and stops it. See docs/development/contributing.md.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const TEST_TMP_BASE = path.join(ROOT, '.cache', 'test-tmp');
const RUN_PREFIX = 'run-';

/**
 * Where Playwright keeps compiled config and specs. The runner picks this folder when it starts,
 * before playwright.config.ts runs, so scripts/playwright.mjs (npm run test:browser/browsers)
 * sets it; redirectTemp only reaches processes started later.
 */
export const TRANSFORM_CACHE_DIR = path.join(ROOT, '.cache', 'pw-transform');

/** Playwright's default compilation cache when PLAYWRIGHT_TRANSFORM_CACHE_DIR is not set. */
const defaultTransformCache = (tmp: string): string =>
  path.join(
    tmp,
    process.platform === 'win32'
      ? 'playwright-transform-cache'
      : `playwright-transform-cache-${process.geteuid?.()}`,
  );

/** What browser automation tools create in a Temp folder. */
export const LEAK_PATTERN =
  /^(pixlance-|pxl-|rust_mozprofile|firefox-profile|playwright-artifacts-)/;

/** The real Temp folder of the user, also after the run redirected it. */
export const systemTemp = (): string => process.env.PIXLANCE_SYSTEM_TMP ?? os.tmpdir();

/** This run's Temp folder, as set by redirectTemp. */
export const runTemp = (): string => {
  const dir = process.env.PIXLANCE_TEST_TMP;
  if (!dir) throw new Error('redirectTemp() was not called by playwright.config.ts');
  return dir;
};

/**
 * Points this process's Temp folder, and so that of every process it starts, at a folder of this
 * run inside the project. The runner calls it first; workers inherit the variables and keep them.
 */
export function redirectTemp(): string {
  if (!process.env.PIXLANCE_TEST_TMP) {
    process.env.PIXLANCE_SYSTEM_TMP = os.tmpdir();
    process.env.PIXLANCE_TEST_TMP = path.join(TEST_TMP_BASE, `${RUN_PREFIX}${process.pid}`);
    // The cache this runner already uses: the project's when started by scripts/playwright.mjs,
    // the system Temp folder's otherwise (plain `npx playwright test`, an editor extension).
    process.env.PIXLANCE_RUNNER_TRANSFORM_CACHE =
      process.env.PLAYWRIGHT_TRANSFORM_CACHE_DIR ?? defaultTransformCache(os.tmpdir());
    process.env.PIXLANCE_RUNNER_START = new Date(
      Date.now() - process.uptime() * 1000,
    ).toISOString();
  }
  const dir = process.env.PIXLANCE_TEST_TMP;
  mkdirSync(dir, { recursive: true });
  process.env.TMP = process.env.TEMP = process.env.TMPDIR = dir;
  // Workers start after this and inherit it, so whatever they compile stays in the project.
  process.env.PLAYWRIGHT_TRANSFORM_CACHE_DIR ??= TRANSFORM_CACHE_DIR;
  return dir;
}

export function removeDir(dir: string): void {
  // Windows keeps a closed browser's files locked for a moment.
  rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}

const isAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
};

/** Removes run folders of earlier runs whose runner is gone (killed before its teardown). */
export function sweepStaleRuns(): string[] {
  if (!existsSync(TEST_TMP_BASE)) return [];
  const current = path.basename(runTemp());
  const swept: string[] = [];
  for (const name of readdirSync(TEST_TMP_BASE)) {
    const pid = Number(name.slice(RUN_PREFIX.length));
    if (name === current || (name.startsWith(RUN_PREFIX) && isAlive(pid))) continue;
    removeDir(path.join(TEST_TMP_BASE, name));
    swept.push(name);
  }
  return swept;
}

/** Removes files written since `since` under `dir`, then folders left empty. */
function pruneWrittenSince(dir: string, since: number): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      pruneWrittenSince(full, since);
      if (readdirSync(full).length === 0) rmSync(full, { recursive: true, force: true });
    } else if (statSync(full).mtimeMs >= since) {
      rmSync(full, { force: true });
    }
  }
}

/**
 * A runner started without scripts/playwright.mjs compiled config and specs into the system
 * Temp folder before this config could redirect anything. Removes what this run wrote there
 * (it is only a cache, rebuilt when needed) and returns that folder; undefined if the runner
 * used the project's cache.
 */
export function removeSystemTransformCacheWrites(): string | undefined {
  const dir = process.env.PIXLANCE_RUNNER_TRANSFORM_CACHE;
  const fromSystemTemp = dir ? path.relative(systemTemp(), dir) : '..';
  if (!dir || fromSystemTemp.startsWith('..') || path.isAbsolute(fromSystemTemp)) return undefined;
  if (!existsSync(dir)) return dir;
  // A second of slack: some file systems store modification times coarsely.
  pruneWrittenSince(dir, Date.parse(process.env.PIXLANCE_RUNNER_START ?? '') - 1000 || 0);
  if (readdirSync(dir).length === 0) removeDir(dir);
  return dir;
}

/** Entries of a Temp folder that browser automation would have made. */
export const leakCandidates = (dir: string): string[] =>
  readdirSync(dir).filter((name) => LEAK_PATTERN.test(name));

export interface BrowserProcess {
  pid: number;
  name: string;
}

/**
 * Processes started by this run's tests: any whose command line names the run folder (browser
 * profiles live there), plus automation processes started since the run began whose command line
 * names a profile in the system Temp folder, and geckodriver.
 */
export function testProcesses(since: Date): BrowserProcess[] {
  const needle = runTemp();
  if (process.platform !== 'win32') {
    const out = execFileSync('ps', ['-Ao', 'pid=,args='], { encoding: 'utf8' });
    return out
      .split('\n')
      .map((line) => line.trim().match(/^(\d+)\s+(.*)$/))
      .filter((m): m is RegExpMatchArray => !!m && m[2]!.includes(needle))
      .map((m) => ({ pid: Number(m[1]), name: m[2]!.split(' ')[0]! }))
      .filter((p) => p.pid !== process.pid);
  }
  // Values travel in variables so that this query's own command line does not match.
  const script = `
    $since = [DateTime]::Parse($env:PXL_SINCE).ToLocalTime()
    $auto = '(\\\\rust_mozprofile|\\\\firefox-profile|\\\\pixlance-|\\\\playwright-artifacts-)'
    Get-CimInstance Win32_Process | Where-Object {
      $cmd = [string]$_.CommandLine
      $_.ProcessId -ne $PID -and (
        $cmd.IndexOf($env:PXL_NEEDLE, [StringComparison]::OrdinalIgnoreCase) -ge 0 -or
        ($_.CreationDate -ge $since -and ($_.Name -eq 'geckodriver.exe' -or $cmd -match $auto)))
    } | ForEach-Object { "$($_.ProcessId)\`t$($_.Name)" }`;
  const out = execFileSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', script],
    {
      encoding: 'utf8',
      env: { ...process.env, PXL_NEEDLE: needle, PXL_SINCE: since.toISOString() },
    },
  );
  return out
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const [pid, name] = line.split('\t');
      return { pid: Number(pid), name: name ?? '?' };
    });
}

export function killTree(pid: number): void {
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      process.kill(pid, 'SIGKILL');
    }
  } catch {
    // Already gone, for instance as a child of a tree killed just before.
  }
}
