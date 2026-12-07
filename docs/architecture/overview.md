# Pixlance — Architecture Overview

Status: Phase 0 (design baseline). This document is updated as phases land.

## 1. Goals

Pixlance is a cross-browser WebExtension (Chrome, Brave, Edge, Firefox) that adds a
**Pixlance** context menu to images and lets the user:

- download the image exactly as served (**Download Original**);
- convert it locally to **JPG**, **PNG** or **WebP** with configurable quality;
- inspect **Image Information** (format, MIME, dimensions, size, transparency, animation).

All processing is local. No network request is made except fetching the image the
user right-clicked.

## 2. High-level architecture

```text
                    ┌──────────────────────────────────────────────┐
 right-click image  │ Background (Chromium: service worker,        │
 ─────────────────▶ │             Firefox: event page)             │
                    │                                              │
                    │  menu ──▶ action router ──▶ source loader ───┼──▶ fetch (host perms)
                    │                │                  │          │    └▶ page-context fetch
                    │                │                  ▼          │       (scripting, frameId)
                    │                │           format detector   │
                    │                │                  │          │
                    │                ▼                  ▼          │
                    │        processing host  ◀── image bytes      │
                    │   (Chromium: offscreen document,             │
                    │    Firefox: in-process DOM)                  │
                    │     decode ─▶ canvas ─▶ encoders (JPG/WebP   │
                    │                         native, PNG custom)  │
                    │                │                             │
                    │                ▼                             │
                    │         download manager ──▶ downloads API   │
                    │         feedback (badge / notifications)     │
                    └──────────────────────────────────────────────┘
        options page (settings UI)  ◀── storage.sync ──▶  info window
```

### 2.1 Execution contexts

| Context                 | Chromium (Chrome/Brave/Edge)                                | Firefox                                       |
| ----------------------- | ----------------------------------------------------------- | --------------------------------------------- |
| Background              | MV3 `background.service_worker` (no DOM)                    | MV3 `background.scripts` event page (has DOM) |
| Image decode/encode     | `chrome.offscreen` document (reasons `BLOBS`, `DOM_PARSER`) | Directly in the event page                    |
| Blob URLs for downloads | Created in the offscreen document                           | Created in the event page                     |
| Options UI              | `options_ui` page, `open_in_tab`                            | `options_ui` page, `open_in_tab`              |
| Image Information       | Extension popup window (`windows.create`)                   | Same                                          |

The difference is hidden behind a single **ProcessingHost** interface
(`src/browser/processing-host.ts`), with two implementations selected at build time.

### 2.2 Module map

| Module (`src/…`) | Responsibility                                                                                                                                                                                           |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `browser/`       | API namespace shim (`browser`/`chrome`), promise normalization, per-browser adapters (processing host, permission flow, manifest capabilities). The **only** place that branches on browser.             |
| `background/`    | Entry point, lifecycle (install/startup), menu registration, action routing.                                                                                                                             |
| `content/`       | Small functions injected with `scripting.executeScript` into the clicked frame (page-context fetch for `blob:` and cookie/referrer-dependent images). No persistent content scripts.                     |
| `downloads/`     | Source loading strategy, download manager, filename generation and sanitization, feedback.                                                                                                               |
| `image/`         | Signature-based format detection, metadata (dimensions, alpha, animation), decoder, encoders (JPEG/WebP via canvas, PNG via custom encoder), conversion pipeline. Pure and unit-testable where possible. |
| `settings/`      | Schema, defaults, validation, migration, storage access, change subscription.                                                                                                                            |
| `localization/`  | Message catalogs (en, es), language resolution, `t()` function, DOM translation helper.                                                                                                                  |
| `shared/`        | Constants, error types (`PixlanceError` with codes), result types, logging.                                                                                                                              |
| `ui/`            | Options page, Image Information page, shared styles and components (vanilla TS + CSS, no framework).                                                                                                     |

### 2.3 Data flow — "Download as WebP"

1. `contextMenus.onClicked` → `{ menuItemId: 'convert-webp', srcUrl, frameId, tabId, pageUrl }`.
2. Router loads current settings (cached, invalidated by `storage.onChanged`).
3. **Source loader** obtains bytes: `data:` decoded locally → `http(s):` fetched from the
   background with host permission → on failure (or `blob:`), fetched inside the clicked
   frame via `scripting.executeScript`.
4. **Format detector** identifies format from magic bytes (MIME header and URL extension are
   secondary hints only) and detects animation.
5. Animated source → conversion skipped, **original is downloaded instead** and the user is
   told why (product decision D-03).
6. Processing host decodes to a bitmap at native dimensions, flattens onto the JPG
   background colour if needed, and encodes with the configured quality.
7. Download manager generates a sanitized filename with the target extension, calls
   `downloads.download`, revokes the object URL after completion, and reports feedback.

"Download Original" skips steps 5–6 and saves the fetched bytes untouched with the
extension matching the **detected** format. If bytes cannot be fetched, it falls back to
`downloads.download(srcUrl)` so the browser saves the server's own response (still the
genuine original, never a re-encode).

## 3. Settings model (summary)

Stored in `storage.sync` (falls back to `storage.local` on quota/unavailability), single
versioned object validated on every read and write. See `docs/architecture/decisions.md`
for presets and defaults.

## 4. Security and privacy

- No analytics, telemetry, remote code, or external services. Firefox manifest declares
  `data_collection_permissions: { required: ["none"] }`.
- Only `http:`, `https:`, `data:` and `blob:` image sources are accepted; other schemes
  are rejected. URLs are parsed with `URL`, never string-concatenated into code.
- Image bytes are treated as untrusted: size cap before decoding, signature validation,
  decoding only through browser image decoders (sandboxed), dimension cap to avoid canvas
  memory exhaustion.
- SVG is never inserted into a DOM; it is rasterized through `<img>`/`createImageBitmap`
  from a blob, where scripts never execute.
- UI uses `textContent` and DOM APIs only — no `innerHTML` with data, no `eval`, strict
  default extension CSP.
- Injected page functions are self-contained, read-only, and only run in the frame the user
  clicked, after a user gesture.

## 5. Permissions (planned)

| Permission                  | Why                                                                                                                                                                                                                   |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contextMenus`              | The Pixlance menu on images.                                                                                                                                                                                          |
| `downloads`                 | Save the original or converted file.                                                                                                                                                                                  |
| `storage`                   | Persist settings.                                                                                                                                                                                                     |
| `scripting` + `activeTab`   | Read `blob:` images and cookie/referrer-protected images from inside the clicked frame.                                                                                                                               |
| `notifications`             | Optional download feedback (user can disable).                                                                                                                                                                        |
| `offscreen` (Chromium only) | Service workers have no DOM; decoding/encoding/SVG rasterization needs a document.                                                                                                                                    |
| host `<all_urls>`           | Read image bytes from any site/CDN to detect the real format and convert locally. In Firefox MV3 this is user-grantable; Pixlance guides the user and degrades gracefully (original downloads still work without it). |

## 6. Related documents

- `decisions.md` — technical decisions log.
- `technology.md` — stack justification.
- `browser-compatibility.md` — per-browser assessment and verification matrix.
- `risks.md` — risk assessment.
- `../development/roadmap.md` — phases and acceptance criteria.
- `../testing/strategy.md` — testing strategy.
