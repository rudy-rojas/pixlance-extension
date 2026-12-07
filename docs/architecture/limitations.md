# Known Limitations

Behaviour that is limited by browser extension platforms or deliberately constrained.

## Image sources

- **Only `<img>`-like targets.** The browser offers the image context menu for `<img>`,
  `<picture>`, SVG `<image>` and similar elements. CSS `background-image`, canvas drawings and
  images covered by transparent overlays do not get the Pixlance menu.
- **Exact image only.** Pixlance downloads the URL the browser reports for the clicked image
  (for responsive images, the candidate currently displayed). It never substitutes a
  higher-resolution variant.
- **Lazy-loaded placeholders.** If a page has not yet replaced a placeholder (often a tiny
  `data:` GIF), that placeholder is what was clicked and what is saved. Scroll the image into
  view first.
- **Protected resources.** Pixlance does not bypass authentication, DRM, access controls or
  hotlink protection. It first reads with the extension's permissions, then inside the page
  (with the page's cookies), then — for originals, if enabled — lets the browser download the
  address. If all fail, it reports the error.
- **`blob:` URLs** can only be read from the page that created them, and only while it is open.
- **Chromium and `image/tiff`:** extension-context requests for TIFF returned empty responses
  in testing; Pixlance reads such files through the page instead (D-23).

## Conversion

- Animated GIF/WebP/APNG/AVIF are only saved in their original format (D-03).
- Lossless WebP output is not available (browser encoders expose quality only).
- Converted files are sRGB without embedded colour profile or EXIF metadata (D-24).
- Canvas premultiplied alpha can slightly change the colour of nearly transparent pixels.
- Formats the browser cannot decode (TIFF, HEIC, JPEG XL in current browsers) can be
  downloaded as originals but not converted.
- Limits: 100 MB per file, 100 megapixels and 16 384 px per side for conversion (D-16).
  Larger images can still be downloaded as originals.

## Browser features

- Extensions cannot choose the download folder; files go to the browser's download folder
  unless "Ask where to save each file" is enabled.
- In Firefox, website access is user-controlled; without it, conversions and format
  detection need the page-context fallback, and Pixlance explains how to grant access.
- Image information reports "Cannot be determined" for properties that cannot be read from
  the file (e.g. AVIF dimensions when the browser cannot decode it, transparency of
  animated images beyond the first frame).
