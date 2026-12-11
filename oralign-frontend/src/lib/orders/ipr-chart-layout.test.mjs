// Run: node --test src/lib/orders/ipr-chart-layout.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// The phone-fit IPR chart: each arch split into its two halves, the midline
// contact drawn once at the inner edge of the patient's-left strip, a stack
// showing the first 3 steps and « +n » there (every step on the wide chart),
// tickets for long step badges, and lanes deep enough for their tallest
// stack.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  IPR_CHART_COMPACT_MAX_PX,
  IPR_CHART_WIDE_MIN_PX,
  IPR_LONG_BADGE_CHARS,
  IPR_STACK_VISIBLE,
  iprChartArch,
  iprHasLongBadge,
  iprLaneDepth,
  iprStackPlan,
  iprStepBadge,
} from './ipr-chart-layout.ts';
import { IPR_LOWER_ROW, IPR_UPPER_ROW } from './ipr-steps.ts';

const entry = (step, mm = '0,1') => ({ key: `k${step}`, step, mm });

describe('half-strip split', () => {
  it('matches the odontogram quadrants (tooth-contacts.ts)', () => {
    const src = readFileSync(
      new URL('../../components/orders/wizard/tooth-contacts.ts', import.meta.url),
      'utf8',
    );
    const quadrant = (name) =>
      src
        .match(new RegExp(`export const ${name} = \\[([^\\]]+)\\]`))[1]
        .split(',')
        .map((n) => Number(n.trim()));
    assert.deepEqual(iprChartArch('upper').right.teeth, quadrant('UPPER_RIGHT'));
    assert.deepEqual(iprChartArch('upper').left.teeth, quadrant('UPPER_LEFT'));
    assert.deepEqual(iprChartArch('lower').right.teeth, quadrant('LOWER_RIGHT'));
    assert.deepEqual(iprChartArch('lower').left.teeth, quadrant('LOWER_LEFT'));
  });

  it('keeps the wide chart order: right half then left half = the full row', () => {
    for (const [row, full] of [
      ['upper', IPR_UPPER_ROW],
      ['lower', IPR_LOWER_ROW],
    ]) {
      const arch = iprChartArch(row);
      assert.deepEqual([...arch.right.teeth, ...arch.left.teeth], full);
    }
  });

  it('names the FDI quadrant and the patient side of each strip', () => {
    const up = iprChartArch('upper');
    const low = iprChartArch('lower');
    assert.deepEqual(
      [up.right, up.left, low.right, low.left].map((s) => `${s.quadrant}${s.side}`),
      ['1right', '2left', '4right', '3left'],
    );
  });

  it('gives each strip the 7 contacts between its own teeth, keyed by the right tooth', () => {
    const up = iprChartArch('upper');
    assert.deepEqual(up.right.anchors, [17, 16, 15, 14, 13, 12, 11]);
    assert.deepEqual(up.left.anchors, [22, 23, 24, 25, 26, 27, 28]);
    const low = iprChartArch('lower');
    assert.deepEqual(low.right.anchors, [47, 46, 45, 44, 43, 42, 41]);
    assert.deepEqual(low.left.anchors, [32, 33, 34, 35, 36, 37, 38]);
  });

  it('draws every contact of the chart exactly once (15 per arch)', () => {
    for (const [row, full] of [
      ['upper', IPR_UPPER_ROW],
      ['lower', IPR_LOWER_ROW],
    ]) {
      const arch = iprChartArch(row);
      const drawn = [...arch.right.anchors, arch.midline.anchor, ...arch.left.anchors];
      assert.equal(new Set(drawn).size, drawn.length, 'no contact twice');
      assert.deepEqual([...drawn].sort((a, b) => a - b), full.slice(1).sort((a, b) => a - b));
    }
  });
});

describe('midline placement', () => {
  it('puts 11|21 and 41|31 at the inner edge of the patient-left strip', () => {
    const up = iprChartArch('upper');
    assert.deepEqual(up.midline, { left: 11, right: 21, anchor: 21, label: '11|21' });
    assert.equal(up.left.teeth[0], up.midline.right, 'the strip starts with the midline tooth');
    assert.equal(up.right.teeth.at(-1), up.midline.left, 'the strip above ends with the other one');
    const low = iprChartArch('lower');
    assert.deepEqual(low.midline, { left: 41, right: 31, anchor: 31, label: '41|31' });
    assert.equal(low.left.teeth[0], 31);
    assert.equal(low.right.teeth.at(-1), 41);
  });

  it('never lists the midline among a strip\'s own contacts', () => {
    for (const row of ['upper', 'lower']) {
      const arch = iprChartArch(row);
      assert.ok(!arch.right.anchors.includes(arch.midline.anchor));
      assert.ok(!arch.left.anchors.includes(arch.midline.anchor));
    }
  });
});

describe('stack: first steps and « +n »', () => {
  it('shows every entry up to 3, steps ascending', () => {
    const plan = iprStackPlan([entry(19), entry(12)]);
    assert.deepEqual(plan.shown.map((e) => e.step), [12, 19]);
    assert.equal(plan.more, 0);
    assert.equal(iprStackPlan([entry(1), entry(2), entry(3)]).more, 0);
  });

  it('shows the first 3 by step and counts the others (17|16: steps 1..6)', () => {
    const plan = iprStackPlan([6, 4, 2, 5, 3, 1].map((s) => entry(s)));
    assert.deepEqual(plan.shown.map((e) => e.step), [1, 2, 3]);
    assert.equal(plan.more, 3);
  });

  it('hands back the others in step order, for the wide chart to draw', () => {
    const plan = iprStackPlan([6, 4, 2, 5, 3, 1].map((s) => entry(s)));
    assert.deepEqual(plan.hidden.map((e) => e.step), [4, 5, 6]);
    assert.equal(plan.more, plan.hidden.length);
    assert.deepEqual(iprStackPlan([entry(2)]).hidden, []);
  });

  it('keeps every entry when nothing is capped (the wide chart)', () => {
    const plan = iprStackPlan([6, 4, 2, 5, 3, 1].map((s) => entry(s)), Infinity);
    assert.deepEqual(plan.shown.map((e) => e.step), [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(plan.hidden, []);
    assert.equal(plan.more, 0);
  });

  it('copes with the 30-entry maximum', () => {
    const plan = iprStackPlan(Array.from({ length: 30 }, (_, i) => entry(30 - i)));
    assert.deepEqual(plan.shown.map((e) => e.step), [1, 2, 3]);
    assert.equal(plan.more, 27);
  });

  it('puts an entry without a step (an old row) after the steps', () => {
    const plan = iprStackPlan([entry(null), entry(8), entry(2)]);
    assert.deepEqual(plan.shown.map((e) => e.step), [2, 8, null]);
    const long = iprStackPlan([entry(null), entry(8), entry(2), entry(5)]);
    assert.deepEqual(long.shown.map((e) => e.step), [2, 5, 8]);
    assert.equal(long.more, 1, 'the step-less row is the one counted');
  });

  it('does not reorder the caller\'s array', () => {
    const entries = [entry(19), entry(12)];
    iprStackPlan(entries);
    assert.deepEqual(entries.map((e) => e.step), [19, 12]);
  });

  it('uses 3 as the default and accepts another count', () => {
    assert.equal(IPR_STACK_VISIBLE, 3);
    const plan = iprStackPlan([entry(1), entry(2), entry(3)], 2);
    assert.deepEqual(plan.shown.map((e) => e.step), [1, 2]);
    assert.equal(plan.more, 1);
  });
});

describe('step badges', () => {
  it('reads the step, else the first characters of an old row note', () => {
    assert.equal(iprStepBadge({ step: 12 }), '12');
    assert.equal(iprStepBadge({ step: 112 }), '112');
    assert.equal(iprStepBadge({ step: null, note: 'S5' }), 'S5');
    assert.equal(iprStepBadge({ step: null, note: 'Avant A3' }), 'Ava');
    assert.equal(iprStepBadge({ step: null, note: null }), '–');
    assert.equal(iprStepBadge({ step: null }), '–');
  });

  it('flags a chart with a step of 100 or more, or a 3-character note', () => {
    assert.equal(IPR_LONG_BADGE_CHARS, 3);
    const stage = (...entries) => ({ entries });
    assert.equal(iprHasLongBadge([]), false);
    assert.equal(
      iprHasLongBadge([stage(entry(12), entry(99)), stage({ step: null, note: 'S5' })]),
      false,
    );
    assert.equal(iprHasLongBadge([stage(entry(12)), stage(entry(100))]), true);
    assert.equal(iprHasLongBadge([stage({ step: null, note: 'Avant A3' })]), true);
    // A Map's values, as the odontogram holds its stages.
    assert.equal(iprHasLongBadge(new Map([[16, stage(entry(112))]]).values()), true);
  });
});

describe('lane depth', () => {
  it('is empty when no contact has an entry (read-only chart)', () => {
    assert.deepEqual(iprLaneDepth([{ entries: 0 }, { entries: 0 }]), {
      total: false,
      rows: 0,
      more: false,
      caption: false,
    });
  });

  it('keeps one marker row for a planner, even with no entry', () => {
    assert.deepEqual(iprLaneDepth([{ entries: 0 }], { markers: true }), {
      total: true,
      rows: 0,
      more: false,
      caption: false,
    });
  });

  it('holds the tallest stack: 3 lines + « +n » for the 6-step stress contact', () => {
    // Upper right strip of the owner's example: 17|16 (6 steps), 13|12 (1), 12|11 (2).
    const depth = iprLaneDepth([
      { entries: 0 },
      { entries: 6 },
      { entries: 0 },
      { entries: 0 },
      { entries: 1 },
      { entries: 2 },
      { entries: 0 },
    ]);
    assert.deepEqual(depth, { total: true, rows: 3, more: true, caption: false });
  });

  it('holds every line of the deepest stack on the wide chart (no cap)', () => {
    const depth = iprLaneDepth([{ entries: 6 }, { entries: 2 }, { entries: 30 }], {
      visible: Infinity,
    });
    assert.deepEqual(depth, { total: true, rows: 30, more: false, caption: false });
  });

  it('counts the midline caption only when the midline draws something', () => {
    const filled = iprLaneDepth([{ entries: 2, caption: true }, { entries: 1 }]);
    assert.deepEqual(filled, { total: true, rows: 2, more: false, caption: true });
    const emptyReader = iprLaneDepth([{ entries: 0, caption: true }, { entries: 1 }]);
    assert.equal(emptyReader.caption, false);
    const emptyPlanner = iprLaneDepth([{ entries: 0, caption: true }], { markers: true });
    assert.equal(emptyPlanner.caption, true);
  });
});

describe('breakpoints', () => {
  it('splits the arches below the wide width and uses tickets on phones', () => {
    assert.ok(IPR_CHART_COMPACT_MAX_PX < IPR_CHART_WIDE_MIN_PX);
    // Measured chart widths (e2e, 2026-12-11; 4 px padding on phones):
    // 246 px at a 320 px phone, 301 at 375, 340 at 414, 606 on a 768 px
    // tablet, 846 at 1024.
    for (const phone of [246, 301, 340]) assert.ok(phone < IPR_CHART_COMPACT_MAX_PX);
    assert.ok(606 >= IPR_CHART_COMPACT_MAX_PX && 606 < IPR_CHART_WIDE_MIN_PX);
    assert.ok(846 >= IPR_CHART_WIDE_MIN_PX);
  });
});
