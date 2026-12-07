# Development Roadmap

Phases follow `Pixlance_Master_Development.md` §12. Each phase ends with tests, docs update
and exactly one commit.

| Phase | Scope | Key acceptance evidence | Commit |
|---|---|---|---|
| 0 | Analysis, architecture, decisions, risks, testing strategy | Docs in `docs/` | `docs: define cross-browser architecture and development roadmap` |
| 1 | npm project, TS, esbuild build for chromium/firefox, manifests, API shim, background entry, i18n skeleton, ESLint/Prettier/Vitest/Playwright, `web-ext lint` | Build passes for both targets; `web-ext lint` clean; Chromium extension loads in Playwright without errors; manual load in each browser | `feat: initialize cross-browser extension foundation` |
| 2 | Context menu (5 items, `image` context), localized titles, dedupe, router | Handler tests; menu registration test in loaded extension | `feat: add cross-browser image context menu` |
| 3 | Source loader, signature detection, filename module, original download, errors | Unit tests on fixtures; byte-identical original download in Playwright | `feat: implement original image download engine` |
| 4 | Processing host (offscreen/event page), decode, JPG/PNG/WebP encoders, transparency, animated → original, SVG | Converted files valid & same dimensions in real Chromium and Firefox engines | `feat: implement image format conversion` |
| 5 | Presets, custom quality, PNG levels, validation | Quality → size monotonic tests; originals unchanged | `feat: add configurable image quality controls` |
| 6 | Options page (5 sections), persistence, reset, accessibility, version | UI tests in Playwright; keyboard navigation; storage round-trip | `feat: implement extension settings interface` |
| 7 | Full en/es catalogs, auto + manual language, catalog consistency check | Key-parity test; no hardcoded strings lint | `feat: complete multilingual support` |
| 8 | Image Information window, filename/feedback improvements, blob/data URLs, large images, errors | Info accuracy on fixtures; unknown fields shown as unknown | `feat: improve image handling and error recovery` |
| 9 | Full test sweep, security/permission/perf review, cross-browser runs, manual checklist | Test report with real results per browser | `test: verify cross-browser compatibility and optimize extension` |
| 10 | README, architecture, user, development, release docs, CHANGELOG | Docs complete | `docs: complete technical and user documentation` |
| 11 | v1.0.0, production builds, 4 ZIPs, package inspection, store assets/checklists | ZIPs generated and inspected | `build: prepare cross-browser production release` |
