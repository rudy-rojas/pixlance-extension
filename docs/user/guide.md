# Pixlance User Guide

Pixlance adds a **Pixlance** entry to the menu you get when you right-click an image. From
there you can save the image exactly as the website serves it, or convert it to JPG, PNG or
WebP. Everything happens on your computer: images are never uploaded anywhere.

## Installation

- **Chrome:** install from the Chrome Web Store (once published) or, for testing, open
  `chrome://extensions`, enable _Developer mode_, choose _Load unpacked_ and select the
  extracted Chromium package folder.
- **Brave:** Brave installs Chrome Web Store extensions directly. For testing, use
  `brave://extensions` → _Developer mode_ → _Load unpacked_.
- **Microsoft Edge:** install from Microsoft Edge Add-ons (once published) or use
  `edge://extensions` → _Developer mode_ → _Load unpacked_.
- **Firefox:** install from Firefox Add-ons (once published). For testing, open
  `about:debugging#/runtime/this-firefox` → _Load Temporary Add-on…_ and choose the
  `manifest.json` inside the extracted Firefox package.

**Firefox website access.** Firefox lets you decide whether Pixlance may read images on
websites. If access is off, Pixlance opens its settings after installation and explains why
it is needed. Use **Settings → Advanced → Grant access**. Without it, "Download Original"
still works through the browser, but conversions and image details may not.

## Using the menu

Right-click any image and open **Pixlance**:

| Item              | What it does                                                                                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Download Original | Saves the file exactly as served — no re-compression. The extension matches the real format, even if the address says otherwise (for example a `.jpg` link that is really WebP). |
| Download as JPG   | Converts to JPG. Transparent areas are filled with the background colour from settings (white by default), because JPG cannot store transparency.                                |
| Download as PNG   | Converts to PNG, lossless. Transparency is kept.                                                                                                                                 |
| Download as WebP  | Converts to WebP with the selected quality. Transparency is kept.                                                                                                                |
| Image Information | Opens a small window with the format, MIME type, dimensions, file size, transparency, animation and source address. Anything that cannot be determined is shown as such.         |

The Pixlance toolbar icon shows **…** while working, **✓** when done and **!** if something
went wrong; hover over it to read the message. Click it to open the settings.

Good to know:

- **Animated images** (GIF, WebP, APNG, AVIF) are always saved in their original format,
  because converting them would remove the animation. Pixlance tells you when this happens.
- If the image already has the format you asked for, Pixlance saves the original instead of
  re-encoding it (you can change this in settings).
- Conversions keep the original width and height. SVG images are converted at their natural
  size (or 2×/4× if you choose so in settings).

## Quality settings

Settings → **Image quality**:

- **Quality preset:** Minimum, Low, **Balanced** (default), High, Very high, Maximum or
  Custom. Higher quality means larger JPG and WebP files.
- **Custom:** set JPG and WebP quality separately (1–100).
- **PNG compression:** Fast, Balanced or Smallest. PNG is always lossless; this only changes
  file size and speed.

JPG and WebP are _lossy_: even at 100 the result is not identical to the original. Quality
settings never affect "Download Original".

## Other settings

- **General:** quick download menu item, prefer original format, ask where to save each
  file, file name suffix, download notifications.
- **Format conversion:** background colour for transparent areas, keep transparency in
  PNG/WebP, SVG resolution.
- **Language:** automatic (browser language) or a fixed language (English, Español).
- **Advanced:** what to do when a file name already exists, basic-Latin file names, browser
  fallback for unreadable originals, website access, reset to defaults.
- **About:** installed version and a link to the source code on GitHub
  (<https://github.com/rudy-rojas/pixlance-extension>), where release notes are published
  and problems can be reported.

Changes are saved immediately and take effect without restarting the browser.

## Troubleshooting

| Message or symptom                                                               | What to do                                                                                                                |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| No Pixlance item in the menu                                                     | Right-click the image itself. CSS background images and images under transparent overlays are not offered by the browser. |
| "The image could not be loaded"                                                  | Check your connection or reload the page and try again.                                                                   |
| "The website returned an error instead of the image" / "did not return an image" | The server sent an error page (expired link, login required). Open the image in its own tab and retry.                    |
| "The website refused access to this image"                                       | The site requires a login or blocks downloads. Pixlance does not bypass access controls.                                  |
| "Pixlance needs permission to read images on websites"                           | Firefox: Settings → Advanced → **Grant access**.                                                                          |
| "The image could not be decoded by the browser"                                  | The browser cannot display this format (for example TIFF). Use Download Original.                                         |
| "The image is too large to process safely"                                       | Conversion is limited to 100 megapixels / 16 384 px per side. Use Download Original.                                      |
| Files go to an unexpected folder                                                 | Extensions cannot choose folders. Enable "Ask where to save each file" or change the browser's download folder.           |
| Saved a tiny or blurry image                                                     | The page may still show a lazy-loading placeholder; scroll to the image and wait for it to load.                          |

## Privacy

Pixlance does not collect, store or transmit personal data or browsing history. It contacts
only the address of the image you right-click, and processes it on your device.
