// Run: node --test src/components/orders/plan-rebalance.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// The payment-plan editor's auto-rebalance: a row the admin edits is
// pinned, the other rows share what is left (amount in millimes, the last
// one taking the remainder; free steps in contiguous ranges, in row order).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  clipRanges,
  editAmount,
  editSteps,
  evenRows,
  formatMillimes,
  formatStepRanges,
  freeSegments,
  isPinned,
  parseMillimes,
  parseStepRange,
  pinnedAmountsOverflow,
  rebalanceAmounts,
  rebalanceSteps,
  resizeRows,
  splitMillimes,
  splitSegments,
  splitSteps,
  stepOrderBreak,
  subtractRanges,
  togglePin,
  uncoveredSteps,
} from './plan-rebalance.ts';

/** A plan of `max` steps, the kept batches given. */
const planOf = (max, kept = []) => ({ ranges: kept, free: freeSegments(kept, max), stepless: false });
const UNLIMITED = { ranges: [], free: [], stepless: true };

const row = (amount, from = '', to = '', extra = {}) => ({
  amount,
  fromStep: String(from),
  toStep: String(to),
  availableFrom: '2026-12-02',
  dueDate: '',
  ...extra,
});
const makeRow = () => row('', '', '');
const amounts = (rows) => rows.map((r) => r.amount);
const steps = (rows) => rows.map((r) => (r.fromStep === '' ? '' : `${r.fromStep}-${r.toStep}`));

describe('money', () => {
  it('parses typed amounts to millimes, null while they do not parse', () => {
    assert.equal(parseMillimes('400'), 400000);
    assert.equal(parseMillimes('0.001'), 1);
    assert.equal(parseMillimes('12.5'), 12500);
    assert.equal(parseMillimes('1.'), 1000);
    assert.equal(parseMillimes(''), null);
    assert.equal(parseMillimes('  '), null);
    assert.equal(parseMillimes('-'), null);
    assert.equal(parseMillimes('abc'), null);
    assert.equal(formatMillimes(400000), '400.000');
    assert.equal(formatMillimes(33333), '33.333');
    assert.equal(formatMillimes(0), '0.000');
  });

  it('splits evenly, the last part taking the remainder, never negative', () => {
    assert.deepEqual(splitMillimes(1_200_000, 3), [400000, 400000, 400000]);
    assert.deepEqual(splitMillimes(100_000, 3), [33333, 33333, 33334]);
    assert.deepEqual(splitMillimes(1, 2), [0, 1]);
    assert.deepEqual(splitMillimes(500, 1), [500]);
    assert.deepEqual(splitMillimes(-5, 2), [0, 0]);
    assert.deepEqual(splitMillimes(1000, 0), []);
  });
});

describe('amount rebalance', () => {
  const three = evenRows([makeRow(), makeRow(), makeRow()], 1_200_000, planOf(14), makeRow);

  it('the brief: 1200 in 3 rows is 400/400/400; row 1 at 1000 gives 1000/100/100', () => {
    assert.deepEqual(amounts(three), ['400.000', '400.000', '400.000']);
    const next = editAmount(three, 0, '1000', 1_200_000);
    assert.deepEqual(amounts(next), ['1000', '100.000', '100.000']);
    assert.equal(next[0].amountPinned, true);
    assert.equal(!!next[1].amountPinned, false);
  });

  it('typing digit by digit never scrambles the other rows', () => {
    let rows = editAmount(three, 0, '', 1_200_000);
    // Empty while typing: the others stay as they were.
    assert.deepEqual(amounts(rows), ['', '400.000', '400.000']);
    rows = editAmount(rows, 0, '1', 1_200_000);
    assert.deepEqual(amounts(rows), ['1', '599.500', '599.500']);
    rows = editAmount(rows, 0, '10', 1_200_000);
    assert.deepEqual(amounts(rows), ['10', '595.000', '595.000']);
    rows = editAmount(rows, 0, '100', 1_200_000);
    assert.deepEqual(amounts(rows), ['100', '550.000', '550.000']);
    rows = editAmount(rows, 0, '1000', 1_200_000);
    assert.deepEqual(amounts(rows), ['1000', '100.000', '100.000']);
    // A lone "-" or a negative value does not parse as an amount: nothing moves.
    assert.deepEqual(amounts(editAmount(rows, 0, '-', 1_200_000)).slice(1), ['100.000', '100.000']);
    assert.deepEqual(amounts(editAmount(rows, 0, '-5', 1_200_000)).slice(1), ['100.000', '100.000']);
  });

  it('typing an amount never moves the steps', () => {
    const seeded = [row('500', 1, 3), row('400', 4, 12), row('300', 13, 14)];
    const next = editAmount(seeded, 0, '600', 1_200_000);
    assert.deepEqual(steps(next), ['1-3', '4-12', '13-14']);
    assert.deepEqual(amounts(next), ['600', '300.000', '300.000']);
  });

  it('the last unpinned row takes the rounding remainder, even before a pinned row', () => {
    const rows = [row('0'), row('0'), row('0'), row('0')];
    const next = editAmount(rows, 3, '10', 100_000);
    assert.deepEqual(amounts(next), ['30.000', '30.000', '30.000', '10']);
    const odd = editAmount(rows, 3, '0.001', 100_001);
    assert.deepEqual(amounts(odd), ['33.333', '33.333', '33.334', '0.001']);
    // Σ stays exact to the millime.
    const sum = odd.reduce((acc, r) => acc + parseMillimes(r.amount), 0);
    assert.equal(sum, 100_001);
  });

  it('several pinned rows: the rest is split between the free ones', () => {
    let rows = evenRows([makeRow(), makeRow(), makeRow(), makeRow()], 1_200_000, planOf(14), makeRow);
    rows = editAmount(rows, 0, '500', 1_200_000);
    rows = editAmount(rows, 2, '100', 1_200_000);
    assert.deepEqual(amounts(rows), ['500', '300.000', '100', '300.000']);
  });

  it('pinned amounts over the total: the others go to 0, never negative', () => {
    const next = editAmount(three, 0, '1300', 1_200_000);
    assert.deepEqual(amounts(next), ['1300', '0.000', '0.000']);
    assert.equal(pinnedAmountsOverflow(next, 1_200_000), true);
    assert.equal(pinnedAmountsOverflow(editAmount(three, 0, '1200', 1_200_000), 1_200_000), false);
    // Exactly the total: the others are at 0 (the validation flags them).
    assert.deepEqual(amounts(editAmount(three, 0, '1200', 1_200_000)), ['1200', '0.000', '0.000']);
  });

  it('every row pinned: nothing is left to adjust', () => {
    const rows = [row('700', 1, 7, { amountPinned: true }), row('500', 8, 14, { amountPinned: true })];
    assert.deepEqual(amounts(rebalanceAmounts(rows, 1_200_000)), ['700', '500']);
  });
});

describe('step rebalance', () => {
  const fresh = evenRows([makeRow(), makeRow(), makeRow()], 1_200_000, planOf(14), makeRow);

  it('the brief: 14 steps in 3 rows; row 1 set to 1-6 gives 7-10, 11-14', () => {
    assert.deepEqual(steps(fresh), ['1-5', '6-10', '11-14']);
    const next = editSteps(fresh, 0, { toStep: '6' }, planOf(14));
    assert.deepEqual(steps(next), ['1-6', '7-10', '11-14']);
    assert.equal(next[0].stepsPinned, true);
    // The amounts did not move.
    assert.deepEqual(amounts(next), amounts(fresh));
  });

  it('typing a bound step by step: an empty or backwards range leaves the others alone', () => {
    let rows = editSteps(fresh, 0, { toStep: '' }, planOf(14));
    assert.deepEqual(steps(rows).slice(1), ['6-10', '11-14']);
    rows = editSteps(rows, 0, { toStep: '1' }, planOf(14));
    assert.deepEqual(steps(rows), ['1-1', '2-8', '9-14']);
    rows = editSteps(rows, 0, { toStep: '12' }, planOf(14));
    assert.deepEqual(steps(rows), ['1-12', '13-13', '14-14']);
    // From 9 while to is 3: runs backwards, nothing else moves.
    const backwards = editSteps(fresh, 1, { fromStep: '9', toStep: '3' }, planOf(14));
    assert.deepEqual(steps(backwards), ['1-5', '9-3', '11-14']);
  });

  it('a pinned range in the middle: the free rows take what is around it, in row order', () => {
    const next = editSteps(fresh, 1, { fromStep: '7', toStep: '10' }, planOf(14));
    assert.deepEqual(steps(next), ['1-6', '7-10', '11-14']);
  });

  it('a pinned range at the end on the FIRST row: the rows below get nothing before it, the validation names the gap', () => {
    // Never 10-14 | 1-5 | 6-9: installment 2 would release earlier aligners
    // than installment 1.
    const next = editSteps(fresh, 0, { fromStep: '10', toStep: '14' }, planOf(14));
    assert.deepEqual(steps(next), ['10-14', '', '']);
    assert.deepEqual(uncoveredSteps(planOf(14), next), [{ from: 1, to: 9 }]);
    assert.equal(stepOrderBreak(next), null);
  });

  it('a pinned range at the end on the LAST row: the rows above share the head, without gaps', () => {
    const next = editSteps(fresh, 2, { fromStep: '10', toStep: '14' }, planOf(14));
    assert.deepEqual(steps(next), ['1-5', '6-9', '10-14']);
    assert.deepEqual(uncoveredSteps(planOf(14), next), []);
  });

  it('kept (paid / cancelled) batches stay out of every range', () => {
    // Steps 1-4 paid: the free 5-14 is split.
    const head = planOf(14, [{ from: 1, to: 4 }]);
    const two = evenRows([makeRow(), makeRow()], 800_000, head, makeRow);
    assert.deepEqual(steps(two), ['5-9', '10-14']);
    assert.deepEqual(steps(editSteps(two, 0, { toStep: '11' }, head)), ['5-11', '12-14']);
    // A kept batch in the middle (6-8): no range crosses it.
    const mid = planOf(14, [{ from: 6, to: 8 }]);
    assert.deepEqual(steps(evenRows([makeRow(), makeRow(), makeRow()], 900_000, mid, makeRow)), [
      '1-5',
      '9-11',
      '12-14',
    ]);
    assert.deepEqual(steps(evenRows([makeRow(), makeRow()], 900_000, mid, makeRow)), ['1-5', '9-14']);
  });

  it('pinned ranges that leave no step: the rows without one are empty, the validation says so', () => {
    const next = editSteps(fresh, 0, { fromStep: '1', toStep: '13' }, planOf(14));
    assert.deepEqual(steps(next), ['1-13', '14-14', '']);
    const all = editSteps(fresh, 0, { fromStep: '1', toStep: '14' }, planOf(14));
    assert.deepEqual(steps(all), ['1-14', '', '']);
  });

  it('overlapping pinned ranges: the free rows avoid both, the overlap stays for the validation', () => {
    let rows = editSteps(fresh, 0, { fromStep: '1', toStep: '6' }, planOf(14));
    rows = editSteps(rows, 1, { fromStep: '5', toStep: '9' }, planOf(14));
    assert.deepEqual(steps(rows), ['1-6', '5-9', '10-14']);
  });

  it('a range past the pack maximum does not reach the free rows', () => {
    const next = editSteps(fresh, 0, { fromStep: '1', toStep: '20' }, planOf(14));
    assert.deepEqual(steps(next), ['1-20', '', '']);
  });

  // Review FE-D1: the three plans the old in-row-order split produced
  // silently (steps in no tranche, batches released out of order).
  it('(a) narrowing the last tranche: the steps it leaves are named, never handed to an earlier row', () => {
    const two = evenRows([makeRow(), makeRow()], 800_000, planOf(14), makeRow);
    assert.deepEqual(steps(two), ['1-7', '8-14']);
    let rows = editSteps(two, 1, { fromStep: '5' }, planOf(14));
    assert.deepEqual(steps(rows), ['1-4', '5-14']);
    rows = editSteps(rows, 1, { toStep: '8' }, planOf(14));
    // Row 1 stays before row 2; 9-14 are in no tranche: the editor says so.
    assert.deepEqual(steps(rows), ['1-4', '5-8']);
    assert.deepEqual(uncoveredSteps(planOf(14), rows), [{ from: 9, to: 14 }]);
    assert.equal(formatStepRanges(uncoveredSteps(planOf(14), rows)), '9-14');
    assert.equal(stepOrderBreak(rows), null);
  });

  it('(b) fewer tranches with a range pinned in the middle: the pin that would drop steps goes', () => {
    const four = evenRows([makeRow(), makeRow(), makeRow(), makeRow()], 1_200_000, planOf(14), makeRow);
    const pinned = editSteps(four, 1, { fromStep: '8', toStep: '10' }, planOf(14));
    const two = resizeRows(pinned, 2, 1_200_000, planOf(14), makeRow);
    // Not 1-7 / 8-10 with 11-14 dropped.
    assert.deepEqual(steps(two), ['1-7', '8-14']);
    assert.equal(two[1].stepsPinned, false);
    assert.deepEqual(uncoveredSteps(planOf(14), two), []);
  });

  it('(c) a range pinned on row 2: row 1 takes what comes before it, rows 3-4 what comes after', () => {
    const four = evenRows([makeRow(), makeRow(), makeRow(), makeRow()], 1_200_000, planOf(14), makeRow);
    const next = editSteps(four, 1, { fromStep: '8', toStep: '10' }, planOf(14));
    // Not 1-4 | 8-10 | 5-7 | 11-14: installment 3 would release 5-7 after 8-10.
    assert.deepEqual(steps(next), ['1-7', '8-10', '11-12', '13-14']);
    assert.equal(stepOrderBreak(next), null);
    assert.deepEqual(uncoveredSteps(planOf(14), next), []);
  });

  it('a pinned range with kept batches around: each stretch stays on its side', () => {
    // Steps 6-8 paid; row 3 pinned at 12-14.
    const plan = planOf(14, [{ from: 6, to: 8 }]);
    const three = evenRows([makeRow(), makeRow(), makeRow()], 900_000, plan, makeRow);
    const next = editSteps(three, 2, { fromStep: '12', toStep: '14' }, plan);
    assert.deepEqual(steps(next), ['1-5', '9-11', '12-14']);
    assert.deepEqual(uncoveredSteps(plan, next), []);
  });

  it('adding a tranche below a pinned last range frees that pin rather than leave the new row empty', () => {
    const two = evenRows([makeRow(), makeRow()], 800_000, planOf(14), makeRow);
    const pinned = editSteps(two, 1, { fromStep: '8', toStep: '14' }, planOf(14));
    const three = resizeRows(pinned, 3, 800_000, planOf(14), makeRow);
    assert.deepEqual(steps(three), ['1-5', '6-10', '11-14']);
    assert.equal(three.some((r) => r.stepsPinned), false);
  });

  it('adding a tranche keeps a pin that still lets every row have steps', () => {
    const two = evenRows([makeRow(), makeRow()], 800_000, planOf(14), makeRow);
    const pinned = editSteps(two, 0, { fromStep: '1', toStep: '4' }, planOf(14));
    const three = resizeRows(pinned, 3, 800_000, planOf(14), makeRow);
    assert.deepEqual(steps(three), ['1-4', '5-9', '10-14']);
    assert.equal(three[0].stepsPinned, true);
  });
});

describe('what the rebalance cannot fix (for the validation)', () => {
  const plan = planOf(14);

  it('uncoveredSteps: the free steps no range covers; kept batches are not "uncovered"', () => {
    assert.deepEqual(uncoveredSteps(plan, [row('1', 1, 7), row('1', 8, 14)]), []);
    assert.deepEqual(uncoveredSteps(plan, [row('1', 1, 4), row('1', 8, 10)]), [
      { from: 5, to: 7 },
      { from: 11, to: 14 },
    ]);
    // A row still being typed covers nothing.
    assert.deepEqual(uncoveredSteps(plan, [row('1', 1, 7), row('1', 8, '')]), [{ from: 8, to: 14 }]);
    const kept = planOf(14, [{ from: 1, to: 6 }]);
    assert.deepEqual(uncoveredSteps(kept, [row('1', 7, 14)]), []);
    assert.deepEqual(uncoveredSteps(UNLIMITED, [row('1', 1, 1)]), []);
  });

  it('stepOrderBreak: the first row that starts before the row above it', () => {
    assert.equal(stepOrderBreak([row('1', 1, 4), row('1', 8, 10), row('1', 5, 7)]), 2);
    assert.equal(stepOrderBreak([row('1', 10, 14), row('1', 1, 5)]), 1);
    assert.equal(stepOrderBreak([row('1', 1, 4), row('1', '', ''), row('1', 5, 14)]), null);
    assert.equal(stepOrderBreak([row('1', 1, 7), row('1', 8, 14)]), null);
  });

  it('formats step ranges for the messages', () => {
    assert.equal(
      formatStepRanges([
        { from: 1, to: 4 },
        { from: 9, to: 9 },
        { from: 11, to: 14 },
      ]),
      '1-4, 9, 11-14',
    );
    assert.equal(formatStepRanges([]), '');
  });

  it('clips segments to a window', () => {
    assert.deepEqual(
      clipRanges(
        [
          { from: 1, to: 5 },
          { from: 9, to: 14 },
        ],
        4,
        10,
      ),
      [
        { from: 4, to: 5 },
        { from: 9, to: 10 },
      ],
    );
    assert.deepEqual(clipRanges([{ from: 1, to: 5 }], 7, Number.POSITIVE_INFINITY), []);
  });
});

describe('unlimited packs: amounts only', () => {
  it('one distinct step per tranche, kept batches skipped', () => {
    const plan = { ranges: [{ from: 1, to: 1 }], free: [], stepless: true };
    assert.deepEqual(splitSteps(plan, 3), [
      { from: 2, to: 2 },
      { from: 3, to: 3 },
      { from: 4, to: 4 },
    ]);
  });

  it('step edits are taken as typed, never pinned, never rebalanced', () => {
    const rows = evenRows([makeRow(), makeRow(), makeRow()], 900_000, UNLIMITED, makeRow);
    assert.deepEqual(steps(rows), ['1-1', '2-2', '3-3']);
    const next = editSteps(rows, 0, { toStep: '5' }, UNLIMITED);
    assert.deepEqual(steps(next), ['1-5', '2-2', '3-3']);
    assert.equal(!!next[0].stepsPinned, false);
    assert.deepEqual(amounts(editAmount(next, 0, '500', 900_000)), ['500', '200.000', '200.000']);
  });

  it('the lock pins the amount only', () => {
    const rows = evenRows([makeRow(), makeRow()], 900_000, UNLIMITED, makeRow);
    const pinned = togglePin(rows, 0, 900_000, UNLIMITED);
    assert.equal(pinned[0].amountPinned, true);
    assert.equal(pinned[0].stepsPinned, false);
  });
});

describe('pins', () => {
  const plan = planOf(14);
  const fresh = evenRows([makeRow(), makeRow(), makeRow()], 1_200_000, plan, makeRow);

  it('unpinning an amount gives it back to the split; the steps stay', () => {
    const seeded = [row('500', 1, 3), row('400', 4, 12), row('300', 13, 14)];
    const pinned = editAmount(seeded, 0, '1000', 1_200_000);
    const freed = togglePin(pinned, 0, 1_200_000, plan);
    assert.equal(isPinned(freed[0]), false);
    assert.deepEqual(amounts(freed), ['400.000', '400.000', '400.000']);
    assert.deepEqual(steps(freed), ['1-3', '4-12', '13-14']);
  });

  it('unpinning a range gives it back to the split', () => {
    const pinned = editSteps(fresh, 0, { toStep: '6' }, plan);
    const freed = togglePin(pinned, 0, 1_200_000, plan);
    assert.deepEqual(steps(freed), ['1-5', '6-10', '11-14']);
  });

  it('locking a row that has no step range pins its amount only: the other ranges keep adjusting (FE-D2)', () => {
    let rows = editSteps(fresh, 0, { fromStep: '1', toStep: '13' }, plan);
    assert.deepEqual(steps(rows), ['1-13', '14-14', '']);
    rows = togglePin(rows, 2, 1_200_000, plan);
    assert.equal(rows[2].amountPinned, true);
    assert.equal(!!rows[2].stepsPinned, false);
    assert.equal(isPinned(rows[2]), true);
    rows = editSteps(rows, 0, { toStep: '6' }, plan);
    assert.deepEqual(steps(rows), ['1-6', '7-10', '11-14']);
    // Its amount stayed pinned.
    assert.equal(rows[2].amountPinned, true);
  });

  it('pinning freezes the row as it stands; nothing else moves', () => {
    const pinned = togglePin(fresh, 1, 1_200_000, plan);
    assert.equal(pinned[1].amountPinned, true);
    assert.equal(pinned[1].stepsPinned, true);
    assert.deepEqual(amounts(pinned), amounts(fresh));
    assert.deepEqual(steps(pinned), steps(fresh));
    // Then an edit elsewhere leaves it alone.
    const next = editAmount(pinned, 0, '600', 1_200_000);
    assert.deepEqual(amounts(next), ['600', '400.000', '200.000']);
  });

  it('« Répartir équitablement » clears every pin and splits evenly, dates kept', () => {
    let rows = editAmount(fresh, 0, '1000', 1_200_000);
    rows = editSteps(rows, 1, { fromStep: '2', toStep: '3' }, plan);
    rows[2] = { ...rows[2], dueDate: '2027-01-15' };
    const even = evenRows(rows, 1_200_000, plan, makeRow);
    assert.deepEqual(amounts(even), ['400.000', '400.000', '400.000']);
    assert.deepEqual(steps(even), ['1-5', '6-10', '11-14']);
    assert.equal(even.some(isPinned), false);
    assert.equal(even[2].dueDate, '2027-01-15');
  });
});

describe('changing the number of tranches', () => {
  const plan = planOf(14);

  it('more rows: the pins stay, the new rows share the rest', () => {
    let rows = evenRows([makeRow(), makeRow()], 1_200_000, plan, makeRow);
    rows = editAmount(rows, 0, '600', 1_200_000);
    rows = editSteps(rows, 0, { fromStep: '1', toStep: '6' }, plan);
    const four = resizeRows(rows, 4, 1_200_000, plan, makeRow);
    assert.equal(four.length, 4);
    assert.deepEqual(amounts(four), ['600', '200.000', '200.000', '200.000']);
    assert.deepEqual(steps(four), ['1-6', '7-9', '10-12', '13-14']);
    assert.equal(four[0].amountPinned, true);
    assert.equal(four[0].stepsPinned, true);
  });

  it('fewer rows: the dropped rows take their pins with them', () => {
    let rows = evenRows([makeRow(), makeRow(), makeRow()], 1_200_000, plan, makeRow);
    rows = editAmount(rows, 2, '100', 1_200_000);
    const two = resizeRows(rows, 2, 1_200_000, plan, makeRow);
    assert.deepEqual(amounts(two), ['600.000', '600.000']);
    assert.deepEqual(steps(two), ['1-7', '8-14']);
  });

  it('every remaining row pinned: the last one is freed so the plan still balances', () => {
    let rows = evenRows([makeRow(), makeRow(), makeRow()], 1_200_000, plan, makeRow);
    rows = editAmount(rows, 0, '1000', 1_200_000);
    rows = editAmount(rows, 1, '150', 1_200_000);
    rows = editSteps(rows, 0, { toStep: '4' }, plan);
    rows = editSteps(rows, 1, { fromStep: '5', toStep: '6' }, plan);
    const two = resizeRows(rows, 2, 1_200_000, plan, makeRow);
    assert.deepEqual(amounts(two), ['1000', '200.000']);
    assert.deepEqual(steps(two), ['1-4', '5-14']);
    assert.equal(two[0].amountPinned, true);
    assert.equal(two[1].amountPinned, false);
  });

  it('a pin whose value does not parse is released', () => {
    let rows = evenRows([makeRow(), makeRow()], 1_200_000, plan, makeRow);
    rows = editAmount(rows, 0, '', 1_200_000);
    rows = editSteps(rows, 0, { toStep: '' }, plan);
    const three = resizeRows(rows, 3, 1_200_000, plan, makeRow);
    assert.deepEqual(amounts(three), ['400.000', '400.000', '400.000']);
    assert.deepEqual(steps(three), ['1-5', '6-10', '11-14']);
    assert.equal(three.some(isPinned), false);
  });

  it('more tranches than free steps: the extra rows get none', () => {
    const tiny = planOf(2);
    const rows = resizeRows([], 3, 300_000, tiny, makeRow);
    assert.deepEqual(steps(rows), ['1-1', '2-2', '']);
    assert.deepEqual(amounts(rows), ['100.000', '100.000', '100.000']);
  });
});

describe('step helpers', () => {
  it('free segments around the kept batches', () => {
    assert.deepEqual(freeSegments([], 14), [{ from: 1, to: 14 }]);
    assert.deepEqual(freeSegments([{ from: 6, to: 8 }, { from: 1, to: 2 }], 14), [
      { from: 3, to: 5 },
      { from: 9, to: 14 },
    ]);
    assert.deepEqual(freeSegments([{ from: 1, to: 14 }], 14), []);
  });

  it('subtracts ranges from segments', () => {
    assert.deepEqual(subtractRanges([{ from: 1, to: 14 }], [{ from: 4, to: 6 }]), [
      { from: 1, to: 3 },
      { from: 7, to: 14 },
    ]);
    assert.deepEqual(subtractRanges([{ from: 1, to: 5 }, { from: 9, to: 14 }], [{ from: 3, to: 10 }]), [
      { from: 1, to: 2 },
      { from: 11, to: 14 },
    ]);
    assert.deepEqual(subtractRanges([{ from: 1, to: 5 }], [{ from: 1, to: 20 }]), []);
  });

  it('splits segments evenly, the longer ranges first', () => {
    assert.deepEqual(splitSegments([{ from: 1, to: 10 }], 3), [
      { from: 1, to: 4 },
      { from: 5, to: 7 },
      { from: 8, to: 10 },
    ]);
    // Fewer tranches than segments: the earliest ones are covered (the next
    // aligners first); the validation names the rest.
    assert.deepEqual(splitSegments([{ from: 1, to: 2 }, { from: 5, to: 14 }], 1), [{ from: 1, to: 2 }]);
    assert.deepEqual(
      splitSegments(
        [
          { from: 1, to: 2 },
          { from: 5, to: 14 },
          { from: 16, to: 20 },
        ],
        2,
      ),
      [
        { from: 1, to: 2 },
        { from: 5, to: 14 },
      ],
    );
    assert.deepEqual(splitSegments([], 2), []);
    assert.deepEqual(splitSegments([{ from: 1, to: 3 }], 0), []);
  });

  it('parses typed ranges', () => {
    assert.deepEqual(parseStepRange({ fromStep: '2', toStep: '5' }), { from: 2, to: 5 });
    assert.equal(parseStepRange({ fromStep: '5', toStep: '2' }), null);
    assert.equal(parseStepRange({ fromStep: '', toStep: '2' }), null);
    assert.equal(parseStepRange({ fromStep: '0', toStep: '2' }), null);
    assert.equal(parseStepRange({ fromStep: '1.5', toStep: '2' }), null);
  });

  it('rebalanceSteps leaves a pack without a step ceiling alone', () => {
    const rows = [row('1', 1, 1), row('1', 7, 7)];
    assert.deepEqual(steps(rebalanceSteps(rows, UNLIMITED)), ['1-1', '7-7']);
  });
});

describe('editor copy', () => {
  it('the pin and rebalance wording exists in both app languages', async () => {
    const { commerceDomainDict } = await import('../../lib/i18n/dict.commerce-domain.ts');
    const plan = commerceDomainDict.quoteUi.plan;
    for (const key of [
      'amountAria',
      'pinAria',
      'pinnedHint',
      'unpinnedHint',
      'amountPinnedChip',
      'stepsPinnedChip',
      'unpinAria',
      'errPinnedOver',
      'errNoSteps',
      'errUncovered',
      'errOrder',
    ]) {
      assert.deepEqual(Object.keys(plan[key]).sort(), ['en', 'fr'], key);
      assert.ok(plan[key].fr.trim() && plan[key].en.trim(), key);
    }
    assert.match(plan.pinnedHint.fr, /^Ligne fixée — les autres s’ajustent/);
    assert.match(plan.pinAria.fr, /\{n\}/);
    assert.match(plan.unpinAria.fr, /\{n\}/);
    assert.match(plan.unpinAria.en, /\{n\}/);
    assert.match(plan.errPinnedOver.en, /\{sum\}.*\{total\}/);
    assert.match(plan.errUncovered.fr, /\{steps\}/);
    assert.match(plan.errUncovered.en, /\{steps\}/);
    assert.match(plan.errOrder.fr, /\{n\}/);
    assert.match(plan.errOrder.en, /\{n\}/);
  });
});
