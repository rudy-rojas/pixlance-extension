// Renders public/icons/icon.svg to the PNG sizes required by the manifests and stores.
// Uses Playwright's Chromium so no native image library is needed. Run after editing the SVG:
//   node scripts/generate-icons.mjs

import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SIZES = [16, 32, 48, 128];

const svg = await readFile(path.join(root, 'public/icons/icon.svg'), 'utf8');
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const size of SIZES) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${svg.replace(
        '<svg ',
        `<svg style="display:block;width:${size}px;height:${size}px" `,
      )}</body></html>`,
    );
    const png = await page.screenshot({ omitBackground: true, type: 'png' });
    await writeFile(path.join(root, `public/icons/icon-${size}.png`), png);
    console.log(`icon-${size}.png`);
  }
} finally {
  await browser.close();
}
