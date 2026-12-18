/**
 * The app's tooth artwork for the order-sheet PDF.
 *
 * The odontograms of the app draw each tooth from `teeth-sprite.svg`
 * (the frontend's public/ file, copied to the backend's assets/). The
 * sheet now shows the same teeth: each one is rasterised ONCE to a small
 * PNG (in the renderer's Chromium) and embedded as an image. Inlining the
 * sprite itself was tried first and dropped: its 195 embedded bitmaps,
 * masks and filters rasterised per tooth and ballooned the PDF. One PNG
 * per tooth and colour is ~20 KB, and Chromium writes an image used
 * several times only once.
 *
 * Pure helpers here (parsing, documents, mirroring); the rasterising and
 * its cache live in OrderPdfService.
 */

export interface ToothSymbol {
  /** The symbol's own viewBox ("x y w h"). */
  viewBox: string;
  body: string;
}

/** One tooth picture the sheet needs: a sprite symbol in a colour. */
export interface ToothArtRequest {
  symbol: number;
  color: string;
  outline: string;
}

/** Same ivory and outline as the app's unmarked teeth. */
export const TOOTH_BASE_COLOR = '#f1e8d4';
export const TOOTH_BASE_OUTLINE = '#f3eeea';

/** Height in pixels of a rasterised tooth (≈ 300 dpi at print size). */
export const TOOTH_ART_HEIGHT_PX = 220;

export function toothArtKey({
  symbol,
  color,
  outline,
}: ToothArtRequest): string {
  return `${symbol}|${color}|${outline}`;
}

/**
 * The sprite ships the 16 right-side symbols (11–18, 31–38). The other
 * side uses the same artwork, flipped (see isMirroredTooth), exactly as
 * the app does.
 */
export function spriteSymbolFor(tooth: number): number {
  if (tooth >= 21 && tooth <= 28) return tooth - 10;
  if (tooth >= 41 && tooth <= 48) return tooth - 10;
  return tooth;
}

/** Teeth drawn flipped left-right: 21–28 and 41–48. */
export function isMirroredTooth(tooth: number): boolean {
  return (tooth >= 21 && tooth <= 28) || (tooth >= 41 && tooth <= 48);
}

/**
 * In the app, four gradient stops of the root tips (16, 18, 36, 38) read
 * `--tooth-color` through `<use>` and have always rendered black; a
 * standalone document would colour them. Pinned to black, as the app's
 * tooth-art.ts does, so the sheet looks like the screen.
 */
function pinRootTipStops(body: string): string {
  return body.replace(
    /stop-color="var\(--tooth-(?:color|outline)\)"/g,
    'stop-color="#000"',
  );
}

/** Split the sprite into its symbols (generated markup: never nested). */
export function parseToothSprite(markup: string): Map<number, ToothSymbol> {
  const out = new Map<number, ToothSymbol>();
  const open = /<symbol\b([^>]*)>/g;
  for (let tag = open.exec(markup); tag; tag = open.exec(markup)) {
    const end = markup.indexOf('</symbol>', open.lastIndex);
    if (end === -1) break;
    const id = /\bid="tooth-(\d+)"/.exec(tag[1]);
    const viewBox = /\bviewBox="([^"]+)"/.exec(tag[1]);
    if (id && viewBox) {
      out.set(Number(id[1]), {
        viewBox: viewBox[1],
        body: pinRootTipStops(markup.slice(open.lastIndex, end)),
      });
    }
    open.lastIndex = end;
  }
  return out;
}

/** Width ÷ height of a symbol. */
export function toothAspect(symbol: ToothSymbol): number {
  const [, , width, height] = symbol.viewBox.split(/\s+/).map(Number);
  return width > 0 && height > 0 ? width / height : 0.4;
}

/**
 * A tooth as a standalone SVG document, coloured through the same
 * `--tooth-color` / `--tooth-outline` variables the artwork reads in the
 * app (tooth-art.ts toothDocument).
 */
export function toothDocument(
  symbol: ToothSymbol,
  color: string,
  outline: string,
): string {
  const [, , width, height] = symbol.viewBox.split(/\s+/);
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"' +
    ` viewBox="0 0 ${width} ${height}" preserveAspectRatio="none"` +
    ` style="--tooth-color:${color};--tooth-outline:${outline}">` +
    `<svg viewBox="${symbol.viewBox}" width="100%" height="100%" preserveAspectRatio="none">` +
    `${symbol.body}</svg></svg>`
  );
}

/** A tooth picture ready for the sheet. */
export interface ToothPicture {
  /** PNG data URL. */
  src: string;
  /** Width ÷ height. */
  aspect: number;
  mirrored: boolean;
}

/** Finds the picture of a tooth in a colour; null = draw the fallback. */
export type ToothPictures = (
  tooth: number,
  color: string,
  outline: string,
) => ToothPicture | null;
