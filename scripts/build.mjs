// Pixlance build: bundles TypeScript with esbuild and assembles one unpacked extension per
// target in dist/<target>/.
//   node scripts/build.mjs [--target=chromium|firefox] [--watch] [--production]

import { build, context } from 'esbuild';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TARGETS, buildManifest } from './lib/manifest.mjs';
import { manifestMessageKeys, pageEntries, scriptEntries } from './build.config.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = new Map(
  process.argv.slice(2).map((arg) => {
    const [key, value = 'true'] = arg.replace(/^--/, '').split('=');
    return [key, value];
  }),
);
const watch = args.get('watch') === 'true';
const production = args.get('production') === 'true';
const requestedTarget = args.get('target');
if (requestedTarget && !TARGETS.includes(requestedTarget)) {
  throw new Error(`Unknown target "${requestedTarget}". Expected one of: ${TARGETS.join(', ')}`);
}
const targets = requestedTarget ? [requestedTarget] : TARGETS;

const pagesFor = (target) =>
  pageEntries.filter((p) => p.targets.includes(target) && !(production && p.devOnly));

const readJson = async (file) => JSON.parse(await readFile(path.join(root, file), 'utf8'));

/** Bundled runtime dependencies whose licenses require their notice in every copy. */
const BUNDLED_DEPENDENCIES = ['fflate'];

/** Pixlance's license plus the notices of third-party code bundled into the scripts. */
async function writeLegalFiles(outDir) {
  await cp(path.join(root, 'LICENSE'), path.join(outDir, 'LICENSE'));
  const sections = [
    'Pixlance includes the following third-party software.',
    'Notices are reproduced as required by their licenses.',
  ];
  for (const name of BUNDLED_DEPENDENCIES) {
    const dir = path.join(root, 'node_modules', name);
    const pkg = JSON.parse(await readFile(path.join(dir, 'package.json'), 'utf8'));
    const license = (await readFile(path.join(dir, 'LICENSE'), 'utf8')).trim();
    sections.push(`${'-'.repeat(72)}\n${name} ${pkg.version} (${pkg.license})\n\n${license}`);
  }
  await writeFile(
    path.join(outDir, 'THIRD_PARTY_NOTICES.txt'),
    `${sections.join('\n\n').replace(/\r\n/g, '\n')}\n`,
  );
}

async function writeLocales(outDir) {
  const localesDir = path.join(root, 'src/localization/locales');
  for (const file of await readdir(localesDir)) {
    if (!file.endsWith('.json')) continue;
    const lang = path.basename(file, '.json');
    const catalog = await readJson(`src/localization/locales/${file}`);
    const messages = {};
    for (const key of manifestMessageKeys) {
      if (typeof catalog[key] !== 'string') {
        throw new Error(`Locale ${lang} is missing manifest key "${key}"`);
      }
      messages[key] = { message: catalog[key] };
    }
    const dir = path.join(outDir, '_locales', lang);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'messages.json'), `${JSON.stringify(messages, null, 2)}\n`);
  }
}

async function writeStatic(target, outDir) {
  const pkg = await readJson('package.json');
  const manifest = buildManifest({
    base: await readJson('manifests/base.json'),
    overlay: await readJson(`manifests/${target}/manifest.json`),
    version: pkg.version,
    target,
  });
  await writeFile(path.join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  await cp(path.join(root, 'public/icons'), path.join(outDir, 'icons'), {
    recursive: true,
    filter: (src) => !src.endsWith('.svg'),
  });
  await writeLocales(outDir);
  await writeLegalFiles(outDir);
  for (const page of pagesFor(target)) {
    const pageOut = path.join(outDir, page.name);
    await mkdir(pageOut, { recursive: true });
    for (const asset of ['index.html', 'style.css']) {
      const src = path.join(root, page.dir, asset);
      if (existsSync(src)) await cp(src, path.join(pageOut, asset));
    }
  }
}

function esbuildOptions(target, outDir) {
  const entryPoints = [
    ...scriptEntries
      .filter((e) => e.targets.includes(target))
      .map((e) => ({ in: e.in, out: e.out })),
    ...pagesFor(target).map((p) => ({ in: `${p.dir}/main.ts`, out: `${p.name}/main` })),
  ];
  return {
    absWorkingDir: root,
    entryPoints,
    outdir: outDir,
    bundle: true,
    // IIFE works for both Chromium service workers and Firefox event pages.
    format: 'iife',
    target: ['chrome116', 'firefox140'],
    // Readable output keeps AMO source review straightforward.
    minify: false,
    sourcemap: production ? false : 'linked',
    legalComments: 'none',
    define: {
      __TARGET__: JSON.stringify(target),
      __DEV__: JSON.stringify(!production),
    },
    logLevel: 'warning',
  };
}

async function buildTarget(target) {
  const outDir = path.join(root, 'dist', target);
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  await writeStatic(target, outDir);
  if (watch) {
    const ctx = await context(esbuildOptions(target, outDir));
    await ctx.watch();
    console.log(`[pixlance] watching ${target} → ${path.relative(root, outDir)}`);
  } else {
    await build(esbuildOptions(target, outDir));
    console.log(`[pixlance] built ${target} → ${path.relative(root, outDir)}`);
  }
}

for (const target of targets) {
  await buildTarget(target);
}
