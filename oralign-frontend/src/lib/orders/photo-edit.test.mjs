// Run: node --test src/lib/orders/photo-edit.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// The photo editor keeps turn / mirror / crop as a state relative to the
// original photo. Owner's bug: "I rotate, then press Recadrer and the
// photo comes back as it was". Crop mode now shows the turned photo, a
// crop drawn there lands on the right pixels of the original, and the
// next turn keeps it. These tests replay the pixels: a tiny "photo" whose
// every pixel knows its own coordinates goes through the same maths as the
// canvas, so what is checked is the image the doctor would get.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FULL_BOX,
  MAX_CANVAS_AREA,
  MIN_CROP_FRACTION,
  NO_EDITS,
  clampBox,
  cropOnScreen,
  drawPhoto,
  flipHorizontal,
  flipVertical,
  isUnedited,
  orientedSize,
  parseEdits,
  renderPlan,
  rotateLeft,
  rotateRight,
  sameBox,
  sameEdits,
  withCropFromScreen,
} from './photo-edit.ts';

// ── A pixel-exact canvas stand-in ──────────────────────────────────────
// A "photo" is a W×H grid of labels "x,y". `render` replays drawPhoto's
// transform (translate → rotate → scale → drawImage) per output pixel by
// inverting the affine map, which is exactly what a real canvas does.
function photo(w, h) {
  return { w, h, at: (x, y) => `${x},${y}` };
}

function render(img, edits) {
  const plan = renderPlan(edits, { w: img.w, h: img.h });
  const calls = [];
  const ctx = {
    translate: (x, y) => calls.push(['translate', x, y]),
    rotate: (a) => calls.push(['rotate', a]),
    scale: (x, y) => calls.push(['scale', x, y]),
    drawImage: (...args) => calls.push(['drawImage', ...args]),
  };
  drawPhoto(ctx, img, plan);
  // Build the forward matrix [a c e; b d f] from the recorded calls.
  let m = [1, 0, 0, 1, 0, 0];
  const mul = (n) => {
    const [a, b, c, d, e, f] = m;
    const [A, B, C, D, E, F] = n;
    m = [a * A + c * B, b * A + d * B, a * C + c * D, b * C + d * D, a * E + c * F + e, b * E + d * F + f];
  };
  let draw;
  for (const call of calls) {
    if (call[0] === 'translate') mul([1, 0, 0, 1, call[1], call[2]]);
    else if (call[0] === 'rotate') {
      const cos = Math.round(Math.cos(call[1]));
      const sin = Math.round(Math.sin(call[1]));
      mul([cos, sin, -sin, cos, 0, 0]);
    } else if (call[0] === 'scale') mul([call[1], 0, 0, call[2], 0, 0]);
    else draw = call.slice(2);
  }
  const [sx, sy, sw, sh, dx, dy, dw, dh] = draw;
  const [a, b, c, d, e, f] = m;
  const det = a * d - b * c;
  const rows = [];
  for (let y = 0; y < plan.height; y++) {
    const row = [];
    for (let x = 0; x < plan.width; x++) {
      // Centre of the output pixel, back through the inverse matrix.
      const px = x + 0.5 - e;
      const py = y + 0.5 - f;
      const lx = (d * px - c * py) / det;
      const ly = (-b * px + a * py) / det;
      const srcX = sx + Math.floor(((lx - dx) / dw) * sw);
      const srcY = sy + Math.floor(((ly - dy) / dh) * sh);
      row.push(img.at(srcX, srcY));
    }
    rows.push(row);
  }
  return rows;
}

// The same image built by hand: turn a grid of labels on screen.
const gridOf = (img) =>
  Array.from({ length: img.h }, (_, y) => Array.from({ length: img.w }, (_, x) => img.at(x, y)));
const turnRight = (g) => g[0].map((_, x) => g.map((row) => row[x]).reverse());
const turnLeft = (g) => turnRight(turnRight(turnRight(g)));
const mirrorH = (g) => g.map((row) => [...row].reverse());
const mirrorV = (g) => [...g].reverse();
const cropGrid = (g, x, y, w, h) => g.slice(y, y + h).map((row) => row.slice(x, x + w));

const IMG = photo(6, 4); // landscape, every pixel distinct

describe('orientation actions act on what is on screen', () => {
  it('starts unedited and renders the original as is', () => {
    assert.equal(isUnedited(NO_EDITS), true);
    assert.deepEqual(render(IMG, NO_EDITS), gridOf(IMG));
  });

  it('turns right / left like the screen', () => {
    assert.deepEqual(render(IMG, rotateRight(NO_EDITS)), turnRight(gridOf(IMG)));
    assert.deepEqual(render(IMG, rotateLeft(NO_EDITS)), turnLeft(gridOf(IMG)));
    assert.deepEqual(
      render(IMG, rotateRight(rotateRight(rotateRight(rotateRight(NO_EDITS))))),
      gridOf(IMG),
    );
    assert.equal(isUnedited(rotateLeft(rotateRight(NO_EDITS))), true);
  });

  it('mirrors left-right on screen even after a quarter turn', () => {
    // The old editor mirrored the unturned photo: after a turn, "Flip H"
    // looked like a vertical flip.
    const turned = rotateRight(NO_EDITS);
    assert.deepEqual(render(IMG, flipHorizontal(turned)), mirrorH(turnRight(gridOf(IMG))));
    assert.deepEqual(render(IMG, flipVertical(turned)), mirrorV(turnRight(gridOf(IMG))));
    assert.deepEqual(render(IMG, flipHorizontal(NO_EDITS)), mirrorH(gridOf(IMG)));
    assert.deepEqual(render(IMG, flipVertical(NO_EDITS)), mirrorV(gridOf(IMG)));
  });

  it('mirror twice is no mirror; H then V is a half turn', () => {
    assert.equal(isUnedited(flipHorizontal(flipHorizontal(NO_EDITS))), true);
    assert.equal(isUnedited(flipVertical(flipVertical(rotateRight(rotateLeft(NO_EDITS))))), true);
    const hv = flipVertical(flipHorizontal(NO_EDITS));
    assert.deepEqual(hv, { ...NO_EDITS, turns: 2 });
  });

  it('covers the 8 orientations of a rectangle', () => {
    const seen = new Set();
    let e = NO_EDITS;
    for (let i = 0; i < 4; i++) {
      seen.add(JSON.stringify(render(IMG, e)));
      seen.add(JSON.stringify(render(IMG, flipHorizontal(e))));
      e = rotateRight(e);
    }
    assert.equal(seen.size, 8);
  });
});

describe('crop drawn on the turned photo (the owner bug)', () => {
  it('pre-selects the full turned photo when nothing is cropped', () => {
    assert.deepEqual(cropOnScreen(rotateRight(NO_EDITS)), FULL_BOX);
  });

  it('crops the region drawn on screen, then keeps the turn', () => {
    // Turn right: the 6×4 photo is 4 wide × 6 high on screen. Keep the
    // top-left 2×3 on screen (x 0..2 of 4, y 0..3 of 6).
    const turned = rotateRight(NO_EDITS);
    const cropped = withCropFromScreen(turned, { x: 0, y: 0, w: 0.5, h: 0.5 });
    const expected = cropGrid(turnRight(gridOf(IMG)), 0, 0, 2, 3);
    assert.deepEqual(render(IMG, cropped), expected);
    // The turn survived the crop.
    assert.equal(cropped.turns, 1);
  });

  it('rotate → crop → rotate → crop → mirror → reset', () => {
    let e = rotateRight(NO_EDITS); // 4×6 on screen
    let screen = turnRight(gridOf(IMG));
    e = withCropFromScreen(e, { x: 0.25, y: 0, w: 0.75, h: 2 / 3 }); // x 1..4, y 0..4
    screen = cropGrid(screen, 1, 0, 3, 4);
    assert.deepEqual(render(IMG, e), screen);

    e = rotateRight(e);
    screen = turnRight(screen); // 4×3
    assert.deepEqual(render(IMG, e), screen);

    // Crop mode shows the uncropped turned photo with the last crop
    // selected; narrow it to the right half of what is kept.
    const full = turnRight(turnRight(gridOf(IMG))); // 6×4, the half-turned original
    const kept = cropOnScreen(e);
    assert.deepEqual(render(IMG, { ...e, crop: FULL_BOX }), full);
    const keptPx = {
      x: Math.round(kept.x * 6),
      y: Math.round(kept.y * 4),
      w: Math.round(kept.w * 6),
      h: Math.round(kept.h * 4),
    };
    assert.deepEqual(cropGrid(full, keptPx.x, keptPx.y, keptPx.w, keptPx.h), screen);
    e = withCropFromScreen(e, {
      x: (keptPx.x + 2) / 6,
      y: kept.y,
      w: (keptPx.w - 2) / 6,
      h: kept.h,
    });
    screen = cropGrid(screen, 2, 0, 2, 3);
    assert.deepEqual(render(IMG, e), screen);

    e = flipHorizontal(e);
    screen = mirrorH(screen);
    assert.deepEqual(render(IMG, e), screen);
    assert.equal(isUnedited(e), false);
    // "Restore the original" is simply NO_EDITS.
    assert.deepEqual(render(IMG, NO_EDITS), gridOf(IMG));
  });

  it('a crop can be widened again (crops are not destructive)', () => {
    let e = withCropFromScreen(NO_EDITS, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 });
    assert.deepEqual(render(IMG, e), cropGrid(gridOf(IMG), 3, 2, 3, 2));
    e = withCropFromScreen(e, FULL_BOX);
    assert.equal(isUnedited(e), true);
    assert.deepEqual(e.crop, FULL_BOX);
  });

  it('an untouched selection changes nothing (no re-encode)', () => {
    const e = withCropFromScreen(rotateLeft(NO_EDITS), { x: 0.1, y: 0.2, w: 0.5, h: 0.4 });
    const same = withCropFromScreen(e, cropOnScreen(e));
    assert.equal(same, e);
    const nudged = cropOnScreen(e);
    assert.equal(withCropFromScreen(e, { ...nudged, x: nudged.x + 0.004 }), e);
    assert.equal(withCropFromScreen(NO_EDITS, { x: 0.003, y: 0, w: 0.997, h: 1 }), NO_EDITS);
  });

  it('round-trips a crop through all 8 orientations', () => {
    const box = { x: 0.1, y: 0.25, w: 0.3, h: 0.6 };
    let e = NO_EDITS;
    for (let i = 0; i < 8; i++) {
      const onScreen = cropOnScreen({ ...e, crop: box });
      const back = withCropFromScreen({ ...e, crop: FULL_BOX }, onScreen);
      assert.ok(sameBox(back.crop, box, 1e-9), `orientation ${i}`);
      e = i === 3 ? flipHorizontal(e) : rotateRight(e);
    }
  });
});

describe('render plan', () => {
  it('swaps the sides on a quarter turn and reads the crop in natural pixels', () => {
    const e = { turns: 1, mirrored: false, crop: { x: 0.25, y: 0.5, w: 0.5, h: 0.25 } };
    assert.deepEqual(renderPlan(e, { w: 4000, h: 3000 }), {
      sx: 1000,
      sy: 1500,
      sw: 2000,
      sh: 750,
      width: 750,
      height: 2000,
      turns: 1,
      mirrored: false,
    });
    assert.deepEqual(orientedSize(e, { w: 4000, h: 3000 }), { w: 3000, h: 4000 });
  });

  it('keeps the full frame exact and caps previews by their long edge', () => {
    const full = renderPlan(NO_EDITS, { w: 4032, h: 3024 });
    assert.deepEqual([full.sw, full.sh, full.width, full.height], [4032, 3024, 4032, 3024]);
    const preview = renderPlan(rotateRight(NO_EDITS), { w: 4032, h: 3024 }, { maxEdge: 2048 });
    assert.deepEqual([preview.width, preview.height], [1536, 2048]);
  });

  it('scales a 48 MP photo under the iOS canvas ceiling', () => {
    const plan = renderPlan(NO_EDITS, { w: 8064, h: 6048 });
    assert.ok(plan.width * plan.height <= MAX_CANVAS_AREA);
    assert.ok(plan.width * plan.height > MAX_CANVAS_AREA * 0.99);
    assert.equal(Math.round((plan.width / plan.height) * 100), Math.round((8064 / 6048) * 100));
  });

  it('never reads outside the photo, never draws less than a pixel', () => {
    const plan = renderPlan(
      { turns: 0, mirrored: false, crop: { x: 0.999, y: 0.999, w: 0.01, h: 0.01 } },
      { w: 10, h: 10 },
    );
    assert.ok(plan.sx + plan.sw <= 10 && plan.sy + plan.sh <= 10);
    assert.ok(plan.sw >= 1 && plan.sh >= 1 && plan.width >= 1 && plan.height >= 1);
  });

  it('clamps a box to the photo with a 1 % minimum side', () => {
    assert.deepEqual(clampBox({ x: -0.2, y: 0.5, w: 2, h: 0 }), { x: 0, y: 0.5, w: 1, h: MIN_CROP_FRACTION });
  });
});

describe('stored edits', () => {
  it('reads back valid edits and compares them', () => {
    const e = withCropFromScreen(flipVertical(rotateRight(NO_EDITS)), { x: 0.1, y: 0.1, w: 0.5, h: 0.5 });
    const back = parseEdits(JSON.parse(JSON.stringify(e)));
    assert.ok(back && sameEdits(back, e));
  });

  it('refuses anything malformed', () => {
    for (const bad of [
      null,
      'x',
      {},
      { turns: 4, mirrored: false, crop: FULL_BOX },
      { turns: 1.5, mirrored: false, crop: FULL_BOX },
      { turns: 1, mirrored: 'no', crop: FULL_BOX },
      { turns: 1, mirrored: false },
      { turns: 1, mirrored: false, crop: { x: 0.6, y: 0, w: 0.6, h: 1 } },
      { turns: 1, mirrored: false, crop: { x: 0, y: 0, w: 0, h: 1 } },
      { turns: 1, mirrored: false, crop: { x: 0, y: 0, w: Number.NaN, h: 1 } },
    ]) {
      assert.equal(parseEdits(bad), null, JSON.stringify(bad));
    }
  });
});
