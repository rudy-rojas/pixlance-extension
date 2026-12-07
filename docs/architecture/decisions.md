# Technical Decisions Log

Each entry: context → decision → consequences. "User" marks decisions taken by the
product owner; the rest were taken by engineering under the autonomous policy, choosing the
best outcome for the end user.

## D-01 Shared codebase, two build targets

**Decision:** One TypeScript codebase. Build produces `chromium` (Chrome, Brave, Edge) and
`firefox` targets, then packages four ZIPs (Chrome, Brave, Edge from the identical
Chromium build; Firefox separately). Browser differences live only in `src/browser/` and
`manifests/`.
**Why:** Chrome, Brave and Edge share the Chromium extension platform and the same MV3
implementation; Firefox differs in background model and several manifest keys.

## D-02 Background model per browser

**Decision:** Chromium uses `background.service_worker` (+ `type: module`); Firefox uses
`background.scripts` (event page). Separate manifests — no dual-key manifest.
**Why:** Firefox still does not support MV3 background service workers. Separate
manifests avoid shipping unsupported keys (spec §4.2).

## D-03 Animated images are original-only (User)

**Decision:** If a source is animated (GIF with >1 frame, APNG, animated WebP, animated
AVIF), choosing JPG/PNG/WebP downloads the **original file** instead and shows a localized
message explaining that conversion would discard the animation.
**Why:** Native encoders only output a single frame; silently dropping animation is
forbidden by the spec. Product owner chose original-only behavior.

## D-04 Image decoding/encoding location

**Decision:** Chromium: an offscreen document created on demand and closed after an idle
timeout. Firefox: run in the event page.
**Why:** Service workers lack DOM, `<img>` and `URL.createObjectURL`; SVG rasterization
needs an image element. Firefox event pages have DOM.

## D-05 Encoders

- **JPEG:** native `canvas.toBlob('image/jpeg', q)`.
- **WebP:** native `canvas.toBlob('image/webp', q)` (Chromium and Firefox support WebP
  encoding). The output MIME is verified; if the browser falls back to PNG, the conversion
  fails with a clear error instead of mislabelling the file.
- **PNG:** custom lossless encoder (filters per row + zlib via `fflate`) with selectable
  compression level. Native `toBlob('image/png')` ignores compression level, so without a
  custom encoder the PNG setting would be cosmetic.
- **Lossless WebP:** native canvas encoders expose no lossless mode. Not offered in v1;
  documented as a limitation. (Shipping libwebp WASM would add ~300 KB, a
  `wasm-unsafe-eval` CSP and review cost for little user benefit — revisit later.)

## D-06 Quality presets

| Preset                 | JPG        | WebP       |
| ---------------------- | ---------- | ---------- |
| Minimum                | 0.40       | 0.40       |
| Low                    | 0.60       | 0.60       |
| **Balanced (default)** | 0.82       | 0.80       |
| High                   | 0.90       | 0.88       |
| Very High              | 0.95       | 0.94       |
| Maximum                | 1.00       | 1.00       |
| Custom                 | user 1–100 | user 1–100 |

PNG compression level (independent, always lossless): **Fast** (zlib 3), **Balanced**
(6, default), **Smallest** (9). Size gains depend on the image; nearly incompressible
photographic data shows practically no difference between levels. Values are centralized constants in
`src/settings/quality.ts`.

## D-07 Avoiding needless size increase / recompression

**Decision:** If the source already is the target format (e.g. JPEG → "Download as JPG")
and the setting "Skip conversion when format already matches" is on (default), the
original bytes are saved. Users can turn it off to force re-encoding (e.g. to shrink).

## D-08 Source loading strategy

Ordered fallbacks for the clicked `srcUrl`:

1. `data:` → decoded locally.
2. `http(s):` → background `fetch` (host permission, `credentials: 'include'`, redirects
   followed; final URL and `Content-Type` recorded).
3. On failure or for `blob:` → fetch inside the clicked frame (`scripting.executeScript`
   with `frameId`) so page cookies, referrer and blob scope apply.
4. **Original only:** `downloads.download({ url: srcUrl })` letting the browser save the
   server response. Conversions report a clear error instead.
   Never substitute a different image (e.g. higher-resolution `srcset` candidate).

## D-09 Format detection

Magic-byte signatures first (JPEG, PNG/APNG, GIF, WebP, AVIF/HEIF `ftyp`, BMP, ICO/CUR,
TIFF, JPEG XL, SVG by text sniffing), then `Content-Type`, then URL extension.
Conflicts are resolved in favour of signatures and the extension is corrected.

## D-10 Localization

**Decision:** Own catalogs (`src/localization/locales/{en,es}.json`) with a typed `t()`
lookup; language = manual choice or `i18n.getUILanguage()` resolved to a supported locale,
fallback English. `_locales/*/messages.json` is generated at build for the manifest name and
description only.
**Why:** `browser.i18n` cannot be overridden at runtime, so manual selection is impossible
with it alone. Context menu titles are re-registered when the language changes.

## D-11 Host permissions and Firefox consent

**Decision:** `<all_urls>` in `host_permissions`. Chromium grants it at install. Firefox
MV3 lets the user withhold it, so on install Pixlance opens a welcome page explaining why it
is needed with a "Grant access" button; without it, original downloads still work via D-08
step 4 and conversions show a "grant access" message.

## D-12 Download feedback

Toolbar badge (working/done/error, no permission needed) plus optional system notifications
(default on for errors only). Clicking the toolbar icon opens settings.

## D-13 Image Information UI

Opens a compact extension popup window (`windows.create({type:'popup'})`) rendering the
metadata; unavailable properties are displayed as "Unknown", never guessed.

## D-14 Filenames

Name from `Content-Disposition`, else last URL path segment (decoded, query stripped), else
`image-YYYYMMDD-HHMMSS`. Sanitized for Windows/macOS/Linux reserved characters and names,
length capped, extension replaced with the detected/target format. Options: keep original
name, or add `-pixlance` suffix, plus "Ask where to save" (`saveAs`). Download directory
selection is left to the browser (APIs cannot choose arbitrary folders).

## D-15 SVG handling

Rasterized at intrinsic size (`width`/`height`, else `viewBox`, else 1024 px wide), with a
user scale option (1×, 2×, 4×) capped by the max pixel budget. Original download keeps the
SVG text untouched.

## D-16 Resource limits

Max source bytes 100 MB; max canvas pixels 100 megapixels (and per-axis 16384) — images
above are original-download only with a clear message. Constants in `src/shared/limits.ts`.

## D-17 Minimum browser versions

Chromium 116 (offscreen + `runtime.getContexts`), Firefox 140 ESR
(`data_collection_permissions` support, stable MV3).

## D-18 Settings storage

`storage.sync` with automatic fallback to `storage.local`; versioned schema with migration.

## D-19 Versioning

`0.x` during development; `1.0.0` at release preparation (Phase 11).

## D-20 Commits

One-line Conventional Commits, English, no trailers (spec §14 overrides tool defaults).

## D-21 Automated cross-browser verification

**Decision:** The Chromium suite runs on Playwright's Chromium and on the installed Edge and
Brave (which still honour `--load-extension`). Firefox runs through WebDriver (geckodriver via
Selenium Manager) with the Firefox build installed as a temporary add-on; a development-only
harness page (`src/testing`, excluded from production builds) asks the background, through
runtime messaging, to execute the same code path as a menu click.
**Why:** Native context menus cannot be clicked by automation, and branded Chrome ≥ 137
ignores `--load-extension`; this gives real-browser evidence without mocks.

## D-22 HTTP errors never trigger the browser-download fallback

**Decision:** Network/permission failures may fall back to `downloads.download(srcUrl)`;
HTTP error statuses (`http_error`) may not.
**Why:** The browser would otherwise save the server's error page under an image name.

## D-23 Empty extension-context responses are read failures

**Decision:** A 0-byte response (other than `data:`) from the extension-context fetch is
reported as `fetch_failed`, which triggers the page-context fallback.
**Why:** Chromium returned 204/empty bodies to extension fetches of `image/tiff` while pages
received the file; treating it as "not an image" would have been misleading.

## D-24 Conversion fidelity notes

- Canvas stores premultiplied alpha, so colour values of nearly transparent pixels can
  change by rounding when converting; alpha values themselves are preserved exactly.
- Lossless WebP output is not offered: browser encoders expose quality only (see D-05).
- Colour profiles are applied by the browser decoder; outputs are sRGB without an embedded
  profile. Metadata (EXIF, ICC) is not copied into converted files.

## D-25 Settings interpretation

- **Default download format** → optional "Quick download (format)" entry at the top of the
  Pixlance submenu, **off by default** so the menu matches spec §6.1 exactly.
- **Prefer original format** → keep the original file when it already has the requested
  format (D-07).
- **Default download behaviour** → "Ask where to save each file" (`saveAs`).
- **Filename preferences** → image name, or image name + validated suffix (≤30 chars).
- **Download feedback** → toolbar badge always; system notifications off / errors (default) /
  all.
- **Transparency handling** → keep alpha in PNG/WebP (default) or flatten everywhere.
- **Animated image behaviour** → informational only (always original; user decision D-03).
- **SVG handling** → rasterization scale 1×/2×/4×.
- **Browser download behaviour** → conflict action uniquify (default) / overwrite.
- **Filename sanitization** → unsafe characters always removed; optional ASCII-only names.
- **Error handling** → browser fallback for unreadable originals on/off.
- Toolbar button opens the settings page; on first install without website access
  (Firefox), the settings page opens to explain and request it.
- Reset uses an in-page two-step confirmation instead of a blocking dialog.

## D-26 Image Information sources of truth

Dimensions come from file headers when possible (works for undecodable formats and avoids
decoding huge images), otherwise from decoding. Transparency is established by scanning
decoded pixels (JPEG: never); for animated images only the first frame can be scanned, so an
opaque first frame is reported as "cannot be determined". Animation comes from frame counts
in the file structure. Anything else unavailable is shown as "Cannot be determined".
