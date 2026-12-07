# Changelog

All notable changes to Pixlance are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Releases ship one package for Chrome, Edge and Brave,
  `pixlance-<version>-chrome-edge-brave.zip`, instead of three identical copies.

## [1.0.2] - 2026-12-07

### Added

- Settings page **About** section with the installed version and a link to the project
  repository (<https://github.com/rudy-rojas/pixlance-extension>). The version moved here
  from Advanced.
- The repository is also declared as the extension's homepage, so browsers link to it from
  the extension details.
- Pixlance is now open source under the MIT License (Copyright (c) 2026 Rudy Rojas
  Gutierrez). Packages include `LICENSE` and `THIRD_PARTY_NOTICES.txt`; the About section
  shows the license.
- Contribution guide (`CONTRIBUTING.md`) and GitHub issue and pull request templates.

### Fixed

- **Chrome, Edge and Brave ignored Pixlance's file names (regression in 1.0.1).** Every
  download (Download as JPG/PNG/WebP and Download Original) was saved under a random name,
  and JPEG got the Windows extension `.jfif`. The 1.0.1 listener that renames browser-named
  JPEG downloads made Chromium drop the names Pixlance requests; it now suggests them
  explicitly. A new test checks the real files on disk, not only the requested names.
- Packages now include the license notice of the bundled `fflate` library, as its MIT
  License requires.

## [1.0.1] - 2026-12-07

### Fixed

- Chrome, Edge and Brave on Windows no longer save JPEG images as `.jfif` when Pixlance
  hands an original download to the browser (sites that block extension reads); the file
  is named `.jpg`, as in every other Pixlance download.

## [1.0.0] - 2026-12-07

First release.

### Added

- Cross-browser WebExtension for Chrome, Brave, Edge (Chromium MV3 service worker build) and
  Firefox (MV3 event page build) from one TypeScript codebase.
- Pixlance context menu on images: Download Original, Download as JPG/PNG/WebP, Image
  Information; optional Quick download entry.
- Original downloads saved byte-for-byte with format detection by file signature (JPEG,
  PNG/APNG, GIF, WebP, AVIF, HEIC, BMP, ICO/CUR, TIFF, JPEG XL, SVG), Content-Disposition and
  URL-based names, redirects, `data:` and `blob:` sources, page-context fallback and browser
  download fallback.
- Local conversion to JPG, PNG (own lossless encoder with compression levels) and WebP;
  transparency handling, SVG rasterization, output verification.
- Animated GIF/WebP/APNG/AVIF are kept in their original format with an explanation.
- Quality presets (Minimum … Maximum, Balanced default) and custom JPG/WebP quality.
- Settings page with General, Image quality, Format conversion, Language and Advanced
  sections; validation, immediate saving, reset, accessibility and dark mode.
- Image Information window (format, MIME, dimensions, size, transparency, animation, source).
- English and Spanish interface with automatic detection and manual selection.
- Toolbar badge feedback and optional system notifications.
- Automated tests: unit, Chromium/Edge/Brave and Firefox suites; production bundle audit.

### Fixed during development

- Firefox: reading page images failed due to Xray wrappers on typed arrays.
- Chromium: empty responses to extension fetches of `image/tiff` now fall back to the page.
- HTTP error pages are never saved as images.
- Settings page typography overridden by Chromium's default option-page stylesheet.
- Development test hooks excluded from production bundles.
- Large `data:` URLs passed to the Image Information window via session storage.
- Missing website access in Firefox reported as a permission problem.

### Known limitations

See `docs/architecture/limitations.md`.
