# Contributing to Pixlance

Thank you for helping. Pixlance is a free, non-commercial project and every contribution is
voluntary and appreciated.

## Ways to help

- **Report a bug:** open an [issue](https://github.com/rudy-rojas/pixlance-extension/issues)
  with your browser and version, the page or image URL (if public), what you expected and
  what happened.
- **Suggest an idea:** open an issue describing the problem it solves.
- **Translate:** add a catalog in `src/localization/locales/` (see
  `docs/development/localization.md`).
- **Code or documentation:** fork the repository, create a branch and open a pull request.

## Before opening a pull request

1. `npm ci`, then `npm run dev` and load `dist/chromium` or `dist/firefox` unpacked.
2. Add or update tests for your change.
3. Run `npm run check` (and `npm run test:browsers` for background, download, conversion
   or UI changes).
4. Update `CHANGELOG.md` and the documentation in `docs/` when behaviour changes.
   Browser test runs fail if they leave temporary files or browsers behind. See
   [why](docs/development/contributing.md#temporary-files-nothing-in-the-system-temp-folder).
5. Use one-line [Conventional Commits](https://www.conventionalcommits.org/) in English,
   e.g. `fix: keep transparency when converting WebP`.

Full guidelines: [docs/development/contributing.md](docs/development/contributing.md).

## License

By contributing you agree that your contribution is licensed under the project's
[MIT License](LICENSE).
