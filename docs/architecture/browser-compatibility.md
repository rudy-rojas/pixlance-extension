# Browser Compatibility Assessment

## Environment (Phase 0 inventory, Windows 10 Pro 19045)

| Browser         | Installed version           |
| --------------- | --------------------------- |
| Google Chrome   | 158.0.8127.108              |
| Brave           | 158.1.100.62 (Chromium 158) |
| Microsoft Edge  | 158.0.4370.61               |
| Mozilla Firefox | 161.0.1                     |

## API differences relevant to Pixlance

| Concern                                   | Chrome / Brave / Edge                                                | Firefox                                                                                       | Pixlance handling                                                                    |
| ----------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Namespace                                 | `chrome.*` (promises in MV3)                                         | `browser.*` (promises), `chrome.*` alias                                                      | `src/browser/api.ts` shim                                                            |
| Background                                | Service worker only                                                  | Event page (`background.scripts`); no SW                                                      | Separate manifests (D-02)                                                            |
| DOM in background                         | No → `offscreen` API                                                 | Yes; no `offscreen` API                                                                       | ProcessingHost adapter (D-04)                                                        |
| Context menus                             | `contextMenus`                                                       | `menus` / `contextMenus` alias                                                                | Use `contextMenus`; `removeAll` before create on install/startup to avoid duplicates |
| Downloads                                 | `downloads.download` with blob URLs from extension docs              | Same; blob URLs from event page                                                               | Download manager                                                                     |
| Host permissions                          | Granted at install                                                   | User-controllable in MV3                                                                      | Welcome page + graceful fallback (D-11)                                              |
| `scripting.executeScript` with `frameIds` | Yes                                                                  | Yes                                                                                           | Page-context fetch                                                                   |
| WebP canvas encoding                      | Yes                                                                  | Yes (FF ≥ 96)                                                                                 | Output MIME verified                                                                 |
| AVIF decoding                             | Yes                                                                  | Yes                                                                                           | —                                                                                    |
| Manifest specifics                        | `minimum_chrome_version`, `offscreen` permission                     | `browser_specific_settings.gecko` (`id`, `strict_min_version`, `data_collection_permissions`) | Per-target manifest                                                                  |
| Store                                     | Chrome Web Store, Edge Add-ons; Brave installs from Chrome Web Store | AMO (requires source code upload when bundled)                                                | Release docs                                                                         |

## Verification matrix

Filled in by later phases with evidence. Legend: ✅ verified with evidence · ⚠️ partial ·
❌ failed · ⏳ not yet verified.

| Browser | Version        | Build    | Install | Menu | Original | JPG | PNG | WebP | Settings | i18n | Notes                                                                                                                                                                                                                                                                                                                              |
| ------- | -------------- | -------- | ------- | ---- | -------- | --- | --- | ---- | -------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chrome  | 158.0.8127.108 | chromium | ⚠️      | ⚠️   | ⚠️       | ⚠️  | ⚠️  | ⚠️   | ⚠️       | ⏳   | Install: manual load pending (Chrome ≥137 blocks --load-extension); engine verified via Playwright Chromium. Menu: registration/routing automated, visual check pending. Original: verified on Playwright Chromium engine; branded Chrome manual. Conversions: engine-verified via Playwright Chromium. Settings: engine-verified. |
| Brave   | 158.1.100.62   | chromium | ✅      | ⚠️   | ✅       | ✅  | ✅  | ✅   | ✅       | ⏳   | Install: automated load 2026-12-07. Menu: registration/routing automated, visual check pending. Original: automated byte-identical suite. Conversions: automated suite (20 scenarios). Settings: automated (UI + persistence).                                                                                                     |
| Edge    | 158.0.4370.61  | chromium | ✅      | ⚠️   | ✅       | ✅  | ✅  | ✅   | ✅       | ⏳   | Install: automated load 2026-12-07. Menu: registration/routing automated, visual check pending. Original: automated byte-identical suite. Conversions: automated suite (20 scenarios). Settings: automated (UI + persistence).                                                                                                     |
| Firefox | 161.0.1        | firefox  | ✅      | ⚠️   | ✅       | ✅  | ✅  | ✅   | ✅       | ⏳   | Install: web-ext temporary add-on 2026-12-07. Original: automated byte-identical suite. Conversions: automated suite (20 scenarios). Settings: automated (UI + persistence).                                                                                                                                                       |

Note: native context menus cannot be clicked by automation tools. Menu actions are tested
by invoking the same handler the menu calls, inside the loaded extension; menu appearance
itself needs manual confirmation (see `docs/testing/manual-checklist.md`, Phase 9).
