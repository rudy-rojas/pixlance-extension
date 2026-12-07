// Generates deterministic synthetic test images in tests/fixtures/images/.
// Requires the dev dependency `sharp`. Output is committed, so this only needs to be re-run
// when fixtures change:  node scripts/generate-fixtures.mjs

import sharp from 'sharp';
import { deflateSync } from 'node:zlib';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'tests/fixtures/images');
await mkdir(outDir, { recursive: true });

const W = 64;
const H = 48;

/** RGBA gradient; when `alpha` is true the right half fades to transparent. */
function gradient({ alpha = false, shift = 0 } = {}) {
  const data = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      data[i] = (x * 4 + shift) & 255;
      data[i + 1] = (y * 5 + shift * 2) & 255;
      data[i + 2] = (128 + shift * 3) & 255;
      data[i + 3] = alpha && x >= W / 2 ? Math.round(255 * (1 - (x - W / 2) / (W / 2))) : 255;
    }
  }
  return data;
}

const raw = (data) => sharp(data, { raw: { width: W, height: H, channels: 4 } });
const save = async (name, buffer) => {
  await writeFile(path.join(outDir, name), buffer);
  console.log(`${name} (${buffer.length} bytes)`);
};

// --- static formats --------------------------------------------------------------------
await save('photo.jpg', await raw(gradient()).removeAlpha().jpeg({ quality: 90 }).toBuffer());
await save(
  'alpha.png',
  await raw(gradient({ alpha: true }))
    .png()
    .toBuffer(),
);
await save('opaque.png', await raw(gradient()).removeAlpha().png().toBuffer());
await save('photo.webp', await raw(gradient()).removeAlpha().webp({ quality: 90 }).toBuffer());
await save(
  'alpha.webp',
  await raw(gradient({ alpha: true }))
    .webp({ lossless: true })
    .toBuffer(),
);
await save('photo.avif', await raw(gradient()).removeAlpha().avif({ quality: 70 }).toBuffer());
await save(
  'alpha.avif',
  await raw(gradient({ alpha: true }))
    .avif({ quality: 70 })
    .toBuffer(),
);
await save('static.gif', await raw(gradient()).removeAlpha().gif().toBuffer());
await save('photo.tiff', await raw(gradient()).removeAlpha().tiff().toBuffer());

// --- animated formats (3 frames) ---------------------------------------------------------
const frames = [0, 40, 80].map((shift) => gradient({ shift }));
const animated = () =>
  sharp(Buffer.concat(frames), {
    raw: { width: W, height: H * frames.length, channels: 4, pageHeight: H },
  });
await save('animated.gif', await animated().gif({ delay: 100, loop: 0 }).toBuffer());
await save('animated.webp', await animated().webp({ delay: 100, loop: 0 }).toBuffer());

// --- APNG (hand-built: acTL + fcTL/IDAT + fcTL/fdAT) ----------------------------------------
const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};
const scanlines = (rgba) => {
  const rows = [];
  for (let y = 0; y < H; y++) {
    rows.push(Buffer.from([0]), rgba.subarray(y * W * 4, (y + 1) * W * 4));
  }
  return deflateSync(Buffer.concat(rows));
};
const u32 = (...values) => {
  const b = Buffer.alloc(values.length * 4);
  values.forEach((v, i) => b.writeUInt32BE(v, i * 4));
  return b;
};
const fctl = (seq) => Buffer.concat([u32(seq, W, H, 0, 0), Buffer.from([0, 10, 0, 100, 0, 0])]); // 100 ms, no dispose/blend
const ihdr = Buffer.concat([u32(W, H), Buffer.from([8, 6, 0, 0, 0])]);
let seq = 0;
const apngParts = [
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('acTL', u32(frames.length, 0)),
];
frames.forEach((frame, index) => {
  apngParts.push(chunk('fcTL', fctl(seq++)));
  if (index === 0) apngParts.push(chunk('IDAT', scanlines(frame)));
  else apngParts.push(chunk('fdAT', Buffer.concat([u32(seq++), scanlines(frame)])));
});
apngParts.push(chunk('IEND', Buffer.alloc(0)));
await save('animated.png', Buffer.concat(apngParts));

// --- BMP (24-bit, bottom-up) ---------------------------------------------------------------
{
  const rowSize = Math.ceil((W * 3) / 4) * 4;
  const pixels = Buffer.alloc(rowSize * H);
  const src = gradient();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const s = (y * W + x) * 4;
      const d = (H - 1 - y) * rowSize + x * 3;
      pixels[d] = src[s + 2];
      pixels[d + 1] = src[s + 1];
      pixels[d + 2] = src[s];
    }
  }
  const header = Buffer.alloc(54);
  header.write('BM', 0, 'ascii');
  header.writeUInt32LE(54 + pixels.length, 2);
  header.writeUInt32LE(54, 10);
  header.writeUInt32LE(40, 14);
  header.writeInt32LE(W, 18);
  header.writeInt32LE(H, 22);
  header.writeUInt16LE(1, 26);
  header.writeUInt16LE(24, 28);
  header.writeUInt32LE(pixels.length, 34);
  await save('photo.bmp', Buffer.concat([header, pixels]));
}

// --- ICO (single 32x32 PNG entry) ----------------------------------------------------------
{
  const png = await raw(gradient({ alpha: true }))
    .resize(32, 32)
    .png()
    .toBuffer();
  const dir = Buffer.alloc(22);
  dir.writeUInt16LE(0, 0);
  dir.writeUInt16LE(1, 2); // icon
  dir.writeUInt16LE(1, 4); // one image
  dir[6] = 32;
  dir[7] = 32;
  dir.writeUInt16LE(1, 10); // planes
  dir.writeUInt16LE(32, 12); // bpp
  dir.writeUInt32LE(png.length, 14);
  dir.writeUInt32LE(22, 18);
  await save('icon.ico', Buffer.concat([dir, png]));
}

// --- SVG -----------------------------------------------------------------------------------
await save(
  'sized.svg',
  Buffer.from(
    '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80">' +
      '<rect width="120" height="80" fill="#4f46e5"/><circle cx="60" cy="40" r="30" fill="#fff" fill-opacity="0.5"/></svg>\n',
  ),
);
await save(
  'viewbox-only.svg',
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 150"><rect width="300" height="150" fill="#9333ea"/></svg>\n',
  ),
);

// --- invalid inputs ------------------------------------------------------------------------
const fullPng = await raw(gradient()).removeAlpha().png().toBuffer();
await save('truncated.png', fullPng.subarray(0, 40));
await save('not-image.html', Buffer.from('<!doctype html><title>404</title><p>Not found</p>\n'));
await save('random.bin', Buffer.from(Array.from({ length: 256 }, (_, i) => (i * 37 + 11) & 255)));

// --- detailed photo-like image for quality/size tests (deterministic pseudo-noise) ---------
{
  const DW = 256;
  const DH = 192;
  const data = Buffer.alloc(DW * DH * 3);
  let seed = 12345;
  const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let y = 0; y < DH; y++) {
    for (let x = 0; x < DW; x++) {
      const i = (y * DW + x) * 3;
      const n = rand() * 60;
      data[i] = Math.min(255, (x + n) | 0);
      data[i + 1] = Math.min(255, (y * 1.3 + n) | 0);
      data[i + 2] = Math.min(255, (128 + Math.sin(x / 9) * 60 + n) | 0);
    }
  }
  await save(
    'detail.png',
    await sharp(data, { raw: { width: DW, height: DH, channels: 3 } })
      .png()
      .toBuffer(),
  );
}
