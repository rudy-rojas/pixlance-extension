// Checks that a release's source archive rebuilds its store packages exactly, as AMO reviewers
// do: extracts release/pixlance-<version>-source.zip, runs `npm ci` and `npm run build:prod` in
// it, and compares the build with every package of that version in release/.
//   node scripts/verify-reproducible.mjs [version]        (default: package.json version)
//
// This is the official procedure; do not improvise it by hand. Everything (the extracted
// sources, ~13,000 node_modules files, npm's and the build's temporary files) stays in
// .cache/repro/ and is removed at the end, also on failure or Ctrl+C; never in the system Temp
// folder (see scripts/lib/scratch.mjs).

import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { unzipSync } from 'fflate';
import { ROOT, removeDir, scratchDir } from './lib/scratch.mjs';

const version =
  process.argv[2] ?? JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const release = path.join(ROOT, 'release');
const sourceZip = path.join(release, `pixlance-${version}-source.zip`);
if (!existsSync(sourceZip)) {
  console.error(`Not found: ${path.relative(ROOT, sourceZip)} (run npm run package first)`);
  process.exit(2);
}
const packages = readdirSync(release).filter(
  (name) =>
    name.startsWith(`pixlance-${version}-`) &&
    name.endsWith('.zip') &&
    name !== path.basename(sourceZip),
);

function listFiles(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

const work = scratchDir('repro', `v${version}`, { redirectTemp: true });
const src = path.join(work, 'src');
const problems = [];
try {
  // 1. Extract, refusing entries that would land outside the folder.
  for (const [name, data] of Object.entries(unzipSync(readFileSync(sourceZip)))) {
    const target = path.resolve(src, name);
    if (!target.startsWith(src + path.sep)) throw new Error(`unsafe path in archive: ${name}`);
    if (name.endsWith('/')) continue;
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, data);
  }

  // 2. Install and build exactly as the reviewer instructions say.
  for (const command of ['npm ci --no-audit --no-fund', 'npm run build:prod']) {
    console.log(`\n$ ${command}`);
    execSync(command, {
      cwd: src,
      stdio: 'inherit',
      env: { ...process.env, npm_config_update_notifier: 'false' },
    });
  }

  // 3. Compare every published package with the fresh build.
  if (!packages.length) problems.push(`no packages of ${version} in release/`);
  for (const name of packages) {
    const target = /-firefox\.zip$/.test(name) ? 'firefox' : 'chromium';
    const built = path.join(src, 'dist', target);
    const published = unzipSync(readFileSync(path.join(release, name)));
    const builtFiles = listFiles(built).map((f) =>
      path.relative(built, f).split(path.sep).join('/'),
    );
    const names = new Set([...Object.keys(published), ...builtFiles]);
    let identical = 0;
    for (const file of [...names].sort()) {
      const a = published[file];
      const b = builtFiles.includes(file) ? readFileSync(path.join(built, file)) : undefined;
      if (!a) problems.push(`${name}: ${file} is built but not in the package`);
      else if (!b) problems.push(`${name}: ${file} is in the package but not built`);
      else if (!Buffer.from(a).equals(b)) problems.push(`${name}: ${file} differs`);
      else identical++;
    }
    console.log(`${name}: ${identical}/${names.size} files identical to dist/${target}`);
  }
} catch (error) {
  problems.push(error.message);
} finally {
  console.log(`\nRemoving ${path.relative(ROOT, work)}`);
  removeDir(work);
}

if (problems.length) {
  console.error(`\nReproducibility check failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`\nThe ${version} source archive reproduces all ${packages.length} packages exactly.`);
