# Test Report

Environment: Windows 10 Pro 19045, Node.js 26.14.0, Playwright 1.65 (Chromium build 1255).

## Phase 1 — foundation (2026-12-07)

| Check                                                   | Result                             | Evidence                                                                                                                                         |
| ------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run typecheck`                                     | ✅ pass                            | no errors                                                                                                                                        |
| `npm run lint`                                          | ✅ pass                            | ESLint + Prettier clean                                                                                                                          |
| Unit tests (Vitest)                                     | ✅ 11/11                           | manifest generation, i18n resolution, catalog parity                                                                                             |
| Build `chromium` and `firefox`                          | ✅ pass                            | `dist/chromium`, `dist/firefox`                                                                                                                  |
| `web-ext lint` (Firefox build)                          | ✅ 0 errors, 0 warnings, 0 notices |                                                                                                                                                  |
| Playwright Chromium: service worker starts, manifest v3 | ✅ pass                            | `extension-load.spec.ts`                                                                                                                         |
| Playwright Chromium: no manifest/runtime errors         | ✅ pass                            | `developerPrivate.getExtensionInfo`                                                                                                              |
| Microsoft Edge 158.0.4370.61 load                       | ✅ pass                            | service worker `chrome-extension://…/background.js` started                                                                                      |
| Brave 158.1.100.62 load                                 | ✅ pass                            | service worker started                                                                                                                           |
| Google Chrome 158.0.8127.108 load (automated)           | ⚠️ not automatable                 | branded Chrome ignores `--load-extension`; same engine verified via Playwright Chromium. Manual load: see `docs/development/getting-started.md`. |
| Firefox 161.0.1 load                                    | ✅ pass                            | `web-ext run` → "Installed … as a temporary add-on" (headless)                                                                                   |

## Phase 2 — context menu (2026-12-07)

| Check                                     | Result                    | Evidence                                                                                                                                                                                      |
| ----------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit tests                                | ✅ 23/23                  | menu structure (root + 5 items, `image` context), concurrent registration without duplicates, retitle en→es, request building (exact URL, frame, tab, incognito), scheme validation, dispatch |
| Playwright Chromium                       | ✅ 4/4                    | real `chrome.contextMenus`: overlapping registrations succeed and the root id exists exactly once; simulated click → exact request                                                            |
| Edge 158.0.4370.61                        | ✅ registration + routing | `verify:chromium`: "MENU PASS"                                                                                                                                                                |
| Brave 158.1.100.62                        | ✅ registration + routing | `verify:chromium`: "MENU PASS"                                                                                                                                                                |
| Firefox 161.0.1                           | ⚠️ install only           | add-on installs; menu needs manual right-click check                                                                                                                                          |
| Visual menu on right-click (all browsers) | ⏳ manual                 | native menus cannot be automated; checklist in Phase 9                                                                                                                                        |
