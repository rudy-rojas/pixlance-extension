# Store Listing Content

Shared text for Chrome Web Store, Firefox Add-ons (AMO) and Microsoft Edge Add-ons. The
extension name and short description are also in `_locales` (from the catalogs).

## Name

- English: **Pixlance – Image Downloader**
- Spanish: **Pixlance – Descargador de imágenes**

## Short description (≤ 132 characters)

- EN: Download images in their original format or convert them to JPG, PNG and WebP with
  customizable quality settings. (114 characters)
- ES: Descarga imágenes en su formato original o conviértelas a JPG, PNG y WebP con ajustes
  de calidad personalizables. (113 characters)

## Detailed description (EN)

Pixlance adds a simple menu to every image: right-click, choose Pixlance, and save the image
your way.

• Download Original — saves the exact file the website serves, with no re-compression. The
file extension always matches the real format, even when the address says otherwise.
• Download as JPG, PNG or WebP — converts the image on your device. Width and height are
kept. PNG and WebP keep transparency; for JPG you choose the background colour.
• Quality presets — from Minimum to Maximum, Balanced by default, or set JPG and WebP quality
yourself. PNG is always lossless, with a choice of compression level.
• Animations are safe — animated GIF, WebP, PNG and AVIF images are always saved in their
original format, so the animation is never lost.
• Image Information — see format, MIME type, dimensions, file size, transparency and
animation at a glance. Pixlance never guesses: unknown details are shown as unknown.
• Your language — English and Spanish, detected automatically or chosen in settings.
• Private by design — images are processed locally. Pixlance collects no data and contacts
only the address of the image you right-click.

## Detailed description (ES)

Pixlance añade un menú sencillo a cada imagen: haz clic derecho, elige Pixlance y guarda la
imagen como prefieras.

• Descargar original: guarda exactamente el archivo que sirve el sitio web, sin recomprimir.
La extensión del archivo siempre coincide con el formato real, aunque la dirección diga
otra cosa.
• Descargar como JPG, PNG o WebP: convierte la imagen en tu dispositivo conservando el ancho
y el alto. PNG y WebP mantienen la transparencia; para JPG eliges el color de fondo.
• Niveles de calidad: de Mínima a Máxima, Equilibrada por defecto, o ajusta tú la calidad de
JPG y WebP. PNG es siempre sin pérdida, con varios niveles de compresión.
• Animaciones a salvo: los GIF, WebP, PNG y AVIF animados se guardan siempre en su formato
original, así nunca se pierde la animación.
• Información de la imagen: formato, tipo MIME, dimensiones, tamaño, transparencia y
animación de un vistazo. Pixlance nunca inventa: lo que no se puede saber se indica.
• Tu idioma: inglés y español, detectado automáticamente o elegido en los ajustes.
• Privado por diseño: las imágenes se procesan en tu dispositivo. Pixlance no recopila datos
y solo contacta con la dirección de la imagen que eliges.

## Category

- Chrome Web Store: _Productivity_ (alternative: _Photos_).
- Firefox Add-ons: _Photos, Music & Videos_.
- Edge Add-ons: _Productivity_.

## Single purpose (Chrome Web Store)

Pixlance lets users download a right-clicked image in its original format or converted
locally to JPG, PNG or WebP, and view that image's technical information.

## Permission justifications

| Permission                | Justification for reviewers                                                                                                                                                                                      |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contextMenus`            | Adds the Pixlance menu shown when the user right-clicks an image.                                                                                                                                                |
| `downloads`               | Saves the image the user chose, original or converted.                                                                                                                                                           |
| `storage`                 | Stores the user's settings (quality, language, file names) and passes the selected image to the Image Information window.                                                                                        |
| `scripting`               | When a website only serves an image to its own page (blob: URLs, cookie-protected images), reads that image from inside the frame the user right-clicked. A read-only function runs only after the user's click. |
| `activeTab`               | Grants temporary access to the clicked tab for the same purpose when broad website access is not granted.                                                                                                        |
| `notifications`           | Optional download result notifications, controlled by the user (default: errors only).                                                                                                                           |
| `offscreen` (Chrome/Edge) | Image decoding and encoding require a document; Manifest V3 service workers have none.                                                                                                                           |
| Host access (all sites)   | Images can come from any website or CDN. Pixlance reads only the image the user right-clicks, to detect its real format and convert it locally. Nothing is sent anywhere.                                        |

Remote code: **No**. All code is in the package.

## Privacy practices

- Data collected: **none**. No personal data, browsing history, analytics, cookies or
  identifiers are collected, stored on servers or transmitted.
- The only network request is to the URL of the image the user selects, made with the
  browser's normal access to that site.
- Firefox manifest declares `data_collection_permissions: { required: ["none"] }`.
- Privacy policy text (for store fields that require one):

  > Pixlance does not collect, store or share any personal or usage data. Images you choose
  > are downloaded from their website and processed entirely on your device. Settings are
  > stored in your browser's extension storage and, if you use browser sync, synced by your
  > browser.

## Assets

- Icons: `public/icons/icon-16|32|48|128.png` (128 px for store icon).
- Screenshots: generate with `node scripts/screenshot-options.mjs release/screenshots en`
  (settings page, 1280×800 crop) and capture the context menu and Image Information window
  manually (native menus cannot be captured by automation). Chrome requires at least one
  1280×800 or 640×400 screenshot.
