# Localization

Pixlance ships its own message catalogs because `browser.i18n` always follows the browser UI
language and cannot be overridden at runtime (decision D-10).

- Catalogs: `src/localization/locales/<lang>.json` — flat `key → text`, `{name}` placeholders.
- Runtime: `src/localization/i18n.ts` (`createTranslator`, `resolveLanguage`) and
  `runtime.ts` (`translatorFor(preference)` using `i18n.getUILanguage()`).
- Manifest name/description: generated at build time into `_locales/<lang>/messages.json`
  from the keys listed in `scripts/build.config.mjs` (`manifestMessageKeys`).
- Language resolution: manual choice → browser UI language (primary subtag, e.g. `es-419` →
  `es`) → English.

## Adding a language

1. Copy `en.json` to `<lang>.json` and translate every value. Keep placeholders identical.
2. Register it in `CATALOGS` in `src/localization/i18n.ts`.
3. Add a `language_<lang>` key (the language's own name) to every catalog.
4. Run `npm test`: catalog parity, placeholder and error-message coverage tests fail if
   anything is missing.

No other code changes are needed: menus, settings, notifications and errors all read from
the catalogs.

## Guarding against hard-coded text

`tests/unit/hardcoded-strings.test.ts` scans UI, background and download code for literal
text assigned to visible elements or browser UI (badge titles, notifications, menu titles).
Developer-facing log and error messages stay in English by design.

## Style (Spanish)

Informal "tú", sentence case, Spanish quotation marks «…», menu verbs in infinitive
("Descargar original").
