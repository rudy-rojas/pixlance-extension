# Firefox Add-ons (AMO) Submission

Packages:

- `release/pixlance-<version>-firefox.zip` — the add-on (Firefox build).
- `release/pixlance-<version>-source.zip` — source code archive for reviewers (the add-on is
  bundled with esbuild; output is not minified, but AMO requires sources for any build step).

1. Sign in to the AMO Developer Hub (Firefox account required — not done by this project).
2. _Submit a New Add-on_ → _On this site_ (listed) → upload the Firefox ZIP. The automatic
   validation is the same `web-ext lint` run by `npm run package` (0 errors/warnings).
3. Upload the source archive and paste the build instructions below.
4. Listing: name, summary, description, category (_Photos, Music & Videos_), screenshots and
   privacy policy from `store-listing.md`; add the Spanish translation. License: **MIT
   License**; homepage and support site: <https://github.com/rudy-rojas/pixlance-extension>
   (support: its `/issues` page).
5. Submit for review.

## Build instructions for reviewers

```
Requirements: Node.js 20 or newer, npm.
npm ci
npm run build:prod
The add-on is generated in dist/firefox (identical to the uploaded package).
```

Before submitting, `npm run verify:reproducible` performs exactly these steps on the source
archive and confirms the result matches the uploaded package file for file.

Notes:

- Add-on ID: `pixlance@image-downloader` (`browser_specific_settings.gecko.id`).
- Minimum version: Firefox 140 (desktop), Firefox for Android 142.
- `data_collection_permissions.required: ["none"]` — no data collected.
- Users can withhold website access in Firefox; Pixlance explains this on first run.
