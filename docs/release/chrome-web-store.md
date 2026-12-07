# Chrome Web Store Submission

Package: `release/pixlance-<version>-chrome-edge-brave.zip` (Chromium build shared by Chrome,
Edge and Brave; manifest at the root).

1. Sign in to the Chrome Web Store Developer Dashboard (developer registration fee and
   account verification are required — not done by this project).
2. _New item_ → upload the ZIP.
3. **Store listing:** name, short and detailed descriptions, category and assets from
   `store-listing.md`; add English and Spanish listings. Homepage URL:
   <https://github.com/rudy-rojas/pixlance-extension>; support URL: its `/issues` page.
4. **Privacy practices:** single purpose, permission justifications, "No" for remote code,
   data usage: none collected; certify compliance. Provide the privacy policy text.
5. **Distribution:** public or unlisted, regions.
6. Submit for review. Broad host access usually triggers an in-depth review; the
   justification explains why it is needed.

Notes:

- `minimum_chrome_version` is 116 (offscreen document and `runtime.getContexts`).
- The same package is suitable for Brave (see `brave.md`); Edge has its own store.
