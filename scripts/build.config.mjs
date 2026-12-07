// Declarative list of bundles and pages. Later phases add entries here.

/** Script bundles: `in` is bundled to `<dist>/<out>.js`. */
export const scriptEntries = [
  { in: 'src/background/index.ts', out: 'background', targets: ['chromium', 'firefox'] },
];

/**
 * Extension pages: `<dir>/index.html`, `<dir>/main.ts` and optional `<dir>/style.css`
 * are emitted to `<dist>/<name>/`. `devOnly` pages are excluded from production builds.
 */
export const pageEntries = [
  { dir: 'src/offscreen', name: 'offscreen', targets: ['chromium'] },
  { dir: 'src/ui/options', name: 'options', targets: ['chromium', 'firefox'] },
  { dir: 'src/ui/info', name: 'info', targets: ['chromium', 'firefox'] },
  { dir: 'src/testing', name: 'testing', targets: ['firefox'], devOnly: true },
];

/** Locale keys copied to `_locales/<lang>/messages.json` for manifest metadata. */
export const manifestMessageKeys = ['extName', 'extDescription'];
