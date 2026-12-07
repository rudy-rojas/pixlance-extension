# Pixlance 1.0.1 — Release Notes

Maintenance release for Google Chrome, Brave, Microsoft Edge and Mozilla Firefox.

## Fixed

- **JPEG files saved as `.jfif` on Windows (Chrome, Edge, Brave).** When a site blocks
  Pixlance from reading an image, Download Original hands the download to the browser. The
  browser then picked the extension from Windows, which on many systems maps JPEG to
  `.jfif`. Pixlance now names those files `.jpg`, like every other Pixlance download. Only
  downloads started by Pixlance are affected; downloads made by the user or by other
  extensions are never renamed. Firefox did not have the problem.

Download as JPG, PNG and WebP were not affected: they always convert locally and save with
the target extension.

## Packages

| File                         | For                                                                           |
| ---------------------------- | ----------------------------------------------------------------------------- |
| `pixlance-1.0.1-chrome.zip`  | Chrome Web Store                                                              |
| `pixlance-1.0.1-edge.zip`    | Microsoft Edge Add-ons (identical to the Chrome package)                      |
| `pixlance-1.0.1-brave.zip`   | Brave side-loading (identical; Brave users install from the Chrome Web Store) |
| `pixlance-1.0.1-firefox.zip` | Firefox Add-ons (AMO)                                                         |
| `pixlance-1.0.1-source.zip`  | Source code for AMO review (reproduces the Firefox package exactly)           |

Checksums: `release/SHA256SUMS.txt`. Contents and permissions: `release/manifest-summary.txt`.
Permissions are unchanged from 1.0.0, so existing users get no new permission prompt.

## Requirements

Unchanged: Chrome/Edge/Brave on Chromium 116 or newer; Firefox 140 or newer (desktop).

## Not yet done

As for 1.0.0: nothing has been submitted to any store, and the manual checklist
(`docs/testing/manual-checklist.md`) still has to be run by a person.
