// Installs dist/firefox as a temporary add-on in the locally installed Firefox (headless,
// throw-away profile) through web-ext and reports whether installation succeeded.
//   node scripts/verify-firefox-load.mjs [--firefox=<path to firefox.exe>]

import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const firefoxArg = process.argv.find((a) => a.startsWith('--firefox='));
const firefox = firefoxArg ? firefoxArg.split('=')[1] : 'firefox';
const dirArg = process.argv.find((a) => a.startsWith('--dir='));
const sourceDir = path.resolve(
  dirArg ? dirArg.slice('--dir='.length) : path.join(root, 'dist/firefox'),
);
const TIMEOUT_MS = 60_000;

const child = spawn(
  process.execPath,
  [
    path.join(root, 'node_modules/web-ext/bin/web-ext.js'),
    'run',
    '--source-dir',
    sourceDir,
    '--firefox',
    firefox,
    '--no-reload',
    '--no-input',
    '--arg=-headless',
  ],
  { cwd: root },
);

let output = '';
const finish = (code, message) => {
  console.log(message);
  child.kill();
  process.exit(code);
};
const timer = setTimeout(
  () => finish(1, `FAIL: no install confirmation within ${TIMEOUT_MS} ms`),
  TIMEOUT_MS,
);

const onData = (chunk) => {
  output += chunk.toString();
  const installed = output.match(/Installed .* as a temporary add-on/);
  if (installed) {
    clearTimeout(timer);
    finish(0, `PASS: ${installed[0]}`);
  }
  if (/error/i.test(chunk.toString())) process.stderr.write(chunk);
};
child.stdout.on('data', onData);
child.stderr.on('data', onData);
child.on('exit', (code) => {
  clearTimeout(timer);
  console.log(output.slice(-2000));
  process.exit(code === 0 ? 1 : (code ?? 1));
});
