// Installs dist/firefox as a temporary add-on in the locally installed Firefox (headless,
// throw-away profile) through web-ext and reports whether installation succeeded.
//   node scripts/verify-firefox-load.mjs [--firefox=<path to firefox.exe>] [--dir=<build>]
// The profile and Firefox's temporary files go to .cache/verify-firefox/ and are removed at the
// end, also on failure or Ctrl+C (see scripts/lib/scratch.mjs).

import path from 'node:path';
import { cmd } from 'web-ext';
import { ROOT, beforeInterruptExit, scratchDir } from './lib/scratch.mjs';

const firefoxArg = process.argv.find((a) => a.startsWith('--firefox='));
const firefox = firefoxArg ? firefoxArg.slice('--firefox='.length) : 'firefox';
const dirArg = process.argv.find((a) => a.startsWith('--dir='));
const sourceDir = path.resolve(
  dirArg ? dirArg.slice('--dir='.length) : path.join(ROOT, 'dist/firefox'),
);
const TIMEOUT_MS = 60_000;

const scratch = scratchDir('verify-firefox', 'run', { redirectTemp: true });

let runner;
let timer;
beforeInterruptExit(() => runner?.exit());
// web-ext reports a Firefox that cannot start (wrong path) by throwing outside its promise.
process.on('uncaughtException', (error) => {
  console.log(`FAIL: ${error.message}`);
  process.exit(1);
});
try {
  // web-ext resolves once Firefox has installed the add-on, and rejects if it could not.
  runner = await Promise.race([
    cmd.run(
      {
        sourceDir,
        firefox,
        // An explicit profile kept in place, instead of web-ext's own copy in the Temp folder.
        firefoxProfile: path.join(scratch, 'profile'),
        profileCreateIfMissing: true,
        keepProfileChanges: true,
        noReload: true,
        noInput: true,
        args: ['-headless'],
      },
      { shouldExitProgram: false },
    ),
    new Promise((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`no install confirmation within ${TIMEOUT_MS} ms`)),
        TIMEOUT_MS,
      );
    }),
  ]);
  console.log(`PASS: Firefox installed ${sourceDir} as a temporary add-on`);
} catch (error) {
  console.log(`FAIL: ${error.message}`);
  process.exitCode = 1;
} finally {
  clearTimeout(timer);
  await runner?.exit();
}
// The 'exit' handler of scratch.mjs removes the profile once Firefox is gone.
process.exit();
