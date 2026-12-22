/**
 * Layout rules of the treatment odontogram's « IPR by step » layer: which
 * teeth and contacts each half-strip of the phone-fit chart holds, where the
 * midline contact goes, what a contact's stack shows (every step on the
 * wide chart, the first steps + « +n » on the split one), when the chips
 * switch to the narrow ticket format, and how deep each lane must be to
 * hold its tallest stack.
 *
 * The chart itself switches between its two arrangements with a CSS
 * container query (odontogram-selector.tsx):
 *   - wide (the chart's container is at least IPR_CHART_WIDE_MIN_PX): one
 *     row per arch, 18 → 28 and 48 → 38, the midline contact between 11
 *     and 21 (41 and 31), one line per entry;
 *   - fit (narrower): each arch split into its two halves, stacked —
 *     upper right 18 → 11, upper left 21 → 28, then lower right 48 → 41,
 *     lower left 31 → 38 — so no contact leaves the screen. The midline
 *     contact sits once, at the inner edge of the patient's-left strip.
 *     Stacks show their first IPR_STACK_VISIBLE entries and « +n ».
 * Both arrangements render the same elements; these rules give each of
 * them what it needs.
 *
 * Self-contained on purpose (no app imports) so `node --test` can load it;
 * the strips must match components/orders/wizard/tooth-contacts.ts (the
 * test checks it).
 */

export type IprChartRow = 'upper' | 'lower';

/**
 * Narrowest chart container (content box, px) that still draws one row per
 * arch with every « step · mm » line readable: two neighbouring contacts
 * each showing « 12 0,25 » need about 47 px apiece, and a 16-tooth row
 * gives them that from 800 px. Below it the chart splits the arches.
 */
export const IPR_CHART_WIDE_MIN_PX = 800;

/**
 * Below this container width (px) the split chart is too narrow for a
 * « step · mm » line per contact (8 contacts in about 230 to 330 px), so
 * each entry is drawn as a small two-line ticket: the step over the mm.
 */
export const IPR_CHART_COMPACT_MAX_PX = 420;

/**
 * From this container width (px) the tickets are drawn a size larger: a
 * phone 360 px wide gives the chart 320 px, about 34 px per contact, and a
 * 12 px « 0,25 » takes 28.
 */
export const IPR_CHART_ROOMY_MIN_PX = 316;

/**
 * Steps a contact's stack shows on the split chart; the others are counted
 * in a « +n » chip there. The wide chart has the room for every entry.
 */
export const IPR_STACK_VISIBLE = 3;

/**
 * Characters from which a step badge is « long » (a step of 100 or more,
 * an old row's note): a « 112 0,25 » line no longer fits between two
 * neighbouring contacts at the narrow end of a line-format chart, so the
 * whole chart draws its entries as tickets (see iprHasLongBadge).
 */
export const IPR_LONG_BADGE_CHARS = 3;

/** A FDI quadrant as one strip of the fit chart, teeth in render order. */
export interface IprChartStrip {
  /** FDI quadrant: 1 upper right, 2 upper left, 3 lower left, 4 lower right. */
  quadrant: 1 | 2 | 3 | 4;
  /** The patient's side. */
  side: 'right' | 'left';
  /** Teeth left to right, as the chart draws them. */
  teeth: readonly number[];
  /** Contacts between the strip's own teeth, by anchor (the right tooth). */
  anchors: readonly number[];
}

/** The contact across the midline (11|21, 41|31). */
export interface IprChartMidline {
  /** Its teeth in render order: "left|right" names it. */
  left: number;
  right: number;
  /** The odontogram's key for it: the right tooth (21, 31). */
  anchor: number;
  /** "11|21" */
  label: string;
}

/** One arch of the fit chart: its two strips, in drawing order. */
export interface IprChartArch {
  row: IprChartRow;
  /** Patient's right half, drawn first (top strip of the arch). */
  right: IprChartStrip;
  /** Patient's left half, drawn second; the midline sits at its inner edge. */
  left: IprChartStrip;
  midline: IprChartMidline;
}

function strip(
  quadrant: IprChartStrip['quadrant'],
  side: IprChartStrip['side'],
  teeth: readonly number[],
): IprChartStrip {
  return { quadrant, side, teeth, anchors: teeth.slice(1) };
}

const ARCHES: Readonly<Record<IprChartRow, IprChartArch>> = {
  upper: {
    row: 'upper',
    right: strip(1, 'right', [18, 17, 16, 15, 14, 13, 12, 11]),
    left: strip(2, 'left', [21, 22, 23, 24, 25, 26, 27, 28]),
    midline: { left: 11, right: 21, anchor: 21, label: '11|21' },
  },
  lower: {
    row: 'lower',
    right: strip(4, 'right', [48, 47, 46, 45, 44, 43, 42, 41]),
    left: strip(3, 'left', [31, 32, 33, 34, 35, 36, 37, 38]),
    midline: { left: 41, right: 31, anchor: 31, label: '41|31' },
  },
};

/** The fit chart's split of one arch. */
export function iprChartArch(row: IprChartRow): IprChartArch {
  return ARCHES[row];
}

// ─── Stacks ───────────────────────────────────────────────────────────────

/** Steps ascending, an entry without a step (an old row) last; stable. */
function byStep<E extends { step: number | null }>(a: E, b: E): number {
  if (a.step === b.step) return 0;
  if (a.step === null) return 1;
  if (b.step === null) return -1;
  return a.step - b.step;
}

/**
 * A contact's entries by step, cut where the split chart's stack stops:
 * `shown`, its first `visible` entries; `hidden`, the others, which the
 * wide chart still draws and the split one counts in its « +n » chip
 * (`more`). The full list also stays in the contact editor and the « IPR
 * by step » list.
 */
export function iprStackPlan<E extends { step: number | null }>(
  entries: readonly E[],
  visible: number = IPR_STACK_VISIBLE,
): { shown: E[]; hidden: E[]; more: number } {
  const sorted = [...entries].sort(byStep);
  const keep = Math.max(0, Math.floor(visible));
  if (sorted.length <= keep) return { shown: sorted, hidden: [], more: 0 };
  const hidden = sorted.slice(keep);
  return { shown: sorted.slice(0, keep), hidden, more: hidden.length };
}

/**
 * Text of an entry's step badge: its step, or for an old row written
 * before steps the first characters of its note (« – » without one).
 */
export function iprStepBadge(entry: {
  step: number | null;
  note?: string | null;
}): string {
  if (entry.step !== null) return String(entry.step);
  return entry.note ? entry.note.slice(0, IPR_LONG_BADGE_CHARS) : '–';
}

/**
 * Whether any entry of the chart has a long step badge (see
 * IPR_LONG_BADGE_CHARS); the chart then draws every entry as a ticket.
 */
export function iprHasLongBadge(
  stages: Iterable<{
    entries: ReadonlyArray<{ step: number | null; note?: string | null }>;
  }>,
): boolean {
  for (const stage of stages) {
    for (const entry of stage.entries) {
      if (iprStepBadge(entry).length >= IPR_LONG_BADGE_CHARS) return true;
    }
  }
  return false;
}

// ─── Lanes ────────────────────────────────────────────────────────────────

/** One contact of a lane: how many entries it has, and its caption. */
export interface IprLaneContact {
  entries: number;
  /** The midline contact carries its name ("11|21") in the fit chart. */
  caption?: boolean;
}

/**
 * What the tallest stack of a lane needs, item by item (the chart turns it
 * into a height for the current chip format):
 *   - `total`:   a total chip, or a planner's empty-contact marker, is drawn;
 *   - `rows`:    entry lines of the deepest stack (at most `visible`);
 *   - `more`:    some stack ends with a « +n » chip;
 *   - `caption`: the midline's « 11|21 » line is drawn.
 */
export interface IprLaneDepth {
  total: boolean;
  rows: number;
  more: boolean;
  caption: boolean;
}

/**
 * Depth of a lane from its contacts. `markers`: the planner's fit chart
 * draws a marker on every empty contact (a tap target in the lane), so an
 * empty contact counts like a total chip. `visible`: entry lines a stack
 * draws before its « +n » chip (the split chart's IPR_STACK_VISIBLE;
 * Infinity for the wide chart, which draws every entry).
 */
export function iprLaneDepth(
  contacts: readonly IprLaneContact[],
  { markers = false, visible = IPR_STACK_VISIBLE }: { markers?: boolean; visible?: number } = {},
): IprLaneDepth {
  const depth: IprLaneDepth = { total: false, rows: 0, more: false, caption: false };
  for (const contact of contacts) {
    const count = Math.max(0, Math.floor(contact.entries));
    const drawn = count > 0 || markers;
    if (!drawn) continue;
    depth.total = true;
    depth.rows = Math.max(depth.rows, Math.min(count, visible));
    if (count > visible) depth.more = true;
    if (contact.caption) depth.caption = true;
  }
  return depth;
}
