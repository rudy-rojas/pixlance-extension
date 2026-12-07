# Brave Installation Guidance

Brave has no separate extension store: it installs extensions from the **Chrome Web Store**.
Once Pixlance is published there, Brave users install it from the same listing.

- `release/pixlance-<version>-brave.zip` is provided for testing and side-loading; its
  contents are identical to the Chrome package (same Chromium build).
- Side-loading: extract the ZIP, open `brave://extensions`, enable _Developer mode_,
  _Load unpacked_, select the extracted folder.
- Brave Shields do not interfere with Pixlance in testing: the automated suite passes in
  Brave 158.1.100.62 (`docs/testing/report.md`).

Publishing to the Chrome Web Store does not publish to Firefox or Edge; each store needs its
own submission.
