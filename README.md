# Pixlance – Image Downloader

![Pixlance demo: right-click a kitten picture, choose Pixlance, then Download as JPG, and the file miso.jpg is saved](docs/images/pixlance-demo.gif)

**Download images. Your way.**

Pixlance is a browser extension for Google Chrome, Brave, Mozilla Firefox and Microsoft Edge.
Right-click any image to save it exactly as the website serves it, or convert it locally to
JPG, PNG or WebP with the quality you choose. Images never leave your device.

## Features

- **Download Original** — byte-for-byte copy of the served file; the file extension follows
  the real format detected from the file's signature (not the URL).
- **Download as JPG / PNG / WebP** — local conversion that keeps width and height. PNG/WebP
  keep transparency; JPG uses a configurable background colour.
- **Quality presets** — Minimum, Low, Balanced (default), High, Very high, Maximum, Custom
  (independent JPG and WebP quality). PNG is lossless with Fast/Balanced/Smallest
  compression.
- **Safe with animations** — animated GIF, WebP, APNG and AVIF are always saved in their
  original format.
- **Image Information** — format, MIME type, dimensions, file size, transparency, animation
  and source; unknown details are reported as unknown.
- **Settings** — quick download item, file-name suffix, notifications, transparency and SVG
  handling, conflict handling, ASCII file names, browser fallback, reset.
- **English and Spanish** — automatic browser-language detection or manual choice.
- **Private** — no data collection, no remote code, no external services.

## Supported browsers

| Browser         | Build                         | Minimum version | Verified with                                                              |
| --------------- | ----------------------------- | --------------- | -------------------------------------------------------------------------- |
| Google Chrome   | Chromium (MV3 service worker) | 116             | Same engine via Playwright Chromium 159 (branded Chrome: manual checklist) |
| Brave           | Chromium                      | Chromium 116    | Brave 158.1.100.62                                                         |
| Microsoft Edge  | Chromium                      | 116             | Edge 158.0.4370.61                                                         |
| Mozilla Firefox | Firefox (MV3 event page)      | 140 (desktop)   | Firefox 161.0.1                                                            |

Details and per-feature status: `docs/architecture/browser-compatibility.md`.

## Supported formats

| Format                                    | Download Original | Convert from                            | Image Information     |
| ----------------------------------------- | ----------------- | --------------------------------------- | --------------------- |
| JPEG, PNG, WebP, GIF, AVIF, BMP, ICO      | ✅                | ✅ (animated: original only)            | ✅                    |
| SVG                                       | ✅                | ✅ (rasterized at natural size × 1/2/4) | ✅                    |
| TIFF, HEIC/HEIF, JPEG XL, other `image/*` | ✅                | Only if the browser can decode it       | ✅ (what can be read) |

Output formats: JPG, PNG (lossless, own encoder with compression levels), WebP.

## Installation

Store submissions are prepared but not published. To install from a release package:

- **Chrome / Brave / Edge:** extract `pixlance-<version>-chrome-edge-brave.zip`,
  open `chrome://extensions` (`brave://extensions`, `edge://extensions`), enable
  _Developer mode_ → _Load unpacked_ → select the folder.
- **Firefox:** `about:debugging#/runtime/this-firefox` → _Load Temporary Add-on…_ → select
  `manifest.json` from the extracted `pixlance-<version>-firefox.zip` (permanent installation
  requires AMO signing).

User guide: `docs/user/guide.md`.

## Development

```sh
npm install
npx playwright install chromium firefox
npm run dev            # watch build → dist/chromium, dist/firefox
npm run check          # typecheck, lint, unit tests, build, web-ext lint, browser tests
npm run test:browsers  # Chromium, Edge, Brave and Firefox suites
npm run package        # production build, audit and release ZIPs in release/
```

See `docs/development/getting-started.md` and `docs/development/contributing.md`.

## Testing

- 128 unit tests (Vitest) and 308 browser tests (Playwright + WebDriver) across Chromium,
  Edge, Brave and Firefox, using real image fixtures and byte/pixel-level validation.
- Native context menus, dialogs and the toolbar button are covered by a manual checklist.
- Results: `docs/testing/report.md`. Strategy: `docs/testing/strategy.md`.

## Project structure

```text
src/
  background/   menu, actions, handlers, info window launcher
  browser/      API shim, build target, processing host, permissions
  content/      function injected into the clicked frame (read-only)
  downloads/    source loading, page fallback, download manager, filenames, feedback
  image/        detection, animation, dimensions, SVG, PNG encoder, conversion, pipeline
  localization/ catalogs (en, es) and translator
  offscreen/    Chromium offscreen document
  settings/     schema, validation, quality presets, storage
  shared/       errors, limits, URL validation, helpers
  testing/      development-only Firefox test harness
  ui/           settings page, Image Information window
manifests/      base + chromium/firefox overlays
public/icons/   icons (SVG source and PNG sizes)
scripts/        build, packaging, audits, fixtures, verification tools
tests/          unit, browser (Chromium family), firefox, fixtures
docs/           architecture, development, testing, release, user
```

## Known limitations

CSS background images are not offered by the browser's image menu; animated images are not
converted; lossless WebP output is unavailable; conversions drop EXIF/ICC metadata; formats
the browser cannot decode can only be downloaded as originals; conversion is limited to
100 MP / 16 384 px per side; extensions cannot pick the download folder. Full list:
`docs/architecture/limitations.md`.

## Privacy

Pixlance collects no data. It requests only the image you right-click and processes it on
your device.

## Contributing

Contributions are welcome: bug reports, translations, documentation and code. Read
[CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Report problems in
[GitHub issues](https://github.com/rudy-rojas/pixlance-extension/issues).

## License

Pixlance is free and open-source software under the [MIT License](LICENSE).
Copyright (c) 2026 Rudy Rojas Gutierrez. Original repository:
<https://github.com/rudy-rojas/pixlance-extension>.

Third-party code bundled in the extension is listed, with its license, in
`THIRD_PARTY_NOTICES.txt` inside each package.
