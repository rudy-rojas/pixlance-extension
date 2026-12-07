/**
 * Local image conversion (spec §6.3). Runs in a DOM-capable context (offscreen document or
 * Firefox event page). Dimensions are always preserved (SVG: intrinsic size × scale).
 *
 * - JPEG: browser encoder with quality; transparent areas are composited onto the configured
 *   background colour because JPEG has no alpha channel.
 * - WebP: browser encoder with quality; alpha is preserved.
 * - PNG: Pixlance's lossless encoder with the configured compression level.
 */
import { PixlanceError } from '../shared/errors';
import { MAX_CANVAS_DIMENSION, MAX_CANVAS_PIXELS } from '../shared/limits';
import { detectBySignature } from './detect';
import { IMAGE_FORMATS, type KnownFormat } from './formats';
import { encodePng, isFullyOpaque, type PngCompressionLevel } from './png-encoder';
import { svgIntrinsicSize } from './svg';

export type ConversionTarget = 'jpeg' | 'png' | 'webp';

export interface ConversionOptions {
  /** 0–1 */
  jpegQuality: number;
  /** 0–1 */
  webpQuality: number;
  pngLevel: PngCompressionLevel;
  /** CSS hex colour used behind transparent pixels for JPEG, e.g. "#ffffff". */
  jpegBackground: string;
  /** Rasterization scale for SVG sources (1 = intrinsic size). */
  svgScale: number;
  /** Composite transparent pixels onto the background for PNG/WebP too (JPEG always is). */
  flattenTransparency: boolean;
}

export interface ConversionOutput {
  bytes: Uint8Array;
  width: number;
  height: number;
  /** The source had transparent pixels. */
  hadTransparency: boolean;
  /** Transparent pixels were composited onto the background colour. */
  flattened: boolean;
}

interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  dispose: () => void;
}

function checkSize(width: number, height: number): void {
  if (width < 1 || height < 1) {
    throw new PixlanceError('decode_failed', `Invalid image size ${width}×${height}.`);
  }
  if (
    width > MAX_CANVAS_DIMENSION ||
    height > MAX_CANVAS_DIMENSION ||
    width * height > MAX_CANVAS_PIXELS
  ) {
    throw new PixlanceError('too_large', `Image ${width}×${height} exceeds the canvas limits.`);
  }
}

async function decodeSvg(bytes: Uint8Array, scale: number): Promise<Decoded> {
  const text = new TextDecoder().decode(bytes);
  const size = svgIntrinsicSize(text);
  const width = Math.max(1, Math.round(size.width * scale));
  const height = Math.max(1, Math.round(size.height * scale));
  checkSize(width, height);
  // Rendering through <img> never executes scripts or loads external resources.
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'image/svg+xml' }));
  const image = new Image(width, height);
  image.src = url;
  try {
    await image.decode();
  } catch (cause) {
    URL.revokeObjectURL(url);
    throw new PixlanceError('decode_failed', 'The SVG could not be rendered.', { cause });
  }
  return { source: image, width, height, dispose: () => URL.revokeObjectURL(url) };
}

async function decodeRaster(bytes: Uint8Array, format: KnownFormat | 'other'): Promise<Decoded> {
  const mime = format === 'other' ? '' : IMAGE_FORMATS[format].mime;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: mime }));
  } catch (cause) {
    throw new PixlanceError('decode_failed', `This browser cannot decode ${format} images.`, {
      cause,
    });
  }
  try {
    checkSize(bitmap.width, bitmap.height);
  } catch (error) {
    bitmap.close();
    throw error;
  }
  return {
    source: bitmap,
    width: bitmap.width,
    height: bitmap.height,
    dispose: () => bitmap.close(),
  };
}

function createCanvas(width: number, height: number) {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new PixlanceError('encode_failed', '2D canvas is not available.');
  return { canvas, context };
}

async function encodeNative(
  canvas: OffscreenCanvas,
  target: 'jpeg' | 'webp',
  quality: number,
): Promise<Uint8Array> {
  let blob: Blob;
  try {
    blob = await canvas.convertToBlob({ type: IMAGE_FORMATS[target].mime, quality });
  } catch (cause) {
    throw new PixlanceError('encode_failed', `Encoding to ${target} failed.`, { cause });
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  // Browsers silently fall back to PNG for unsupported types: never mislabel the result.
  if (detectBySignature(bytes) !== target) {
    throw new PixlanceError('encode_failed', `This browser cannot encode ${target} images.`);
  }
  return bytes;
}

export async function convertImage(
  bytes: Uint8Array,
  format: KnownFormat | 'other',
  target: ConversionTarget,
  options: ConversionOptions,
): Promise<ConversionOutput> {
  const decoded =
    format === 'svg' ? await decodeSvg(bytes, options.svgScale) : await decodeRaster(bytes, format);
  try {
    const { width, height } = decoded;
    const { canvas, context } = createCanvas(width, height);
    context.drawImage(decoded.source, 0, 0, width, height);
    let pixels = context.getImageData(0, 0, width, height).data;
    const hadTransparency = !isFullyOpaque(pixels);
    // JPEG has no alpha channel; other formats are flattened only on request.
    const flatten = hadTransparency && (target === 'jpeg' || options.flattenTransparency);
    if (flatten) {
      // Paint the background *behind* the existing pixels.
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = options.jpegBackground;
      context.fillRect(0, 0, width, height);
      context.globalCompositeOperation = 'source-over';
      if (target === 'png') pixels = context.getImageData(0, 0, width, height).data;
    }

    let output: Uint8Array;
    if (target === 'png') {
      output = encodePng(pixels, width, height, { level: options.pngLevel });
    } else if (target === 'jpeg') {
      output = await encodeNative(canvas, 'jpeg', options.jpegQuality);
    } else {
      output = await encodeNative(canvas, 'webp', options.webpQuality);
    }
    return { bytes: output, width, height, hadTransparency, flattened: flatten };
  } finally {
    decoded.dispose();
  }
}
