# Risk Assessment

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | Hotlink-protected / authenticated images fail to fetch from background | Medium | Medium | Page-context fetch fallback; original falls back to browser download (D-08). |
| R2 | Firefox user declines host permission | Medium | Medium | Welcome page explains need; original still works; conversions show grant prompt. |
| R3 | Huge images exhaust memory in canvas | Low | High | Byte and pixel limits (D-16), release bitmaps and object URLs promptly. |
| R4 | Browser silently encodes WebP as PNG | Low | Medium | Verify output signature; fail clearly. |
| R5 | Offscreen document lifecycle races (created twice, closed mid-job) | Medium | Medium | Single creation promise, `runtime.getContexts` check, job reference counting before idle close. |
| R6 | Duplicate menu items after updates/restarts | Medium | Low | `removeAll()` then create in `onInstalled` and `onStartup`. |
| R7 | Native context menu cannot be automated | Certain | Low | Handler-level automated tests + manual checklist; matrix marks what was manual. |
| R8 | Message size limits when moving image bytes between contexts | Medium | Medium | Chromium messaging is JSON: transfer via blob URLs/base64 chunks; Firefox supports structured clone. Adapter chooses. |
| R9 | Store rejection for broad host permission | Medium | Medium | Single-purpose description and per-permission justification in release docs. |
| R10 | AMO review of bundled code | Medium | Low | Readable (non-minified) output and source archive + build instructions. |
| R11 | Name "Pixlance" conflict | Low | Medium | Search on 2026-12-07 found no product/extension named Pixlance (closest: Pixli.app, Pixcall). Not a trademark search; no legal availability is claimed. |
| R12 | Animated detection false negatives (e.g. single-frame GIF misread) | Low | Medium | Count frames, not just flags; fixtures for each animated format. |
