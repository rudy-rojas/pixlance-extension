# Testing Strategy

## Layers

1. **Unit (Vitest, Node):** format signatures, animation detection, metadata parsing,
   filename generation/sanitization, settings validation/migration, quality mapping, PNG
   encoder (decode back and compare pixels), localization catalog parity.
2. **Browser engine (Playwright, Chromium + Firefox):** decode → encode round trips with the
   real canvas encoders: output signature, dimensions, alpha handling (PNG/WebP keep alpha,
   JPG flattened onto the background colour), quality monotonicity.
3. **Extension integration (Playwright + unpacked Chromium build):** extension loads
   without errors, menus registered once, menu handler downloads originals byte-identical
   from a local fixture HTTP server, conversions produce valid files, settings persist.
4. **Firefox validation:** `web-ext lint` on every build; `web-ext run` for manual checks.
5. **Manual checklist:** native right-click menu in each of the four browsers, Brave
   shields interplay, Edge, Firefox permission grant flow. Results recorded with browser
   version and date.

## Fixtures (`tests/fixtures/`)

Generated deterministically by a script where possible (PNG with alpha, JPEG, WebP, GIF
static/animated, APNG, animated WebP, SVG with/without size, BMP, ICO, invalid/truncated
files, misleading extensions). Real-world samples are added only if license-free.

## Reporting

`docs/testing/report.md` lists tests executed, results, browser and version, and anything
not executable in this environment. Nothing is marked passed without a recorded run.
