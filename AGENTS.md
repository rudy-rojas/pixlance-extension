# Instructions for coding agents

Read `CONTRIBUTING.md` and `docs/development/contributing.md` first. Rules that must not be
broken:

## Never leave files in the system Temp folder

Windows walks `%TEMP%` file by file at every sign-in. Browser profiles and `node_modules` copies
left there by this project once made signing in take 4–7 minutes (580,000 files in one day).

- Do not leave copies of the project, extracted archives, `node_modules` installs or browser
  profiles in `%TEMP%` (`os.tmpdir()`, `mkdtemp`, `--user-data-dir`, `web-ext run`, ...). Work
  in the project's gitignored `.cache/` and delete your folder when you finish, also when a
  step fails.
- To check that a release rebuilds from its source archive, run `npm run verify:reproducible`.
  Do not extract the archive or run `npm ci` by hand anywhere else.
- Browser tests and scripts already keep their files in `.cache/` (`tests/temp-guard.ts`,
  `tests/temp-dirs.ts`, `scripts/lib/scratch.mjs`). New tests and scripts must use these
  helpers, and must close every browser they open in a `finally` or fixture teardown.
- If a test run fails with "Browser tests leaked temporary files or processes", fix the
  leak. Do not disable the check or the test.
- Never delete anything in `%TEMP%` that this project did not create.

## Commits

One-line Conventional Commits in English, no trailers. Do not push without asking.
