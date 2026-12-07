# Pixlance 1.0.2 — Release Notes

Fixes the file names of Chrome, Edge and Brave downloads broken in 1.0.1, and makes Pixlance
free and open-source software under the MIT License.

## Added

- **MIT License.** Copyright (c) 2026 Rudy Rojas Gutierrez. Anyone may use, copy, modify
  and share Pixlance, keeping the copyright notice, which names the original repository.
  Each package now includes `LICENSE`.
- **About** section in Settings: installed version, license and a link to the project
  repository, <https://github.com/rudy-rojas/pixlance-extension>, where release notes are
  published and problems can be reported. The version, previously under Advanced, moved
  here.
- The repository is the extension's homepage: Chrome, Edge and Brave show it in the
  extension details, and Firefox shows it in the add-on manager.
- **Contributing:** `CONTRIBUTING.md`, plus issue templates (bug report, feature request) and
  a pull request template on GitHub.

## Fixed

- **File names in Chrome, Edge and Brave (regression in 1.0.1).** Version 1.0.1 saved every
  Pixlance download under a random name, and JPEG files with the Windows extension `.jfif`
  (for example `2dca4229-….jfif` instead of `42908fbc.jpg`). Download as JPG, PNG and WebP and
  Download Original now save the intended name again (`photo.jpg`, `photo (1).jpg` for a
  second copy). Firefox was not affected. **Users of 1.0.1 should update.**
- Packages include `THIRD_PARTY_NOTICES.txt` with the license of `fflate`, the compression
  library bundled in the extension, as its license requires.

Permissions are unchanged, so existing users get no new permission prompt. The repository
link opens only when the user clicks it; Pixlance still makes no network requests of its
own.

## Packages

| File                         | For                                                                           |
| ---------------------------- | ----------------------------------------------------------------------------- |
| `pixlance-1.0.2-chrome.zip`  | Chrome Web Store                                                              |
| `pixlance-1.0.2-edge.zip`    | Microsoft Edge Add-ons (identical to the Chrome package)                      |
| `pixlance-1.0.2-brave.zip`   | Brave side-loading (identical; Brave users install from the Chrome Web Store) |
| `pixlance-1.0.2-firefox.zip` | Firefox Add-ons (AMO)                                                         |
| `pixlance-1.0.2-source.zip`  | Source code for AMO review (reproduces the Firefox package exactly)           |

Checksums: `release/SHA256SUMS.txt`.

## Requirements

Unchanged: Chrome/Edge/Brave on Chromium 116 or newer; Firefox 140 or newer (desktop).
