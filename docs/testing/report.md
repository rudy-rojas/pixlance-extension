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

## Phase 3 — original download engine (2026-12-07)

Automated suites: `npm test` (Vitest) and `npm run test:browsers` (Playwright projects `chromium`, `edge`,
`brave`, `firefox`). Fixtures: `tests/fixtures/images/` generated by
`scripts/generate-fixtures.mjs` (sharp + hand-built APNG/BMP/ICO).

| Check                            | Result   | Evidence                                                                                                                                                                                                                                             |
| -------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit tests                       | ✅ 59/59 | signatures for JPEG/PNG/APNG/GIF/WebP/AVIF/BMP/ICO/TIFF/SVG; precedence signature > MIME > extension; HTML error pages rejected; filename parsing (Content-Disposition, URL), sanitization, reserved names; base64; every error code localized en/es |
| Playwright Chromium (build 1255) | ✅ 18/18 |                                                                                                                                                                                                                                                      |
| Microsoft Edge 158.0.4370.61     | ✅ 18/18 | same suite on the installed browser                                                                                                                                                                                                                  |
| Brave 158.1.100.62               | ✅ 18/18 | same suite on the installed browser                                                                                                                                                                                                                  |
| Firefox 161.0.1                  | ✅ 14/14 | WebDriver + dev harness page, Firefox build                                                                                                                                                                                                          |

Scenarios verified in every browser above (downloaded file compared byte-for-byte with the
fixture): PNG with alpha, JPEG with query string, AVIF, animated GIF, SVG, PNG disguised as
`.jpg`/`image/jpeg` (saved as `.png`), extensionless WebP with `application/octet-stream`,
`Content-Disposition` UTF-8 filename, HTTP 302 redirect, `data:` URL, `blob:` URL read from
its page, HTTP 404 (error, nothing saved), HTML served as image (error, nothing saved),
truncated PNG (saved untouched as the server's original). Context menu registration without
duplicates was also exercised in Firefox.

Defect found and fixed during verification: in Firefox, the page-context reader failed with
"Permission denied to access property constructor" because typed-array methods on
page-originated buffers are blocked by Xray wrappers; base64 is now produced with
`FileReader.readAsDataURL`.

Dependency audit: production dependencies 0 vulnerabilities; 3 moderate advisories in
development-only tooling (`minimatch` via lint tooling), not shipped in the extension.

## Phase 4 — image conversion (2026-12-07)

| Check                        | Result   | Evidence                                                                                                                                                                                                  |
| ---------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit tests                   | ✅ 86/86 | animation detection (GIF/APNG/animated WebP frame counts, static look-alikes), PNG encoder lossless at levels 0/1/6/9 verified by decoding with libpng (sharp), RGB vs RGBA selection, SVG intrinsic size |
| Playwright Chromium          | ✅ 38/38 | 20 conversion scenarios + earlier suites                                                                                                                                                                  |
| Microsoft Edge 158.0.4370.61 | ✅ 38/38 |                                                                                                                                                                                                           |
| Brave 158.1.100.62           | ✅ 38/38 |                                                                                                                                                                                                           |
| Firefox 161.0.1              | ✅ 34/34 |                                                                                                                                                                                                           |

Conversion scenarios (each output validated with an independent decoder — format,
dimensions, alpha channel; lossless outputs compared pixel by pixel):
PNG+alpha→JPG (transparent area composited on white), PNG+alpha→WebP (alpha kept),
lossless WebP+alpha→PNG (pixel-exact within premultiplication rounding ≤2 on alpha≥128),
JPG→PNG, JPG→WebP, WebP→JPG, AVIF→JPG, AVIF+alpha→PNG, static GIF→PNG (pixel-exact),
BMP→WebP, ICO→PNG (32×32), SVG with width/height→PNG (120×80), SVG with viewBox only→JPG
(300×150); animated GIF/WebP/APNG requested as another format → original file saved,
byte-identical, with an explanation; JPG→JPG → original kept without recompression;
TIFF (no browser decoder), truncated PNG and HTML → clear error, nothing saved.

Observed behaviour handled: Chromium-based browsers returned an empty HTTP 204 to
extension-context fetches of `image/tiff` (the page itself receives the file). Empty
responses are now treated as read failures so the page-context fallback runs.

## Phase 5 — quality management (2026-12-07)

| Check                         | Result     | Evidence                                                                                                                                                                                                     |
| ----------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit tests                    | ✅ 93/93   | six presets + custom, Balanced default, monotonic preset table, independent custom JPG/WebP values, PNG level mapping, per-field validation (out-of-range, fractional, wrong type, unknown enum, bad colour) |
| Browser suites (all projects) | ✅ 180/180 | Chromium 46, Edge 46, Brave 46, Firefox 42                                                                                                                                                                   |

Quality scenarios run in every browser (8): JPG and WebP file size strictly increases
minimum → balanced → maximum with dimensions unchanged (256×192); custom JPG and WebP
qualities act independently; PNG output is pixel-identical to the source at "fast" and
"smallest"; original downloads are byte-identical regardless of quality settings; JPG
background colour is applied; same-format re-encoding can be enabled; invalid stored
settings fall back to defaults (identical output to Balanced).

Finding: on noise-like photographic data, zlib level 9 is not guaranteed to be smaller than
level 3 (observed +3 bytes on 104 KB). The UI describes "Smallest" as usually smaller, with
gains depending on the image.

## Phase 6 — settings interface (2026-12-07)

| Check                         | Result     | Evidence                                                                                                          |
| ----------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------- |
| Unit tests                    | ✅ 99/99   | defaults, enum/boolean/suffix validation, ASCII transliteration incl. fallback for names with no Latin characters |
| Browser suites (all projects) | ✅ 241/241 | Chromium, Edge 158, Brave 158, Firefox 161                                                                        |

Settings page (Chromium family, 11 tests each): five sections, version shown, every control
has an accessible name; Balanced default; custom quality fields shown only for Custom;
out-of-range quality and invalid suffix rejected with `aria-invalid`, inline error and an
announced "Not saved" status, and nothing stored; valid values saved immediately; language
switches the page instantly (`lang` attribute updated); toggles/colour/selects persisted;
two-step reset restores defaults; keyboard-only operation; no horizontal scroll at 380 px;
own typography (regression test for Chromium's injected option-page stylesheet); settings
survive a full browser restart (same profile relaunched).

Settings page (Firefox): renders all sections and version, validates and saves custom
quality, switches language, shows website-access status. In this automated headless tab
keystrokes do not reach inputs, so values are set programmatically and a `change` event is
dispatched (same validation/save path); real typing is covered on Chromium/Edge/Brave.

Behaviour of settings in all four browsers (6 scenarios): filename suffix, ASCII names,
flattening transparency for PNG/WebP with a chosen background, quick download in the
configured format (and original), notifications off/errors/all, browser fallback on/off.

Not automatable (manual checklist, Phase 9): toolbar button opening the settings page,
"Ask where to save" dialog, overwrite conflict action on Chromium (Playwright renames
downloads), Firefox website-access grant prompt.

Visual review: screenshots of the page in light/dark, desktop/narrow, English/Spanish
(`scripts/screenshot-options.mjs`) revealed Chromium's default option-page stylesheet
shrinking labels to 11.25 px; fixed by declaring typography on `body`.

## Phase 7 — internationalization (2026-12-07)

| Check                               | Result      | Evidence                                                                                                                                                                                                                                                                                                                           |
| ----------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit tests                          | ✅ 112/112  | catalog parity (113 keys en/es), placeholders, error coverage, static scan for hard-coded user-facing text in `src/ui`, `src/background`, `src/downloads`                                                                                                                                                                          |
| Chromium / Edge 158 / Brave 158     | ✅ 4/4 each | browser launched with `--lang=es`: manifest name, context menu and settings page are Spanish automatically; switching to English updates page and menu without restart; `--lang=ja` falls back to English; Spanish settings page contains no English-only catalog text; feedback, errors and the animated-image notice are Spanish |
| Firefox 161.0.1                     | ✅ 2/2      | menu titles en↔es and Spanish feedback via manual language selection                                                                                                                                                                                                                                                               |
| Firefox automatic Spanish detection | ⏳ manual   | requires a Spanish language pack; the installed Firefox UI is en-US                                                                                                                                                                                                                                                                |

## Phase 8 — advanced functionality (2026-12-07)

| Check                         | Result     | Evidence                                                                                                                                              |
| ----------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit tests                    | ✅ 128/128 | header dimensions for JPEG (baseline + progressive), PNG/APNG, GIF, WebP (VP8, VP8L, VP8X), BMP, ICO, TIFF; "unknown" for truncated/undecodable input |
| Browser suites (all projects) | ✅ 298/298 | Chromium, Edge 158, Brave 158, Firefox 161                                                                                                            |

Image Information window (opened by the real menu action, 8 scenarios in every browser):
PNG with alpha (name, format, MIME, declared type, 64×48, exact byte size, transparency
yes, animation no, source URL); opaque JPEG; animated GIF ("Yes, 3 frames", transparency
"Cannot be determined"); PNG disguised as JPEG (real format + mismatch note); TIFF
(dimensions from header, transparency unknown because no browser decoder); SVG; redirect
(final address shown); `data:` URL described instead of dumped; HTML response explained as
an error.

Large images (Chromium family and Firefox): 20-megapixel JPEG converted to WebP and PNG at
5000×4000 (≈4 s for WebP on this machine in both engines); a 20000×64 PNG is refused for
conversion with a clear "too large" message while its original is still saved
byte-identical; after three 20 MP downloads the offscreen document holds 0 object URLs
(memory released).

## Phase 9 — comprehensive testing and optimization (2026-12-07)

Final automated run on the development build:

| Suite                                                   | Passed | Failed | Skipped | Flaky |
| ------------------------------------------------------- | ------ | ------ | ------- | ----- |
| Unit (Vitest)                                           | 128    | 0      | 0       | 0     |
| Playwright Chromium (Chromium 159.0.8154.6, build 1255) | 80     | 0      | 0       | 0     |
| Microsoft Edge 158.0.4370.61                            | 80     | 0      | 0       | 0     |
| Brave 158.1.100.62 (Chromium 158.0.8127.108)            | 80     | 0      | 0       | 0     |
| Mozilla Firefox 161.0.1                                 | 68     | 0      | 0       | 0     |

Production build (`npm run build:prod`):

| Check                                                                                                                                                                                                                 | Result                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Bundle audit (`npm run check:bundle`): no test hooks, no testing page, no source maps, no eval/Function/innerHTML/document.write, no remote URLs, exact permission set, no CSP/web-accessible/external messaging keys | ✅ (after fixing leaked dev hooks) |
| `web-ext lint` on production Firefox build                                                                                                                                                                            | ✅ 0 errors, 0 warnings, 0 notices |
| Loads with running background in Playwright Chromium 159, Edge 158, Brave 158                                                                                                                                         | ✅                                 |
| Installs in Firefox 161.0.1                                                                                                                                                                                           | ✅                                 |

Required format coverage (spec §12 Phase 9): JPG ✅, PNG with transparency ✅, WebP ✅,
AVIF ✅, GIF (static and animated) ✅, SVG ✅, large images (20 MP; 20000 px wide) ✅,
extensionless URLs ✅, query parameters ✅, redirects ✅, invalid files (truncated PNG, HTML,
random bytes) ✅, unsupported formats (TIFF conversion) ✅, `blob:` ✅ and `data:` (incl.
multi-megabyte) ✅ URLs — each in Chromium, Edge, Brave and Firefox.

Defects found and fixed in this phase:

1. Development test hooks were shipped in production bundles → now compiled out; enforced
   by the bundle audit.
2. Image Information passed the image URL in the window address; multi-megabyte `data:` URLs
   would exceed URL limits → hand-off through `storage.session`; the page re-validates the
   URL scheme.
3. Missing website access (Firefox) produced a generic network error → now reports
   `permission_required` pointing to the setting (automated test with the permission
   removed); originals still download through the browser fallback.

Reviews: `docs/architecture/security-review.md` (security, permissions, performance,
memory). Not automatable: `docs/testing/manual-checklist.md` (19 items), to be executed by
the user on each browser; results are not claimed here.

## Phase 11 — release preparation (2026-12-07), version 1.0.0

| Check                                                                                                                                                                                     | Result                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Final unit run                                                                                                                                                                            | ✅ 128/128                                                                  |
| Final browser run (dev build, v1.0.0)                                                                                                                                                     | ✅ 308/308 — Chromium 80, Edge 80, Brave 80, Firefox 68; 0 skipped, 0 flaky |
| `npm run package`: production build, bundle audit, `web-ext lint --warnings-as-errors`                                                                                                    | ✅ 0 errors, 0 warnings, 0 notices                                          |
| Package inspection (`scripts/inspect-release.mjs`): checksums, manifest version 1.0.0, MV3, required files, no dev files, correct build per package, Chrome = Brave = Edge byte-identical | ✅                                                                          |
| Extracted Chrome package loads in Playwright Chromium 159.0.8154.6                                                                                                                        | ✅                                                                          |
| Extracted Edge package loads in Microsoft Edge 158.0.4370.61                                                                                                                              | ✅                                                                          |
| Extracted Brave package loads in Brave 158.1.100.62                                                                                                                                       | ✅                                                                          |
| Extracted Firefox package installs in Firefox 161.0.1                                                                                                                                     | ✅                                                                          |
| Source archive: clean `npm ci` + `npm run build:prod` reproduces the Firefox package byte-for-byte                                                                                        | ✅ (14/14 files identical)                                                  |
| Deterministic packaging (repeated runs give identical extension ZIPs)                                                                                                                     | ✅                                                                          |
| Store screenshots (settings page, en/es, light/dark)                                                                                                                                      | ✅ `release/screenshots/`                                                   |
| Manual checklist (native menu, toolbar, dialogs, branded Chrome)                                                                                                                          | ⏳ not executed — requires a person; see `manual-checklist.md`              |
| Store publication                                                                                                                                                                         | ⏳ not done — requires publisher accounts                                   |

## 1.0.1 — JPEG naming fix (2026-12-07)

Defect: with Download Original falling back to the browser (site blocks extension reads),
Chromium named JPEG files from the Windows registry (`image/jpeg` → `.jfif` on the test
machine). Fix: Chromium `downloads.onDeterminingFilename` renames `.jfif`/`.jpe`/`.pjpeg`/
`.pjp` to `.jpg`, only for downloads Pixlance started without a name.

| Check                                                                                                                         | Result                                                  |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Real download, Playwright Chromium, server refusing extension/page reads, JPEG at an extensionless URL — before the fix       | ❌ saved `photo.jfif` (defect reproduced)               |
| Same, with the fix                                                                                                            | ✅ saved `photo.jpg`                                    |
| Download as JPG, real download without and with Save-as dialog (Pixlance option and Chrome "ask where to save")               | ✅ `a.jpg`, dialog type "JPEG Image (*.jpg)"            |
| Unit tests                                                                                                                    | ✅ 130/130                                              |
| Browser suites (dev build)                                                                                                    | ✅ 308/308 — Chromium 80, Edge 80, Brave 80, Firefox 68 |
| `npm run package` (production build, bundle audit, `web-ext lint --warnings-as-errors`) and package inspection, version 1.0.1 | ✅                                                      |
| Extracted packages load: Edge 158.0.4370.61, Brave 158.1.100.62, Firefox 161.0.1                                              | ✅                                                      |
| Branded Google Chrome                                                                                                         | ⏳ not automatable; manual checklist                    |

Also fixed: `scripts/package.mjs` used to delete the whole `release/` folder, which had
removed the store screenshots; it now replaces only its own outputs. Screenshots were
regenerated and 1.0.0 packages kept in `release/1.0.0/`.

## 1.0.2 — file-name regression, About section, MIT License (2026-12-07)

Defect (regression introduced in 1.0.1, reported by the owner on Chrome and Brave): every
Pixlance download in Chromium browsers was saved as `<blob id>.<OS extension>`, e.g.
`2dca4229-….jfif` for Download as JPG. Cause: once an extension listens to
`downloads.onDeterminingFilename`, Chromium ignores the `filename` that extension passes to
`downloads.download()` unless the listener suggests it again; the 1.0.1 listener only
suggested names for browser-named fallbacks. The 1.0.1 checks above did not catch it
because the suites assert the requested name (Playwright intercepts downloads and stores
GUID-named files), and the manual repro only exercised the fallback path.

| Check                                                                                                                    | Result                                                                  |
| ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Owner's image (WebP, extensionless URL, name in Content-Disposition), real download, 1.0.1 code                          | ❌ `1a8aac5a-….jfif` (JPG), `8840e40b-….webp` (original)                |
| Same with the fix: JPG / PNG / WebP / original                                                                           | ✅ `42908fbc-….jpg` / `.png` / `.webp` / `.webp`                        |
| JPG twice: uniquify / overwrite                                                                                          | ✅ `… (1).jpg` + `….jpg` / one file; JPEG signature                     |
| Save-as dialog (Pixlance option and Chrome "ask where to save")                                                          | ✅ proposes the Pixlance name, type "JPEG Image (*.jpg)"                |
| Browser fallback for an unreadable original                                                                              | ✅ `photo.jpg`                                                          |
| New `tests/browser/real-downloads.spec.ts` (browser's own download handling, files checked on disk) on 1.0.1 code        | ❌ 2 of 3 fail with the reported `.jfif` names (detects the regression) |
| Same on the fixed code                                                                                                   | ✅ 3/3                                                                  |
| Unit tests                                                                                                               | ✅ 130/130                                                              |
| Browser suites (dev build)                                                                                               | ✅ 317/317 — Chromium 83, Edge 83, Brave 83, Firefox 68                 |
| About section: version, repository link (`homepage_url`), copyright line, en/es, light/dark (Chromium and Firefox tests) | ✅                                                                      |
