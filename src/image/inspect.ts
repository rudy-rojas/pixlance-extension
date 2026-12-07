/**
 * Image information (spec §6.5). Reports only what can be established from the file itself;
 * anything that cannot be determined is "unknown", never guessed.
 */
import { MAX_CANVAS_PIXELS } from '../shared/limits';
import { PixlanceError } from '../shared/errors';
import { detectFormat, type DetectionSource } from './detect';
import { essenceOf, type DetectedFormat } from './formats';
import { detectAnimation } from './animation';
import { readDimensions } from './dimensions';
import { isFullyOpaque } from './png-encoder';
import { svgIntrinsicSize } from './svg';
import type { SourceData } from '../downloads/source';

export type TriState = 'yes' | 'no' | 'unknown';

export interface ImageInfo {
  format: DetectedFormat;
  detectedBy: DetectionSource;
  /** Content-Type or URL extension disagreed with the actual file. */
  mismatch: boolean;
  /** Content-Type sent by the server (or data: URL type), if any. */
  declaredMime: string | null;
  width?: number;
  height?: number;
  size: number;
  transparency: TriState;
  animated: TriState;
  frames?: number;
  finalUrl: string;
  sourceOrigin: SourceData['origin'];
}

/** Formats that cannot carry an alpha channel. */
const NEVER_TRANSPARENT = new Set(['jpeg']);

async function decodedTransparency(
  bytes: Uint8Array,
  format: DetectedFormat,
  width: number | undefined,
  height: number | undefined,
): Promise<{ transparency: TriState; width?: number; height?: number }> {
  if (width && height && width * height > MAX_CANVAS_PIXELS) return { transparency: 'unknown' };
  let source: CanvasImageSource;
  let w: number;
  let h: number;
  let dispose = () => {};
  try {
    if (format.id === 'svg') {
      const size = svgIntrinsicSize(new TextDecoder().decode(bytes));
      w = Math.max(1, Math.round(size.width));
      h = Math.max(1, Math.round(size.height));
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: format.mime }));
      const image = new Image(w, h);
      image.src = url;
      dispose = () => URL.revokeObjectURL(url);
      await image.decode();
      source = image;
    } else {
      const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: format.mime }));
      dispose = () => bitmap.close();
      source = bitmap;
      w = bitmap.width;
      h = bitmap.height;
    }
    if (w * h > MAX_CANVAS_PIXELS) return { transparency: 'unknown', width: w, height: h };
    const canvas = new OffscreenCanvas(w, h);
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(source, 0, 0, w, h);
    const opaque = isFullyOpaque(context.getImageData(0, 0, w, h).data);
    return { transparency: opaque ? 'no' : 'yes', width: w, height: h };
  } catch {
    return { transparency: 'unknown' };
  } finally {
    dispose();
  }
}

export async function inspectImage(source: SourceData): Promise<ImageInfo> {
  const detection = detectFormat({
    bytes: source.bytes,
    contentType: source.contentType,
    url: source.finalUrl,
  });
  if (!detection) {
    throw new PixlanceError(
      source.bytes.length === 0 || /^text\//.test(source.contentType ?? '')
        ? 'not_an_image'
        : 'unknown_format',
      'Could not identify an image.',
    );
  }
  const { format } = detection;
  const header = readDimensions(source.bytes, format.id);
  const animation = detectAnimation(source.bytes, format.id);
  const animated: TriState = animation.animated ? 'yes' : animation.frames === 1 ? 'no' : 'unknown';

  let transparency: TriState;
  let width = header?.width;
  let height = header?.height;
  if (NEVER_TRANSPARENT.has(format.id)) {
    transparency = 'no';
  } else {
    const decoded = await decodedTransparency(source.bytes, format, width, height);
    // Only the first frame of an animation is inspected: opaque there proves nothing.
    transparency =
      animation.animated && decoded.transparency === 'no' ? 'unknown' : decoded.transparency;
    width ??= decoded.width;
    height ??= decoded.height;
  }

  return {
    format,
    detectedBy: detection.source,
    mismatch: detection.mismatch,
    declaredMime: essenceOf(source.contentType) || null,
    ...(width && height ? { width, height } : {}),
    size: source.bytes.length,
    transparency,
    animated,
    ...(animation.frames && animation.frames > 1 ? { frames: animation.frames } : {}),
    finalUrl: source.finalUrl,
    sourceOrigin: source.origin,
  };
}
