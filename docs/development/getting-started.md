# Getting Started (development)

Requirements: Node.js ≥ 20 (developed with 26.x), npm. Browser tests also need Playwright
engines: `npx playwright install chromium firefox`.

```sh
npm install
npm run build            # dist/chromium and dist/firefox
npm run dev              # rebuild on change
npm run check            # typecheck, lint, unit tests, build, web-ext lint, browser tests
```

| Script                                              | Purpose                                                                       |
| --------------------------------------------------- | ----------------------------------------------------------------------------- |
| `npm run typecheck`                                 | TypeScript strict check                                                       |
| `npm run lint`                                      | ESLint + Prettier check                                                       |
| `npm test`                                          | Vitest unit/integration tests                                                 |
| `npm run test:browser`                              | Playwright tests with the Chromium build loaded                               |
| `npm run lint:firefox`                              | Mozilla `web-ext lint` (AMO validator) on `dist/firefox`                      |
| `npm run verify:firefox -- --firefox=<firefox.exe>` | Installs the Firefox build as a temporary add-on in a real Firefox (headless) |
| `npm run verify:chromium -- --browser=<exe>`        | Loads the Chromium build in an installed Edge/Brave/Chrome                    |
| `npm run icons`                                     | Re-renders PNG icons from `public/icons/icon.svg`                             |

## Loading the unpacked extension manually

- **Chrome / Brave / Edge:** open `chrome://extensions` (`edge://extensions`,
  `brave://extensions`), enable _Developer mode_, _Load unpacked_, choose `dist/chromium`.
  Branded Chrome ≥ 137 ignores `--load-extension`, so Chrome must be loaded this way.
- **Firefox:** open `about:debugging#/runtime/this-firefox`, _Load Temporary Add-on…_,
  choose `dist/firefox/manifest.json`; or run `npx web-ext run --source-dir dist/firefox`.
