# Security, Permission and Performance Review (Phase 9, 2026-12-07)

## Threat model

Pixlance handles untrusted input from web pages: image URLs, image bytes, server headers
(`Content-Type`, `Content-Disposition`) and `blob:`/`data:` URLs. It must not let a page run
code in extension contexts, exfiltrate data, write files outside the download folder, or
mislead the user about what was saved.

## Findings and controls

| Area                  | Control                                                                                                                                                                                                                                                      | Evidence                                                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Code injection        | No `eval`, `new Function`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write` anywhere; UI built with `textContent`/DOM APIs only                                                                                                              | ESLint rules (`no-eval`, `no-implied-eval`, `no-new-func`, `no-restricted-properties`); production bundle audit `scripts/check-bundle.mjs` |
| CSP                   | Default MV3 extension CSP (no `unsafe-eval`, no remote scripts); manifest declares no `content_security_policy`                                                                                                                                              | bundle audit                                                                                                                               |
| Remote code / network | No remote URLs in shipped code (only SVG/XML namespace identifiers); the project repository is declared once as the manifest `homepage_url` and opened only as a user-clicked link in Settings → About; the only requests are for the image the user clicked | bundle audit; architecture review                                                                                                          |
| Data collection       | None. Firefox manifest declares `data_collection_permissions: { required: ["none"] }`                                                                                                                                                                        | manifest                                                                                                                                   |
| URL validation        | Only `http:`, `https:`, `data:`, `blob:` accepted, parsed with `URL`; the info window re-validates the stored request                                                                                                                                        | `src/shared/url.ts`; unit tests                                                                                                            |
| Untrusted image bytes | Format from signatures; decoding only via browser image decoders; size limits (100 MB, 100 MP, 16 384 px) checked before canvas allocation; header parsers bounds-checked and wrapped so malformed input yields "unknown"                                    | unit tests with truncated/random data; large-image tests                                                                                   |
| SVG                   | Rendered only through `<img>` from a blob (no script execution, no external loads); never inserted into a DOM                                                                                                                                                | `src/image/convert.ts`                                                                                                                     |
| Filenames             | Server-supplied names sanitized (control/reserved characters, Windows device names, leading dots, length); path separators removed so downloads cannot escape the download folder                                                                            | `src/downloads/filename.ts`; unit tests                                                                                                    |
| Page interaction      | No persistent content scripts; a self-contained read-only function is injected only into the frame the user right-clicked, after the gesture                                                                                                                 | `src/content/page-fetch.ts`                                                                                                                |
| Messaging             | Offscreen document only answers messages addressed to it; dev test hooks check `sender.id` and are removed from production builds                                                                                                                            | bundle audit (hooks absent)                                                                                                                |
| Extension pages       | No `web_accessible_resources`, no `externally_connectable`: websites cannot open or message Pixlance pages                                                                                                                                                   | bundle audit                                                                                                                               |
| Info window hand-off  | Request passed via `storage.session` (memory-only, extension contexts) under a random UUID, removed after reading                                                                                                                                            | `src/background/info.ts`                                                                                                                   |
| Access controls       | No bypass of authentication, DRM or hotlink protection; fallbacks only reuse the page's own access or the browser's normal download                                                                                                                          | D-08                                                                                                                                       |
| Dependencies          | One runtime dependency (`fflate`); `npm audit --omit=dev`: 0 vulnerabilities. Dev-only advisories (minimatch, moderate) are not shipped                                                                                                                      | npm audit                                                                                                                                  |

**Fixed during this review:** development test hooks were present in production bundles
(an early `return` does not let esbuild drop the code). They are now installed inside an
`if (__DEV__)` block, and the bundle audit fails the build if they ever reappear.

## Permission justification

| Permission               | Used for                                                                            | Without it                                                                               |
| ------------------------ | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `contextMenus`           | The Pixlance menu on images                                                         | No way to invoke Pixlance                                                                |
| `downloads`              | Saving originals and conversions                                                    | Nothing can be saved                                                                     |
| `storage`                | Settings (`sync`), info-window hand-off (`session`)                                 | Settings lost; info window cannot receive large `data:` URLs                             |
| `scripting`              | Reading `blob:` and page-protected images from the clicked frame                    | Those images cannot be downloaded                                                        |
| `activeTab`              | Temporary access to the clicked tab when website access is withheld (Firefox)       | Page fallback unavailable without broad host access                                      |
| `notifications`          | Optional download notifications (user setting, default: errors only)                | Only the toolbar badge reports results                                                   |
| `offscreen` (Chromium)   | DOM context for decoding/encoding (service workers have none)                       | No conversions on Chromium                                                               |
| `<all_urls>` host access | Reading image bytes from any site/CDN to detect the real format and convert locally | Conversions and format detection fail; originals fall back to the browser's own download |

## Performance and memory

- Background work happens only in response to a menu action; no timers, polling or page
  modification. Menus are rebuilt only on install, startup and settings changes.
- Chromium's offscreen document is created on demand and closed after 30 s idle with no
  pending downloads.
- Object URLs are revoked when the browser reports the download complete (verified: 0 live
  URLs after three 20 MP downloads), with a 10-minute safety net.
- Measured on this machine: 20-megapixel JPEG → WebP ≈ 4 s in Chromium and Firefox; the UI
  stays responsive (work runs in the offscreen document / event page, badge shows "…").
- Production bundles: Chromium 212 KiB, Firefox 206 KiB (unminified for store review).
