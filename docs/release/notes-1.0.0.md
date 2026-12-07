# Pixlance 1.0.0 — Release Notes

**Download images. Your way.** First release for Google Chrome, Brave, Microsoft Edge and
Mozilla Firefox.

## Highlights

- Right-click any image → **Pixlance**: Download Original, Download as JPG, PNG or WebP,
  Image Information (optional Quick download entry).
- Originals are saved byte-for-byte, named after their real format.
- Local conversion that keeps dimensions; PNG lossless with compression levels; WebP and
  PNG keep transparency; JPG background colour configurable.
- Quality presets from Minimum to Maximum (Balanced by default) or custom JPG/WebP quality.
- Animated images are always kept in their original format.
- English and Spanish, automatic or manual.
- No data collection; everything runs on your device.

## Packages

| File                         | For                                                                           |
| ---------------------------- | ----------------------------------------------------------------------------- |
| `pixlance-1.0.0-chrome.zip`  | Chrome Web Store                                                              |
| `pixlance-1.0.0-edge.zip`    | Microsoft Edge Add-ons (identical to the Chrome package)                      |
| `pixlance-1.0.0-brave.zip`   | Brave side-loading (identical; Brave users install from the Chrome Web Store) |
| `pixlance-1.0.0-firefox.zip` | Firefox Add-ons (AMO)                                                         |
| `pixlance-1.0.0-source.zip`  | Source code for AMO review (reproduces the Firefox package exactly)           |

Checksums: `release/SHA256SUMS.txt`. Contents and permissions: `release/manifest-summary.txt`.

## Requirements

Chrome/Edge/Brave on Chromium 116 or newer; Firefox 140 or newer (desktop).

## Known limitations

See `docs/architecture/limitations.md`.

## Not yet done

The extension has **not** been submitted or published to any store: publishing requires the
publisher's developer accounts, fees and legal acceptance. The manual checklist
(`docs/testing/manual-checklist.md`) still has to be run by a person on each browser,
notably the native context menu appearance and branded Google Chrome.
