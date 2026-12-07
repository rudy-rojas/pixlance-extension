# Pixlance — Architecture Overview

Status: implemented (v1.0.1). Decisions referenced as D-nn are in `decisions.md`.

## 1. Goals

Pixlance is a cross-browser WebExtension (Chrome, Brave, Edge, Firefox) that adds a
**Pixlance** context menu to images and lets the user:

- download the image exactly as served (**Download Original**);
- convert it locally to **JPG**, **PNG** or **WebP** with configurable quality;
- inspect **Image Information** (format, MIME, dimensions, size, transparency, animation).

All processing is local. The only network request is for the image the user right-clicked.

## 2. High-level architecture

```text
                    ┌──────────────────────────────────────────────┐
 right-click image  │ Background (Chromium: service worker,        │
 ─────────────────▶ │             Firefox: event page)             │
                    │                                              │
                    │  menu ─▶ actions (router) ─▶ handlers        │
                    │                     │                        │
                    │                     ▼                        │
                    │      downloads/original.ts: run job          │
                    │        1. processing host (extension fetch)  │──▶ fetch (host access)
                    │        2. page fallback (scripting, frameId) │──▶ fetch inside the page
                    │        3. browser download (originals only)  │
                    │                     │                        │
                    │                     ▼                        │
                    │   processing host ── image/pipeline.ts       │
                    │   (Chromium: offscreen document,             │
                    │    Firefox: in the event page)               │
                    │     detect ─▶ animation? ─▶ decode ─▶ canvas │
                    │       ─▶ encoders (JPEG/WebP native, PNG own)│
                    │                     │                        │
                    │                     ▼                        │
                    │   download manager ─▶ downloads API          │
                    │   feedback ─▶ badge / notifications          │
                    └──────────────────────────────────────────────┘
   settings page ◀── storage.sync ──▶ background        info window ◀── storage.session
```

### 2.1 Execution contexts

| Context                   | Chromium (Chrome/Brave/Edge)                                                                    | Firefox                                   |
| ------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Background                | MV3 `background.service_worker` (no DOM)                                                        | MV3 `background.scripts` event page (DOM) |
| Image decode/encode       | `offscreen` document (reasons `BLOBS`, `DOM_PARSER`), created on demand, closed after 30 s idle | Directly in the event page                |
| Object URLs for downloads | Created/revoked in the offscreen document                                                       | Created/revoked in the event page         |
| Settings page             | `options_ui`, `open_in_tab`; also opened by the toolbar button                                  | Same                                      |
| Image Information         | Popup window (`windows.create`); request passed via `storage.session`                           | Same                                      |

The difference is hidden behind **ProcessingHost** (`src/browser/processing-host.ts`); the
build replaces `__TARGET__` so each bundle contains only its own implementation.

### 2.2 Module map

| Module (`src/…`) | Responsibility                                                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `browser/`       | API namespace selection, build target, processing host, website-access permission helpers. The only place that branches on browser.             |
| `background/`    | Entry point and lifecycle, menu registration (serialized, no duplicates), action routing, handlers, info-window launcher, dev-only test hooks.  |
| `offscreen/`     | Chromium offscreen document that runs pipeline jobs for the service worker.                                                                     |
| `content/`       | `pageFetchImage`, a self-contained read-only function injected into the clicked frame.                                                          |
| `downloads/`     | Source loading (size-limited fetch), page fallback, download manager, filename generation/sanitization, feedback.                               |
| `image/`         | Format catalogue, signature detection, animation detection, header dimensions, SVG sizing, PNG encoder, conversion, pipeline, image inspection. |
| `settings/`      | Schema, defaults, per-field validation, quality presets, storage.                                                                               |
| `localization/`  | Catalogs (en, es), language resolution, translator.                                                                                             |
| `shared/`        | Errors with codes, limits, URL validation, byte helpers, logger.                                                                                |
| `ui/`            | Settings page, Image Information window, safe DOM builder.                                                                                      |
| `testing/`       | Development-only harness page for Firefox automation (excluded from production).                                                                |

### 2.3 Data flow — "Download as WebP"

1. `contextMenus.onClicked` → `buildRequest` validates the URL scheme and keeps the exact
   `srcUrl`, `tabId` and `frameId`.
2. The handler loads settings (validated on read) and builds conversion options.
3. The processing host runs a `convert` job: fetch with the extension's access (redirects
   followed, size-limited) → on read failure or for `blob:`, the bytes are fetched inside the
   clicked frame and the job is re-run with them.
4. The format is identified from magic bytes (Content-Type and URL extension are secondary).
5. Animated source → the original file is saved instead, with an explanation (D-03). Same
   format as requested and "Prefer original format" on → original saved (D-07).
6. Decode at native size (SVG: intrinsic size × scale) → flatten transparency when needed →
   encode → the output signature is verified (never mislabel a browser fallback).
7. A sanitized name with the target extension is generated; `downloads.download` saves the
   object URL, which is revoked when the browser reports completion.

"Download Original" saves the fetched bytes untouched, naming them after the detected
format. If the bytes cannot be read at all (network/permission), the browser downloads the
URL itself (setting "browser fallback", default on) — still the server's own file.

## 3. Settings

A single versioned object in `storage.sync` (falls back to `storage.local`), normalized on
every read and write so invalid values never reach feature code. Changes apply immediately:
the background rebuilds menus on language/quick-download changes; the settings page reacts
to changes from other tabs. See D-06 (quality) and D-25 (interpretation of each setting).

## 4. Security and privacy

See `security-review.md`. In short: no telemetry or remote code; strict default CSP; no
HTML injection; URL scheme allow-list; untrusted bytes handled with size/dimension limits and
browser decoders only; SVG never enters a DOM; no web-accessible resources; development hooks
compiled out of production (enforced by `scripts/check-bundle.mjs`).

## 5. Permissions

| Permission                | Why                                                                                                                                                        |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contextMenus`            | The Pixlance menu on images.                                                                                                                               |
| `downloads`               | Save the original or converted file.                                                                                                                       |
| `storage`                 | Settings; hand-off of info-window requests (`storage.session`).                                                                                            |
| `scripting` + `activeTab` | Read `blob:` and page-protected images inside the clicked frame.                                                                                           |
| `notifications`           | Optional download feedback (default: errors only).                                                                                                         |
| `offscreen` (Chromium)    | DOM context for decoding/encoding; service workers have none.                                                                                              |
| host `<all_urls>`         | Read image bytes from any site/CDN to detect the real format and convert locally. User-controllable in Firefox; Pixlance explains and degrades gracefully. |

## 6. Related documents

`decisions.md`, `technology.md`, `browser-compatibility.md`, `risks.md`, `limitations.md`,
`security-review.md`, `../development/*`, `../testing/*`, `../release/*`, `../user/guide.md`.
