/**
 * Guards against user-facing strings outside the localization catalogs (spec §8). Scans UI and
 * background sources for literals assigned to visible text or passed as element children,
 * and for literal titles/messages given to browser UI APIs.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import en from '../../src/localization/locales/en.json';

/** Catalog keys (e.g. `title: 'navGeneral'`) are references, not text. */
const CATALOG_KEYS = new Set(Object.keys(en));

const SCANNED = ['src/ui', 'src/background', 'src/downloads'];
/** Text that is not language-specific (symbols used on the toolbar badge). */
const ALLOWED_LITERALS = new Set(['…', '✓', '!', '']);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return full.endsWith('.ts') ? [full] : [];
  });
}

const PATTERNS: Array<[string, RegExp]> = [
  ['textContent assignment', /\.textContent\s*=\s*(['"`])([^'"`]*)\1/g],
  ['element child literal', /\bel\(\s*'[a-z0-9]+'\s*,\s*\{[^}]*\}\s*,\s*(['"`])([^'"`]+)\1/g],
  [
    'browser UI title/message',
    /\b(?:title|message|setTitle\(\{\s*title)\s*:\s*(['"`])([^'"`]+)\1/g,
  ],
  ['setBadgeText literal', /setBadgeText\(\{\s*text:\s*(['"`])([^'"`]*)\1/g],
];

describe('no hard-coded user-facing text', () => {
  for (const file of SCANNED.flatMap(sourceFiles)) {
    it(file.replace(/\\/g, '/'), () => {
      const source = readFileSync(file, 'utf8');
      const offenders: string[] = [];
      for (const [kind, pattern] of PATTERNS) {
        for (const match of source.matchAll(pattern)) {
          const text = match[2] ?? '';
          // Developer messages travel with an error code; users see the localized code text.
          const context = source.slice(Math.max(0, match.index! - 120), match.index!);
          const isDeveloperMessage = match[0].startsWith('message') && /\bcode:/.test(context);
          if (
            !ALLOWED_LITERALS.has(text) &&
            !CATALOG_KEYS.has(text) &&
            !isDeveloperMessage &&
            /\p{L}/u.test(text)
          ) {
            offenders.push(`${kind}: "${text}"`);
          }
        }
      }
      expect(offenders).toEqual([]);
    });
  }
});
