/**
 * SVG intrinsic size (decision D-15). SVGs are rasterized for conversion; their natural size
 * comes from `width`/`height` (absolute units), else the `viewBox`, else a default.
 */

export const DEFAULT_SVG_WIDTH = 1024;
export const DEFAULT_SVG_ASPECT = 0.5; // 300×150, the CSS default replaced-element ratio

const UNIT_TO_PX: Record<string, number> = {
  '': 1,
  px: 1,
  pt: 96 / 72,
  pc: 16,
  in: 96,
  cm: 96 / 2.54,
  mm: 96 / 25.4,
};

/** Converts an absolute SVG length to CSS pixels; relative units return undefined. */
export function svgLengthToPx(value: string | null | undefined): number | undefined {
  const match = value?.trim().match(/^([+]?\d*\.?\d+(?:e[+-]?\d+)?)\s*([a-z]*)$/i);
  if (!match) return undefined;
  const factor = UNIT_TO_PX[match[2]!.toLowerCase()];
  const number = Number(match[1]);
  return factor && number > 0 ? number * factor : undefined;
}

export interface SvgSize {
  width: number;
  height: number;
  /** Where the size came from, for the information window. */
  source: 'attributes' | 'viewBox' | 'default';
}

/** Extracts root element attributes without building a DOM (works in any context). */
function rootAttributes(svgText: string): Record<string, string> {
  const root = svgText.match(/<svg\b([^>]*)>/i)?.[1] ?? '';
  const attributes: Record<string, string> = {};
  for (const [, name, doubleQuoted, singleQuoted] of root.matchAll(
    /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
  )) {
    attributes[name!.toLowerCase()] = (doubleQuoted ?? singleQuoted ?? '').trim();
  }
  return attributes;
}

export function svgIntrinsicSize(svgText: string): SvgSize {
  const attributes = rootAttributes(svgText);
  const width = svgLengthToPx(attributes.width);
  const height = svgLengthToPx(attributes.height);
  const viewBox = attributes.viewbox
    ?.split(/[\s,]+/)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  const vbWidth = viewBox?.length === 4 && viewBox[2]! > 0 ? viewBox[2]! : undefined;
  const vbHeight = viewBox?.length === 4 && viewBox[3]! > 0 ? viewBox[3]! : undefined;
  const ratio = vbWidth && vbHeight ? vbHeight / vbWidth : undefined;

  if (width && height) return { width, height, source: 'attributes' };
  if (width && ratio) return { width, height: width * ratio, source: 'attributes' };
  if (height && ratio) return { width: height / ratio, height, source: 'attributes' };
  if (vbWidth && vbHeight) return { width: vbWidth, height: vbHeight, source: 'viewBox' };
  return {
    width: DEFAULT_SVG_WIDTH,
    height: DEFAULT_SVG_WIDTH * DEFAULT_SVG_ASPECT,
    source: 'default',
  };
}
