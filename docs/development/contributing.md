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

### Temporary files: nothing in the system Temp folder

Every browser launch writes a profile. Left in `%TEMP%`, test profiles once reached 3,500
folders and 580,000 files (24 GB) in a single day. Windows walks that folder file by file at
every sign-in, and the antivirus checks each file, so signing in took 4–7 minutes. Hence:

- `playwright.config.ts` points `TMP`/`TEMP`/`TMPDIR` of every test run (workers, browsers,
  geckodriver) at `.cache/test-tmp/run-<pid>/` inside the project (gitignored). A run that is
  killed outright leaves its files there, and the next run removes them.
- Playwright compiles the config and the specs into a cache folder chosen when the runner
  starts, before `playwright.config.ts` runs. `npm run test:browser` and `npm run test:browsers`
  start it through `scripts/playwright.mjs`, which puts that cache in `.cache/pw-transform/`.
  Pass extra options through npm (`npm run test:browsers -- --project=firefox`) or call
  `node scripts/playwright.mjs test …`. Started directly (`npx playwright test`, an editor
  extension), Playwright writes to `%TEMP%\playwright-transform-cache`; global teardown then
  removes what that run wrote there and prints a warning.
- Tests create profiles and download folders with `makeTempDir` (`tests/temp-dirs.ts`) and
  remove them once the browser has closed, also when a test fails. Firefox sessions are
  opened with `launchFirefox` and closed with `closeFirefox` (`tests/firefox/driver.ts`).
  `launchFirefox` quits Firefox itself if a step after starting it fails.
- **Guard:** global teardown (`tests/global-teardown.ts`) **fails the run** if a test left
  files in the run folder, left `pixlance-*`, `rust_mozprofile*`, `firefox-profile*` or
  `playwright-artifacts-*` folders in the system Temp folder, or left a browser it started
  running. It then removes and stops them, so a regression is reported instead of piling up.
  Do not weaken this check to make a run pass. Fix the test that leaks.
- Scripts that start browsers or install dependencies (`scripts/verify-*.mjs`,
  `scripts/screenshot-options.mjs`) work in `.cache/<area>/` through `scripts/lib/scratch.mjs`,
  which removes the folder at the end, also on failure or Ctrl+C.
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

`npm run verify:reproducible [-- <version>]` is the official way to check that the source
archive rebuilds the packages: it extracts it, runs `npm ci` and `npm run build:prod`, and
compares every file with the published packages, in `.cache/repro/`, which it always removes.
Do not repeat this by hand in a Temp folder.

## License of contributions

Pixlance is licensed under the [MIT License](../../LICENSE). By submitting a contribution
you agree that it is licensed under the same terms (inbound = outbound); no separate
agreement is required. Contribute only work you wrote or have the right to share under
the MIT License.

New runtime dependencies must use a license compatible with MIT and be added to
`BUNDLED_DEPENDENCIES` in `scripts/build.mjs`, so their notice ships in
`THIRD_PARTY_NOTICES.txt`.
