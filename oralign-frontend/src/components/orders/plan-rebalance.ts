/**
 * The payment-plan editor's arithmetic (PlanBuilderCard, admin side of
 * quote-pack-panel.tsx): the even split of the amount and of the free
 * steps across the tranches, and the live rebalance around the rows the
 * admin edited by hand.
 *
 * A row the admin types into becomes PINNED for what was typed: its amount
 * (`amountPinned`) or its step range (`stepsPinned`). Every unpinned row is
 * recomputed live, one dimension at a time (typing an amount never moves
 * the steps, and the reverse):
 *  • amounts: (target − Σ pinned amounts) split evenly in millimes, the
 *    last unpinned row taking the rounding remainder; never below 0 (when
 *    the pinned amounts reach or pass the target the others are at 0 and
 *    the validation says so);
 *  • steps: the pinned ranges stay, the unpinned rows share the remaining
 *    free steps (the pack's steps minus the kept batches and the pinned
 *    ranges) in contiguous ranges, without overlap, BY POSITION: the rows
 *    above a pinned row share the free steps before its range, the rows
 *    below it those after it, so installment n never releases steps that
 *    come before installment n−1's; when fewer steps are left than rows,
 *    the last rows of that stretch get none (empty).
 * A pinned value that does not parse yet (an empty field, "-", a range
 * whose start passes its end) leaves the other rows as they are, so
 * intermediate keystrokes never scramble them. What the rebalance cannot
 * fix (free steps no tranche covers, ranges out of installment order,
 * pinned amounts past the total) is named by uncoveredSteps /
 * stepOrderBreak / pinnedAmountsOverflow for the editor's validation.
 *
 * Packs without a step ceiling (unlimited) have no steps to share: only
 * the amounts rebalance; each tranche keeps one distinct step, as the
 * server wants one batch per installment.
 *
 * No runtime import, so `node --test` runs it as is: see
 * plan-rebalance.test.mjs. Money in integer millimes.
 */

export interface StepRange {
  from: number;
  to: number;
}

/** What the kept installments (paid or cancelled) leave to a plan. */
export interface StepPlan {
  /** The kept batches, sorted by first step. */
  ranges: StepRange[];
  /** Steps 1..max no kept batch covers, as sorted contiguous segments. */
  free: StepRange[];
  /** No step ceiling (unlimited pack, or no step count): steps never rebalance. */
  stepless: boolean;
}

/** The part of an editor row the rebalance reads and writes. */
export interface RebalanceRow {
  /** Decimal string, as typed (TND, 3 decimals). */
  amount: string;
  fromStep: string;
  toStep: string;
  /** The admin typed this amount: it stays, the other amounts adjust. */
  amountPinned?: boolean;
  /** The admin typed this step range: it stays, the other ranges adjust. */
  stepsPinned?: boolean;
}

// ─── Money ─────────────────────────────────────────────────────────────

/** Millimes of a typed amount; null while it does not parse (empty, "-"). */
export function parseMillimes(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n * 1000) : null;
}

/** "400.000" for 400000 millimes. */
export const formatMillimes = (millimes: number): string => (millimes / 1000).toFixed(3);

/**
 * `total` millimes in `n` parts that add up exactly to it: the floored
 * even share each, the last part taking the remainder. Never negative.
 */
export function splitMillimes(total: number, n: number): number[] {
  if (n <= 0) return [];
  const t = Math.max(0, Math.round(total));
  const base = Math.floor(t / n);
  const parts = Array<number>(n).fill(base);
  parts[n - 1] = t - base * (n - 1);
  return parts;
}

// ─── Steps ─────────────────────────────────────────────────────────────

const stepCount = (s: StepRange): number => s.to - s.from + 1;

/** Steps 1..maxSteps that no kept range covers, as contiguous segments. */
export function freeSegments(kept: StepRange[], maxSteps: number): StepRange[] {
  const out: StepRange[] = [];
  let cursor = 1;
  for (const r of [...kept].sort((a, b) => a.from - b.from)) {
    if (r.from > cursor) out.push({ from: cursor, to: Math.min(r.from - 1, maxSteps) });
    cursor = Math.max(cursor, r.to + 1);
  }
  if (cursor <= maxSteps) out.push({ from: cursor, to: maxSteps });
  return out.filter((s) => s.from <= s.to);
}

/** `segments` without the steps of `cut` (sorted segments stay sorted). */
export function subtractRanges(segments: StepRange[], cut: StepRange[]): StepRange[] {
  let out = segments.filter((s) => s.from <= s.to).map((s) => ({ ...s }));
  for (const c of cut) {
    const next: StepRange[] = [];
    for (const s of out) {
      if (c.to < s.from || c.from > s.to) {
        next.push(s);
        continue;
      }
      if (c.from > s.from) next.push({ from: s.from, to: c.from - 1 });
      if (c.to < s.to) next.push({ from: c.to + 1, to: s.to });
    }
    out = next;
  }
  return out;
}

/** The parts of `segments` inside [lo, hi] (sorted segments stay sorted). */
export function clipRanges(segments: StepRange[], lo: number, hi: number): StepRange[] {
  return segments
    .map((s) => ({ from: Math.max(s.from, lo), to: Math.min(s.to, hi) }))
    .filter((s) => s.from <= s.to);
}

/**
 * Share `segments` between `n` tranches: contiguous ranges in step order,
 * none crossing a segment boundary (a kept batch or a pinned range sits
 * there), as even as the boundaries allow. Each segment gets at least one
 * tranche while there are enough of them (fewer tranches than segments:
 * the EARLIEST segments get one, the later ones stay uncovered and the
 * validation names them; the next aligners come first); the extra
 * tranches go to the segment whose tranches are the longest; inside a
 * segment, lengths differ by one at most, the longer ones first. Never
 * more tranches than steps: returns fewer than `n` ranges then.
 */
export function splitSegments(segments: StepRange[], n: number): StepRange[] {
  const segs = segments.filter((s) => s.from <= s.to);
  if (n <= 0 || segs.length === 0) return [];
  const counts = Array<number>(segs.length).fill(0);
  let left = n;
  for (let j = 0; j < segs.length && left > 0; j++) {
    counts[j] = 1;
    left -= 1;
  }
  while (left > 0) {
    let best = -1;
    for (let j = 0; j < segs.length; j++) {
      if (counts[j]! >= stepCount(segs[j]!)) continue;
      // s_j / c_j > s_best / c_best, without division.
      if (
        best === -1 ||
        stepCount(segs[j]!) * counts[best]! > stepCount(segs[best]!) * counts[j]!
      ) {
        best = j;
      }
    }
    if (best === -1) break; // every step has its own tranche
    counts[best] = counts[best]! + 1;
    left -= 1;
  }
  const out: StepRange[] = [];
  segs.forEach((s, j) => {
    const c = counts[j]!;
    if (c === 0) return;
    const base = Math.floor(stepCount(s) / c);
    const extra = stepCount(s) % c;
    let start = s.from;
    for (let t = 0; t < c; t++) {
      const len = base + (t < extra ? 1 : 0);
      out.push({ from: start, to: start + len - 1 });
      start += len;
    }
  });
  return out;
}

/**
 * The even split of a plan's free steps across `n` tranches (« Répartir
 * équitablement »). A pack without a step ceiling gives each tranche the
 * next step no kept batch covers, so the batches stay distinct.
 */
export function splitSteps(plan: StepPlan, n: number): StepRange[] {
  if (n <= 0) return [];
  if (plan.stepless) {
    const out: StepRange[] = [];
    for (let step = 1; out.length < n; step++) {
      if (!plan.ranges.some((r) => step >= r.from && step <= r.to)) {
        out.push({ from: step, to: step });
      }
    }
    return out;
  }
  return splitSegments(plan.free, n);
}

const parseStep = (value: string): number | null => {
  if (value.trim() === '') return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : null;
};

/** The typed range of a row; null while it does not parse or runs backwards. */
export function parseStepRange(row: Pick<RebalanceRow, 'fromStep' | 'toStep'>): StepRange | null {
  const from = parseStep(row.fromStep);
  const to = parseStep(row.toStep);
  return from === null || to === null || from > to ? null : { from, to };
}

// ─── Rebalance ─────────────────────────────────────────────────────────

export const isPinned = (row: RebalanceRow): boolean => !!row.amountPinned || !!row.stepsPinned;

/** Σ of the pinned amounts that parse, in millimes. */
export function pinnedMillimes(rows: readonly RebalanceRow[]): number {
  return rows.reduce((acc, r) => {
    if (!r.amountPinned) return acc;
    const m = parseMillimes(r.amount);
    return m === null ? acc : acc + m;
  }, 0);
}

/**
 * The pinned amounts pass the target (with at least one row left to
 * adjust, or not): the plan cannot balance until a pin goes.
 */
export const pinnedAmountsOverflow = (rows: readonly RebalanceRow[], total: number): boolean =>
  pinnedMillimes(rows) > total;

/**
 * The unpinned amounts recomputed around the pinned ones (`total` in
 * millimes). Unchanged while a pinned amount does not parse or is
 * negative: the admin is still typing it.
 */
export function rebalanceAmounts<R extends RebalanceRow>(rows: readonly R[], total: number): R[] {
  let pinned = 0;
  for (const r of rows) {
    if (!r.amountPinned) continue;
    const m = parseMillimes(r.amount);
    if (m === null || m < 0) return [...rows];
    pinned += m;
  }
  const open = rows.flatMap((r, i) => (r.amountPinned ? [] : [i]));
  if (open.length === 0) return [...rows];
  const parts = splitMillimes(Math.max(0, total - pinned), open.length);
  const out = [...rows];
  open.forEach((rowIdx, k) => {
    out[rowIdx] = { ...rows[rowIdx]!, amount: formatMillimes(parts[k]!) };
  });
  return out;
}

/**
 * The unpinned step ranges recomputed around the pinned ones, by
 * position. The unpinned rows form stretches between the pinned rows; a
 * stretch shares the free steps (kept batches and pinned ranges taken
 * out) that lie after every pinned range above it and before every pinned
 * range below it, in contiguous ranges in row order (splitSegments). So
 * row order and step order agree: with row 2 pinned at 8-10 of 14, row 1
 * gets 1-7 and rows 3-4 share 11-14, never the reverse. Free steps no
 * stretch can reach stay uncovered (uncoveredSteps names them), a stretch
 * with no step left gets empty bounds: the validation says so, nothing is
 * moved out of order to hide it.
 *
 * Unchanged for a pack without a step ceiling, and while a pinned range
 * does not parse (the admin is still typing it).
 */
export function rebalanceSteps<R extends RebalanceRow>(rows: readonly R[], plan: StepPlan): R[] {
  if (plan.stepless) return [...rows];
  const ranges: Array<StepRange | null> = [];
  for (const r of rows) {
    if (!r.stepsPinned) {
      ranges.push(null);
      continue;
    }
    const range = parseStepRange(r);
    if (!range) return [...rows];
    ranges.push(range);
  }
  const pinned = ranges.filter((r): r is StepRange => r !== null);
  if (pinned.length === rows.length) return [...rows];
  const available = subtractRanges(plan.free, pinned);
  const out = [...rows];
  let i = 0;
  while (i < rows.length) {
    if (ranges[i]) {
      i += 1;
      continue;
    }
    const stretch: number[] = [];
    while (i < rows.length && !ranges[i]) stretch.push(i++);
    // After every pinned range above, before every pinned range below.
    const lo = ranges
      .slice(0, stretch[0])
      .reduce((acc, r) => (r ? Math.max(acc, r.to + 1) : acc), 1);
    const hi = ranges
      .slice(i)
      .reduce((acc, r) => (r ? Math.min(acc, r.from - 1) : acc), Number.POSITIVE_INFINITY);
    const shares = splitSegments(clipRanges(available, lo, hi), stretch.length);
    stretch.forEach((rowIdx, k) => {
      const range = shares[k];
      out[rowIdx] = {
        ...rows[rowIdx]!,
        fromStep: range ? String(range.from) : '',
        toStep: range ? String(range.to) : '',
      };
    });
  }
  return out;
}

/**
 * The free steps (outside the kept batches) that no row's range covers,
 * as sorted segments: aligners nobody would ever release. Empty for a pack
 * without a step ceiling. Rows whose range does not parse cover nothing.
 */
export function uncoveredSteps(
  plan: StepPlan,
  rows: readonly Pick<RebalanceRow, 'fromStep' | 'toStep'>[],
): StepRange[] {
  if (plan.stepless) return [];
  const covered = rows.map((r) => parseStepRange(r)).filter((r): r is StepRange => r !== null);
  return subtractRanges(plan.free, covered);
}

/**
 * The first row (index) whose range starts before the range of a row
 * above it: its installment would release earlier aligners than the one
 * before it. Null when the ranges follow the row order. Rows whose range
 * does not parse are skipped (they are flagged on their own).
 */
export function stepOrderBreak(rows: readonly Pick<RebalanceRow, 'fromStep' | 'toStep'>[]): number | null {
  let previous: StepRange | null = null;
  for (let i = 0; i < rows.length; i++) {
    const range = parseStepRange(rows[i]!);
    if (!range) continue;
    if (previous && range.from < previous.from) return i;
    previous = range;
  }
  return null;
}

/** "1-4, 9, 11-14" for the validation messages. */
export function formatStepRanges(ranges: readonly StepRange[]): string {
  return ranges.map((r) => (r.from === r.to ? String(r.from) : `${r.from}-${r.to}`)).join(', ');
}

/**
 * Every free step is in a tranche and every tranche has a step (as long
 * as there are steps enough): what a re-count tries to keep.
 */
function stepsHold(plan: StepPlan, rows: readonly RebalanceRow[]): boolean {
  if (plan.stepless) return true;
  return uncoveredSteps(plan, rows).length === 0 && rows.every((r) => parseStepRange(r) !== null);
}

/** The admin typed into row `i`'s amount: kept as typed and pinned; the others adjust. */
export function editAmount<R extends RebalanceRow>(
  rows: readonly R[],
  i: number,
  value: string,
  total: number,
): R[] {
  const next = rows.map((r, idx) => (idx === i ? { ...r, amount: value, amountPinned: true } : r));
  return rebalanceAmounts(next, total);
}

/**
 * The admin typed into row `i`'s step bounds: kept as typed and pinned;
 * the other ranges adjust. A pack without a step ceiling only takes the
 * value (nothing to rebalance, nothing to pin).
 */
export function editSteps<R extends RebalanceRow>(
  rows: readonly R[],
  i: number,
  patch: { fromStep?: string; toStep?: string },
  plan: StepPlan,
): R[] {
  const next = rows.map((r, idx) =>
    idx === i ? { ...r, ...patch, stepsPinned: plan.stepless ? r.stepsPinned : true } : r,
  );
  return rebalanceSteps(next, plan);
}

/**
 * The lock button of row `i`. A pinned row is freed: what it pinned
 * rejoins the split (its amount and/or its steps are recomputed, the other
 * dimension stays). An unpinned row is pinned as it stands, nothing moves:
 * its amount, and its step range only when it has one (a row left without
 * steps pinned on "nothing" would freeze every other range, as a pinned
 * range that does not parse means "still typing").
 */
export function togglePin<R extends RebalanceRow>(
  rows: readonly R[],
  i: number,
  total: number,
  plan: StepPlan,
): R[] {
  const row = rows[i];
  if (!row) return [...rows];
  if (isPinned(row)) {
    let next = rows.map((r, idx) =>
      idx === i ? { ...r, amountPinned: false, stepsPinned: false } : r,
    );
    if (row.amountPinned) next = rebalanceAmounts(next, total);
    if (row.stepsPinned) next = rebalanceSteps(next, plan);
    return next;
  }
  return rows.map((r, idx) =>
    idx === i
      ? { ...r, amountPinned: true, stepsPinned: !plan.stepless && parseStepRange(r) !== null }
      : r,
  );
}

/**
 * The tranche count changed to `n`: the first rows stay with their pins
 * (and their other fields, dates included), the extra rows go, new rows
 * (from `makeRow`) come unpinned; then the unpinned amounts and steps are
 * recomputed. A pin that cannot hold is released: one whose value does not
 * parse, the last row's when every row would be pinned (the plan then
 * still balances), and step pins, the last row's first, while they would
 * leave free steps in no tranche or a tranche without steps (four rows with
 * row 2 pinned at 8-10 of 14, cut to two: 1-7 / 8-10 would drop 11-14, so
 * the pin goes and the plan is 1-7 / 8-14). Without pins this is the even
 * split.
 */
export function resizeRows<R extends RebalanceRow>(
  rows: readonly R[],
  n: number,
  total: number,
  plan: StepPlan,
  makeRow: () => R,
): R[] {
  let next: R[] = rows.slice(0, Math.max(0, n)).map((r) => ({
    ...r,
    amountPinned: !!r.amountPinned && (parseMillimes(r.amount) ?? -1) >= 0,
    stepsPinned: !plan.stepless && !!r.stepsPinned && parseStepRange(r) !== null,
  }));
  while (next.length < n) next.push({ ...makeRow(), amountPinned: false, stepsPinned: false });
  const last = next.length - 1;
  if (last >= 0 && next.every((r) => r.amountPinned)) {
    next[last] = { ...next[last]!, amountPinned: false };
  }
  if (last >= 0 && next.every((r) => r.stepsPinned)) {
    next[last] = { ...next[last]!, stepsPinned: false };
  }
  next = rebalanceAmounts(next, total);
  if (plan.stepless) {
    const steps = splitSteps(plan, next.length);
    return next.map((r, idx) => ({
      ...r,
      fromStep: steps[idx] ? String(steps[idx].from) : '',
      toStep: steps[idx] ? String(steps[idx].to) : '',
    }));
  }
  let stepped = rebalanceSteps(next, plan);
  for (let k = next.length - 1; k >= 0 && !stepsHold(plan, stepped); k--) {
    if (!next[k]!.stepsPinned) continue;
    next = next.map((r, idx) => (idx === k ? { ...r, stepsPinned: false } : r));
    stepped = rebalanceSteps(next, plan);
  }
  return stepped;
}

/** « Répartir équitablement » / « Rééquilibrer »: every pin goes, all rows split evenly. */
export function evenRows<R extends RebalanceRow>(
  rows: readonly R[],
  total: number,
  plan: StepPlan,
  makeRow: () => R,
): R[] {
  return resizeRows(
    rows.map((r) => ({ ...r, amountPinned: false, stepsPinned: false })),
    rows.length,
    total,
    plan,
    makeRow,
  );
}
