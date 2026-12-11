/**
 * Edit state of a clinical photo in the image editor, kept separate from
 * the pixels: a turn, a mirror and a crop box, always relative to the
 * ORIGINAL photo. The editor shows (and finally saves) one render of the
 * original through this state, so:
 *   - what the doctor sees in crop mode is exactly the turned / mirrored
 *     photo (the old editor showed the unturned buffer there and the
 *     rotation seemed lost);
 *   - rotate -> crop -> rotate -> crop -> mirror never re-encodes the photo
 *     in between: the saved file is ONE encode of the original;
 *   - the state is a few numbers, so it can be kept next to the original
 *     in the browser until the photo is saved (photo-edit-cache.ts).
 *
 * Model. Turn and mirror form one of the 8 orientations of a rectangle,
 * stored as `mirrored` (left-right mirror of the original, applied first)
 * then `turns` clockwise quarter turns. A mirror pressed by the doctor acts
 * on what is on screen, so after a quarter turn "Mirror H" still flips
 * left-right on screen (the old editor flipped the unturned photo, which
 * then looked like a vertical flip). The crop box is in fractions (0..1)
 * of the original, unturned photo.
 *
 * No DOM here except through the tiny `PhotoCanvas` interface used by
 * `drawPhoto`, so every rule is covered by photo-edit.test.mjs.
 */

export type QuarterTurns = 0 | 1 | 2 | 3;

/** A rectangle in fractions (0..1) of an image. */
export interface PhotoBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PhotoEdits {
  /** Clockwise quarter turns, applied after the mirror. */
  turns: QuarterTurns;
  /** Left-right mirror of the original, applied before the turns. */
  mirrored: boolean;
  /** Kept region, in fractions of the ORIGINAL (unturned) photo. */
  crop: PhotoBox;
}

export const FULL_BOX: PhotoBox = Object.freeze({ x: 0, y: 0, w: 1, h: 1 });

export const NO_EDITS: PhotoEdits = Object.freeze({
  turns: 0,
  mirrored: false,
  crop: FULL_BOX,
}) as PhotoEdits;

/** Smallest crop side, in fractions of the photo (1 %). */
export const MIN_CROP_FRACTION = 0.01;

/**
 * Two boxes closer than this (on every edge) are the same crop: a
 * selection the doctor did not really move must not re-crop the photo.
 * Half a percent, like the old editor's "full frame" guard.
 */
export const SAME_BOX_TOLERANCE = 0.005;

/**
 * Largest canvas the editor renders: 16.7 M pixels is the ceiling of iOS
 * Safari, past it the canvas silently comes out blank. A bigger photo is
 * scaled down to fit (a 48 MP phone photo keeps ~16 MP).
 */
export const MAX_CANVAS_AREA = 16_777_216;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const turnsOf = (value: number): QuarterTurns =>
  ((((Math.round(value) % 4) + 4) % 4) as QuarterTurns);

export function isFullBox(box: PhotoBox, tolerance = 1e-6): boolean {
  return sameBox(box, FULL_BOX, tolerance);
}

export function sameBox(a: PhotoBox, b: PhotoBox, tolerance = SAME_BOX_TOLERANCE): boolean {
  return (
    Math.abs(a.x - b.x) <= tolerance &&
    Math.abs(a.y - b.y) <= tolerance &&
    Math.abs(a.x + a.w - (b.x + b.w)) <= tolerance &&
    Math.abs(a.y + a.h - (b.y + b.h)) <= tolerance
  );
}

/** True when the edits leave the original exactly as it is. */
export function isUnedited(edits: PhotoEdits): boolean {
  return edits.turns === 0 && !edits.mirrored && isFullBox(edits.crop);
}

/** Same orientation and the same crop (within the selection tolerance). */
export function sameEdits(a: PhotoEdits, b: PhotoEdits): boolean {
  return a.turns === b.turns && a.mirrored === b.mirrored && sameBox(a.crop, b.crop, 1e-6);
}

// ── Orientation actions (on what is on screen) ─────────────────────────

export function rotateRight(edits: PhotoEdits): PhotoEdits {
  return { ...edits, turns: turnsOf(edits.turns + 1) };
}

export function rotateLeft(edits: PhotoEdits): PhotoEdits {
  return { ...edits, turns: turnsOf(edits.turns + 3) };
}

/**
 * Left-right mirror of the image on screen. Mirroring after k turns equals
 * mirroring the original then turning -k times (M·R^k = R^-k·M).
 */
export function flipHorizontal(edits: PhotoEdits): PhotoEdits {
  return { ...edits, turns: turnsOf(4 - edits.turns), mirrored: !edits.mirrored };
}

/**
 * Top-bottom mirror of the image on screen: a half turn plus a left-right
 * mirror (V = R²·M), hence 2 - k turns and the mirror bit flipped.
 */
export function flipVertical(edits: PhotoEdits): PhotoEdits {
  return { ...edits, turns: turnsOf(6 - edits.turns), mirrored: !edits.mirrored };
}

// ── Coordinates: original <-> screen ───────────────────────────────────

type Point = readonly [number, number];

/** A point of the original (fractions) to the same point on screen. */
function toScreen([u0, v0]: Point, turns: QuarterTurns, mirrored: boolean): Point {
  let u = mirrored ? 1 - u0 : u0;
  let v = v0;
  for (let i = 0; i < turns; i++) {
    // One clockwise quarter turn: the top-left corner goes top-right.
    [u, v] = [1 - v, u];
  }
  return [u, v];
}

/** A point on screen (fractions) back to the original. */
function toOriginal([u0, v0]: Point, turns: QuarterTurns, mirrored: boolean): Point {
  let u = u0;
  let v = v0;
  for (let i = 0; i < turns; i++) {
    [u, v] = [v, 1 - u];
  }
  return [mirrored ? 1 - u : u, v];
}

function mapBox(box: PhotoBox, map: (p: Point) => Point): PhotoBox {
  const [ax, ay] = map([box.x, box.y]);
  const [bx, by] = map([box.x + box.w, box.y + box.h]);
  const x = Math.min(ax, bx);
  const y = Math.min(ay, by);
  return { x, y, w: Math.abs(bx - ax), h: Math.abs(by - ay) };
}

/** Keeps a box inside the photo and at least MIN_CROP_FRACTION wide/high. */
export function clampBox(box: PhotoBox): PhotoBox {
  const x = clamp(box.x, 0, 1 - MIN_CROP_FRACTION);
  const y = clamp(box.y, 0, 1 - MIN_CROP_FRACTION);
  const w = clamp(box.w, MIN_CROP_FRACTION, 1 - x);
  const h = clamp(box.h, MIN_CROP_FRACTION, 1 - y);
  return { x, y, w, h };
}

/**
 * The current crop as it appears on the turned / mirrored FULL photo, in
 * fractions: what crop mode pre-selects, so the doctor adjusts the last
 * crop (and can widen it again) instead of starting over.
 */
export function cropOnScreen(edits: PhotoEdits): PhotoBox {
  return mapBox(edits.crop, (p) => toScreen(p, edits.turns, edits.mirrored));
}

/**
 * Applies a selection drawn on the turned / mirrored full photo (fractions
 * of what is on screen). A selection equal to the current crop changes
 * nothing: no re-render, no re-encode.
 */
export function withCropFromScreen(edits: PhotoEdits, selection: PhotoBox): PhotoEdits {
  const onScreen = clampBox(selection);
  if (sameBox(onScreen, cropOnScreen(edits))) return edits;
  const crop = clampBox(mapBox(onScreen, (p) => toOriginal(p, edits.turns, edits.mirrored)));
  // A selection that covers the whole photo is stored as exactly "no crop".
  return { ...edits, crop: sameBox(crop, FULL_BOX) ? FULL_BOX : crop };
}

// ── Rendering ──────────────────────────────────────────────────────────

export interface PhotoSize {
  w: number;
  h: number;
}

export interface RenderPlan {
  /** Source rectangle in the original's natural pixels (integers). */
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  /** Output canvas size (integers, >= 1). */
  width: number;
  height: number;
  turns: QuarterTurns;
  mirrored: boolean;
}

/**
 * Where to read in the original and how big the output is. `maxEdge`
 * caps the longest output side (screen previews), `maxArea` the pixel
 * count (the iOS canvas ceiling). The final file uses only `maxArea`.
 */
export function renderPlan(
  edits: PhotoEdits,
  natural: PhotoSize,
  { maxEdge = Infinity, maxArea = MAX_CANVAS_AREA }: { maxEdge?: number; maxArea?: number } = {},
): RenderPlan {
  const W = Math.max(1, Math.round(natural.w));
  const H = Math.max(1, Math.round(natural.h));
  const crop = clampBox(edits.crop);
  const sx = clamp(Math.round(crop.x * W), 0, W - 1);
  const sy = clamp(Math.round(crop.y * H), 0, H - 1);
  const sw = isFullBox(edits.crop) ? W : clamp(Math.round(crop.w * W), 1, W - sx);
  const sh = isFullBox(edits.crop) ? H : clamp(Math.round(crop.h * H), 1, H - sy);
  const quarter = edits.turns % 2 === 1;
  const ow = quarter ? sh : sw;
  const oh = quarter ? sw : sh;
  const scale = Math.min(1, maxEdge / Math.max(ow, oh), Math.sqrt(maxArea / (ow * oh)));
  // Scaled sides round DOWN (a rounded-up side could cross the ceiling);
  // the epsilon keeps 3024 × 2048 / 4032 at 1536, not 1535.
  const fit = (side: number) => (scale >= 1 ? side : Math.max(1, Math.floor(side * scale + 1e-6)));
  return {
    sx,
    sy,
    sw,
    sh,
    width: fit(ow),
    height: fit(oh),
    turns: edits.turns,
    mirrored: edits.mirrored,
  };
}

/** Size of the turned / mirrored photo without its crop (crop mode). */
export function orientedSize(edits: PhotoEdits, natural: PhotoSize): PhotoSize {
  return edits.turns % 2 === 1 ? { w: natural.h, h: natural.w } : { w: natural.w, h: natural.h };
}

/** The part of CanvasRenderingContext2D that drawPhoto uses. */
export interface PhotoCanvas {
  translate(x: number, y: number): void;
  rotate(angle: number): void;
  scale(x: number, y: number): void;
  drawImage(
    image: unknown,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void;
}

/**
 * Draws the planned region of `image` on a canvas already sized
 * plan.width x plan.height: move to the centre, turn, mirror, then draw
 * the source rectangle centred (its sides swap on a quarter turn).
 */
export function drawPhoto(ctx: PhotoCanvas, image: unknown, plan: RenderPlan): void {
  const quarter = plan.turns % 2 === 1;
  const dw = quarter ? plan.height : plan.width;
  const dh = quarter ? plan.width : plan.height;
  ctx.translate(plan.width / 2, plan.height / 2);
  if (plan.turns) ctx.rotate((plan.turns * Math.PI) / 2);
  if (plan.mirrored) ctx.scale(-1, 1);
  ctx.drawImage(image, plan.sx, plan.sy, plan.sw, plan.sh, -dw / 2, -dh / 2, dw, dh);
}

// ── Stored state ───────────────────────────────────────────────────────

const isFraction = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;

/**
 * Reads edits back from the browser store: anything malformed (an older
 * shape, a hand-edited value) is refused rather than half-applied.
 */
export function parseEdits(value: unknown): PhotoEdits | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const crop = raw.crop as Record<string, unknown> | undefined;
  if (
    typeof raw.turns !== 'number' ||
    !Number.isInteger(raw.turns) ||
    raw.turns < 0 ||
    raw.turns > 3 ||
    typeof raw.mirrored !== 'boolean' ||
    !crop ||
    typeof crop !== 'object' ||
    !isFraction(crop.x) ||
    !isFraction(crop.y) ||
    !isFraction(crop.w) ||
    !isFraction(crop.h) ||
    crop.x + crop.w > 1 + 1e-9 ||
    crop.y + crop.h > 1 + 1e-9 ||
    crop.w < MIN_CROP_FRACTION - 1e-9 ||
    crop.h < MIN_CROP_FRACTION - 1e-9
  ) {
    return null;
  }
  return {
    turns: raw.turns as QuarterTurns,
    mirrored: raw.mirrored,
    crop: { x: crop.x, y: crop.y, w: crop.w, h: crop.h },
  };
}
