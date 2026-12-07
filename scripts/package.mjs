// Release packaging: production build → bundle audit → web-ext lint → store ZIPs, source
// archive for AMO review, SHA-256 checksums and a human-readable summary in release/.
//   node scripts/package.mjs
// ZIPs are deterministic (sorted entries, fixed timestamps) so rebuilding the same commit
// yields identical files.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const releaseDir = path.join(root, 'release');
const { version } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const FIXED_TIME = new Date('2026-01-01T00:00:00Z');

function run(command, args) {
  console.log(`\n$ ${command} ${args.join(' ')}`);
  execFileSync(command, args, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
}

function listFiles(dir) {
  return readdirSync(dir)
    .flatMap((entry) => {
      const full = path.join(dir, entry);
      return statSync(full).isDirectory() ? listFiles(full) : [full];
    })
    .sort();
}

function zipFiles(entries) {
  const files = {};
  for (const [name, data] of entries) files[name] = [data, { mtime: FIXED_TIME, level: 9 }];
  return zipSync(files);
}

function zipDirectory(dir) {
  return zipFiles(
    listFiles(dir).map((file) => [
      path.relative(dir, file).split(path.sep).join('/'),
      readFileSync(file),
    ]),
  );
}

const sha256 = (data) => createHash('sha256').update(data).digest('hex');

// 1. Build and verify.
run('node', ['scripts/build.mjs', '--production']);
run('node', ['scripts/check-bundle.mjs']);
run('npx', ['web-ext', 'lint', '--source-dir', 'dist/firefox', '--warnings-as-errors']);

// 2. Packages. Only this script's own outputs are replaced: screenshots, reports and earlier
// versions' packages kept in release/ are left alone.
mkdirSync(releaseDir, { recursive: true });
for (const generated of ['SHA256SUMS.txt', 'manifest-summary.txt']) {
  rmSync(path.join(releaseDir, generated), { force: true });
}
const chromium = zipDirectory(path.join(root, 'dist/chromium'));
const firefox = zipDirectory(path.join(root, 'dist/firefox'));
// Source archive for AMO reviewers: every tracked file of the current commit.
const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean)
  .sort();
const source = zipFiles(tracked.map((file) => [file, readFileSync(path.join(root, file))]));

const packages = {
  [`pixlance-${version}-chrome.zip`]: chromium,
  [`pixlance-${version}-brave.zip`]: chromium,
  [`pixlance-${version}-edge.zip`]: chromium,
  [`pixlance-${version}-firefox.zip`]: firefox,
  [`pixlance-${version}-source.zip`]: source,
};
for (const [name, data] of Object.entries(packages))
  writeFileSync(path.join(releaseDir, name), data);

// 3. Checksums and summary.
writeFileSync(
  path.join(releaseDir, 'SHA256SUMS.txt'),
  Object.entries(packages)
    .map(([name, data]) => `${sha256(data)}  ${name}`)
    .join('\n') + '\n',
);

const summary = [`Pixlance ${version} release packages`, ''];
for (const target of ['chromium', 'firefox']) {
  const dir = path.join(root, 'dist', target);
  const manifest = JSON.parse(readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  summary.push(
    `## ${target} build (${target === 'chromium' ? 'chrome, brave, edge' : 'firefox'})`,
    `manifest_version: ${manifest.manifest_version}`,
    `version: ${manifest.version}`,
    `background: ${JSON.stringify(manifest.background)}`,
    `permissions: ${manifest.permissions.join(', ')}`,
    `host_permissions: ${manifest.host_permissions.join(', ')}`,
    ...(manifest.browser_specific_settings
      ? [`browser_specific_settings: ${JSON.stringify(manifest.browser_specific_settings)}`]
      : [`minimum_chrome_version: ${manifest.minimum_chrome_version}`]),
    'files:',
    ...listFiles(dir).map(
      (file) =>
        `  ${path.relative(dir, file).split(path.sep).join('/')} (${statSync(file).size} B)`,
    ),
    '',
  );
}
summary.push('## packages', ...Object.entries(packages).map(([n, d]) => `${n}: ${d.length} B`));
writeFileSync(path.join(releaseDir, 'manifest-summary.txt'), summary.join('\n') + '\n');

console.log(`\nRelease packages written to ${path.relative(root, releaseDir)}/`);
for (const [name, data] of Object.entries(packages)) console.log(`  ${name}  ${data.length} B`);
