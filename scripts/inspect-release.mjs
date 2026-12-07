// Inspects release ZIPs: extracts them to <out-dir> (folders "chromium" and "firefox"),
// checks manifest/version/contents and that checksums match.
//   node scripts/inspect-release.mjs <out-dir>

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.resolve(process.argv[2] ?? path.join(root, 'release', 'extracted'));
const { version } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const release = path.join(root, 'release');
const problems = [];

const sums = Object.fromEntries(
  readFileSync(path.join(release, 'SHA256SUMS.txt'), 'utf8')
    .trim()
    .split('\n')
    .map((line) => line.split(/\s+/).reverse()),
);

rmSync(outDir, { recursive: true, force: true });
const PACKAGES = { chromium: 'chrome-edge-brave', firefox: 'firefox' };
for (const [target, label] of Object.entries(PACKAGES)) {
  const name = `pixlance-${version}-${label}.zip`;
  const data = readFileSync(path.join(release, name));
  if (createHash('sha256').update(data).digest('hex') !== sums[name]) {
    problems.push(`${name}: checksum mismatch`);
  }
  const files = unzipSync(data);
  const names = Object.keys(files).sort();
  const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']));
  if (manifest.version !== version) problems.push(`${name}: version ${manifest.version}`);
  if (manifest.manifest_version !== 3) problems.push(`${name}: not MV3`);
  if (names.some((n) => n.startsWith('testing/') || n.endsWith('.map'))) {
    problems.push(`${name}: development files included`);
  }
  for (const required of [
    'background.js',
    'options/index.html',
    'info/index.html',
    'icons/icon-128.png',
    '_locales/en/messages.json',
    '_locales/es/messages.json',
    'LICENSE',
    'THIRD_PARTY_NOTICES.txt',
  ]) {
    if (!names.includes(required)) problems.push(`${name}: missing ${required}`);
  }
  const isFirefox = target === 'firefox';
  if (isFirefox !== Boolean(manifest.browser_specific_settings)) {
    problems.push(`${name}: wrong build variant`);
  }
  const dir = path.join(outDir, target);
  for (const [file, content] of Object.entries(files)) {
    const full = path.join(dir, file);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  console.log(
    `${name}: ${names.length} files, manifest ${manifest.version}, ${isFirefox ? 'firefox' : 'chromium'} build`,
  );
}

if (problems.length) {
  console.error(`\nRelease inspection failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`\nRelease inspection passed. Extracted to ${outDir}`);
