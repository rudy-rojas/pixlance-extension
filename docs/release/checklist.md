# Release Checklist

1. [ ] `CHANGELOG.md` updated; version set in `package.json` (manifest version comes from it).
2. [ ] `npm ci`
3. [ ] `npm run check` and `npm run test:browsers` — all green; results recorded in
       `docs/testing/report.md`.
4. [ ] Manual checklist (`docs/testing/manual-checklist.md`) on Chrome, Brave, Edge and
       Firefox with the production build; results recorded with browser versions.
5. [ ] `npm run package` — production build, bundle audit, `web-ext lint`, ZIPs and
       checksums in `release/`.
6. [ ] Inspect `release/manifest-summary.txt`: versions, permissions, file lists.
   - [ ] `npm run verify:reproducible`: the source archive rebuilds every package exactly
         (works in `.cache/repro/` and removes it; never extract or install by hand in Temp).
7. [ ] Load each ZIP's contents once more (unpacked) as a final smoke test.
8. [ ] Screenshots and store texts ready (`store-listing.md`).
9. [ ] Submit: Chrome Web Store (`chrome-web-store.md`), Firefox AMO (`firefox-amo.md`, with
       source archive), Edge Add-ons (`edge-addons.md`). Brave uses the Chrome listing.
10. [ ] Tag the release commit (`git tag v<version>`).

Publishing requires store accounts, fees and legal acceptance by the publisher; Pixlance's
build process prepares everything up to the upload.
