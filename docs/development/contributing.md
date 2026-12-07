# Development Workflow and Contribution Guidelines

## Workflow

1. Create a branch for the change.
2. `npm run dev` and load `dist/chromium` / `dist/firefox` as unpacked extensions.
3. Write or update tests first where practical (unit for pure logic in `src/image`,
   `src/downloads`, `src/settings`; browser scenarios in `tests/browser/*-cases.ts`, which run
   on every Chromium-family project and Firefox).
4. Run `npm run check`, then `npm run test:browsers` before merging anything that touches
   background, downloads, conversion or UI code.
5. Update documentation (`docs/`) and `CHANGELOG.md`.

## Code guidelines

- TypeScript strict; English names, comments and developer messages.
- Browser differences only in `src/browser/` (and manifests). Use `__TARGET__` comparisons
  so esbuild removes the other target's code.
- No user-facing text in code: add keys to **every** catalog in
  `src/localization/locales/` (see `localization.md`).
- Never assign HTML strings; build DOM with `src/ui/dom.ts`.
- Constants for limits and tunables in `src/shared/limits.ts` and `src/settings/quality.ts`.
- Comments explain _why_; decisions with trade-offs go in `docs/architecture/decisions.md`.
- Keep runtime dependencies minimal (currently only `fflate`).

## Commits

Conventional Commits, one concise English line, no trailers (e.g.
`fix: keep transparency when converting WebP`).

## Testing procedures

- **Unit:** `npm test` — fast, Node only.
- **Browser (Chromium family):** `tests/browser/` runs with the development build loaded;
  development builds expose `__pixlanceTest` hooks so tests drive the same code path as a
  menu click (native menus cannot be automated).
- **Firefox:** `tests/firefox/` installs the development build as a temporary add-on through
  WebDriver and drives the dev-only harness page (`src/testing`), which messages the
  background.
- **Manual:** `docs/testing/manual-checklist.md` for native menus, dialogs and toolbar.
- Record results in `docs/testing/report.md`; never mark a browser verified without a run.

## Browser-specific builds

`scripts/build.mjs` builds `chromium` and `firefox` from the same sources:

|                  | chromium                                                                                   | firefox                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Manifest overlay | `manifests/chromium/manifest.json` (service worker, `offscreen`, `minimum_chrome_version`) | `manifests/firefox/manifest.json` (event page, `gecko` id, data consent, minimum versions) |
| Extra pages      | `offscreen/`                                                                               | `testing/` (development only)                                                              |

`scripts/lib/manifest.mjs` refuses keys a target does not support.

## Packaging

`npm run package` → production build → bundle audit → `web-ext lint` → ZIPs in
`release/` plus a source archive for Firefox review. See `docs/release/checklist.md`.

## License of contributions

Pixlance is licensed under the [MIT License](../../LICENSE). By submitting a contribution
you agree that it is licensed under the same terms (inbound = outbound); no separate
agreement is required. Contribute only work you wrote or have the right to share under
the MIT License.

New runtime dependencies must use a license compatible with MIT and be added to
`BUNDLED_DEPENDENCIES` in `scripts/build.mjs`, so their notice ships in
`THIRD_PARTY_NOTICES.txt`.
