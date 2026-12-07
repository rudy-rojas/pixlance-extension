// Audits production builds in dist/<target>: no development code, no unsafe constructs,
// no remote endpoints, exact permission set. Run after `npm run build:prod`.
//   node scripts/check-bundle.mjs

import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const EXPECTED_PERMISSIONS = {
  chromium: [
    'activeTab',
    'contextMenus',
    'downloads',
    'notifications',
    'offscreen',
    'scripting',
    'storage',
  ],
  firefox: ['activeTab', 'contextMenus', 'downloads', 'notifications', 'scripting', 'storage'],
};
const EXPECTED_HOSTS = ['<all_urls>'];

/** Patterns that must never appear in shipped code. */
const FORBIDDEN_CODE = [
  [/__pixlanceTest/, 'development test hooks'],
  [/pixlance-test/, 'development test messages'],
  [/\beval\s*\(/, 'eval()'],
  [/new\s+Function\s*\(/, 'new Function()'],
  [/\.innerHTML\s*=/, 'innerHTML assignment'],
  [/\.outerHTML\s*=/, 'outerHTML assignment'],
  [/insertAdjacentHTML/, 'insertAdjacentHTML'],
  [/document\.write\s*\(/, 'document.write'],
  [/sourceMappingURL/, 'source map reference'],
];

/** Absolute URLs allowed in code (specification namespaces, never fetched). */
const ALLOWED_URLS = [/^http:\/\/www\.w3\.org\//, /^http:\/\/localhost$/];

function files(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

const problems = [];
const sameSet = (a, b) =>
  a.length === b.length && [...a].sort().every((v, i) => v === [...b].sort()[i]);

for (const target of ['chromium', 'firefox']) {
  const dir = path.join(root, 'dist', target);
  const all = files(dir).map((f) => path.relative(dir, f).split(path.sep).join('/'));
  const manifest = JSON.parse(readFileSync(path.join(dir, 'manifest.json'), 'utf8'));

  if (all.some((f) => f.startsWith('testing/'))) problems.push(`${target}: testing page shipped`);
  if (all.some((f) => f.endsWith('.map'))) problems.push(`${target}: source maps shipped`);
  if (!sameSet(manifest.permissions ?? [], EXPECTED_PERMISSIONS[target])) {
    problems.push(`${target}: unexpected permissions ${JSON.stringify(manifest.permissions)}`);
  }
  if (!sameSet(manifest.host_permissions ?? [], EXPECTED_HOSTS)) {
    problems.push(
      `${target}: unexpected host permissions ${JSON.stringify(manifest.host_permissions)}`,
    );
  }
  for (const key of [
    'content_security_policy',
    'web_accessible_resources',
    'externally_connectable',
    'content_scripts',
    'update_url',
  ]) {
    if (key in manifest) problems.push(`${target}: manifest declares ${key}`);
  }

  for (const file of all.filter((f) => /\.(js|html|css)$/.test(f))) {
    const text = readFileSync(path.join(dir, file), 'utf8');
    for (const [pattern, label] of FORBIDDEN_CODE) {
      if (pattern.test(text)) problems.push(`${target}/${file}: contains ${label}`);
    }
    for (const [url] of text.matchAll(/https?:\/\/[^\s'"`)<>]+/g)) {
      if (!ALLOWED_URLS.some((allowed) => allowed.test(url))) {
        problems.push(`${target}/${file}: remote URL ${url}`);
      }
    }
  }

  const size = all.reduce((sum, f) => sum + statSync(path.join(dir, f)).size, 0);
  console.log(`${target}: ${all.length} files, ${(size / 1024).toFixed(1)} KiB`);
  for (const f of all.filter((f) => f.endsWith('.js'))) {
    console.log(`  ${f}: ${(statSync(path.join(dir, f)).size / 1024).toFixed(1)} KiB`);
  }
}

if (problems.length > 0) {
  console.error(`\nBundle audit failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log('\nBundle audit passed.');
